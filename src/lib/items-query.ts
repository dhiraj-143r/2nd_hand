/**
 * Shared item query layer for FARZii browse, search, and detail pages.
 *
 * All browse surfaces (landing, /browse, related items) go through
 * `searchItems` so filtering rules stay in one place:
 *   - Only ACTIVE and RESERVED items are browsable. SOLD items are excluded
 *     from lists but remain reachable on their detail page. HIDDEN never shows.
 *   - Prices are paise (integers) end to end.
 *
 * Search ranking: a case-insensitive `contains` over title OR description,
 * with title matches ranked above description-only matches. Implemented as a
 * two-phase keyset union (phase "t" = title matches, phase "d" = description-
 * only matches) so the ordering stays stable across "load more" pages. When
 * the user picks an explicit price sort, phases collapse into a single OR
 * query — the user asked for price order, not relevance order.
 *
 * Pagination: compound keyset cursor on (sortValue, id) — resilient to items
 * being deleted between pages, unlike Prisma's `cursor` which requires the
 * cursor row to still exist.
 */
import { cache } from "react";
import type { Category, Condition, ItemStatus, Prisma } from "@prisma/client";
import { db } from "@/lib/db";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type ItemSort = "newest" | "price_asc" | "price_desc";

export interface SearchItemsParams {
  /** Free-text query, matched against title and description. */
  q?: string;
  category?: Category;
  /** Inclusive lower bound, in paise. */
  minPrice?: number;
  /** Inclusive upper bound, in paise. */
  maxPrice?: number;
  condition?: Condition[];
  sort?: ItemSort;
  /** Opaque cursor from a previous page's `nextCursor`. */
  cursor?: string | null;
  /** Page size; clamped to 1..48. Defaults to 24. */
  take?: number;
  /** Restrict to ACTIVE items only (browse includes RESERVED by default). */
  activeOnly?: boolean;
  /**
   * Campus scoping for the viewer. When a non-null array is supplied, results
   * are restricted to items whose `campusId` is in the set (a logged-in user
   * only sees their own campus + admin-linked campuses). When null/undefined
   * (guest or legacy user with no campus), no campus filter is applied — the
   * public catalog shows everything.
   */
  viewerCampusIds?: string[] | null;
}

export interface ItemSummary {
  id: string;
  title: string;
  price: number;
  condition: Condition;
  status: ItemStatus;
  category: Category;
  createdAt: Date;
  coverUrl: string | null;
  favoriteCount: number;
}

export interface SearchItemsResult {
  items: ItemSummary[];
  /** Pass back as `cursor` to fetch the next page; null when exhausted. */
  nextCursor: string | null;
}

// ---------------------------------------------------------------------------
// Internals
// ---------------------------------------------------------------------------

const DEFAULT_TAKE = 24;
const MAX_TAKE = 48;

const BROWSABLE: ItemStatus[] = ["ACTIVE", "RESERVED"];

const summarySelect = {
  id: true,
  title: true,
  price: true,
  condition: true,
  status: true,
  category: true,
  createdAt: true,
  images: {
    orderBy: { position: "asc" },
    take: 1,
    select: { url: true },
  },
  _count: { select: { favorites: true } },
} satisfies Prisma.ItemSelect;

type SummaryRow = Prisma.ItemGetPayload<{ select: typeof summarySelect }>;

function toSummary(row: SummaryRow): ItemSummary {
  return {
    id: row.id,
    title: row.title,
    price: row.price,
    condition: row.condition,
    status: row.status,
    category: row.category,
    createdAt: row.createdAt,
    coverUrl: row.images[0]?.url ?? null,
    favoriteCount: row._count.favorites,
  };
}

/** Search phase: "t" title match, "d" description-only match, "a" no phasing. */
type Phase = "t" | "d" | "a";

interface CursorParts {
  phase: Phase;
  value: number; // createdAt epoch ms, or price in paise
  id: string;
}

function encodeCursor(phase: Phase, value: number, id: string): string {
  return `${phase}:${value}:${id}`;
}

