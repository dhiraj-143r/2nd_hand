/**
 * Public marketing data aggregator.
 *
 *   GET /api/marketing/public?campusId=…
 *
 * Returns all active marketing data for the frontend in a single fetch:
 * splash config, announcements, deal of the day, greeting, activity config.
 * Cached for 30 seconds via Cache-Control.
 */
import { NextResponse } from "next/server";
import { db } from "@/lib/db";

async function getOrCreateConfig() {
  let config = await db.siteConfig.findUnique({ where: { id: "global" } });
  if (!config) {
    config = await db.siteConfig.create({ data: { id: "global" } });
  }
  return config;
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const campusId = url.searchParams.get("campusId");
    const now = new Date();

    const [config, announcements, activeDeal, greetings, recentActivity] = await Promise.all([
      // Site config
      getOrCreateConfig(),

      // Active announcements (not expired, started)
      db.announcement.findMany({
        where: {
          active: true,
          startsAt: { lte: now },
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          ...(campusId ? { OR: [{ campusId: null }, { campusId }] } : {}),
        },
        orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
        take: 10,
      }),

      // Active deal of the day (not expired)
      db.dealOfDay.findFirst({
        where: {
          active: true,
          expiresAt: { gt: now },
          ...(campusId ? { OR: [{ campusId: null }, { campusId }] } : {}),
        },
        include: {
          item: {
            select: {
              id: true,
              title: true,
              price: true,
              status: true,
              sellerId: true,
              seller: { select: { name: true } },
              images: { select: { url: true }, orderBy: { position: "asc" }, take: 1 },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),

      // Greeting templates
      db.greetingTemplate.findMany({
        where: { active: true },
        orderBy: [{ priority: "desc" }],
      }),

      // Recent activity for toasts (last 20 events)
      Promise.all([
        db.item.findMany({
          where: { status: "ACTIVE", createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
          select: { id: true, title: true, category: true, createdAt: true, seller: { select: { name: true } } },
          orderBy: { createdAt: "desc" },
          take: 10,
        }),
        db.item.findMany({
          where: { status: "SOLD", soldAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
          select: { id: true, title: true, price: true, soldAt: true },
          orderBy: { soldAt: "desc" },
          take: 5,
        }),
      ]),
    ]);

    const [newListings, recentSales] = recentActivity;

    const data = {
      splash: {
        enabled: config.splashEnabled,
        logoUrl: config.splashLogoUrl,
        tagline: config.splashTagline,
        bgColor: config.splashBgColor,
        accentColor: config.splashAccentColor,
        durationMs: config.splashDurationMs,
        animation: config.splashAnimation,
      },
      announcements: announcements.map((a) => ({
        id: a.id,
        text: a.text,
        emoji: a.emoji,
        linkUrl: a.linkUrl,
        linkLabel: a.linkLabel,
        bgColor: a.bgColor,
        textColor: a.textColor,
      })),
      deal: activeDeal
        ? {
            id: activeDeal.id,
            badgeText: activeDeal.badgeText,
            glowColor: activeDeal.glowColor,
            expiresAt: activeDeal.expiresAt.toISOString(),
            item: {
              id: activeDeal.item.id,
              title: activeDeal.item.title,
              price: activeDeal.item.price,
              status: activeDeal.item.status,
              sellerName: activeDeal.item.seller.name,
              image: activeDeal.item.images[0]?.url ?? null,
            },
          }
        : null,
      greetings: greetings.map((g) => ({
        id: g.id,
        timeSlot: g.timeSlot,
        text: g.text,
        subtext: g.subtext,
        emoji: g.emoji,
      })),
      activity: {
        enabled: config.activityToastsEnabled,
        types: config.activityToastTypes,
        intervalSec: config.activityToastInterval,
        maxPerSession: config.activityToastMax,
        events: [
          ...newListings.map((item) => ({
            type: "new_listing" as const,
            text: `${item.seller.name.split(" ")[0]} just listed "${item.title}"`,
            category: item.category,
            at: item.createdAt.toISOString(),
          })),
          ...recentSales.map((item) => ({
            type: "item_sold" as const,
            text: `"${item.title}" just sold for ₹${Math.round(item.price / 100)}`,
            at: (item.soldAt ?? new Date()).toISOString(),
          })),
        ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()),
      },
    };

    return NextResponse.json(
      { success: true, data },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        },
      }
    );
  } catch (err) {
    console.error("[api/marketing/public] error:", err);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Something went wrong" } },
      { status: 500 }
    );
  }
}
