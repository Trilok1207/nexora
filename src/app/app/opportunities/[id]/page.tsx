import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { all, get } from "@/lib/db";
import { updateApplicationStatusAction } from "@/lib/actions/work";
import { ApplyForm, ReportForm } from "@/components/forms";
import { Avatar, Badge, Card, Progress } from "@/components/ui";
import { Icon } from "@/components/icons";
import { formatDate, parseList, timeAgo } from "@/lib/utils";
import { skillNames } from "@/lib/skills";

export const metadata: Metadata = { title: "Opportunity" };

export default async function OpportunityDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser("/app/opportunities");
  const { id } = await params;

  const opportunity = await get<{
    id: string;
    title: string;
    type: string;
    description: string;
    location: string;
    remote: number;
    compensation: string;
    skills_required: string;
    status: string;
    deadline: string;
    created_at: string;
    posted_by: string;
    poster_name: string;
    poster_handle: string;
    poster_hue: number;
    org_id: string | null;
    org_name: string | null;
    org_slug: string | null;
    org_description: string | null;
  }>(
    `SELECT o.*, u.name AS poster_name, u.handle AS poster_handle, u.avatar_hue AS poster_hue,
            org.id AS org_id, org.name AS org_name, org.slug AS org_slug, org.description AS org_description
       FROM opportunities o
       JOIN users u ON u.id = o.posted_by
       LEFT JOIN organizations org ON org.id = o.organization_id
      WHERE o.id = ?`,
    id,
  );
  if (!opportunity) notFound();

  const required = parseList(opportunity.skills_required);
  const mySkills = await all<{ slug: string }>(
    "SELECT s.slug FROM user_skills us JOIN skills s ON s.id = us.skill_id WHERE us.user_id = ?",
    user.id,
  );
  const mine = new Set(mySkills.map((row) => row.slug));
  const matched = required.filter((skill) => mine.has(skill));
  const missing = required.filter((skill) => !mine.has(skill));
  const requiredNames = await skillNames(required);
  const missingNames = await skillNames(missing);
  const coverage = required.length ? matched.length / required.length : 0;

  const application = await get<{ id: string; status: string; cover_note: string; created_at: string }>(
    "SELECT id, status, cover_note, created_at FROM applications WHERE opportunity_id = ? AND user_id = ?",
    opportunity.id,
    user.id,
  );

  const isPoster = opportunity.posted_by === user.id;
  const isOrgAdmin = opportunity.org_id
    ? Boolean(
        await get<{ role: string }>(
          `SELECT role FROM organization_members WHERE organization_id = ? AND user_id = ?
             AND status = 'active' AND role IN ('owner','admin','recruiter')`,
          opportunity.org_id,
          user.id,
        ),
      )
    : false;
  const canReview = isPoster || isOrgAdmin || user.role === "admin";

  const applications = canReview
    ? await all<{
        id: string;
        status: string;
        cover_note: string;
        created_at: string;
        applicant_id: string;
        applicant_name: string;
        applicant_handle: string;
        applicant_hue: number;
        applicant_headline: string;
      }>(
        `SELECT a.id, a.status, a.cover_note, a.created_at,
                u.id AS applicant_id, u.name AS applicant_name, u.handle AS applicant_handle,
                u.avatar_hue AS applicant_hue, u.headline AS applicant_headline
           FROM applications a JOIN users u ON u.id = a.user_id
          WHERE a.opportunity_id = ? ORDER BY a.created_at DESC`,
        opportunity.id,
      )
    : [];

  return (
    <div className="space-y-6">
      <nav className="flex items-center gap-2 text-[12px] text-mist-500">
        <Link href="/app/opportunities" className="hover:text-white">
          Opportunities
        </Link>
        <span>/</span>
        <span className="truncate text-mist-400">{opportunity.title}</span>
      </nav>

      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-4">
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-semibold tracking-[-0.01em] text-white md:text-2xl">
                    {opportunity.title}
                  </h1>
                  <Badge tone="blue">{opportunity.type}</Badge>
                  {opportunity.remote ? <Badge tone="green">Remote</Badge> : null}
                  {opportunity.status !== "open" ? <Badge tone="neutral">{opportunity.status}</Badge> : null}
                </div>
                <p className="mt-1.5 text-[13px] text-mist-400">
                  {opportunity.org_name ? (
                    <Link href={`/org/${opportunity.org_slug}`} className="text-mist-200 hover:text-white">
                      {opportunity.org_name}
                    </Link>
                  ) : (
                    "Independent posting"
                  )}{" "}
                  · {opportunity.location || "Location flexible"} · posted {timeAgo(opportunity.created_at)}
                </p>
              </div>
              {opportunity.compensation ? (
                <div className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-right">
                  <p className="text-[10px] uppercase tracking-[0.12em] text-mist-500">Compensation</p>
                  <p className="text-[13px] font-medium text-emerald-300">{opportunity.compensation}</p>
                </div>
              ) : null}
            </div>

            <div className="mt-4 whitespace-pre-wrap text-[14px] leading-relaxed text-mist-200">
              {opportunity.description}
            </div>

            {required.length > 0 ? (
              <div className="mt-5">
                <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-mist-500">
                  Required capabilities
                </p>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {requiredNames.map((skill, index) => (
                    <li
                      key={skill}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] ${
                        mine.has(required[index]!)
                          ? "border-emerald-500/25 bg-emerald-500/[0.07] text-emerald-200"
                          : "border-white/10 bg-white/[0.03] text-mist-300"
                      }`}
                    >
                      {mine.has(required[index]!) ? <Icon name="check" size={11} /> : null}
                      {skill}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {opportunity.deadline ? (
              <p className="mt-4 text-[12px] text-mist-400">
                <span className="text-mist-500">Deadline:</span> {formatDate(opportunity.deadline)}
              </p>
            ) : null}

            <div className="mt-5 flex items-center justify-between border-t border-white/[0.06] pt-3">
              <div className="flex items-center gap-2">
                <Avatar name={opportunity.poster_name} hue={opportunity.poster_hue} size={28} />
                <p className="text-[12px] text-mist-400">
                  Posted by{" "}
                  <Link href={`/u/${opportunity.poster_handle}`} className="text-mist-200 hover:text-white">
                    {opportunity.poster_name}
                  </Link>
                </p>
              </div>
              <div className="w-40">
                <ReportForm targetType="opportunity" targetId={opportunity.id} />
              </div>
            </div>
          </Card>

          {canReview ? (
            <Card>
              <div className="flex items-center justify-between">
                <h2 className="h3">Applications</h2>
                <Badge tone="violet">{applications.length}</Badge>
              </div>
              {applications.length === 0 ? (
                <p className="mt-3 text-[13px] text-mist-400">
                  No applications yet. Publishing required skills improves match quality.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-white/[0.05]">
                  {applications.map((entry) => (
                    <li key={entry.id} className="py-4 first:pt-0 last:pb-0">
                      <div className="flex items-start gap-3">
                        <Avatar name={entry.applicant_name} hue={entry.applicant_hue} size={34} />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/u/${entry.applicant_handle}`}
                              className="text-[13px] font-medium text-white hover:text-violet-200"
                            >
                              {entry.applicant_name}
                            </Link>
                            <Badge tone="neutral">{entry.status}</Badge>
                            <span className="text-[11px] text-mist-500">{timeAgo(entry.created_at)}</span>
                          </div>
                          <p className="text-[11.5px] text-mist-500">{entry.applicant_headline}</p>
                          {entry.cover_note ? (
                            <p className="mt-1.5 whitespace-pre-wrap rounded-lg bg-white/[0.03] px-3 py-2 text-[12.5px] leading-relaxed text-mist-300">
                              {entry.cover_note}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <form action={updateApplicationStatusAction} className="mt-2 flex flex-wrap gap-1.5 pl-11">
                        <input type="hidden" name="applicationId" value={entry.id} />
                        {(["reviewing", "shortlisted", "accepted", "rejected"] as const).map((status) => (
                          <button
                            key={status}
                            type="submit"
                            name="status"
                            value={status}
                            className={`rounded-lg border px-2 py-1 text-[11px] transition ${
                              entry.status === status
                                ? "border-violet-500/40 bg-violet-500/15 text-violet-200"
                                : "border-white/10 text-mist-400 hover:bg-white/[0.06] hover:text-white"
                            }`}
                          >
                            {status}
                          </button>
                        ))}
                      </form>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ) : null}
        </div>

        <aside className="space-y-4">
          <Card>
            <h2 className="h3">Your fit</h2>
            <p className="mt-1 text-[12px] text-mist-400">
              {required.length === 0
                ? "This opportunity has no required skills listed."
                : `${matched.length} of ${required.length} required skills evidenced.`}
            </p>
            <div className="mt-3">
              <Progress value={coverage * 100} label="Skill coverage" />
            </div>
            {missing.length > 0 ? (
              <p className="mt-3 rounded-lg border border-amber-500/20 bg-amber-500/[0.06] px-3 py-2 text-[12px] text-amber-200/90">
                Honest gap: {missingNames.join(", ")}. You can still apply — do not claim experience
                you cannot evidence.
              </p>
            ) : required.length > 0 ? (
              <p className="mt-3 text-[12px] text-emerald-300">Every required skill is evidenced on your profile.</p>
            ) : null}
            <div className="mt-4">
              {application ? (
                <ApplyForm
                  opportunityId={opportunity.id}
                  applied
                  canApply={false}
                />
              ) : isPoster ? (
                <p className="text-[12.5px] text-mist-400">This is your posting.</p>
              ) : (
                <ApplyForm opportunityId={opportunity.id} applied={false} canApply={opportunity.status === "open"} />
              )}
            </div>
            {application ? (
              <div className="mt-3 rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2">
                <p className="text-[11px] uppercase tracking-[0.12em] text-mist-500">Your application</p>
                <p className="mt-0.5 text-[12.5px] text-mist-200">
                  Status: <span className="font-medium text-violet-300">{application.status}</span>
                </p>
              </div>
            ) : null}
          </Card>

          {opportunity.org_slug ? (
            <Card>
              <p className="text-[10px] uppercase tracking-[0.14em] text-mist-500">Organisation</p>
              <h2 className="mt-1 text-[15px] font-semibold text-white">{opportunity.org_name}</h2>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-mist-400">
                {opportunity.org_description}
              </p>
              <Link href={`/org/${opportunity.org_slug}`} className="link mt-3 inline-block text-[12px]">
                View organisation →
              </Link>
            </Card>
          ) : null}

          <Card>
            <h2 className="h3">Before you apply</h2>
            <ul className="mt-2 space-y-2 text-[12.5px] text-mist-400">
              <li className="flex gap-2">
                <Icon name="shield" size={14} className="mt-0.5 shrink-0 text-violet-400" />
                Applications are stored with your cover note and shared only with the poster and organisation
                reviewers.
              </li>
              <li className="flex gap-2">
                <Icon name="user" size={14} className="mt-0.5 shrink-0 text-violet-400" />
                NEXORA never auto-applies. You review and submit every application yourself.
              </li>
            </ul>
          </Card>
        </aside>
      </div>
    </div>
  );
}
