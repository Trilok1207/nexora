import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { all, get } from "@/lib/db";
import { loadFeed } from "@/lib/feed";
import { connectAction, respondConnectionAction } from "@/lib/actions/network";
import { toggleFollowAction } from "@/lib/actions/social";
import { StartConversationForm, ReportForm } from "@/components/forms";
import { PostCard } from "@/components/post-card";
import { Avatar, Badge, ButtonLink, Card } from "@/components/ui";
import { Icon } from "@/components/icons";
import { formatDate, timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const viewer = await getCurrentUser();

  const person = await get<{
    id: string;
    name: string;
    handle: string;
    role: string;
    plan: string;
    email_verified_at: string | null;
    headline: string;
    bio: string;
    location: string;
    website: string;
    avatar_hue: number;
    visibility: string;
    open_to: string;
    created_at: string;
  }>(
    `SELECT id, name, handle, role, plan, email_verified_at, headline, bio, location, website,
            avatar_hue, visibility, open_to, created_at
       FROM users WHERE handle = ?`,
    handle,
  );
  if (!person) notFound();

  const isSelf = viewer?.id === person.id;
  const connection = viewer
    ? await get<{ id: string; status: string; requester_id: string }>(
        `SELECT id, status, requester_id FROM connections
          WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)`,
        viewer.id,
        person.id,
        person.id,
        viewer.id,
      )
    : null;
  const isConnected = connection?.status === "accepted";
  const isFollowing = viewer
    ? Boolean(await get<{ follower_id: string }>("SELECT follower_id FROM follows WHERE follower_id = ? AND following_id = ?", viewer.id, person.id))
    : false;

  if (person.visibility === "private" && !isSelf && !isConnected) {
    return (
      <div className="mx-auto max-w-lg px-5 py-24 text-center">
        <Avatar name={person.name} hue={person.avatar_hue} size={64} className="mx-auto" />
        <h1 className="mt-4 text-xl font-semibold text-white">{person.name}</h1>
        <p className="mt-2 text-[13.5px] text-mist-400">
          This member keeps their profile private. Their identity is only visible to accepted connections.
        </p>
        <ButtonLink href="/app/discover" className="mt-6" size="md" variant="secondary">
          Back to discovery
        </ButtonLink>
      </div>
    );
  }

  const skills = await all<{
    name: string;
    category: string;
    level: number;
    evidence_url: string;
    evidence_note: string;
    verified_at: string | null;
  }>(
    `SELECT s.name, s.category, us.level, us.evidence_url, us.evidence_note, us.verified_at
       FROM user_skills us JOIN skills s ON s.id = us.skill_id
      WHERE us.user_id = ? ORDER BY us.level DESC, s.name`,
    person.id,
  );

  const experiences = await all<{
    id: string;
    title: string;
    organization: string;
    start_date: string;
    end_date: string;
    description: string;
  }>("SELECT * FROM experiences WHERE user_id = ? ORDER BY start_date DESC", person.id);

  const educations = await all<{
    id: string;
    school: string;
    degree: string;
    field: string;
    start_year: string;
    end_year: string;
  }>("SELECT * FROM educations WHERE user_id = ? ORDER BY end_year DESC", person.id);

  const projects = await all<{
    id: string;
    slug: string;
    name: string;
    summary: string;
    stage: string;
    status: string;
    member_count: number;
  }>(
    `SELECT p.id, p.slug, p.name, p.summary, p.stage, p.status,
            (SELECT COUNT(*) FROM project_members pm2 WHERE pm2.project_id = p.id AND pm2.status = 'accepted') AS member_count
       FROM projects p
       LEFT JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ? AND pm.status = 'accepted'
      WHERE (p.owner_id = ? OR pm.user_id = ?)
        AND (p.visibility = 'public' OR ? = 1)
      ORDER BY p.updated_at DESC LIMIT 6`,
    person.id,
    person.id,
    person.id,
    isSelf ? 1 : 0,
  );

  const organisations = await all<{ name: string; slug: string; role: string; industry: string }>(
    `SELECT o.name, o.slug, om.role, o.industry
       FROM organization_members om JOIN organizations o ON o.id = om.organization_id
      WHERE om.user_id = ?`,
    person.id,
  );

  const counts = {
    connections: Number(
      (
        await get<{ n: number }>(
          "SELECT COUNT(*) AS n FROM connections WHERE status = 'accepted' AND (requester_id = ? OR addressee_id = ?)",
          person.id,
          person.id,
        )
      )?.n ?? 0,
    ),
    followers: Number(
      (await get<{ n: number }>("SELECT COUNT(*) AS n FROM follows WHERE following_id = ?", person.id))?.n ?? 0,
    ),
    evidence: skills.filter((skill) => skill.evidence_url).length,
  };

  const feed = await loadFeed({ viewerId: viewer?.id ?? "", authorId: person.id, pageSize: 4 });
  const pendingForViewer = connection?.status === "pending" && connection.requester_id === person.id;

  return (
    <div className="min-h-[100dvh]">
      <header className="border-b border-white/[0.06] bg-ink-950/70 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-[1080px] items-center gap-3 px-4 md:px-8">
          <Link href={viewer ? "/app" : "/"} className="flex items-center gap-2 text-[12px] text-mist-400 hover:text-white">
            <Icon name="arrowRight" size={14} className="rotate-180" />
            {viewer ? "Workspace" : "Home"}
          </Link>
          <span className="ml-auto text-[11px] text-mist-500">NEXORA profile</span>
        </div>
      </header>
      <div className="mx-auto max-w-[1080px] px-4 pb-20 pt-6 md:px-8">
        <nav className="mb-4 flex items-center gap-2 text-[12px] text-mist-500">
          <span>@{person.handle}</span>
        </nav>

        <header className="panel overflow-hidden">
          <div
            className="h-24 w-full"
            style={{
              background: `radial-gradient(600px 160px at 20% 0%, hsl(${person.avatar_hue} 70% 40% / 0.45), transparent 70%), linear-gradient(120deg, rgba(124,92,255,0.18), rgba(47,140,255,0.12))`,
            }}
          />
          <div className="px-5 pb-5">
            <div className="-mt-9 flex flex-wrap items-end justify-between gap-4">
              <Avatar name={person.name} hue={person.avatar_hue} size={78} className="ring-4 ring-ink-900" />
              <div className="flex flex-wrap items-center gap-2">
                {isSelf ? (
                  <ButtonLink href="/app/settings" size="sm" variant="secondary">
                    Edit profile
                  </ButtonLink>
                ) : viewer ? (
                  <>
                    {isConnected ? (
                      <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 text-[12px] text-emerald-300">
                        <Icon name="check" size={13} /> Connected
                      </span>
                    ) : pendingForViewer ? (
                      <form action={respondConnectionAction} className="flex gap-2">
                        <input type="hidden" name="connectionId" value={connection!.id} />
                        <input type="hidden" name="decision" value="accepted" />
                        <button
                          type="submit"
                          className="h-8 rounded-lg bg-gradient-to-r from-violet-600 to-electric-500 px-3 text-[12px] font-medium text-white"
                        >
                          Accept request
                        </button>
                      </form>
                    ) : connection?.status === "pending" ? (
                      <span className="inline-flex h-8 items-center rounded-lg border border-white/10 px-3 text-[12px] text-mist-400">
                        Request pending
                      </span>
                    ) : (
                      <form action={connectAction}>
                        <input type="hidden" name="targetId" value={person.id} />
                        <button
                          type="submit"
                          className="h-8 rounded-lg bg-gradient-to-r from-violet-600 to-electric-500 px-3 text-[12px] font-medium text-white"
                        >
                          Connect
                        </button>
                      </form>
                    )}
                    <form action={toggleFollowAction}>
                      <input type="hidden" name="targetId" value={person.id} />
                      <button
                        type="submit"
                        className="h-8 rounded-lg border border-white/10 px-3 text-[12px] text-mist-300 hover:bg-white/[0.06]"
                      >
                        {isFollowing ? "Following" : "Follow"}
                      </button>
                    </form>
                  </>
                ) : (
                  <ButtonLink href="/register" size="sm">
                    Join to connect
                  </ButtonLink>
                )}
              </div>
            </div>

            <div className="mt-3">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">{person.name}</h1>
                {person.email_verified_at ? <Badge tone="green">Verified email</Badge> : null}
                {person.visibility !== "public" ? <Badge tone="amber">{person.visibility}</Badge> : null}
              </div>
              <p className="mt-1 text-[13.5px] text-mist-300">{person.headline}</p>
              <div className="mt-2 flex flex-wrap items-center gap-4 text-[11.5px] text-mist-500">
                {person.location ? (
                  <span className="inline-flex items-center gap-1">
                    <Icon name="globe" size={11} /> {person.location}
                  </span>
                ) : null}
                {person.website ? (
                  <a
                    href={person.website}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex items-center gap-1 text-electric-400 hover:text-electric-300"
                  >
                    <Icon name="link" size={11} /> {person.website.replace(/^https?:\/\//, "")}
                  </a>
                ) : null}
                <span className="inline-flex items-center gap-1">
                  <Icon name="calendar" size={11} /> joined {formatDate(person.created_at)}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-4 text-[12px] text-mist-400">
                <span>
                  <strong className="text-white">{counts.connections}</strong> connections
                </span>
                <span>
                  <strong className="text-white">{counts.followers}</strong> followers
                </span>
                <span>
                  <strong className="text-white">{counts.evidence}</strong> evidence links
                </span>
              </div>
            </div>
          </div>
        </header>

        <div className="mt-5 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          <div className="space-y-5">
            {person.bio ? (
              <Card>
                <h2 className="h3">About</h2>
                <p className="mt-2 whitespace-pre-wrap text-[13.5px] leading-relaxed text-mist-300">{person.bio}</p>
                {person.open_to ? (
                  <p className="mt-3 rounded-lg border border-violet-500/20 bg-violet-500/[0.06] px-3 py-2 text-[12.5px] text-violet-100">
                    <span className="text-violet-300">Open to:</span> {person.open_to}
                  </p>
                ) : null}
              </Card>
            ) : null}

            <section>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="h3">Recent posts</h2>
                {viewer ? (
                  <Link href="/app/feed" className="text-[11.5px] text-violet-300 hover:text-violet-200">
                    Feed →
                  </Link>
                ) : null}
              </div>
              {feed.posts.length === 0 ? (
                <Card className="text-[13px] text-mist-400">No posts yet.</Card>
              ) : (
                <div className="space-y-3">
                  {feed.posts.map((post) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      comments={feed.comments[post.id]}
                      viewerId={viewer?.id ?? ""}
                      path={`/u/${person.handle}`}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>

          <aside className="space-y-4">
            <Card>
              <div className="flex items-center justify-between">
                <h2 className="h3">Skills</h2>
                <span className="text-[10px] uppercase tracking-[0.12em] text-mist-500">evidence-linked</span>
              </div>
              {skills.length === 0 ? (
                <p className="mt-2 text-[12.5px] text-mist-500">No skills recorded.</p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {skills.map((skill) => (
                    <li key={skill.name}>
                      <div className="flex items-center gap-2">
                        <span className="text-[12.5px] text-mist-200">{skill.name}</span>
                        <span className="ml-auto flex items-center gap-0.5" aria-label={`Level ${skill.level} of 5`}>
                          {[1, 2, 3, 4, 5].map((step) => (
                            <span
                              key={step}
                              className={`h-1 w-3 rounded-full ${step <= skill.level ? "bg-violet-400" : "bg-white/10"}`}
                            />
                          ))}
                        </span>
                        {skill.verified_at ? (
                          <Icon name="check" size={12} className="text-emerald-400" />
                        ) : null}
                      </div>
                      {skill.evidence_note ? (
                        <p className="mt-0.5 text-[11px] leading-snug text-mist-500">{skill.evidence_note}</p>
                      ) : null}
                      {skill.evidence_url ? (
                        <a
                          href={skill.evidence_url}
                          target="_blank"
                          rel="noopener noreferrer nofollow"
                          className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-electric-400 hover:text-electric-300"
                        >
                          <Icon name="link" size={10} />
                          evidence
                        </a>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            {experiences.length > 0 ? (
              <Card>
                <h2 className="h3">Experience</h2>
                <ul className="mt-3 space-y-3">
                  {experiences.map((experience) => (
                    <li key={experience.id}>
                      <p className="text-[12.5px] font-medium text-mist-100">{experience.title}</p>
                      <p className="text-[11.5px] text-mist-500">
                        {experience.organization} · {experience.start_date} – {experience.end_date || "Present"}
                      </p>
                      {experience.description ? (
                        <p className="mt-1 text-[11.5px] leading-relaxed text-mist-400">{experience.description}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </Card>
            ) : null}

            {projects.length > 0 ? (
              <Card>
                <h2 className="h3">Projects</h2>
                <ul className="mt-3 space-y-3">
                  {projects.map((project) => (
                    <li key={project.id}>
                      <Link
                        href={`/app/projects/${project.slug}`}
                        className="text-[12.5px] font-medium text-mist-100 hover:text-violet-200"
                      >
                        {project.name}
                      </Link>
                      <p className="text-[11px] text-mist-500">
                        {project.member_count} members · {project.stage} · {project.status}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[11.5px] text-mist-400">{project.summary}</p>
                    </li>
                  ))}
                </ul>
              </Card>
            ) : null}

            {educations.length > 0 ? (
              <Card>
                <h2 className="h3">Education</h2>
                <ul className="mt-3 space-y-2">
                  {educations.map((education) => (
                    <li key={education.id}>
                      <p className="text-[12.5px] text-mist-100">{education.school}</p>
                      <p className="text-[11px] text-mist-500">
                        {[education.degree, education.field].filter(Boolean).join(", ")} ·{" "}
                        {education.start_year}–{education.end_year}
                      </p>
                    </li>
                  ))}
                </ul>
              </Card>
            ) : null}

            {organisations.length > 0 ? (
              <Card>
                <h2 className="h3">Organisations</h2>
                <ul className="mt-3 space-y-2">
                  {organisations.map((organisation) => (
                    <li key={organisation.slug} className="flex items-center gap-2">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white/[0.05] text-mist-400">
                        <Icon name="building" size={13} />
                      </span>
                      <div className="min-w-0">
                        <Link href={`/org/${organisation.slug}`} className="block truncate text-[12.5px] text-mist-200 hover:text-white">
                          {organisation.name}
                        </Link>
                        <p className="text-[10.5px] text-mist-500">{organisation.role}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            ) : null}

            {viewer && !isSelf ? (
              <Card>
                <h2 className="h3">Send a message</h2>
                <p className="mt-1 text-[11.5px] text-mist-500">
                  Be specific. Reference their work, not their headline.
                </p>
                <div className="mt-3">
                  <StartConversationForm handle={person.handle} name={person.name} />
                </div>
                <div className="mt-3 border-t border-white/[0.06] pt-2">
                  <ReportForm targetType="user" targetId={person.id} />
                </div>
              </Card>
            ) : null}
          </aside>
        </div>
      </div>
    </div>
  );
}