function decodeCursor(cursor: string | null | undefined): CursorParts | null {
  if (!cursor) return null;
  const [phase, rawValue, ...idParts] = cursor.split(":");
  const id = idParts.join(":");
  const value = Number(rawValue);
  if ((phase !== "t" && phase !== "d" && phase !== "a") || !Number.isFinite(value) || !id) {
    return null; // malformed cursor — treat as first page
  }
  return { phase, value, id };
}

function sortValueOf(sort: ItemSort, row: SummaryRow): number {
  return sort === "newest" ? row.createdAt.getTime() : row.price;
}

function orderByFor(sort: ItemSort): Prisma.ItemOrderByWithRelationInput[] {
  switch (sort) {
    case "price_asc":
      return [{ price: "asc" }, { id: "asc" }];
    case "price_desc":
      return [{ price: "desc" }, { id: "desc" }];
    default:
      return [{ createdAt: "desc" }, { id: "desc" }];
  }
}

/** Compound keyset condition for rows strictly after the cursor position. */
function keysetWhere(sort: ItemSort, cursor: CursorParts): Prisma.ItemWhereInput {
  switch (sort) {
    case "price_asc":
      return {
        OR: [
          { price: { gt: cursor.value } },
          { price: cursor.value, id: { gt: cursor.id } },
        ],
      };
    case "price_desc":
      return {
        OR: [
          { price: { lt: cursor.value } },
          { price: cursor.value, id: { lt: cursor.id } },
        ],
      };
    default: {
      const at = new Date(cursor.value);
      return {
        OR: [{ createdAt: { lt: at } }, { createdAt: at, id: { lt: cursor.id } }],
      };
    }
  }
}

function baseWhere(params: SearchItemsParams): Prisma.ItemWhereInput {
  const where: Prisma.ItemWhereInput = {
    status: params.activeOnly ? "ACTIVE" : { in: BROWSABLE },
  };
  if (params.category) where.category = params.category;
  if (params.condition && params.condition.length > 0) {
    where.condition = { in: params.condition };
  }
  if (params.minPrice != null || params.maxPrice != null) {
    where.price = {
      ...(params.minPrice != null ? { gte: params.minPrice } : {}),
      ...(params.maxPrice != null ? { lte: params.maxPrice } : {}),
    };
  }
  // Campus scoping: null/undefined = unrestricted (guest/legacy); otherwise
  // restrict to the viewer's visible campus set.
  if (params.viewerCampusIds != null) {
    where.campusId = { in: params.viewerCampusIds };
  }
  return where;
}

const insensitive = "insensitive" as const;

function titleMatch(q: string): Prisma.ItemWhereInput {
  return { title: { contains: q, mode: insensitive } };
}

function descriptionOnlyMatch(q: string): Prisma.ItemWhereInput {
  return {
    description: { contains: q, mode: insensitive },
    NOT: { title: { contains: q, mode: insensitive } },
  };
}

