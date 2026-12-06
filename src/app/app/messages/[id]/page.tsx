import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { all, get, nowIso, run } from "@/lib/db";
import { MessageComposer } from "@/components/forms";
import { Avatar, Badge } from "@/components/ui";
import { Icon } from "@/components/icons";
import { timeAgo } from "@/lib/utils";

export const metadata = { title: "Conversation" };

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("/app/messages");
  const { id } = await params;

  const membership = await get<{ conversation_id: string }>(
    "SELECT conversation_id FROM conversation_members WHERE conversation_id = ? AND user_id = ?",
    id,
    user.id,
  );
  if (!membership) notFound();

  // Reading a thread marks it read for this member only.
  await run(
    "UPDATE conversation_members SET last_read_at = ? WHERE conversation_id = ? AND user_id = ?",
    nowIso(),
    id,
    user.id,
  );

  const participants = await all<{
    id: string;
    name: string;
    handle: string;
    headline: string;
    avatar_hue: number;
  }>(
    `SELECT u.id, u.name, u.handle, u.headline, u.avatar_hue
       FROM conversation_members cm JOIN users u ON u.id = cm.user_id
      WHERE cm.conversation_id = ? ORDER BY u.name`,
    id,
  );
  const others = participants.filter((participant) => participant.id !== user.id);

  const messages = await all<{
    id: string;
    body: string;
    created_at: string;
    sender_id: string;
    sender_name: string;
    sender_handle: string;
    sender_hue: number;
  }>(
    `SELECT m.id, m.body, m.created_at, m.sender_id, u.name AS sender_name,
            u.handle AS sender_handle, u.avatar_hue AS sender_hue
       FROM messages m JOIN users u ON u.id = m.sender_id
      WHERE m.conversation_id = ? ORDER BY m.created_at ASC LIMIT 300`,
    id,
  );

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <nav className="flex items-center gap-2 text-[12px] text-mist-500">
        <Link href="/app/messages" className="hover:text-white">
          Messages
        </Link>
        <span>/</span>
        <span className="truncate text-mist-400">
          {others.map((person) => person.name).join(", ") || "Conversation"}
        </span>
      </nav>

      <header className="panel flex flex-wrap items-center gap-3 p-4">
        <div className="flex -space-x-2">
          {others.slice(0, 3).map((person) => (
            <Avatar key={person.id} name={person.name} hue={person.avatar_hue} size={34} className="ring-2 ring-ink-900" />
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {others.map((person) => (
              <Link
                key={person.id}
                href={`/u/${person.handle}`}
                className="text-[13.5px] font-medium text-white hover:text-violet-200"
              >
                {person.name}
              </Link>
            ))}
          </div>
          <p className="truncate text-[11.5px] text-mist-500">
            {others.map((person) => person.headline).filter(Boolean).join(" · ")}
          </p>
        </div>
        <Badge tone="neutral">
          <Icon name="lock" size={10} />
          Private
        </Badge>
      </header>

      <div className="panel flex min-h-[380px] flex-col p-4">
        <div className="flex-1 space-y-3">
          {messages.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-mist-500">
              No messages yet. Say what specifically caught your attention — generic outreach rarely lands.
            </p>
          ) : (
            messages.map((message) => {
              const mine = message.sender_id === user.id;
              return (
                <div key={message.id} className={`flex items-end gap-2 ${mine ? "justify-end" : "justify-start"}`}>
                  {!mine ? <Avatar name={message.sender_name} hue={message.sender_hue} size={26} /> : null}
                  <div
                    className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 ${
                      mine
                        ? "bg-gradient-to-br from-violet-600/80 to-electric-600/70 text-white"
                        : "border border-white/[0.07] bg-white/[0.04] text-mist-200"
                    }`}
                  >
                    <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed">{message.body}</p>
                    <p className={`mt-1 text-[10px] ${mine ? "text-white/60" : "text-mist-500"}`}>
                      {timeAgo(message.created_at)}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
        <div className="mt-4 border-t border-white/[0.06] pt-3">
          <MessageComposer conversationId={id} />
        </div>
      </div>

      <p className="px-1 text-[11px] text-mist-600">
        Messages are private to the participants. NEXORA does not scan message content for advertising, and
        agents never send messages without an explicit member action.
      </p>
    </div>
  );
}
