import { MessagesSquare } from "lucide-react";

export const metadata = { title: "Chats" };

/**
 * /chats index. On mobile the layout shows only the thread list, so this pane
 * is hidden; on desktop it fills the right pane until a thread is selected.
 */
export default function ChatsIndexPage() {
  return (
    <div className="hidden h-full flex-col items-center justify-center gap-3 px-6 text-center lg:flex">
      <div className="flex size-14 items-center justify-center rounded-full border border-primary/20 bg-accent">
        <MessagesSquare aria-hidden className="size-7 text-primary" />
      </div>
      <p className="text-sm text-muted-foreground">
        Select a conversation to start chatting.
      </p>
    </div>
  );
}
