import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { all, get, scalar } from "@/lib/db";
import { billingStatus } from "@/lib/billing";
import { PLANS, PLAN_ORDER, formatLimit, planFor } from "@/lib/plans";
import { aiUsage } from "@/lib/ai/runtime";
import { PlanRequestForm } from "@/components/forms";
import { Alert, Badge, Card, Progress, Stat } from "@/components/ui";
import { Icon } from "@/components/icons";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Plan & billing" };

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string; error?: string }>;
}) {
  const user = await requireUser("/app/billing");
  const params = await searchParams;
  const plan = planFor(user.plan);
  const billing = billingStatus();
  const usage = await aiUsage(user.id);

  const subscription = await get<{
    plan: string;
    status: string;
    provider: string;
    provider_customer: string;
    current_period_end: string | null;
    cancel_at_period_end: number;
  }>(
    `SELECT plan, status, provider, provider_customer, current_period_end, cancel_at_period_end
       FROM subscriptions WHERE user_id = ?`,
    user.id,
  );

  const payments = await all<{
    id: string;
    provider: string;
    amount_cents: number;
    currency: string;
    status: string;
    created_at: string;
  }>(
    "SELECT id, provider, amount_cents, currency, status, created_at FROM payments WHERE user_id = ? ORDER BY created_at DESC LIMIT 12",
    user.id,
  );

  const connectionCount = Number(
    await scalar<number>(
      "SELECT COUNT(*) FROM connections WHERE status = 'accepted' AND (requester_id = ? OR addressee_id = ?)",
      user.id,
      user.id,
    ) ?? 0,
  );
  const projectCount = Number(
    await scalar<number>("SELECT COUNT(*) FROM projects WHERE owner_id = ?", user.id) ?? 0,
  );
  const applicationsThisMonth = Number(
    await scalar<number>(
      "SELECT COUNT(*) FROM applications WHERE user_id = ? AND created_at >= ?",
      user.id,
      new Date(Date.now() - 30 * 86_400_000).toISOString(),
    ) ?? 0,
  );

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">Plan & billing</h1>
        <p className="mt-1 text-[13.5px] text-mist-400">
          Entitlements are enforced server-side. Upgrades take effect when a payment provider confirms them —
          never before.
        </p>
      </header>

      {params.checkout === "success" ? (
        <Alert tone="success" title="Checkout completed">
          Stripe accepted the session. Your plan updates when the signed webhook is received; refresh this
          page in a moment.
        </Alert>
      ) : null}
      {params.checkout === "cancelled" ? (
        <Alert tone="warning">Checkout was cancelled. No charge was made and your plan is unchanged.</Alert>
      ) : null}
      {params.error ? <Alert tone="error">{params.error}</Alert> : null}

      {!billing.configured ? (
        <Alert tone="warning" title="Payments are not configured">
          This deployment has no Stripe credentials, so checkout cannot run. Nothing on this page simulates a
          successful purchase. Add <code className="font-mono">STRIPE_SECRET_KEY</code>, price IDs and{" "}
          <code className="font-mono">STRIPE_WEBHOOK_SECRET</code> to enable test-mode billing.
        </Alert>
      ) : (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.05] px-4 py-3 text-[12.5px] text-emerald-100">
          <Icon name="check" size={15} />
          <p className="flex-1">
            Stripe is configured in {billing.provider === "stripe-live" ? "live" : "test"} mode.
            {billing.missingPrices.length > 0
              ? ` Missing price IDs for: ${billing.missingPrices.join(", ")}.`
              : " All paid plans have price IDs."}
            {!billing.webhookConfigured ? " Webhook secret is missing, so plan changes will not be applied." : ""}
          </p>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Current plan" value={plan.name} hint={`${subscription?.status ?? "active"} · ${subscription?.provider ?? "none"}`} />
        <Stat label="Agent messages" value={`${usage.today}/${plan.limits.aiMessagesPerDay}`} hint="Resets every 24h" />
        <Stat label="Connections" value={connectionCount} hint={`of ${formatLimit(plan.limits.connections)}`} />
        <Stat label="Applications (30d)" value={applicationsThisMonth} hint={`of ${formatLimit(plan.limits.opportunityApplicationsPerMonth)}`} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="h3">{plan.name} plan</h2>
              <p className="mt-0.5 text-[12px] text-mist-400">{plan.tagline}</p>
            </div>
            <Badge tone={plan.id === "free" ? "neutral" : "violet"}>
              {plan.priceLabel} {plan.cadence !== "forever" ? `/ ${plan.cadence}` : ""}
            </Badge>
          </div>

          <div className="mt-4 space-y-4">
            <Progress
              value={(usage.today / Math.max(1, plan.limits.aiMessagesPerDay)) * 100}
              label="Daily agent messages"
            />
            <Progress
              value={(connectionCount / Math.max(1, plan.limits.connections)) * 100}
              label="Connections"
            />
            <Progress
              value={(projectCount / Math.max(1, Math.min(plan.limits.projects, 100))) * 100}
              label={`Projects (${projectCount} of ${formatLimit(plan.limits.projects)})`}
            />
          </div>

          <div className="mt-5 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3 text-[12px] leading-relaxed text-mist-400">
            {subscription?.current_period_end ? (
              <p>
                Current period ends {formatDate(subscription.current_period_end)}.
                {subscription.cancel_at_period_end ? " Cancellation is scheduled at period end." : ""}
              </p>
            ) : (
              <p>
                No billing period: this account is on the free plan or was provisioned manually. Paid
                subscriptions created through Stripe show their renewal date here.
              </p>
            )}
          </div>

          {subscription?.provider === "stripe" && subscription.provider_customer ? (
            <form action="/api/v1/billing/portal" method="post" className="mt-3">
              <button
                type="submit"
                className="inline-flex h-8 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.06] px-3 text-[12.5px] font-medium text-mist-100 hover:bg-white/[0.1]"
              >
                <Icon name="external" size={13} />
                Manage subscription, cards & invoices
              </button>
            </form>
          ) : (
            <p className="mt-3 text-[11px] leading-relaxed text-mist-500">
              Cancellation and card updates open in the Stripe customer portal once a subscription exists.
              Nothing is simulated locally.
            </p>
          )}
        </Card>

        <Card>
          <h2 className="h3">Billing history</h2>
          {payments.length === 0 ? (
            <p className="mt-2 text-[12.5px] text-mist-400">
              No payments recorded. Invoices appear here after Stripe webhooks confirm a charge.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-white/[0.05] text-[12px]">
              {payments.map((payment) => (
                <li key={payment.id} className="flex items-center justify-between py-2">
                  <div>
                    <p className="text-mist-200">
                      {(payment.amount_cents / 100).toFixed(2)} {payment.currency.toUpperCase()}
                    </p>
                    <p className="text-[11px] text-mist-500">
                      {payment.provider} · {formatDate(payment.created_at)}
                    </p>
                  </div>
                  <Badge tone={payment.status === "paid" ? "green" : "amber"}>{payment.status}</Badge>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-[11px] leading-relaxed text-mist-500">
            Invoices and receipts are issued by Stripe. This build does not invent invoice records.
          </p>
        </Card>
      </div>

      <section>
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h2 className="h2">Upgrade</h2>
            <p className="mt-1 text-[13px] text-mist-400">
              Every plan keeps the same identity and graph. Paid tiers change AI quotas, discovery and
              organisation tooling.
            </p>
          </div>
          <Link href="/pricing" className="text-[12px] text-violet-300 hover:text-violet-200">
            Full comparison →
          </Link>
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          {PLAN_ORDER.filter((id) => id !== "free").map((id) => {
            const option = PLANS[id];
            const current = id === plan.id;
            return (
              <div key={id} className="panel flex flex-col p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-[13.5px] font-semibold text-white">{option.name}</h3>
                  {current ? <Badge tone="green">Current</Badge> : null}
                </div>
                <p className="mt-2 text-2xl font-semibold text-white">
                  {option.priceLabel}
                  <span className="ml-1 text-[10px] font-normal text-mist-500">{option.cadence}</span>
                </p>
                <p className="mt-1.5 flex-1 text-[11.5px] leading-snug text-mist-400">{option.tagline}</p>
                <ul className="mt-3 space-y-1 text-[11.5px] text-mist-300">
                  <li>{formatLimit(option.limits.aiMessagesPerDay)} agent messages / day</li>
                  <li>{formatLimit(option.limits.connections)} connections</li>
                  {option.limits.talentSearch ? <li>Talent search</li> : null}
                  {option.limits.orgAnalytics ? <li>Organisation analytics</li> : null}
                </ul>
                {id === "enterprise" ? (
                  <div className="mt-4">
                    {current ? (
                      <Badge tone="green">Current plan</Badge>
                    ) : (
                      <PlanRequestForm plan="enterprise" />
                    )}
                  </div>
                ) : (
                  <form action="/api/v1/billing/checkout" method="post" className="mt-4">
                    <input type="hidden" name="plan" value={id} />
                    <button
                      type="submit"
                      disabled={current}
                      className={`w-full rounded-lg px-3 py-2 text-[12px] font-medium transition ${
                        current
                          ? "cursor-not-allowed border border-white/10 text-mist-500"
                          : "bg-gradient-to-r from-violet-600 to-electric-500 text-white hover:brightness-110"
                      }`}
                    >
                      {current ? "Current plan" : `Upgrade to ${option.name}`}
                    </button>
                  </form>
                )}
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-mist-500">
          Checkout runs on Stripe in test or live mode. Razorpay for India is planned and not present in this
          build. Downgrades and cancellations are applied by the subscription webhook, not by the client.
        </p>
      </section>
    </div>
  );
}
