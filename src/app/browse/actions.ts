"use server";

import { searchItems, type SearchItemsResult } from "@/lib/items-query";
import { getCurrentUser } from "@/lib/auth/session";
import { getGuestCampusId } from "@/lib/auth/guest";
import { resolveVisibleCampusIds } from "@/lib/campus";
import {
  parseBrowseState,
  searchArgsFromState,
} from "@/components/browse/constants";

/**
 * Server action powering the "Load more" button. Takes the current browse
 * query string plus the cursor from the previous page. The query string is
 * re-parsed and validated server-side — clients can't inject arbitrary
 * Prisma filters.
 */
export async function loadMoreItems(
  queryString: string,
  cursor: string
): Promise<SearchItemsResult> {
  const params = new URLSearchParams(queryString);
  const state = parseBrowseState(Object.fromEntries(params.entries()));
  // Re-resolve the viewer's campus scope server-side so "load more" pages stay
  // isolated to the same campus set as the first page.
  const viewer = await getCurrentUser();
  const viewerCampusIds = await resolveVisibleCampusIds(
    viewer?.campusId ?? (await getGuestCampusId())
  );
  return searchItems({ ...searchArgsFromState(state), viewerCampusIds, cursor });
}

