import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { all } from "@/lib/db";
import { markNotificationsReadAction, respondConnectionAction } from "@/lib/actions/network";
import { Avatar, Badge, Button, EmptyState } from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";
import { timeAgo } from "@/lib/utils";

export const metadata = { title: "Notifications" };

const ICONS: Record<string, IconName> = {
  connection: "users",
  reaction: "heart",
  comment: "message",
  message: "message",
  application: "briefcase",
  match: "sparkles",
  follow: "users",
  project_invite: "layers",
  moderation: "shield",
};

export default async function NotificationsPage() {
  const user = await requireUser("/app/notifications");

  const notifications = await all<{
    id: string;
    kind: string;
    body: string;
    href: string;
    read_at: string | null;
    created_at: string;
  }>(
    "SELECT id, kind, body, href, read_at, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 60",
    user.id,
  );

  const requests = await all<{
    id: string;
    name: string;
    handle: string;
    headline: string;
    avatar_hue: number;
    created_at: string;
  }>(
    `SELECT c.id, u.name, u.handle, u.headline, u.avatar_hue, c.created_at
       FROM connections c JOIN users u ON u.id = c.requester_id
      WHERE c.addressee_id = ? AND c.status = 'pending'
      ORDER BY c.created_at DESC`,
    user.id,
  );

  const unread = notifications.filter((notification) => !notification.read_at).length;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">Notifications</h1>
          <p className="mt-1 text-[13.5px] text-mist-400">
            {unread > 0 ? `${unread} unread` : "You are up to date."} Notifications are in-app only; no
            marketing email is sent from this build.
          </p>
        </div>
        {unread > 0 ? (
          <form action={markNotificationsReadAction}>
            <Button type="submit" size="sm" variant="secondary">
              Mark all read
            </Button>
          </form>
        ) : null}
      </header>

      {requests.length > 0 ? (
        <section>
          <h2 className="mb-2 text-[11px] font-medium uppercase tracking-[0.16em] text-mist-500">
            Connection requests
          </h2>
          <ul className="panel divide-y divide-white/[0.05]">
            {requests.map((request) => (
              <li key={request.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <Avatar name={request.name} hue={request.avatar_hue} size={36} />
                <div className="min-w-0 flex-1">
                  <Link href={`/u/${request.handle}`} className="text-[13px] font-medium text-white hover:text-violet-200">
                    {request.name}
                  </Link>
                  <p className="truncate text-[11.5px] text-mist-500">{request.headline}</p>
                </div>
                <div className="flex gap-2">
                  <form action={respondConnectionAction}>
                    <input type="hidden" name="connectionId" value={request.id} />
                    <input type="hidden" name="decision" value="accepted" />
                    <Button type="submit" size="sm">
                      Accept
                    </Button>
                  </form>
                  <form action={respondConnectionAction}>
                    <input type="hidden" name="connectionId" value={request.id} />
                    <input type="hidden" name="decision" value="declined" />
                    <Button type="submit" size="sm" variant="ghost">
                      Decline
                    </Button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {notifications.length === 0 ? (
        <EmptyState
          icon="bell"
          title="Nothing here yet"
          description="Reactions, comments, connection requests and application updates will appear here."
          action={
            <Link href="/app/feed" className="text-[13px] font-medium text-violet-300 hover:text-violet-200">
              Go to the feed →
            </Link>
          }
        />
      ) : (
        <ul className="panel divide-y divide-white/[0.05]">
          {notifications.map((notification) => (
            <li key={notification.id} className={`flex items-start gap-3 px-4 py-3.5 ${notification.read_at ? "" : "bg-violet-500/[0.03]"}`}>
              <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/[0.04] text-violet-300">
                <Icon name={ICONS[notification.kind] ?? "bell"} size={15} />
              </span>
              <div className="min-w-0 flex-1">
                <Link
                  href={notification.href || "/app/notifications"}
                  className="text-[13px] leading-snug text-mist-200 hover:text-white"
                >
                  {notification.body}
                </Link>
                <p className="mt-0.5 text-[11px] text-mist-500">{timeAgo(notification.created_at)}</p>
              </div>
              {notification.read_at ? null : <Badge tone="violet">New</Badge>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
