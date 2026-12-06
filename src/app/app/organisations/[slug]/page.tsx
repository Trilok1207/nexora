import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { all, get } from "@/lib/db";
import { canManageOrganisation, canReviewApplications, orgRoleFor } from "@/lib/permissions";
import {
  organisationMembersFor,
  removeOrganisationMemberAction,
  setOpportunityStatusAction,
  setOrganisationMemberRoleAction,
} from "@/lib/actions/organisation";
import { OrganisationInviteForm, OrganisationSettingsForm } from "@/components/forms";
import { Avatar, Badge, ButtonLink, Card, SectionHeading, Stat } from "@/components/ui";
import { Icon } from "@/components/icons";
import { planFor } from "@/lib/plans";
import { timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Manage organisation" };

export default async function ManageOrganisationPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const user = await requireUser("/app/organisations");
  const { slug } = await params;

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
  }>("SELECT * FROM organizations WHERE slug = ?", slug);
  if (!organisation) notFound();

  const role = await orgRoleFor(organisation.id, user.id);
  if (!role) notFound();

  const canManage = canManageOrganisation(role);
  const canReview = canReviewApplications(role);
  const organisationPlan = planFor(user.plan);

  const members = await organisationMembersFor(organisation.id);
  const activeMembers = members.filter((member) => member.status === "active");

  const opportunities = await all<{
    id: string;
    title: string;
    status: string;
    created_at: string;
    applications: number;
  }>(
    `SELECT o.id, o.title, o.status, o.created_at, COUNT(a.id) AS applications
       FROM opportunities o
       LEFT JOIN applications a ON a.opportunity_id = o.id
      WHERE o.organization_id = ?
      GROUP BY o.id, o.title, o.status, o.created_at
      ORDER BY o.created_at DESC`,
    organisation.id,
  );

  const analytics = canReview
    ? await all<{ status: string; n: number }>(
        `SELECT a.status, COUNT(*) AS n
           FROM applications a JOIN opportunities o ON o.id = a.opportunity_id
          WHERE o.organization_id = ? GROUP BY a.status ORDER BY a.status`,
        organisation.id,
      )
    : [];
  const totalApplications = analytics.reduce((total, row) => total + Number(row.n), 0);
  const openRoles = opportunities.filter((opportunity) => opportunity.status === "open").length;

  return (
    <div className="space-y-6">
      <nav className="flex items-center gap-2 text-[12px] text-mist-500">
        <Link href="/app/organisations" className="hover:text-white">
          Organisations
        </Link>
        <span>/</span>
        <span className="truncate text-mist-400">{organisation.name}</span>
      </nav>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600/30 to-electric-500/20 text-white ring-1 ring-white/10">
            <Icon name="building" size={20} />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">
                {organisation.name}
              </h1>
              <Badge tone={role === "owner" ? "violet" : "neutral"}>{role}</Badge>
              {organisation.verified_at ? <Badge tone="green">Verified</Badge> : null}
            </div>
            <p className="mt-0.5 text-[12.5px] text-mist-500">
              {activeMembers.length} active members · {openRoles} open roles · {totalApplications}{" "}
              applications
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <ButtonLink href={`/org/${organisation.slug}`} size="sm" variant="secondary">
            Public page
          </ButtonLink>
          <ButtonLink href="/app/opportunities/new" size="sm">
            Publish role
          </ButtonLink>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Active members" value={activeMembers.length} />
        <Stat label="Open roles" value={openRoles} hint={`${opportunities.length} total`} />
        <Stat label="Applications" value={totalApplications} />
      </div>

      {canManage ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <SectionHeading
              title="Organisation profile"
              subtitle="Shown on the public organisation page and on every posting."
            />
            <OrganisationSettingsForm organisation={organisation} />
          </Card>

          <Card>
            <SectionHeading
              title="Invite a member"
              subtitle="Invitations are explicit: the person accepts before joining. Roles are enforced server-side."
            />
            <OrganisationInviteForm organizationId={organisation.id} />
          </Card>
        </div>
      ) : null}

      <Card>
        <SectionHeading
          title="Members"
          subtitle={
            canManage
              ? "Owners can promote admins. Admins manage recruiters and members."
              : "Owners and admins manage this list."
          }
        />
        {members.length === 0 ? (
          <p className="text-[13px] text-mist-400">No members yet.</p>
        ) : (
          <ul className="divide-y divide-white/[0.05]">
            {members.map((member) => (
              <li key={member.user_id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                <Avatar name={member.name} hue={member.avatar_hue} size={32} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/u/${member.handle}`}
                      className="text-[13px] font-medium text-white hover:text-violet-200"
                    >
                      {member.name}
                    </Link>
                    {member.status === "invited" ? <Badge tone="amber">invited</Badge> : null}
                    {member.role === "owner" ? <Badge tone="violet">owner</Badge> : null}
                  </div>
                  <p className="truncate text-[11.5px] text-mist-500">
                    @{member.handle}
                    {member.headline ? ` · ${member.headline}` : ""}
                  </p>
                </div>

                {canManage && member.role !== "owner" ? (
                  <div className="flex items-center gap-1.5">
                    <form action={setOrganisationMemberRoleAction} className="flex items-center gap-1.5">
                      <input type="hidden" name="organizationId" value={organisation.id} />
                      <input type="hidden" name="userId" value={member.user_id} />
                      <select
                        name="role"
                        defaultValue={member.role}
                        aria-label={`Role for ${member.name}`}
                        className="input h-7 w-[104px] px-2 py-0 text-[11.5px]"
                      >
                        {["admin", "recruiter", "member"]
                          .filter((option) => option !== "admin" || role === "owner")
                          .map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                      </select>
                      <button
                        type="submit"
                        className="rounded-md border border-white/10 px-1.5 py-0.5 text-[10.5px] text-mist-400 hover:text-white"
                      >
                        Save
                      </button>
                    </form>
                    <form action={removeOrganisationMemberAction}>
                      <input type="hidden" name="organizationId" value={organisation.id} />
                      <input type="hidden" name="userId" value={member.user_id} />
                      <button
                        type="submit"
                        aria-label={`Remove ${member.name}`}
                        className="rounded-md p-1.5 text-mist-500 transition hover:bg-rose-500/10 hover:text-rose-300"
                      >
                        <Icon name="trash" size={13} />
                      </button>
                    </form>
                  </div>
                ) : (
                  <Badge tone="neutral">{member.role}</Badge>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <Card>
          <SectionHeading title="Opportunities" subtitle="Close a role to stop new applications." />
          {opportunities.length === 0 ? (
            <p className="text-[13px] text-mist-400">No opportunities published yet.</p>
          ) : (
            <ul className="divide-y divide-white/[0.05]">
              {opportunities.map((opportunity) => (
                <li key={opportunity.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/app/opportunities/${opportunity.id}`}
                      className="text-[13px] font-medium text-white hover:text-violet-200"
                    >
                      {opportunity.title}
                    </Link>
                    <p className="text-[11px] text-mist-500">
                      {opportunity.applications} applications · posted {timeAgo(opportunity.created_at)}
                    </p>
                  </div>
                  <Badge tone={opportunity.status === "open" ? "green" : "neutral"}>
                    {opportunity.status}
                  </Badge>
                  {canReview ? (
                    <form action={setOpportunityStatusAction}>
                      <input type="hidden" name="opportunityId" value={opportunity.id} />
                      <input
                        type="hidden"
                        name="status"
                        value={opportunity.status === "open" ? "closed" : "open"}
                      />
                      <button
                        type="submit"
                        className="rounded-lg border border-white/10 px-2 py-1 text-[11px] text-mist-300 hover:bg-white/[0.06] hover:text-white"
                      >
                        {opportunity.status === "open" ? "Close" : "Reopen"}
                      </button>
                    </form>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Card>

        {canReview ? (
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="h3">Applicant analytics</h2>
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
            <a
              href={`/api/v1/organisations/${organisation.slug}/applications/export`}
              className="mt-4 inline-flex h-8 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.06] px-3 text-[12.5px] font-medium text-mist-100 hover:bg-white/[0.1]"
            >
              <Icon name="external" size={13} />
              Export applicants (CSV)
            </a>
            <p className="mt-2 text-[11px] leading-relaxed text-mist-500">
              {organisationPlan.limits.orgAnalytics
                ? "Exports include profile handles only — never applicant contact details."
                : `Exports require the Recruiter or Enterprise plan. Your current plan is ${organisationPlan.name}.`}
            </p>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
