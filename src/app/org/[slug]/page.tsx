import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { all, get } from "@/lib/db";
import { Avatar, Badge, ButtonLink, Card, Stat } from "@/components/ui";
import { Icon, LogoMark } from "@/components/icons";
import { timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Organisation" };

export default async function OrganisationPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const viewer = await getCurrentUser();

  const organisation = await get<{
    id: string;
    slug: string;
    name: string;
    description: string;
    website: string;
    industry: string;
    size: string;
    verified_at: string | null;
    owner_id: string;
    created_at: string;
  }>("SELECT * FROM organizations WHERE slug = ?", slug);
  if (!organisation) notFound();

  const membership = viewer
    ? await get<{ role: string }>(
        "SELECT role FROM organization_members WHERE organization_id = ? AND user_id = ?",
        organisation.id,
        viewer.id,
      )
    : null;
  const canManage = Boolean(membership && ["owner", "admin", "recruiter"].includes(membership.role));

  const members = await all<{
    user_id: string;
    name: string;
    handle: string;
    headline: string;
    avatar_hue: number;
    role: string;
  }>(
    `SELECT u.id AS user_id, u.name, u.handle, u.headline, u.avatar_hue, om.role
       FROM organization_members om JOIN users u ON u.id = om.user_id
      WHERE om.organization_id = ? AND om.status = 'active'
      ORDER BY CASE om.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 WHEN 'recruiter' THEN 2 ELSE 3 END`,
    organisation.id,
  );

  const opportunities = await all<{
    id: string;
    title: string;
    type: string;
    location: string;
    remote: number;
    compensation: string;
    created_at: string;
  }>(
    `SELECT id, title, type, location, remote, compensation, created_at
       FROM opportunities WHERE organization_id = ? AND status = 'open'
      ORDER BY created_at DESC`,
    organisation.id,
  );

  const projects = await all<{ id: string; name: string; summary: string; stage: string; status: string }>(
    `SELECT id, name, summary, stage, status FROM projects WHERE organization_id = ?`,
    organisation.id,
  );

  const analytics = canManage
    ? await all<{ status: string; n: number }>(
        `SELECT a.status, COUNT(*) AS n
           FROM applications a JOIN opportunities o ON o.id = a.opportunity_id
          WHERE o.organization_id = ? GROUP BY a.status`,
        organisation.id,
      )
    : [];
  const totalApplications = analytics.reduce((total, row) => total + Number(row.n), 0);

  return (
    <div className="min-h-[100dvh]">
      <header className="border-b border-white/[0.06] bg-ink-950/70 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-3 px-5">
          <Link href="/" className="flex items-center gap-2.5">
            <LogoMark size={28} />
            <span className="text-[13px] font-semibold tracking-[0.18em] text-white">NEXORA</span>
          </Link>
          <nav className="ml-auto flex items-center gap-2">
            {viewer ? (
              <ButtonLink href="/app" size="sm" variant="secondary">
                Open workspace
              </ButtonLink>
            ) : (
              <>
                <Link href="/login" className="px-3 py-1.5 text-[12.5px] text-mist-300 hover:text-white">
                  Sign in
                </Link>
                <ButtonLink href="/register" size="sm">
                  Join
                </ButtonLink>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-10">
        <div className="panel p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <span className="inline-flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600/40 to-electric-500/30 text-white ring-1 ring-white/15">
                <Icon name="building" size={24} />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">{organisation.name}</h1>
                  {organisation.verified_at ? <Badge tone="green">Verified organisation</Badge> : null}
                </div>
                <p className="mt-1 text-[12.5px] text-mist-500">
                  {organisation.industry || "Industry not set"}
                  {organisation.size ? ` · ${organisation.size} people` : ""} · on NEXORA since{" "}
                  {new Date(organisation.created_at).getFullYear()}
                </p>
                {organisation.website ? (
                  <a
                    href={organisation.website}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="mt-1 inline-flex items-center gap-1 text-[12px] text-electric-400 hover:text-electric-300"
                  >
                    <Icon name="link" size={12} />
                    {organisation.website.replace(/^https?:\/\//, "")}
                  </a>
                ) : null}
              </div>
            </div>
            {canManage ? (
              <ButtonLink
                href={`/app/organisations/${organisation.slug}`}
                size="sm"
                variant="secondary"
              >
                Manage organisation
              </ButtonLink>
            ) : null}
          </div>

          <p className="mt-4 max-w-3xl text-[13.5px] leading-relaxed text-mist-300">{organisation.description}</p>

          <div className="mt-5 flex flex-wrap gap-6 border-t border-white/[0.06] pt-4 text-[12px] text-mist-400">
            <span>
              <strong className="text-white">{members.length}</strong> members
            </span>
            <span>
              <strong className="text-white">{opportunities.length}</strong> open opportunities
            </span>
            <span>
              <strong className="text-white">{projects.length}</strong> projects
            </span>
          </div>
        </div>

        <div className="mt-6 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          <section>
            <h2 className="h2 mb-3">Open opportunities</h2>
            {opportunities.length === 0 ? (
              <Card className="text-[13px] text-mist-400">No open opportunities right now.</Card>
            ) : (
              <div className="space-y-3">
                {opportunities.map((opportunity) => (
                  <Link
                    key={opportunity.id}
                    href={`/app/opportunities/${opportunity.id}`}
                    className="panel panel-hover block p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[14px] font-medium text-white">{opportunity.title}</p>
                      <Badge tone="blue">{opportunity.type}</Badge>
                    </div>
                    <p className="mt-1 text-[12px] text-mist-400">
                      {opportunity.location || "Location flexible"}
                      {opportunity.remote ? " · remote" : ""}
                      {opportunity.compensation ? ` · ${opportunity.compensation}` : ""}
                    </p>
                    <p className="mt-1 text-[11px] text-mist-500">posted {timeAgo(opportunity.created_at)}</p>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <aside className="space-y-4">
            <Card>
              <h2 className="h3">People</h2>
              <ul className="mt-3 space-y-2.5">
                {members.map((member) => (
                  <li key={member.user_id} className="flex items-center gap-2.5">
                    <Avatar name={member.name} hue={member.avatar_hue} size={30} />
                    <div className="min-w-0 flex-1">
                      <Link href={`/u/${member.handle}`} className="block truncate text-[12.5px] font-medium text-white hover:text-violet-200">
                        {member.name}
                      </Link>
                      <p className="truncate text-[11px] text-mist-500">{member.headline}</p>
                    </div>
                    <Badge tone={member.role === "owner" ? "violet" : "neutral"}>{member.role}</Badge>
                  </li>
                ))}
              </ul>
            </Card>

            {canManage ? (
              <Card>
                <div className="flex items-center justify-between">
                  <h2 className="h3">Application analytics</h2>
                  <Badge tone="violet">{totalApplications}</Badge>
                </div>
                {analytics.length === 0 ? (
                  <p className="mt-2 text-[12.5px] text-mist-400">No applications yet.</p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {analytics.map((row) => (
                      <li key={row.status} className="flex items-center justify-between text-[12px]">
                        <span className="text-mist-400">{row.status}</span>
                        <span className="font-medium tabular-nums text-mist-200">{row.n}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-3 text-[11px] leading-relaxed text-mist-500">
                  Organisation analytics are visible only to owners, admins and recruiters. Candidate data
                  never crosses tenants.
                </p>
              </Card>
            ) : null}

            <Card>
              <h2 className="h3">Hiring on evidence</h2>
              <p className="mt-1.5 text-[12px] leading-relaxed text-mist-400">
                Every applicant&apos;s required-skill coverage is computed from evidence they recorded
                themselves. No protected attributes are used in ranking.
              </p>
              <ButtonLink href={viewer ? "/app/opportunities" : "/register"} size="sm" variant="secondary" className="mt-3">
                {viewer ? "Browse opportunities" : "Join NEXORA"}
              </ButtonLink>
            </Card>
          </aside>
        </div>

        {canManage ? (
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <Stat label="Open roles" value={opportunities.length} />
            <Stat label="Applications" value={totalApplications} />
            <Stat label="Team size" value={members.length} />
          </div>
        ) : null}
      </main>
    </div>
  );
}