function anyFieldMatch(q: string): Prisma.ItemWhereInput {
  return {
    OR: [
      { title: { contains: q, mode: insensitive } },
      { description: { contains: q, mode: insensitive } },
    ],
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Cursor-paginated browse/search query. Returns ACTIVE + RESERVED items with
 * cover image and favorite count.
 */
export async function searchItems(
  params: SearchItemsParams = {}
): Promise<SearchItemsResult> {
  const take = Math.min(Math.max(params.take ?? DEFAULT_TAKE, 1), MAX_TAKE);
  const sort: ItemSort = params.sort ?? "newest";
  const q = params.q?.trim() || undefined;
  const base = baseWhere(params);
  const cursor = decodeCursor(params.cursor);

  // Relevance-phased union only applies to text search in default (newest)
  // order. Explicit price sorts use a flat OR match.
  const phased = Boolean(q) && sort === "newest";

  if (!phased) {
    const where: Prisma.ItemWhereInput = q ? { AND: [base, anyFieldMatch(q)] } : base;
    const rows = await db.item.findMany({
      where: cursor ? { AND: [where, keysetWhere(sort, cursor)] } : where,
      orderBy: orderByFor(sort),
      take: take + 1,
      select: summarySelect,
    });
    const hasMore = rows.length > take;
    const page = rows.slice(0, take);
    const last = page[page.length - 1];
    return {
      items: page.map(toSummary),
      nextCursor:
        hasMore && last ? encodeCursor("a", sortValueOf(sort, last), last.id) : null,
    };
  }

  // Phase "t": title matches (newest first), then phase "d": description-only.
  const query = q as string;
  const titleWhere: Prisma.ItemWhereInput = { AND: [base, titleMatch(query)] };
  const descWhere: Prisma.ItemWhereInput = { AND: [base, descriptionOnlyMatch(query)] };

  let rows: Array<SummaryRow & { phase: Phase }> = [];

  if (!cursor || cursor.phase === "t") {
    const titleRows = await db.item.findMany({
      where: cursor ? { AND: [titleWhere, keysetWhere(sort, cursor)] } : titleWhere,
      orderBy: orderByFor(sort),
      take: take + 1,
      select: summarySelect,
    });
    rows = titleRows.map((r) => ({ ...r, phase: "t" as Phase }));

    // Title phase exhausted within this page — top up from description phase.
    if (rows.length <= take) {
      const descRows = await db.item.findMany({
        where: descWhere,
        orderBy: orderByFor(sort),
        take: take + 1 - rows.length,
        select: summarySelect,
      });
      rows = rows.concat(descRows.map((r) => ({ ...r, phase: "d" as Phase })));
    }
  } else {
    const descRows = await db.item.findMany({
      where: { AND: [descWhere, keysetWhere(sort, cursor)] },
      orderBy: orderByFor(sort),
      take: take + 1,
      select: summarySelect,
    });
    rows = descRows.map((r) => ({ ...r, phase: "d" as Phase }));
  }

  const hasMore = rows.length > take;
  const page = rows.slice(0, take);
  const last = page[page.length - 1];
  return {
    items: page.map(toSummary),
    nextCursor:
      hasMore && last
        ? encodeCursor(last.phase, sortValueOf(sort, last), last.id)
        : null,
  };
}

/** Total number of items matching the filters (for the "36 items" count). */
export async function countItems(
  params: Omit<SearchItemsParams, "cursor" | "take" | "sort"> = {}
): Promise<number> {
  const q = params.q?.trim() || undefined;
  const base = baseWhere(params);
  return db.item.count({ where: q ? { AND: [base, anyFieldMatch(q)] } : base });
}

export type ItemDetail = NonNullable<Awaited<ReturnType<typeof loadItemDetail>>>;

async function loadItemDetail(id: string) {
  const item = await db.item.findUnique({
    where: { id },
    include: {
      images: { orderBy: { position: "asc" }, select: { id: true, url: true } },
      seller: {
        select: {
          id: true,
          name: true,
          hostel: true,
          avatarUrl: true,
          createdAt: true,
          emailVerified: true,
          campusRoleTitle: true,
          university: true,
          campus: { select: { name: true } },
        },
      },
      _count: { select: { favorites: true } },
    },
  });
  if (!item || item.status === "HIDDEN" || item.status === "PENDING_APPROVAL" || item.status === "REJECTED") return null;

  return item;
}

/**
 * Full item detail (images, seller, favorite count, optional video). Returns
 * null for missing or HIDDEN items; SOLD items are returned so their page can
 * render a sold state. Wrapped in React cache() so generateMetadata + page
 * share one query per request.
 */
export const getItemDetail = cache(loadItemDetail);

/**
 * Up to `take` other browsable items from the same category, newest first.
 * Respects campus scoping: pass the viewer's visible campus IDs to restrict
 * related items to campuses they may browse; null/undefined = unrestricted.
 */
export async function getRelatedItems(
  itemId: string,
  category: Category,
  take = 4,
  viewerCampusIds?: string[] | null
): Promise<ItemSummary[]> {
  const where: Prisma.ItemWhereInput = {
    status: { in: BROWSABLE },
    category,
    id: { not: itemId },
  };
  if (viewerCampusIds != null) {
    where.campusId = { in: viewerCampusIds };
  }
  const rows = await db.item.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
    select: summarySelect,
  });
  return rows.map(toSummary);
}
