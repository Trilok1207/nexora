import Link from "next/link";
import { graphStats } from "@/lib/intelligence";
import { AGENTS } from "@/lib/ai/agents";
import { PLANS } from "@/lib/plans";
import { ButtonLink, Card } from "@/components/ui";
import { Icon, LogoMark, type IconName } from "@/components/icons";

export const dynamic = "force-dynamic";

const ECOSYSTEMS: {
  key: string;
  name: string;
  description: string;
  icon: IconName;
  points: string[];
}[] = [
  {
    key: "identity",
    name: "Identity Intelligence",
    description:
      "A professional identity built on evidence, not adjectives. Every claim can point to the work behind it.",
    icon: "user",
    points: ["Evidence-backed skills", "Portfolio & achievements", "Privacy controls"],
  },
  {
    key: "social",
    name: "Social Networking",
    description:
      "A feed ranked by relevance to your goals, with communities that stay on topic and discovery that explains itself.",
    icon: "users",
    points: ["Goal-aware feed", "Communities", "Explainable discovery"],
  },
  {
    key: "opportunity",
    name: "Opportunity Intelligence",
    description:
      "Jobs, research, mentorship, hackathons and startup roles matched against what you can prove — with gaps named honestly.",
    icon: "briefcase",
    points: ["Skill-based matching", "Application pipeline", "Gap analysis"],
  },
  {
    key: "collaboration",
    name: "Collaboration & Creation",
    description:
      "Turn intent into projects: workspaces, milestones, tasks and team composition based on complementary capability.",
    icon: "layers",
    points: ["Projects & tasks", "Team formation", "Shared workspaces"],
  },
  {
    key: "knowledge",
    name: "Collective Intelligence",
    description:
      "Structured discussions and source-backed research summaries, so knowledge compounds instead of scrolling away.",
    icon: "book",
    points: ["Knowledge hub", "Structured threads", "Cited summaries"],
  },
];

const WORKFLOW = [
  ["Discover", "people who share or complement your capability graph"],
  ["Build", "an identity where skills carry evidence"],
  ["Find", "opportunities scored against your real skills"],
  ["Form", "teams that fill each other's gaps"],
  ["Create", "projects with milestones and tasks"],
  ["Share", "knowledge with sources attached"],
  ["Achieve", "outcomes you can point to"],
];

