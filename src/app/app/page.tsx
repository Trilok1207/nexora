import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { all, get, scalar } from "@/lib/db";
import { planFor } from "@/lib/plans";
import { recommendOpportunities, recommendPeople } from "@/lib/intelligence";
import { aiUsage } from "@/lib/ai/runtime";
import { Avatar, Badge, ButtonLink, Card, Progress, SectionHeading, Stat } from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";
import { PeopleCard, type PersonCardData } from "@/components/people-card";
import { timeAgo } from "@/lib/utils";
import { respondConnectionAction } from "@/lib/actions/network";

export const metadata = { title: "Dashboard" };

const QUICK_ACTIONS: { href: string; label: string; description: string; icon: IconName }[] = [
  { href: "/app/opportunities", label: "Find opportunities", description: "Matched to evidenced skills", icon: "briefcase" },
  { href: "/app/projects", label: "Start a project", description: "Turn intent into milestones", icon: "layers" },
  { href: "/app/knowledge", label: "Share knowledge", description: "Publish an insight with sources", icon: "book" },
  { href: "/app/assistant", label: "Ask an agent", description: "Career, research, matching", icon: "sparkles" },
];

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ welcome?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const plan = planFor(user.plan);
  const usage = await aiUsage(user.id);

  const counts = await get<{
    connections: number;
    posts: number;
    applications: number;
    skills: number;
    experiences: number;
    projects: number;
    evidence: number;
  }>(
    `SELECT
       (SELECT COUNT(*) FROM connections WHERE status = 'accepted' AND (requester_id = ? OR addressee_id = ?)) AS connections,
       (SELECT COUNT(*) FROM posts WHERE author_id = ?) AS posts,
       (SELECT COUNT(*) FROM applications WHERE user_id = ?) AS applications,
       (SELECT COUNT(*) FROM user_skills WHERE user_id = ?) AS skills,
       (SELECT COUNT(*) FROM experiences WHERE user_id = ?) AS experiences,
       (SELECT COUNT(*) FROM projects p LEFT JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ?
         WHERE p.owner_id = ? OR pm.user_id = ?) AS projects,
       (SELECT COUNT(*) FROM user_skills WHERE user_id = ? AND evidence_url <> '') AS evidence`,
    user.id,
    user.id,
    user.id,
    user.id,
    user.id,
    user.id,
    user.id,
    user.id,
    user.id,
    user.id,
  ) ?? {
    connections: 0,
    posts: 0,
    applications: 0,
    skills: 0,
    experiences: 0,
    projects: 0,
    evidence: 0,
  };

  const profileSignals = [
    Boolean(user.headline.trim()),
    Boolean(user.bio.trim()),
    Boolean(user.location.trim()),
    counts.skills >= 3,
    counts.evidence > 0,
    counts.experiences > 0,
    counts.projects > 0,
    Boolean(user.email_verified_at),
    Boolean(user.open_to.trim()),
  ];
  const completion = Math.round((profileSignals.filter(Boolean).length / profileSignals.length) * 100);

  const people = await recommendPeople(user.id, 3);
  const opportunities = await recommendOpportunities(user.id, 3);

  const pendingRequests = await all<{
    id: string;
    name: string;
    handle: string;
    headline: string;
    avatar_hue: number;
  }>(
    `SELECT c.id, u.name, u.handle, u.headline, u.avatar_hue
       FROM connections c JOIN users u ON u.id = c.requester_id
      WHERE c.addressee_id = ? AND c.status = 'pending'
      ORDER BY c.created_at DESC LIMIT 4`,
    user.id,
  );

  const notifications = await all<{ id: string; body: string; href: string; created_at: string }>(
    "SELECT id, body, href, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 4",
    user.id,
  );

  const applications = await all<{
    id: string;
    status: string;
    title: string;
    type: string;
    created_at: string;
  }>(
    `SELECT a.id, a.status, o.title, o.type, a.created_at
       FROM applications a JOIN opportunities o ON o.id = a.opportunity_id
      WHERE a.user_id = ? ORDER BY a.created_at DESC LIMIT 4`,
    user.id,
  );

  const connectionsThisMonth = Number(
    await scalar<number>(
      `SELECT COUNT(*) FROM connections WHERE status = 'accepted' AND (requester_id = ? OR addressee_id = ?)
        AND created_at >= ?`,
      user.id,
      user.id,
      new Date(Date.now() - 30 * 86_400_000).toISOString(),
    ) ?? 0,
  );

  return (
    <div className="space-y-7">
      {params.welcome ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-violet-500/25 bg-violet-500/[0.07] px-4 py-3 text-[13px] text-violet-100">
          <Icon name="sparkles" size={16} />
          <p className="flex-1">
            Welcome to NEXORA. Your strongest next step is adding evidence to two skills — matching quality
            depends on it.
          </p>
          <Link href="/app/settings" className="text-[12px] font-medium text-violet-200 underline-offset-4 hover:underline">
            Add evidence →
          </Link>
        </div>
      ) : null}

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-violet-300">
            {plan.name} workspace
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-[-0.02em] text-white md:text-3xl">
            Welcome back, {user.name.split(" ")[0]}
          </h1>
          <p className="mt-1 text-[13.5px] text-mist-400">
            Here is what your capability graph is pointing at today.
          </p>
        </div>
        <div className="flex gap-2">
          <ButtonLink href="/app/feed" variant="secondary" size="sm">
            Open feed
          </ButtonLink>
          <ButtonLink href="/app/assistant" size="sm">
            <Icon name="sparkles" size={14} />
            Ask NEXORA
          </ButtonLink>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Connections" value={counts.connections} hint={`${connectionsThisMonth} new this month`} />
        <Stat label="Applications" value={counts.applications} hint="Tracked with status" />
        <Stat label="Evidence links" value={counts.evidence} hint={`${counts.skills} skills recorded`} />
        <Stat label="Agent runs today" value={`${usage.today}/${usage.limit}`} hint="Plan quota" />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.55fr_1fr]">
        <div className="space-y-5">
          <section>
            <SectionHeading
              title="People for you"
              subtitle="Ranked from your graph — each match explains itself."
              action={<Link href="/app/discover" className="text-[12px] text-violet-300 hover:text-violet-200">See all →</Link>}
            />
            <div className="grid gap-3">
              {people.length === 0 ? (
                <Card className="text-sm text-mist-400">
                  No matches yet. Add skills with evidence to activate discovery.
                </Card>
              ) : (
                people.map((person) => (
                  <PeopleCard
                    key={person.id}
                    isSelf={false}
                    person={{
                      id: person.id,
                      name: person.name,
                      handle: person.handle,
                      headline: person.headline,
                      location: person.location,
                      avatar_hue: person.avatar_hue,
                      skills: person.skills.map((skill) => skill.slug),
                      score: person.score,
                      reasons: person.reasons,
                    }}
                  />
                ))
              )}
            </div>
          </section>

          <section>
            <SectionHeading
              title="Opportunities matched to evidence"
              subtitle="Gaps are shown, not hidden."
              action={<Link href="/app/opportunities" className="text-[12px] text-violet-300 hover:text-violet-200">See all →</Link>}
            />
            <div className="panel divide-y divide-white/[0.05]">
              {opportunities.length === 0 ? (
                <p className="p-5 text-sm text-mist-400">
                  No open opportunities match your skills yet. Publish one from your organisation or broaden
                  your skill evidence.
                </p>
              ) : (
                opportunities.map((opportunity) => (
                  <Link
                    key={opportunity.id}
                    href={`/app/opportunities/${opportunity.id}`}
                    className="flex items-start gap-3 p-4 transition hover:bg-white/[0.03]"
                  >
                    <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-electric-500/10 text-electric-400 ring-1 ring-electric-500/20">
                      <Icon name="briefcase" size={16} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-medium text-white">{opportunity.title}</p>
                      <p className="mt-0.5 text-[12px] text-mist-400">
                        {opportunity.organization ?? "Independent"} · {opportunity.location || "Location flexible"}
                      </p>
                      <p className="mt-1 text-[11.5px] text-mist-500">{opportunity.reasons[0]}</p>
                    </div>
                    <Badge tone="violet">{opportunity.score}%</Badge>
                  </Link>
                ))
              )}
            </div>
          </section>

          <section>
            <SectionHeading title="Your pipeline" subtitle="Applications and their current state." />
            <div className="panel overflow-hidden">
              {applications.length === 0 ? (
                <p className="p-5 text-sm text-mist-400">
                  No applications yet.{" "}
                  <Link href="/app/opportunities" className="link">
                    Browse matched opportunities
                  </Link>
                  .
                </p>
              ) : (
                <ul className="divide-y divide-white/[0.05]">
                  {applications.map((application) => (
                    <li key={application.id} className="flex items-center gap-3 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] text-mist-100">{application.title}</p>
                        <p className="text-[11px] text-mist-500">
                          {application.type} · applied {timeAgo(application.created_at)}
                        </p>
                      </div>
                      <StatusPill status={application.status} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>

        <aside className="space-y-5">
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="h3">Profile strength</h2>
              <Badge tone={completion >= 70 ? "green" : completion >= 40 ? "amber" : "rose"}>{completion}%</Badge>
            </div>
            <div className="mt-3">
              <Progress value={completion} />
            </div>
            <ul className="mt-4 space-y-2 text-[12.5px]">
              {[
                ["Evidence on a skill", counts.evidence > 0, "/app/settings"],
                ["Three or more skills", counts.skills >= 3, "/app/settings"],
                ["Work experience", counts.experiences > 0, "/app/settings"],
                ["A project you own", counts.projects > 0, "/app/projects"],
                ["Email verified", Boolean(user.email_verified_at), "/app/settings"],
              ].map(([label, done, href]) => (
                <li key={String(label)} className="flex items-center gap-2">
                  <span
                    className={`inline-flex h-4 w-4 items-center justify-center rounded-full ${
                      done ? "bg-emerald-500/15 text-emerald-300" : "bg-white/[0.06] text-mist-500"
                    }`}
                  >
                    <Icon name={done ? "check" : "plus"} size={10} />
                  </span>
                  <Link href={href as string} className={done ? "text-mist-400" : "text-mist-200 hover:text-white"}>
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </Card>

          {pendingRequests.length > 0 ? (
            <Card>
              <h2 className="h3">Connection requests</h2>
              <ul className="mt-3 space-y-3">
                {pendingRequests.map((request) => (
                  <li key={request.id} className="flex items-center gap-2.5">
                    <Avatar name={request.name} hue={request.avatar_hue} size={32} />
                    <div className="min-w-0 flex-1">
                      <Link href={`/u/${request.handle}`} className="truncate text-[12.5px] font-medium text-white hover:text-violet-200">
                        {request.name}
                      </Link>
                      <p className="truncate text-[11px] text-mist-500">{request.headline}</p>
                    </div>
                    <form action={respondConnectionAction}>
                      <input type="hidden" name="connectionId" value={request.id} />
                      <input type="hidden" name="decision" value="accepted" />
                      <button
                        type="submit"
                        className="rounded-lg bg-violet-500/15 px-2 py-1 text-[11px] font-medium text-violet-200 hover:bg-violet-500/25"
                      >
                        Accept
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          <Card>
            <div className="flex items-center justify-between">
              <h2 className="h3">Recent activity</h2>
              <Link href="/app/notifications" className="text-[11px] text-violet-300 hover:text-violet-200">
                All
              </Link>
            </div>
            <ul className="mt-3 space-y-2.5">
              {notifications.length === 0 ? (
                <li className="text-[12.5px] text-mist-500">Nothing yet. Your notifications will appear here.</li>
              ) : (
                notifications.map((notification) => (
                  <li key={notification.id} className="text-[12px] leading-snug text-mist-300">
                    <Link href={notification.href || "/app/notifications"} className="hover:text-white">
                      {notification.body}
                    </Link>
                    <span className="ml-1 text-[10px] text-mist-500">· {timeAgo(notification.created_at)}</span>
                  </li>
                ))
              )}
            </ul>
          </Card>

          <Card className="border-violet-500/20 bg-gradient-to-br from-violet-600/10 to-electric-500/[0.05]">
            <div className="flex items-center gap-2">
              <Icon name="sparkles" size={16} className="text-violet-300" />
              <h2 className="h3">Intelligence quota</h2>
            </div>
            <p className="mt-1.5 text-[12.5px] text-mist-400">
              {usage.today} of {usage.limit} agent messages used today on {plan.name}.
            </p>
            <div className="mt-3">
              <Progress value={(usage.today / Math.max(1, usage.limit)) * 100} />
            </div>
            <Link href="/app/billing" className="mt-3 inline-block text-[12px] font-medium text-violet-200 hover:text-white">
              {plan.id === "free" ? "Compare plans →" : "Manage plan →"}
            </Link>
          </Card>
        </aside>
      </div>

      <section>
        <SectionHeading title="Quick actions" subtitle="The core loop: discover, build, find, form, create, share." />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {QUICK_ACTIONS.map((action) => (
            <Link key={action.href} href={action.href} className="panel panel-hover p-4">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-violet-500/10 text-violet-300 ring-1 ring-violet-500/20">
                <Icon name={action.icon} size={16} />
              </span>
              <p className="mt-3 text-[13px] font-medium text-white">{action.label}</p>
              <p className="mt-0.5 text-[11.5px] text-mist-500">{action.description}</p>
            </Link>
          ))}
        </div>
      </section>

      <p className="text-[11px] text-mist-600">
        No universal ranking score is ever applied to people — matches explain the specific skills and
        context behind them.
      </p>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const tones: Record<string, "violet" | "blue" | "green" | "amber" | "rose" | "neutral"> = {
    submitted: "blue",
    reviewing: "violet",
    shortlisted: "amber",
    accepted: "green",
    rejected: "rose",
    withdrawn: "neutral",
  };
  return <Badge tone={tones[status] ?? "neutral"}>{status}</Badge>;
}
