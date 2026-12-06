import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { all, get } from "@/lib/db";
import { loadFeed } from "@/lib/feed";
import { toggleCommunityMembershipAction } from "@/lib/actions/work";
import { PostComposer } from "@/components/forms";
import { PostCard } from "@/components/post-card";
import { Avatar, Badge, Card, EmptyState } from "@/components/ui";
import { Icon } from "@/components/icons";
import { timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Community" };

export default async function CommunityPage({ params }: { params: Promise<{ slug: string }> }) {
  const user = await requireUser("/app/communities");
  const { slug } = await params;

  const community = await get<{
    id: string;
    slug: string;
    name: string;
    tagline: string;
    description: string;
    visibility: string;
    owner_id: string;
    created_at: string;
    owner_name: string;
    owner_handle: string;
  }>(
    `SELECT c.*, u.name AS owner_name, u.handle AS owner_handle
       FROM communities c JOIN users u ON u.id = c.owner_id WHERE c.slug = ?`,
    slug,
  );
  if (!community) notFound();

  const membership = await get<{ role: string }>(
    "SELECT role FROM community_members WHERE community_id = ? AND user_id = ?",
    community.id,
    user.id,
  );
  if (community.visibility === "private" && !membership) notFound();

  const members = await all<{ name: string; handle: string; avatar_hue: number; role: string; headline: string }>(
    `SELECT u.name, u.handle, u.avatar_hue, cm.role, u.headline
       FROM community_members cm JOIN users u ON u.id = cm.user_id
      WHERE cm.community_id = ?
      ORDER BY CASE cm.role WHEN 'owner' THEN 0 WHEN 'moderator' THEN 1 ELSE 2 END, u.name
      LIMIT 24`,
    community.id,
  );

  const feed = await loadFeed({ viewerId: user.id, communityId: community.id, pageSize: 6 });
  const memberCount = Number(
    (await get<{ n: number }>("SELECT COUNT(*) AS n FROM community_members WHERE community_id = ?", community.id))?.n ?? 0,
  );

  return (
    <div className="space-y-5">
      <nav className="flex items-center gap-2 text-[12px] text-mist-500">
        <Link href="/app/communities" className="hover:text-white">
          Communities
        </Link>
        <span>/</span>
        <span className="truncate text-mist-400">{community.name}</span>
      </nav>

      <header className="panel p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-[-0.01em] text-white md:text-2xl">{community.name}</h1>
              {community.visibility === "private" ? <Badge tone="amber">Private</Badge> : null}
              {membership?.role === "owner" ? <Badge tone="violet">Owner</Badge> : null}
            </div>
            <p className="mt-1 text-[13px] text-mist-400">{community.tagline}</p>
            <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-mist-300">{community.description}</p>
            <div className="mt-3 flex flex-wrap items-center gap-4 text-[11.5px] text-mist-500">
              <span className="inline-flex items-center gap-1">
                <Icon name="users" size={12} /> {memberCount} members
              </span>
              <span className="inline-flex items-center gap-1">
                <Icon name="clock" size={12} /> created {timeAgo(community.created_at)}
              </span>
              <span>
                Owner:{" "}
                <Link href={`/u/${community.owner_handle}`} className="text-mist-300 hover:text-white">
                  {community.owner_name}
                </Link>
              </span>
            </div>
          </div>
          {membership ? (
            membership.role === "owner" ? null : (
              <form action={toggleCommunityMembershipAction}>
                <input type="hidden" name="communityId" value={community.id} />
                <button
                  type="submit"
                  className="rounded-lg border border-white/10 px-3 py-1.5 text-[12px] text-mist-300 hover:bg-white/[0.06]"
                >
                  Leave community
                </button>
              </form>
            )
          ) : (
            <form action={toggleCommunityMembershipAction}>
              <input type="hidden" name="communityId" value={community.id} />
              <button
                type="submit"
                className="rounded-lg bg-gradient-to-r from-violet-600 to-electric-500 px-4 py-2 text-[12.5px] font-medium text-white"
              >
                Join community
              </button>
            </form>
          )}
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-3">
          {membership ? (
            <PostComposer communities={[{ id: community.id, name: community.name, slug: community.slug }]} defaultCommunityId={community.id} compact />
          ) : (
            <Card className="text-[13px] text-mist-400">
              Join this community to post. You can still react to and comment on discussions.
            </Card>
          )}

          {feed.posts.length === 0 ? (
            <EmptyState
              icon="book"
              title="No discussions yet"
              description="Ask the first structured question — what you tried, what happened, what you need."
            />
          ) : (
            feed.posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                comments={feed.comments[post.id]}
                viewerId={user.id}
                path={`/app/communities/${community.slug}`}
              />
            ))
          )}
        </div>

        <aside className="space-y-4">
          <Card>
            <h2 className="h3">Members</h2>
            <ul className="mt-3 space-y-2.5">
              {members.map((member) => (
                <li key={member.handle} className="flex items-center gap-2.5">
                  <Avatar name={member.name} hue={member.avatar_hue} size={30} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/u/${member.handle}`} className="block truncate text-[12.5px] font-medium text-white hover:text-violet-200">
                      {member.name}
                    </Link>
                    <p className="truncate text-[11px] text-mist-500">{member.headline}</p>
                  </div>
                  {member.role !== "member" ? <Badge tone="violet">{member.role}</Badge> : null}
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <h2 className="h3">Community norms</h2>
            <ul className="mt-2 space-y-2 text-[12px] leading-relaxed text-mist-400">
              <li>· Name what you tried before asking for help.</li>
              <li>· Insights need a source. Questions need context.</li>
              <li>· Critique the work, never the person.</li>
              <li>· Report harassment — moderators review every report.</li>
            </ul>
          </Card>
        </aside>
      </div>
    </div>
  );
}
