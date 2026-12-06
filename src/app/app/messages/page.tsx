import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { all } from "@/lib/db";
import { Avatar, Badge, EmptyState } from "@/components/ui";
import { Icon } from "@/components/icons";
import { timeAgo } from "@/lib/utils";

export const metadata = { title: "Messages" };

export default async function MessagesPage() {
  const user = await requireUser("/app/messages");

  const conversations = await all<{
    id: string;
    last_at: string | null;
    last_body: string | null;
    unread: number;
    participants: string | null;
    participant_handles: string | null;
    participant_hue: number | null;
  }>(
    `SELECT c.id,
            (SELECT MAX(m.created_at) FROM messages m WHERE m.conversation_id = c.id) AS last_at,
            (SELECT m.body FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_body,
            (SELECT COUNT(*) FROM messages m
              WHERE m.conversation_id = c.id AND m.sender_id <> ?
                AND (cm.last_read_at IS NULL OR m.created_at > cm.last_read_at)) AS unread,
            (SELECT string_agg(u.name, ', ') FROM conversation_members cm2
               JOIN users u ON u.id = cm2.user_id
              WHERE cm2.conversation_id = c.id AND cm2.user_id <> ?) AS participants,
            (SELECT string_agg(u.handle, ',') FROM conversation_members cm2
               JOIN users u ON u.id = cm2.user_id
              WHERE cm2.conversation_id = c.id AND cm2.user_id <> ?) AS participant_handles,
            (SELECT u.avatar_hue FROM conversation_members cm2
               JOIN users u ON u.id = cm2.user_id
              WHERE cm2.conversation_id = c.id AND cm2.user_id <> ? LIMIT 1) AS participant_hue
       FROM conversations c
       JOIN conversation_members cm ON cm.conversation_id = c.id AND cm.user_id = ?
      ORDER BY (last_at IS NULL), last_at DESC`,
    user.id,
    user.id,
    user.id,
    user.id,
    user.id,
  );

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">Messages</h1>
        <p className="mt-1 text-[13.5px] text-mist-400">
          Direct conversations. Start one from any profile — messages are never sent automatically by an agent.
        </p>
      </header>

      {conversations.length === 0 ? (
        <EmptyState
          icon="message"
          title="No conversations yet"
          description="Find someone whose work is relevant to yours and send a specific first message from their profile."
          action={
            <Link href="/app/discover" className="text-[13px] font-medium text-violet-300 hover:text-violet-200">
              Discover people →
            </Link>
          }
        />
      ) : (
        <ul className="panel divide-y divide-white/[0.05]">
          {conversations.map((conversation) => (
            <li key={conversation.id}>
              <Link
                href={`/app/messages/${conversation.id}`}
                className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-white/[0.03]"
              >
                <Avatar
                  name={conversation.participants ?? "NEXORA"}
                  hue={conversation.participant_hue ?? 262}
                  size={38}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-[13.5px] font-medium text-white">
                      {conversation.participants ?? "Conversation"}
                    </p>
                    {conversation.unread > 0 ? <Badge tone="violet">{conversation.unread} new</Badge> : null}
                  </div>
                  <p className="mt-0.5 truncate text-[12px] text-mist-400">
                    {conversation.last_body ?? "No messages yet"}
                  </p>
                </div>
                <span className="shrink-0 text-[11px] text-mist-500">
                  {conversation.last_at ? timeAgo(conversation.last_at) : ""}
                </span>
                <Icon name="arrowRight" size={14} className="shrink-0 text-mist-600" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
