import { requireUser } from "@/lib/auth";
import { all } from "@/lib/db";
import { AGENTS } from "@/lib/ai/agents";
import { aiUsage } from "@/lib/ai/runtime";
import { gatewayStatus } from "@/lib/ai/gateway";
import { planFor } from "@/lib/plans";
import { AssistantChat } from "@/components/assistant-chat";
import { Stat } from "@/components/ui";
import { Icon } from "@/components/icons";

export const metadata = { title: "AI assistant" };

export default async function AssistantPage({
  searchParams,
}: {
  searchParams: Promise<{ agent?: string }>;
}) {
  const user = await requireUser("/app/assistant");
  const { agent } = await searchParams;
  const initialAgent = AGENTS.find((entry) => entry.slug === agent)?.slug ?? "personal_assistant";

    const history = (
    await all<{ role: "user" | "assistant"; content: string }>(
      `SELECT role, content FROM assistant_messages
         WHERE user_id = ? AND agent_slug = ?
         ORDER BY created_at DESC LIMIT 20`,
      user.id,
      initialAgent,
    )
  ).reverse();

  const gateway = gatewayStatus();
  const usage = await aiUsage(user.id);
  const plan = planFor(user.plan);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">Intelligence workspace</h1>
          <p className="mt-1 max-w-2xl text-[13.5px] text-mist-400">
            Twelve specialist agents, one permission boundary. They read your graph, cite your evidence, and
            never act on your behalf without approval.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[11.5px] text-mist-300">
          <Icon name="shield" size={13} className="text-violet-300" />
          {gateway.configured ? `Provider: ${gateway.primaryModel}` : "Provider not configured"}
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Agent messages today" value={`${usage.today}/${usage.limit}`} hint={`${plan.name} plan`} />
        <Stat label="Last 7 days" value={usage.last7Days.reduce((total, day) => total + day.runs, 0)} hint="Successful runs" />
        <Stat
          label="Model spend"
          value={`$${(usage.totalCostMicros / 1_000_000).toFixed(4)}`}
          hint="Recorded from provider usage"
        />
      </div>

      <AssistantChat
        agents={AGENTS.map((entry) => ({
          slug: entry.slug,
          name: entry.name,
          description: entry.description,
          requiresApproval: entry.requiresApproval,
        }))}
        initialAgent={initialAgent}
        initialMessages={history}
        configured={gateway.configured}
        model={gateway.primaryModel}
        remaining={Math.max(0, usage.limit - usage.today)}
      />

      <section className="panel p-4">
        <h2 className="text-[13px] font-semibold text-white">What agents can and cannot do</h2>
        <div className="mt-2 grid gap-3 text-[12px] leading-relaxed text-mist-400 sm:grid-cols-2">
          <ul className="space-y-1.5">
            <li>· Explain matches using the specific skills and context behind them.</li>
            <li>· Draft messages, posts and roadmaps for you to edit and send yourself.</li>
            <li>· Structure research briefs and name the evidence that would change a conclusion.</li>
          </ul>
          <ul className="space-y-1.5">
            <li>· Never fabricate credentials, employers, results or citations.</li>
            <li>· Never publish, message or apply without an explicit member action.</li>
            <li>· Never read another tenant&apos;s data or protected attributes.</li>
          </ul>
        </div>
      </section>
    </div>
  );
}
