import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { all, get } from "@/lib/db";
import { loadFeed } from "@/lib/feed";
import { PostComposer } from "@/components/forms";
import { PostCard } from "@/components/post-card";
import { Badge, Card, EmptyState, Stat } from "@/components/ui";
import { Icon } from "@/components/icons";
import { skillNames } from "@/lib/skills";

export const metadata = { title: "Knowledge hub" };

export default async function KnowledgePage() {
  const user = await requireUser("/app/knowledge");
  const feed = await loadFeed({ viewerId: user.id, view: "knowledge", pageSize: 8 });

  const communities = await all<{ id: string; name: string; slug: string }>(
    `SELECT c.id, c.name, c.slug FROM community_members cm JOIN communities c ON c.id = cm.community_id
      WHERE cm.user_id = ? ORDER BY c.name`,
    user.id,
  );

  const counts = await get<{ insights: number; questions: number; sources: number; contributors: number }>(
    `SELECT
      (SELECT COUNT(*) FROM posts WHERE kind = 'insight') AS insights,
      (SELECT COUNT(*) FROM posts WHERE kind = 'question') AS questions,
      (SELECT COUNT(*) FROM post_sources) AS sources,
      (SELECT COUNT(DISTINCT author_id) FROM posts WHERE kind IN ('insight','question')) AS contributors`,
  );

  const topSkills = await all<{ slug: string; n: number }>(
    `SELECT s.slug, COUNT(us.user_id) AS n FROM skills s JOIN user_skills us ON us.skill_id = s.id
      GROUP BY s.id ORDER BY n DESC LIMIT 10`,
  );
  const topSkillNames = await skillNames(topSkills.map((skill) => skill.slug));

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">Knowledge hub</h1>
        <p className="mt-1 max-w-2xl text-[13.5px] text-mist-400">
          Collective intelligence with a chain of custody: every insight carries its sources, every question
          carries its context.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Insights" value={counts?.insights ?? 0} hint="Source-backed" />
        <Stat label="Open questions" value={counts?.questions ?? 0} hint="Context included" />
        <Stat label="Sources attached" value={counts?.sources ?? 0} hint="Verifiable links" />
        <Stat label="Contributors" value={counts?.contributors ?? 0} hint="Across the network" />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-3">
          <PostComposer
            communities={communities}
            defaultKind="insight"
            compact
          />
          {feed.posts.length === 0 ? (
            <EmptyState
              icon="book"
              title="No knowledge published yet"
              description="Publish an insight with at least one source, or ask a structured question with what you have already tried."
            />
          ) : (
            feed.posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                comments={feed.comments[post.id]}
                viewerId={user.id}
                path="/app/knowledge"
              />
            ))
          )}
        </div>

        <aside className="space-y-4">
          <Card>
            <h2 className="h3">The standard</h2>
            <ul className="mt-2 space-y-2.5 text-[12.5px] leading-relaxed text-mist-400">
              <li className="flex gap-2">
                <Icon name="check" size={13} className="mt-0.5 shrink-0 text-emerald-400" />
                An insight needs a claim, the evidence, and the limits of that evidence.
              </li>
              <li className="flex gap-2">
                <Icon name="check" size={13} className="mt-0.5 shrink-0 text-emerald-400" />
                No fabricated citations. If a source is internal, say so.
              </li>
              <li className="flex gap-2">
                <Icon name="check" size={13} className="mt-0.5 shrink-0 text-emerald-400" />
                Questions should state what was tried and what changed.
              </li>
            </ul>
          </Card>

          <Card>
            <h2 className="h3">Research summaries</h2>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-mist-400">
              The Research Agent structures briefs and refuses to invent sources. It is available when a model
              provider is configured.
            </p>
            <Link href="/app/assistant" className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-medium text-violet-300 hover:text-violet-200">
              <Icon name="sparkles" size={13} />
              Open the assistant
            </Link>
          </Card>

          <Card>
            <h2 className="h3">Skills most evidenced</h2>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {topSkillNames.map((name) => (
                <li key={name}>
                  <Badge tone="neutral">{name}</Badge>
                </li>
              ))}
            </ul>
          </Card>
        </aside>
      </div>
    </div>
  );
}