export default async function LandingPage() {
  const stats = await graphStats();
  const proPlans = [PLANS.free, PLANS.pro, PLANS.ai_premium];

  return (
    <main>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 grid-fade opacity-70" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 pb-16 pt-16 md:grid-cols-[1.05fr_0.95fr] md:pb-24 md:pt-24">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-violet-500/25 bg-violet-500/[0.08] px-3 py-1 text-[11px] font-medium tracking-[0.04em] text-violet-200">
              <span className="h-1.5 w-1.5 rounded-full bg-violet-400 animate-pulse-soft" />
              Human Capability Graph · live
            </span>
            <h1 className="mt-5 text-[2.6rem] font-semibold leading-[1.05] tracking-[-0.03em] text-white md:text-[4.1rem]">
              The network that <span className="gradient-text">understands</span> what you can build.
            </h1>
            <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-mist-300 md:text-base">
              NEXORA connects people, skills, projects, opportunities and knowledge into one
              intelligent graph — then puts twelve specialist agents behind it. Evidence first,
              explanations always, and nothing acts without your approval.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <ButtonLink href="/register" size="lg" icon="arrowRight">
                Create your identity
              </ButtonLink>
              <ButtonLink href="/login" size="lg" variant="secondary">
                Sign in
              </ButtonLink>
            </div>
            <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-white/[0.07] pt-6">
              {[
                ["People", stats.people],
                ["Skill links", stats.links],
                ["Open opportunities", stats.opportunities],
              ].map(([label, value]) => (
                <div key={String(label)}>
                  <dt className="text-[11px] uppercase tracking-[0.14em] text-mist-500">{label}</dt>
                  <dd className="mt-1 text-2xl font-semibold tabular-nums text-white">
                    {Number(value).toLocaleString("en-US")}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <CapabilityGraphCard />
        </div>
      </section>

      {/* Ecosystems */}
      <section id="ecosystems" className="mx-auto max-w-6xl px-5 py-16 md:py-24">
        <div className="max-w-2xl">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-violet-300">
            Five ecosystems, one graph
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.02em] text-white md:text-4xl">
            Not a feed with job ads. An operating layer for human potential.
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-mist-400">
            Each ecosystem feeds the same graph. A verified skill changes your matches, your team
            suggestions, your opportunities and the knowledge you can contribute to.
          </p>
        </div>
        <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {ECOSYSTEMS.map((ecosystem, index) => (
            <Card
              key={ecosystem.key}
              className={`panel-hover animate-fade-up ${index === 0 ? "lg:col-span-2" : ""}`}
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/10 text-violet-300 ring-1 ring-violet-500/20">
                <Icon name={ecosystem.icon} size={19} />
              </span>
              <h3 className="mt-4 text-[15px] font-semibold text-white">{ecosystem.name}</h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-mist-400">{ecosystem.description}</p>
              <ul className="mt-4 flex flex-wrap gap-1.5">
                {ecosystem.points.map((point) => (
                  <li key={point} className="chip">
                    {point}
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      </section>

      {/* Intelligence engine */}
      <section id="intelligence" className="border-y border-white/[0.06] bg-white/[0.015]">
        <div className="mx-auto max-w-6xl px-5 py-16 md:py-24">
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-electric-400">
                Multi-agent intelligence
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.02em] text-white md:text-4xl">
                Twelve agents. One permission boundary.
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-mist-400">
                A central model gateway routes each request across commercial or self-hosted
                providers, with fallbacks, token accounting and per-plan quotas. Agents only read
                what you are allowed to see, and anything consequential — sending a message,
                publishing, applying — waits for your approval.
              </p>
              <ul className="mt-6 space-y-3 text-[13px] text-mist-300">
                {[
                  "No fabricated credentials, employers or citations",
                  "Deterministic matching you can audit",
                  "Per-run token and cost tracking",
                  "Provider-independent: swap models without rewrites",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Icon name="check" size={15} className="mt-0.5 text-emerald-400" />
                    {item}
                  </li>
                ))}
              </ul>
              <div className="mt-7">
                <ButtonLink href="/register" variant="outline" icon="arrowRight">
                  Try the agent network
                </ButtonLink>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {AGENTS.slice(0, 8).map((agent) => (
                <div key={agent.slug} className="panel-quiet p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[13px] font-medium text-white">{agent.name}</p>
                    {agent.requiresApproval ? (
                      <span className="text-[10px] uppercase tracking-wider text-amber-300/80">approval</span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-[12px] leading-snug text-mist-400">{agent.description}</p>
                </div>
              ))}
              <div className="panel-quiet flex items-center gap-2 p-4 text-[12px] text-mist-400">
                <Icon name="plus" size={14} className="text-violet-300" />
                Four more agents inside the workspace
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Workflow */}
      <section className="mx-auto max-w-6xl px-5 py-16 md:py-24">
        <div className="max-w-2xl">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-violet-300">
            The core loop
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.02em] text-white md:text-4xl">
            From discovery to outcome, without losing the thread.
          </h2>
        </div>
        <ol className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW.map(([verb, rest], index) => (
            <li key={verb} className="panel p-5">
              <span className="font-mono text-[11px] text-violet-400">
                {String(index + 1).padStart(2, "0")}
              </span>
              <p className="mt-2 text-[15px] font-semibold text-white">{verb}</p>
              <p className="mt-1 text-[13px] leading-relaxed text-mist-400">{rest}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Pricing preview */}
      <section className="border-t border-white/[0.06] bg-white/[0.015]">
        <div className="mx-auto max-w-6xl px-5 py-16 md:py-24">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-electric-400">
                Pricing
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.02em] text-white">
                Start free. Add intelligence when it pays for itself.
              </h2>
            </div>
            <Link href="/pricing" className="text-[13px] font-medium text-violet-300 hover:text-violet-200">
              Compare all plans →
            </Link>
          </div>
          <div className="mt-9 grid gap-4 md:grid-cols-3">
            {proPlans.map((plan) => (
              <div
                key={plan.id}
                className={`panel p-6 ${plan.highlight ? "border-violet-500/35 shadow-glow" : ""}`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-[15px] font-semibold text-white">{plan.name}</h3>
                  {plan.highlight ? (
                    <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] font-medium text-violet-200">
                      Most popular
                    </span>
                  ) : null}
                </div>
                <p className="mt-3 text-3xl font-semibold tracking-tight text-white">
                  {plan.priceLabel}
                  <span className="ml-1 text-xs font-normal text-mist-500">{plan.cadence}</span>
                </p>
                <p className="mt-2 text-[13px] text-mist-400">{plan.tagline}</p>
                <ul className="mt-4 space-y-2 text-[12.5px] text-mist-300">
                  {plan.features.slice(0, 3).map((feature) => (
                    <li key={feature} className="flex gap-2">
                      <Icon name="check" size={14} className="mt-0.5 shrink-0 text-violet-400" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <ButtonLink
                  href="/register"
                  variant={plan.highlight ? "primary" : "secondary"}
                  size="sm"
                  className="mt-5 w-full"
                >
                  {plan.id === "free" ? "Start free" : `Choose ${plan.name}`}
                </ButtonLink>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="panel relative overflow-hidden p-8 text-center md:p-14">
          <div
            className="pointer-events-none absolute inset-0 opacity-80"
            style={{
              background:
                "radial-gradient(600px 200px at 50% 0%, rgba(124,92,255,0.22), transparent 70%)",
            }}
            aria-hidden="true"
          />
          <div className="relative">
            <LogoMark size={40} />
            <h2 className="mx-auto mt-5 max-w-2xl text-3xl font-semibold tracking-[-0.02em] text-white md:text-4xl">
              Your potential deserves better than a keyword search.
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-[15px] text-mist-400">
              Build an identity with evidence, get matches with reasons, and let agents handle the
              busywork — with your approval on every consequential step.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <ButtonLink href="/register" size="lg" icon="arrowRight">
                Join NEXORA
              </ButtonLink>
              <ButtonLink href="/pricing" size="lg" variant="secondary">
                See pricing
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

function CapabilityGraphCard() {
  const nodes: { label: string; className: string; tone: string }[] = [
    { label: "Skills", className: "left-[4%] top-[12%]", tone: "text-violet-200" },
    { label: "Projects", className: "right-[2%] top-[6%]", tone: "text-electric-400" },
    { label: "Opportunities", className: "right-[0%] bottom-[16%]", tone: "text-emerald-300" },
    { label: "Communities", className: "left-[2%] bottom-[10%]", tone: "text-amber-200" },
    { label: "Knowledge", className: "left-[36%] bottom-[0%]", tone: "text-sky-200" },
    { label: "Organisations", className: "right-[30%] top-[0%]", tone: "text-rose-200" },
  ];
  return (
    <div className="relative animate-fade-up">
      <div className="panel relative h-[380px] overflow-hidden p-6 md:h-[430px]">
        <div className="pointer-events-none absolute inset-0 grid-fade opacity-50" aria-hidden="true" />
        <div className="relative flex items-center justify-between">
          <span className="chip">
            <Icon name="globe" size={12} />
            Capability graph
          </span>
          <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-mist-500">
            explainable · private by default
          </span>
        </div>

        <svg
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 440 430"
          fill="none"
          aria-hidden="true"
        >
          <g stroke="rgba(167,139,250,0.28)" strokeDasharray="3 6">
            <path d="M220 215 L70 80" />
            <path d="M220 215 L375 62" />
            <path d="M220 215 L395 320" />
            <path d="M220 215 L70 340" />
            <path d="M220 215 L215 400" />
            <path d="M220 215 L330 40" />
          </g>
          <circle cx="220" cy="215" r="58" fill="rgba(124,92,255,0.08)" stroke="rgba(167,139,250,0.35)" />
          <circle cx="220" cy="215" r="96" stroke="rgba(124,92,255,0.12)" />
        </svg>

        <div className="absolute left-1/2 top-[50%] w-[132px] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-violet-500/30 bg-ink-900/90 p-3 text-center backdrop-blur">
          <p className="text-[10px] uppercase tracking-[0.14em] text-mist-500">You</p>
          <p className="mt-0.5 text-[12px] font-medium text-white">Evidence-backed</p>
          <p className="text-[10px] text-violet-300">identity</p>
        </div>

        {nodes.map((node) => (
          <span
            key={node.label}
            className={`absolute rounded-lg border border-white/10 bg-ink-900/80 px-2.5 py-1.5 text-[11px] font-medium backdrop-blur ${node.className} ${node.tone}`}
          >
            {node.label}
          </span>
        ))}

        <div className="absolute inset-x-5 bottom-5 rounded-xl border border-white/[0.07] bg-ink-950/70 p-3 backdrop-blur">
          <p className="text-[11px] text-mist-400">
            <span className="font-medium text-mist-200">Why this match?</span> Shared React · adds
            systems design · 2 shared communities
          </p>
        </div>
      </div>
    </div>
  );
}
