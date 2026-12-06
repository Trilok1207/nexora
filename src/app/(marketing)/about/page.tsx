import type { Metadata } from "next";
import { ButtonLink, Card } from "@/components/ui";
import { Icon } from "@/components/icons";

export const metadata: Metadata = { title: "About" };

const PRINCIPLES = [
  {
    icon: "shield" as const,
    title: "Evidence before adjectives",
    body: "A skill can carry a repository, certificate or measurable outcome. NEXORA never invents one, and agents are explicitly forbidden from doing so.",
  },
  {
    icon: "compass" as const,
    title: "Explainable by construction",
    body: "Recommendations show the skills, communities and context behind them. There is no universal human-worth score, and protected attributes are never inputs.",
  },
  {
    icon: "user" as const,
    title: "Human agency",
    body: "Agents prepare, draft and analyse. Sending a message, publishing, applying or changing a plan requires an explicit action from the member.",
  },
  {
    icon: "lock" as const,
    title: "Private by default",
    body: "Visibility is a setting, not a surprise. AI retrieval is permission-scoped, and organisation data never crosses tenant boundaries.",
  },
];

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-5xl px-5 py-16 md:py-24">
      <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-violet-300">About NEXORA</p>
      <h1 className="mt-3 max-w-3xl text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-white md:text-5xl">
        A network built on what people can prove — and what they could become.
      </h1>
      <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-mist-300">
        NEXORA exists because professional networks optimise for attention while careers are decided
        by evidence. We connect identity, opportunity, collaboration and knowledge into a single
        graph, then apply AI where it genuinely helps: surfacing fit, naming gaps, drafting work and
        summarising research — never manufacturing credibility.
      </p>

      <div className="mt-12 grid gap-4 sm:grid-cols-2">
        {PRINCIPLES.map((principle) => (
          <Card key={principle.title}>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-violet-500/10 text-violet-300 ring-1 ring-violet-500/20">
              <Icon name={principle.icon} size={17} />
            </span>
            <h2 className="mt-3 text-[15px] font-semibold text-white">{principle.title}</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-mist-400">{principle.body}</p>
          </Card>
        ))}
      </div>

      <section id="ai" className="mt-16 scroll-mt-24">
        <h2 className="text-2xl font-semibold text-white">Responsible AI</h2>
        <div className="mt-4 space-y-3 text-[14px] leading-relaxed text-mist-400">
          <p>
            Every agent request passes through a central model gateway that enforces a system policy:
            grounded answers only, no fabricated credentials, no unsupported citations, no actions
            without approval. Agent runs record the model, provider, token counts and cost — never the
            prompt or private content.
          </p>
          <p>
            Retrieval is permission-aware. An agent sees the member&apos;s own profile, their projects
            and the organisations they belong to. It never receives another tenant&apos;s data, and
            organisation administrators can audit AI usage in the admin console.
          </p>
          <p>
            When a deployment has no model credentials configured, AI features fail visibly and say
            so. Deterministic matching still works, because it is computed from the graph rather than
            generated.
          </p>
        </div>
      </section>

      <section id="privacy" className="mt-12 scroll-mt-24">
        <h2 className="text-2xl font-semibold text-white">Privacy, GDPR and DPDP</h2>
        <div className="mt-4 space-y-3 text-[14px] leading-relaxed text-mist-400">
          <p>
            NEXORA is designed data-minimising: you choose profile visibility (public, connections or
            private), control which skills carry evidence links, and can export or delete your account
            data from Settings. Consent records are persisted separately so a withdrawal is auditable.
          </p>
          <p>
            Passwords are hashed with scrypt and salted per user. Sessions are HTTP-only cookies backed
            by hashed tokens in the database and can be revoked instantly. Mutating endpoints are
            origin-checked, inputs are validated, and privileged actions are written to an audit log.
          </p>
          <p className="text-[13px] text-mist-500">
            This build is a working foundation, not a certification. A production launch requires a
            data processing agreement, documented retention periods, a breach process and a DPIA for
            the AI features.
          </p>
        </div>
      </section>

      <section id="terms" className="mt-12 scroll-mt-24">
        <h2 className="text-2xl font-semibold text-white">Terms of use</h2>
        <p className="mt-4 text-[14px] leading-relaxed text-mist-400">
          NEXORA is for professional discovery and collaboration. Impersonation, fabricated
          credentials, harassment, scraping and automated abuse are prohibited and can be reported
          from any profile, post or message. The team may restrict accounts that violate these rules,
          and every moderation action is logged.
        </p>
      </section>

      <div className="mt-14 flex flex-wrap gap-3">
        <ButtonLink href="/register" size="lg" icon="arrowRight">
          Create your identity
        </ButtonLink>
        <ButtonLink href="/contact" size="lg" variant="secondary">
          Talk to the team
        </ButtonLink>
      </div>
    </main>
  );
}
