import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { all } from "@/lib/db";
import { toggleCommunityMembershipAction } from "@/lib/actions/work";
import { Badge, ButtonLink, EmptyState } from "@/components/ui";
import { Icon } from "@/components/icons";

export const metadata = { title: "Communities" };

export default async function CommunitiesPage() {
  const user = await requireUser("/app/communities");

  const communities = await all<{
    id: string;
    slug: string;
    name: string;
    tagline: string;
    description: string;
    visibility: string;
    member_count: number;
    post_count: number;
    joined: number;
    role: string | null;
  }>(
    `SELECT c.id, c.slug, c.name, c.tagline, c.description, c.visibility,
            (SELECT COUNT(*) FROM community_members cm WHERE cm.community_id = c.id) AS member_count,
            (SELECT COUNT(*) FROM posts p WHERE p.community_id = c.id) AS post_count,
            EXISTS (SELECT 1 FROM community_members cm WHERE cm.community_id = c.id AND cm.user_id = ?) AS joined,
            (SELECT cm.role FROM community_members cm WHERE cm.community_id = c.id AND cm.user_id = ?) AS role
       FROM communities c
      WHERE c.visibility = 'public'
         OR EXISTS (SELECT 1 FROM community_members cm WHERE cm.community_id = c.id AND cm.user_id = ?)
      ORDER BY member_count DESC`,
    user.id,
    user.id,
    user.id,
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">Communities</h1>
          <p className="mt-1 text-[13.5px] text-mist-400">
            Professional context where questions are structured and answers keep their sources.
          </p>
        </div>
        <ButtonLink href="/app/communities/new" size="sm">
          <Icon name="plus" size={14} />
          Create community
        </ButtonLink>
      </header>

      {communities.length === 0 ? (
        <EmptyState icon="users" title="No communities yet" description="Create the first one and invite the people who care about the same problems." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {communities.map((community) => (
            <article key={community.id} className="panel panel-hover flex flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Link href={`/app/communities/${community.slug}`} className="text-[15px] font-semibold text-white hover:text-violet-200">
                    {community.name}
                  </Link>
                  <p className="mt-1 text-[12.5px] text-mist-400">{community.tagline}</p>
                </div>
                {community.visibility === "private" ? <Badge tone="amber">Private</Badge> : null}
              </div>
              <p className="mt-2.5 line-clamp-2 text-[12.5px] leading-relaxed text-mist-400">
                {community.description}
              </p>
              <div className="mt-auto flex items-center gap-3 pt-4 text-[11.5px] text-mist-500">
                <span className="inline-flex items-center gap-1">
                  <Icon name="users" size={12} /> {community.member_count}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Icon name="book" size={12} /> {community.post_count} posts
                </span>
                <div className="ml-auto">
                  {community.role === "owner" ? (
                    <Badge tone="violet">Owner</Badge>
                  ) : community.joined ? (
                    <form action={toggleCommunityMembershipAction}>
                      <input type="hidden" name="communityId" value={community.id} />
                      <button
                        type="submit"
                        className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-mist-300 hover:bg-white/[0.06]"
                      >
                        Leave
                      </button>
                    </form>
                  ) : (
                    <form action={toggleCommunityMembershipAction}>
                      <input type="hidden" name="communityId" value={community.id} />
                      <button
                        type="submit"
                        className="rounded-lg border border-violet-500/40 bg-violet-500/10 px-2.5 py-1 text-[11px] font-medium text-violet-200 hover:bg-violet-500/20"
                      >
                        Join
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
