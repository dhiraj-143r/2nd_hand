"use client";

import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

/**
 * Responsive two-pane chat frame.
 *
 * Desktop (lg+): thread list on the left, active thread (route children) on
 * the right — both always visible.
 * Mobile: /chats shows only the list; /chats/[id] shows only the thread.
 * The layout is a server component that renders both panes; this client
 * wrapper just decides visibility from the pathname, so no data is refetched
 * when switching panes.
 */
export function ChatsShell({
  list,
  children,
}: {
  list: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isIndex = pathname === "/chats";

  return (
    <div className="mx-auto flex h-[calc(100dvh-8.5rem)] w-full max-w-6xl min-h-0 flex-1 md:h-[calc(100dvh-4rem)] lg:px-6 lg:py-4">
      <aside
        aria-label="Conversations"
        className={cn(
          "w-full min-h-0 overflow-y-auto lg:w-80 lg:shrink-0 lg:rounded-l-xl lg:border lg:border-border/70 lg:bg-card",
          !isIndex && "hidden lg:block"
        )}
      >
        {list}
      </aside>
      <section
        className={cn(
          "min-h-0 min-w-0 flex-1 flex-col lg:rounded-r-xl lg:border lg:border-l-0 lg:border-border/70 lg:bg-card",
          isIndex ? "hidden lg:flex" : "flex"
        )}
      >
        {children}
      </section>
    </div>
  );
}
