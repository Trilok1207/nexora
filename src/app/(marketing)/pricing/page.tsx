import type { Metadata } from "next";
import { PLANS, PLAN_ORDER, formatLimit } from "@/lib/plans";
import { billingStatus } from "@/lib/billing";
import { Badge, ButtonLink } from "@/components/ui";
import { Icon } from "@/components/icons";

export const metadata: Metadata = { title: "Pricing" };

const ROWS: { label: string; value: (planId: (typeof PLAN_ORDER)[number]) => string }[] = [
  { label: "Agent messages / day", value: (id) => formatLimit(PLANS[id].limits.aiMessagesPerDay) },
  { label: "Connections", value: (id) => formatLimit(PLANS[id].limits.connections) },
  { label: "Projects", value: (id) => formatLimit(PLANS[id].limits.projects) },
  {
    label: "Applications / month",
    value: (id) => formatLimit(PLANS[id].limits.opportunityApplicationsPerMonth),
  },
  { label: "Talent search", value: (id) => (PLANS[id].limits.talentSearch ? "Included" : "—") },
  { label: "Organisation analytics", value: (id) => (PLANS[id].limits.orgAnalytics ? "Included" : "—") },
];

export default function PricingPage() {
  const billing = billingStatus();

  return (
    <main className="mx-auto max-w-6xl px-5 py-16 md:py-24">
      <div className="max-w-2xl">
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-violet-300">Pricing</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-[-0.03em] text-white md:text-5xl">
          Intelligence you can measure.
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-mist-400">
          Every plan includes the evidence-first identity, the capability graph and the social layer.
          Paid plans raise AI quotas and unlock discovery, recruiting and organisation tooling.
        </p>
      </div>

      {!billing.configured ? (
        <div className="mt-8 flex items-start gap-3 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-4 py-3 text-[13px] text-amber-100">
          <Icon name="shield" size={16} className="mt-0.5 shrink-0" />
          <p>
            Checkout is not configured on this deployment yet. Plans are described exactly as they
            will be sold; no payment can be completed until the operator adds Stripe credentials.
            Nothing here simulates a successful purchase.
          </p>
        </div>
      ) : null}

      <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        {PLAN_ORDER.map((id) => {
          const plan = PLANS[id];
          return (
            <div
              key={id}
              className={`panel flex flex-col p-5 ${plan.highlight ? "border-violet-500/35 shadow-glow" : ""}`}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-[14px] font-semibold text-white">{plan.name}</h2>
                {plan.highlight ? <Badge tone="violet">Popular</Badge> : null}
              </div>
              <p className="mt-3 text-2xl font-semibold text-white">
                {plan.priceLabel}
                <span className="ml-1 text-[11px] font-normal text-mist-500">{plan.cadence}</span>
              </p>
              <p className="mt-2 text-[12px] text-mist-400">{plan.audience}</p>
              <ul className="mt-4 flex-1 space-y-2 text-[12px] leading-snug text-mist-300">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex gap-1.5">
                    <Icon name="check" size={13} className="mt-0.5 shrink-0 text-violet-400" />
                    {feature}
                  </li>
                ))}
              </ul>
              <ButtonLink
                href={id === "free" ? "/register" : "/register"}
                variant={plan.highlight ? "primary" : "secondary"}
                size="sm"
                className="mt-5 w-full"
              >
                {id === "free" ? "Start free" : plan.id === "enterprise" ? "Talk to us" : "Get started"}
              </ButtonLink>
            </div>
          );
        })}
      </div>

      <div className="panel mt-8 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-white/[0.07] text-left">
                <th className="px-5 py-3 text-[11px] font-medium uppercase tracking-[0.14em] text-mist-500">
                  Entitlement
                </th>
                {PLAN_ORDER.map((id) => (
                  <th key={id} className="px-5 py-3 text-[12px] font-medium text-mist-300">
                    {PLANS[id].name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => (
                <tr key={row.label} className="border-b border-white/[0.05] last:border-0">
                  <td className="px-5 py-3 text-[13px] text-mist-400">{row.label}</td>
                  {PLAN_ORDER.map((id) => (
                    <td key={id} className="px-5 py-3 text-[13px] text-mist-200">
                      {row.value(id)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <p className="mt-6 text-[12px] leading-relaxed text-mist-500">
        Prices are shown in USD. International checkout runs through Stripe; Razorpay is planned for
        India and is not enabled in this build. Upgrades take effect immediately and downgrades at
        the end of the billing period when billing is live.
      </p>
    </main>
  );
}
