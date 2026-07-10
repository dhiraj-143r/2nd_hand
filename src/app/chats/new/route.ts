/**
 * GET /chats/new?item=<id> — "Chat with seller" entry point.
 * Gets-or-creates the viewer's thread for the item, then redirects into it.
 * Errors degrade gracefully: own item → back to the item page; missing
 * item → /browse. Middleware guarantees an authenticated session here.
 *
 * Redirects are built from the PUBLIC origin (getPublicOrigin), not req.url —
 * behind App Runner req.url is the internal 0.0.0.0:3000 address.
 */
import { NextResponse, type NextRequest } from "next/server";

import { getCurrentUser } from "@/lib/auth/session";
import { getOrCreateConversation } from "@/lib/conversations";
import { getPublicOrigin } from "@/lib/http";

export async function GET(req: NextRequest) {
  const itemId = req.nextUrl.searchParams.get("item");
  const user = await getCurrentUser();
  const origin = getPublicOrigin(req);

  if (!user) {
    const login = new URL("/login", origin);
    login.searchParams.set(
      "next",
      itemId ? `/chats/new?item=${encodeURIComponent(itemId)}` : "/chats"
    );
    return NextResponse.redirect(login);
  }

  if (!itemId) return NextResponse.redirect(new URL("/chats", origin));

  const result = await getOrCreateConversation(user.id, itemId);
  if (!result.ok) {
    const dest =
      result.error === "OWN_ITEM"
        ? new URL(`/items/${itemId}`, origin)
        : new URL("/browse", origin);
    return NextResponse.redirect(dest);
  }

  return NextResponse.redirect(
    new URL(`/chats/${result.conversationId}`, origin)
  );
}
