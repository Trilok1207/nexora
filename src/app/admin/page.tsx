import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { all, get } from "@/lib/db";
import { AppShell } from "@/components/app-shell";
import {
  resolvePlanRequestAction,
  resolveReportAction,
  setOrganisationVerifiedAction,
  setUserPlanAction,
  setUserRoleAction,
} from "@/lib/actions/admin";
import { billingStatus } from "@/lib/billing";
import { gatewayStatus } from "@/lib/ai/gateway";
import { Badge, Card, Stat } from "@/components/ui";
import { Icon } from "@/components/icons";
import { formatDate, timeAgo } from "@/lib/utils";
import { PLANS, PLAN_ORDER } from "@/lib/plans";

export const metadata = { title: "Admin console" };

export default async function AdminPage() {
  const admin = await requireAdmin();

  const stats = await get<{
    users: number;
    organisations: number;
    posts: number;
    open_reports: number;
    runs_7d: number;
    spend: number;
  }>(
    `SELECT
      (SELECT COUNT(*) FROM users) AS users,
      (SELECT COUNT(*) FROM organizations) AS organisations,
      (SELECT COUNT(*) FROM posts) AS posts,
      (SELECT COUNT(*) FROM reports WHERE status IN ('open','reviewing')) AS open_reports,
      (SELECT COUNT(*) FROM agent_runs WHERE created_at >= ?) AS runs_7d,
      (SELECT COALESCE(SUM(cost_micros), 0) FROM agent_runs WHERE created_at >= ?) AS spend`,
    new Date(Date.now() - 7 * 86_400_000).toISOString(),
    new Date(Date.now() - 7 * 86_400_000).toISOString(),
  );

  const reports = await all<{
    id: string;
    target_type: string;
    target_id: string;
    reason: string;
    status: string;
    created_at: string;
    reporter_name: string;
    reporter_handle: string;
  }>(
    `SELECT r.id, r.target_type, r.target_id, r.reason, r.status, r.created_at,
            u.name AS reporter_name, u.handle AS reporter_handle
       FROM reports r JOIN users u ON u.id = r.reporter_id
      WHERE r.status IN ('open','reviewing')
      ORDER BY r.created_at DESC LIMIT 20`,
  );

  const users = await all<{
    id: string;
    name: string;
    handle: string;
    email: string;
    role: string;
    plan: string;
    email_verified_at: string | null;
    created_at: string;
  }>(
    `SELECT id, name, handle, email, role, plan, email_verified_at, created_at
       FROM users ORDER BY created_at DESC LIMIT 30`,
  );

  const agentUsage = await all<{ agent_slug: string; runs: number; tokens: number; cost: number }>(
    `SELECT agent_slug, COUNT(*) AS runs,
            SUM(prompt_tokens + completion_tokens) AS tokens,
            SUM(cost_micros) AS cost
       FROM agent_runs WHERE created_at >= ?
      GROUP BY agent_slug ORDER BY runs DESC`,
    new Date(Date.now() - 7 * 86_400_000).toISOString(),
  );

  const auditLogs = await all<{
    id: string;
    action: string;
    target_type: string;
    target_id: string;
    created_at: string;
    actor_name: string | null;
  }>(
    `SELECT a.id, a.action, a.target_type, a.target_id, a.created_at, u.name AS actor_name
       FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id
      ORDER BY a.created_at DESC LIMIT 25`,
  );

  const planRequests = await all<{
    id: string;
    email: string;
    plan: string;
    organisation: string;
    seats: number;
    message: string;
    status: string;
    created_at: string;
    member_name: string | null;
    member_handle: string | null;
  }>(
    `SELECT r.id, r.email, r.plan, r.organisation, r.seats, r.message, r.status, r.created_at,
            u.name AS member_name, u.handle AS member_handle
       FROM plan_requests r LEFT JOIN users u ON u.id = r.user_id
      WHERE r.status IN ('open','contacted')
      ORDER BY r.created_at DESC LIMIT 20`,
  );

  const organisations = await all<{
    id: string;
    name: string;
    slug: string;
    verified_at: string | null;
    members: number;
    open_roles: number;
  }>(
    `SELECT o.id, o.name, o.slug, o.verified_at,
            (SELECT COUNT(*) FROM organization_members m
              WHERE m.organization_id = o.id AND m.status = 'active') AS members,
            (SELECT COUNT(*) FROM opportunities op
              WHERE op.organization_id = o.id AND op.status = 'open') AS open_roles
       FROM organizations o ORDER BY o.created_at DESC LIMIT 20`,
  );

  const billing = billingStatus();
  const gateway = gatewayStatus();

  return (
    <AppShell user={admin}>
      <div className="space-y-6">
        <header>
          <div className="flex items-center gap-2">
            <Icon name="shield" size={18} className="text-violet-300" />
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">Admin console</h1>
          </div>
          <p className="mt-1 text-[13.5px] text-mist-400">
            Platform-wide moderation, entitlements and operations. Every action you take is written to the
            audit log.
          </p>
        </header>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Members" value={stats?.users ?? 0} />
          <Stat label="Organisations" value={stats?.organisations ?? 0} />
          <Stat label="Open reports" value={stats?.open_reports ?? 0} hint="Needs review" />
          <Stat
            label="AI spend (7d)"
            value={`$${((stats?.spend ?? 0) / 1_000_000).toFixed(4)}`}
            hint={`${stats?.runs_7d ?? 0} runs`}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="panel flex items-start gap-3 p-4">
            <Icon name="sparkles" size={16} className={gateway.configured ? "text-emerald-400" : "text-amber-400"} />
            <div>
              <p className="text-[12.5px] font-medium text-white">AI gateway</p>
              <p className="text-[11.5px] text-mist-400">
                {gateway.configured
                  ? `Configured · ${gateway.primaryModel}${gateway.fallbackEnabled ? " · fallback enabled" : ""}`
                  : "Not configured — agents return 503, deterministic matching still works."}
              </p>
            </div>
          </div>
          <div className="panel flex items-start gap-3 p-4">
            <Icon name="chart" size={16} className={billing.configured ? "text-emerald-400" : "text-amber-400"} />
            <div>
              <p className="text-[12.5px] font-medium text-white">Billing</p>
              <p className="text-[11.5px] text-mist-400">
                {billing.configured
                  ? `Stripe ${billing.provider === "stripe-live" ? "live" : "test"} · webhook ${billing.webhookConfigured ? "verified endpoint ready" : "secret missing"}`
                  : "Not configured — checkout returns 503 and no payment is simulated."}
              </p>
            </div>
          </div>
        </div>

        <section>
          <h2 className="h2 mb-3">Moderation queue</h2>
          {reports.length === 0 ? (
            <Card className="text-[13px] text-mist-400">No open reports. The queue is clear.</Card>
          ) : (
            <ul className="panel divide-y divide-white/[0.05]">
              {reports.map((report) => (
                <li key={report.id} className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge tone="rose">{report.target_type}</Badge>
                        <span className="text-[11px] text-mist-500">
                          reported by @{report.reporter_handle} · {timeAgo(report.created_at)}
                        </span>
                      </div>
                      <p className="mt-1.5 max-w-2xl text-[13px] text-mist-200">{report.reason}</p>
                      <p className="mt-0.5 font-mono text-[10.5px] text-mist-500">target: {report.target_id}</p>
                    </div>
                    <div className="flex gap-1.5">
                      {["post", "user", "comment", "message", "opportunity"].includes(report.target_type) ? (
                        <Link
                          href={
                            report.target_type === "user"
                              ? `/u/${report.target_id}`
                              : report.target_type === "opportunity"
                                ? `/app/opportunities/${report.target_id}`
                                : "/app/feed"
                          }
                          className="rounded-lg border border-white/10 px-2 py-1 text-[11px] text-mist-300 hover:bg-white/[0.06]"
                        >
                          View
                        </Link>
                      ) : null}
                    </div>
                  </div>
                  <form action={resolveReportAction} className="mt-3 flex flex-wrap items-center gap-2">
                    <input type="hidden" name="reportId" value={report.id} />
                    <input
                      name="note"
                      maxLength={1000}
                      placeholder="Resolution note (visible to the reporter only as an outcome)"
                      className="input h-8 max-w-md flex-1 text-[12px]"
                      aria-label="Resolution note"
                    />
                    <button
                      type="submit"
                      name="decision"
                      value="resolved"
                      className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11.5px] text-emerald-200 hover:bg-emerald-500/20"
                    >
                      Action
                    </button>
                    <button
                      type="submit"
                      name="decision"
                      value="dismissed"
                      className="rounded-lg border border-white/10 px-2.5 py-1 text-[11.5px] text-mist-300 hover:bg-white/[0.06]"
                    >
                      Dismiss
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="h2 mb-3">Upgrade &amp; sales requests</h2>
          {planRequests.length === 0 ? (
            <Card className="text-[13px] text-mist-400">No open plan requests.</Card>
          ) : (
            <ul className="panel divide-y divide-white/[0.05]">
              {planRequests.map((request) => (
                <li key={request.id} className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="violet">{request.plan}</Badge>
                        <Badge tone="neutral">{request.seats} seats</Badge>
                        <span className="text-[11px] text-mist-500">
                          {request.member_name ? `@${request.member_handle}` : request.email} ·{" "}
                          {timeAgo(request.created_at)}
                        </span>
                      </div>
                      <p className="mt-1 text-[12.5px] text-mist-300">
                        {request.email}
                        {request.organisation ? ` · ${request.organisation}` : ""}
                      </p>
                      {request.message ? (
                        <p className="mt-1 max-w-2xl whitespace-pre-wrap text-[12.5px] leading-relaxed text-mist-400">
                          {request.message}
                        </p>
                      ) : null}
                    </div>
                    <form action={resolvePlanRequestAction} className="flex gap-1.5">
                      <input type="hidden" name="requestId" value={request.id} />
                      <button
                        type="submit"
                        name="status"
                        value="contacted"
                        className="rounded-lg border border-white/10 px-2 py-1 text-[11px] text-mist-300 hover:bg-white/[0.06]"
                      >
                        Contacted
                      </button>
                      <button
                        type="submit"
                        name="status"
                        value="won"
                        className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[11px] text-emerald-200 hover:bg-emerald-500/20"
                      >
                        Won
                      </button>
                      <button
                        type="submit"
                        name="status"
                        value="closed"
                        className="rounded-lg border border-white/10 px-2 py-1 text-[11px] text-mist-400 hover:bg-white/[0.06]"
                      >
                        Close
                      </button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="h2 mb-3">Organisations</h2>
          {organisations.length === 0 ? (
            <Card className="text-[13px] text-mist-400">No organisations yet.</Card>
          ) : (
            <ul className="panel divide-y divide-white/[0.05]">
              {organisations.map((organisation) => (
                <li key={organisation.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/org/${organisation.slug}`}
                      className="text-[13px] font-medium text-mist-100 hover:text-white"
                    >
                      {organisation.name}
                    </Link>
                    <p className="text-[11px] text-mist-500">
                      {organisation.members} active members · {organisation.open_roles} open roles
                    </p>
                  </div>
                  {organisation.verified_at ? <Badge tone="green">verified</Badge> : null}
                  <form action={setOrganisationVerifiedAction}>
                    <input type="hidden" name="organizationId" value={organisation.id} />
                    <input type="hidden" name="verified" value={organisation.verified_at ? "0" : "1"} />
                    <button
                      type="submit"
                      className="rounded-lg border border-white/10 px-2 py-1 text-[11px] text-mist-300 hover:bg-white/[0.06] hover:text-white"
                    >
                      {organisation.verified_at ? "Remove verification" : "Verify"}
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="h2 mb-3">Members</h2>
          <div className="panel overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-[12.5px]">
              <thead>
                <tr className="border-b border-white/[0.07] text-left text-[10.5px] uppercase tracking-[0.12em] text-mist-500">
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3">Email</th>
                </tr>
              </thead>
              <tbody>
                {users.map((member) => (
                  <tr key={member.id} className="border-b border-white/[0.04] last:border-0">
                    <td className="px-4 py-2.5">
                      <Link href={`/u/${member.handle}`} className="text-mist-100 hover:text-white">
                        {member.name}
                      </Link>
                      <p className="text-[10.5px] text-mist-500">@{member.handle}</p>
                    </td>
                    <td className="px-4 py-2.5">
                      <form action={setUserRoleAction} className="flex items-center gap-1.5">
                        <input type="hidden" name="userId" value={member.id} />
                        <select name="role" defaultValue={member.role} className="input h-7 w-[110px] px-2 py-0 text-[11.5px]">
                          {["member", "recruiter", "org_admin", "admin"].map((role) => (
                            <option key={role} value={role}>
                              {role}
                            </option>
                          ))}
                        </select>
                        <button type="submit" className="rounded-md border border-white/10 px-1.5 py-0.5 text-[10.5px] text-mist-400 hover:text-white">
                          Set
                        </button>
                      </form>
                    </td>
                    <td className="px-4 py-2.5">
                      <form action={setUserPlanAction} className="flex items-center gap-1.5">
                        <input type="hidden" name="userId" value={member.id} />
                        <select name="plan" defaultValue={member.plan} className="input h-7 w-[110px] px-2 py-0 text-[11.5px]">
                          {PLAN_ORDER.map((plan) => (
                            <option key={plan} value={plan}>
                              {PLANS[plan].name}
                            </option>
                          ))}
                        </select>
                        <button type="submit" className="rounded-md border border-white/10 px-1.5 py-0.5 text-[10.5px] text-mist-400 hover:text-white">
                          Set
                        </button>
                      </form>
                    </td>
                    <td className="px-4 py-2.5 text-mist-400">{formatDate(member.created_at)}</td>
                    <td className="px-4 py-2.5">
                      {member.email_verified_at ? (
                        <Badge tone="green">verified</Badge>
                      ) : (
                        <Badge tone="amber">unverified</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="grid gap-5 lg:grid-cols-2">
          <section>
            <h2 className="h2 mb-3">AI usage by agent (7d)</h2>
            <div className="panel divide-y divide-white/[0.05]">
              {agentUsage.length === 0 ? (
                <p className="p-4 text-[12.5px] text-mist-400">No agent runs recorded in the last 7 days.</p>
              ) : (
                agentUsage.map((row) => (
                  <div key={row.agent_slug} className="flex items-center gap-3 px-4 py-2.5 text-[12px]">
                    <span className="min-w-0 flex-1 truncate text-mist-300">{row.agent_slug}</span>
                    <span className="tabular-nums text-mist-500">{row.tokens} tokens</span>
                    <span className="tabular-nums text-mist-400">{row.runs} runs</span>
                    <span className="tabular-nums text-mist-300">${(row.cost / 1_000_000).toFixed(4)}</span>
                  </div>
                ))
              )}
            </div>
          </section>

          <section>
            <h2 className="h2 mb-3">Audit log</h2>
            <ul className="panel divide-y divide-white/[0.05]">
              {auditLogs.map((log) => (
                <li key={log.id} className="flex items-center gap-3 px-4 py-2 text-[11.5px]">
                  <span className="font-mono text-[10.5px] text-violet-300">{log.action}</span>
                  <span className="min-w-0 flex-1 truncate text-mist-500">
                    {log.actor_name ?? "system"} · {log.target_type}
                  </span>
                  <span className="shrink-0 text-[10.5px] text-mist-600">{timeAgo(log.created_at)}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <p className="text-[11px] text-mist-600">
          Admin actions are rate-limited by role checks and fully audited. Support staff changing a plan
          should record the request reference in the audit note.
        </p>
      </div>
    </AppShell>
  );
}
