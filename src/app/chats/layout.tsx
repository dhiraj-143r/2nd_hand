import { redirect } from "next/navigation";

import { ChatsShell } from "@/components/chat/chats-shell";
import { ConversationList } from "@/components/chat/conversation-list";
import { getCurrentUser } from "@/lib/auth/session";
import { listConversationsForUser } from "@/lib/conversations";

export default async function ChatsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/chats");

  const threads = await listConversationsForUser(user.id);

  return (
    <ChatsShell list={<ConversationList threads={threads} />}>
      {children}
    </ChatsShell>
  );
}
