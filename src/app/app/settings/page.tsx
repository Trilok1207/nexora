import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { all, get, scalar } from "@/lib/db";
import { planFor, formatLimit } from "@/lib/plans";
import { aiUsage } from "@/lib/ai/runtime";
import {
  DeleteAccountForm,
  PasswordForm,
  ProfileForm,
  SkillForm,
} from "@/components/forms";
import { removeSkillAction } from "@/lib/actions/account";
import { requestVerificationEmailAction } from "@/lib/actions/network";
import { updateConsentAction } from "@/lib/actions/account";
import { Alert, Badge, Button, Card, EmptyState, SectionHeading } from "@/components/ui";
import { Icon } from "@/components/icons";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Settings" };

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ verification?: string; verified?: string }>;
}) {
  const user = await requireUser("/app/settings");
  const params = await searchParams;
  const plan = planFor(user.plan);
  const usage = await aiUsage(user.id);

  const skills = await all<{
    skill_id: string;
    name: string;
    category: string;
    level: number;
    evidence_url: string;
    evidence_note: string;
    verified_at: string | null;
  }>(
    `SELECT s.id AS skill_id, s.name, s.category, us.level, us.evidence_url, us.evidence_note, us.verified_at
       FROM user_skills us JOIN skills s ON s.id = us.skill_id
      WHERE us.user_id = ? ORDER BY us.level DESC, s.name`,
    user.id,
  );

  const consents = await all<{ kind: string; granted: number; updated_at: string }>(
    "SELECT kind, granted, updated_at FROM consents WHERE user_id = ?",
    user.id,
  );
  const consentMap = new Map(consents.map((consent) => [consent.kind, consent]));

  const organisationCount = Number(
    await scalar<number>("SELECT COUNT(*) FROM organization_members WHERE user_id = ?", user.id) ?? 0,
  );
  const sessionCount = Number(
    await scalar<number>("SELECT COUNT(*) FROM sessions WHERE user_id = ?", user.id) ?? 0,
  );
  const connectionCount = Number(
    await scalar<number>(
      "SELECT COUNT(*) FROM connections WHERE status = 'accepted' AND (requester_id = ? OR addressee_id = ?)",
      user.id,
      user.id,
    ) ?? 0,
  );
  const subscription = await get<{ status: string; provider: string; current_period_end: string | null }>(
    "SELECT status, provider, current_period_end FROM subscriptions WHERE user_id = ?",
    user.id,
  );

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">Settings</h1>
        <p className="mt-1 text-[13.5px] text-mist-400">
          Profile, evidence, security and privacy controls. Changes are audited.
        </p>
      </header>

      {params.verification === "sent" ? (
        <Alert tone="success">Verification email sent. The link expires in 24 hours.</Alert>
      ) : null}
      {params.verification === "logged" ? (
        <Alert tone="warning">
          Email delivery is not configured on this deployment, so the verification link was written to the
          server log instead of being sent.
        </Alert>
      ) : null}
      {params.verified ? <Alert tone="success">Your email is already verified.</Alert> : null}

      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-5">
          <Card>
            <SectionHeading title="Public identity" subtitle="Shown on your profile and in discovery results." />
            <ProfileForm user={user} />
          </Card>

          <Card>
            <SectionHeading
              title="Skills and evidence"
              subtitle="Evidence is reviewed before a skill is marked verified. Nothing is auto-verified."
            />
            <SkillForm />

            <div className="mt-5 border-t border-white/[0.06] pt-4">
              {skills.length === 0 ? (
                <p className="text-[13px] text-mist-400">No skills recorded yet.</p>
              ) : (
                <ul className="divide-y divide-white/[0.05]">
                  {skills.map((skill) => (
                    <li key={skill.skill_id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                      <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-[12px] font-semibold text-violet-300">
                        {skill.level}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[13px] font-medium text-white">{skill.name}</p>
                          <Badge tone="neutral">{skill.category}</Badge>
                          {skill.verified_at ? (
                            <Badge tone="green">verified {formatDate(skill.verified_at)}</Badge>
                          ) : skill.evidence_url ? (
                            <Badge tone="amber">evidence submitted</Badge>
                          ) : (
                            <Badge tone="neutral">no evidence</Badge>
                          )}
                        </div>
                        {skill.evidence_note ? (
                          <p className="mt-0.5 text-[11.5px] text-mist-400">{skill.evidence_note}</p>
                        ) : null}
                        {skill.evidence_url ? (
                          <a
                            href={skill.evidence_url}
                            target="_blank"
                            rel="noopener noreferrer nofollow"
                            className="mt-0.5 inline-flex items-center gap-1 text-[11.5px] text-electric-400 hover:text-electric-300"
                          >
                            <Icon name="link" size={11} />
                            {skill.evidence_url.replace(/^https?:\/\//, "").slice(0, 60)}
                          </a>
                        ) : null}
                      </div>
                      <form action={removeSkillAction}>
                        <input type="hidden" name="skillId" value={skill.skill_id} />
                        <button
                          type="submit"
                          aria-label={`Remove ${skill.name}`}
                          className="rounded-lg p-1.5 text-mist-500 transition hover:bg-rose-500/10 hover:text-rose-300"
                        >
                          <Icon name="trash" size={14} />
                        </button>
                      </form>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>

          <Card>
            <SectionHeading title="Password" subtitle="Changing your password signs out every other session." />
            <PasswordForm />
          </Card>

          <Card className="border-rose-500/20">
            <SectionHeading
              title="Data & account"
              subtitle="Export everything NEXORA stores about you, or permanently delete your account."
            />
            <div className="flex flex-wrap items-center gap-3">
              <a
                href="/api/v1/account/export"
                className="inline-flex h-8 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.06] px-3 text-[13px] font-medium text-mist-100 hover:bg-white/[0.1]"
              >
                <Icon name="external" size={14} />
                Download my data (JSON)
              </a>
              <DeleteAccountForm />
            </div>
          </Card>
        </div>

        <aside className="space-y-5">
          <Card>
            <h2 className="h3">Verification</h2>
            <div className="mt-2 flex items-center gap-2 text-[12.5px]">
              <Icon
                name={user.email_verified_at ? "check" : "shield"}
                size={14}
                className={user.email_verified_at ? "text-emerald-400" : "text-amber-400"}
              />
              <span className="text-mist-300">{user.email}</span>
            </div>
            <p className="mt-1 text-[11.5px] text-mist-500">
              {user.email_verified_at
                ? `Verified on ${formatDate(user.email_verified_at)}`
                : "Unverified accounts cannot publish opportunities until verified."}
            </p>
            {!user.email_verified_at ? (
              <form action={requestVerificationEmailAction} className="mt-3">
                <Button type="submit" size="sm" variant="secondary">
                  Send verification link
                </Button>
              </form>
            ) : null}
          </Card>

          <Card>
            <h2 className="h3">Privacy & consent</h2>
            <p className="mt-1 text-[11.5px] text-mist-500">
              Visibility is currently{" "}
              <span className="text-mist-200">{user.visibility}</span>. Consent changes are recorded with a
              timestamp.
            </p>
            <ul className="mt-3 space-y-3">
              {[
                ["analytics", "Product analytics", "Anonymous usage to improve discovery quality."],
                ["marketing", "Product updates", "Occasional email about new capabilities."],
              ].map(([kind, label, description]) => {
                const granted = Boolean(consentMap.get(kind)?.granted);
                return (
                  <li key={kind} className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[12.5px] font-medium text-mist-200">{label}</p>
                      <p className="text-[11px] leading-snug text-mist-500">{description}</p>
                    </div>
                    <form action={updateConsentAction}>
                      <input type="hidden" name="kind" value={kind} />
                      <input type="hidden" name="granted" value={granted ? "0" : "1"} />
                      <button
                        type="submit"
                        className={`relative h-5 w-9 rounded-full transition ${
                          granted ? "bg-violet-500" : "bg-white/[0.12]"
                        }`}
                        aria-label={`${granted ? "Withdraw" : "Grant"} ${label} consent`}
                        aria-pressed={granted}
                      >
                        <span
                          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${
                            granted ? "left-[18px]" : "left-0.5"
                          }`}
                        />
                      </button>
                    </form>
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card>
            <h2 className="h3">Plan usage</h2>
            <p className="mt-1 text-[12.5px] text-mist-300">
              {plan.name} · <span className="text-mist-500">{subscription?.status ?? "active"}</span>
            </p>
            <dl className="mt-3 space-y-2 text-[12px]">
              <div className="flex justify-between">
                <dt className="text-mist-500">Agent messages / day</dt>
                <dd className="text-mist-200">
                  {usage.today} / {formatLimit(plan.limits.aiMessagesPerDay)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-mist-500">Connections</dt>
                <dd className="text-mist-200">
                  {connectionCount} / {formatLimit(plan.limits.connections)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-mist-500">Organisations</dt>
                <dd className="text-mist-200">{organisationCount}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-mist-500">Active sessions</dt>
                <dd className="text-mist-200">{sessionCount}</dd>
              </div>
            </dl>
            <Link href="/app/billing" className="link mt-3 inline-block text-[12px]">
              Manage plan ↗
            </Link>
          </Card>

          <Card>
            <h2 className="h3">Your data rights</h2>
            <p className="mt-1 text-[11.5px] leading-relaxed text-mist-500">
              Export includes your profile, skills, posts, projects you own, applications, consent records and
              session metadata. Deletion removes your content and cascades to your memberships.
            </p>
            <Link href="/about#privacy" className="link mt-2 inline-block text-[12px]">
              Privacy approach →
            </Link>
          </Card>
        </aside>
      </div>

      {skills.length === 0 ? (
        <EmptyState
          icon="sparkles"
          title="Your graph starts with evidence"
          description="Add two or three skills and attach a link to something you shipped. Matching quality follows directly."
        />
      ) : null}
    </div>
  );
}
