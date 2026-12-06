"use client";

import { useRef, useState } from "react";
import { Alert, Badge, Button } from "@/components/ui";
import { Icon } from "@/components/icons";
import { cn } from "@/lib/utils";

type Agent = {
  slug: string;
  name: string;
  description: string;
  requiresApproval: boolean;
};

type Message = { role: "user" | "assistant"; content: string };

const SUGGESTIONS: Record<string, string[]> = {
  personal_assistant: [
    "What should I focus on this week to strengthen my profile?",
    "Which of my skills have no evidence attached?",
    "Summarise my current opportunities and applications.",
  ],
  identity: ["Audit my headline and about section.", "What is missing from my profile for a senior role?"],
  skill_intelligence: ["How can I evidence my PostgreSQL experience?", "Which skills should I verify next?"],
  networking: ["Who should I reach out to, and why?", "Draft a short outreach note to Diego."],
  opportunity: ["Which opportunity fits me best right now?", "Where are my real gaps for the ML role?"],
  matching: ["Explain my top people matches.", "Who would complement my project team?"],
  research: ["Structure a research brief on retrieval evaluation.", "What evidence would change this conclusion?"],
  collaboration: ["Turn my project into a 30-day milestone plan.", "What roles does my team still need?"],
  career: ["Build me a 90-day roadmap to staff engineer.", "How should I prepare for a systems interview?"],
  content: ["Draft a post about my retrieval evaluation result.", "Turn my notes into an insight with sources."],
  trust_safety: ["How do I report harassment?", "What happens after I submit a report?"],
  enterprise: ["What can my organisation admins see?", "Summarise our hiring pipeline."],
};

export function AssistantChat({
  agents,
  initialAgent,
  initialMessages,
  configured,
  model,
  remaining,
}: {
  agents: Agent[];
  initialAgent: string;
  initialMessages: Message[];
  configured: boolean;
  model: string | null;
  remaining: number;
}) {
  const [agentSlug, setAgentSlug] = useState(initialAgent);
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [setupRequired, setSetupRequired] = useState(false);
  const [quotaLeft, setQuotaLeft] = useState(remaining);
  const bottomRef = useRef<HTMLDivElement>(null);

  const agent = agents.find((entry) => entry.slug === agentSlug) ?? agents[0]!;

  async function send(text: string) {
    const message = text.trim();
    if (!message || pending) return;
    setError(null);
    setPending(true);
    setMessages((current) => [...current, { role: "user", content: message }]);
    setInput("");
    try {
      const response = await fetch("/api/v1/ai/assistant", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ agent: agent.slug, message }),
      });
      const payload = (await response.json()) as {
        reply?: string;
        error?: string;
        setupRequired?: boolean;
        remaining?: number;
        model?: string;
      };
      if (!response.ok) {
        setError(payload.error ?? `The agent could not respond (${response.status}).`);
        setSetupRequired(Boolean(payload.setupRequired));
        setMessages((current) => current.slice(0, -1));
        return;
      }
      setMessages((current) => [...current, { role: "assistant", content: payload.reply ?? "" }]);
      if (typeof payload.remaining === "number") setQuotaLeft(payload.remaining);
      requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }));
    } catch {
      setError("Could not reach the NEXORA API. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  if (!configured) {
    return (
      <div className="panel p-6">
        <div className="flex items-center gap-2">
          <Icon name="sparkles" size={17} className="text-violet-300" />
          <h2 className="h3">AI agents are not configured</h2>
        </div>
        <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-mist-400">
          NEXORA&apos;s agent network needs an OpenAI-compatible model provider. Add{" "}
          <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[11.5px] text-mist-200">
            OPENAI_API_KEY
          </code>{" "}
          (and optionally a fallback provider) to the environment, restart the server, and the twelve agents
          will appear here. Matching, discovery and every other workflow already work without AI — they are
          computed from your graph.
        </p>
        <div className="mt-4 rounded-xl border border-white/[0.07] bg-white/[0.02] px-4 py-3 text-[12px] text-mist-400">
          No feature on this page pretends to work. When a provider is missing, requests fail visibly with a
          503 instead of returning fabricated answers.
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
      <aside className="panel h-fit p-3">
        <p className="px-2 pb-2 text-[10px] font-medium uppercase tracking-[0.16em] text-mist-500">
          Agent network
        </p>
        <ul className="space-y-0.5">
          {agents.map((entry) => (
            <li key={entry.slug}>
              <button
                type="button"
                onClick={() => setAgentSlug(entry.slug)}
                className={cn(
                  "w-full rounded-lg px-2.5 py-2 text-left transition",
                  entry.slug === agentSlug
                    ? "bg-white/[0.07] text-white"
                    : "text-mist-400 hover:bg-white/[0.04] hover:text-mist-100",
                )}
              >
                <span className="flex items-center gap-2">
                  <span className="flex-1 truncate text-[12.5px] font-medium">{entry.name}</span>
                  {entry.requiresApproval ? (
                    <span className="text-[9px] uppercase tracking-wider text-amber-300/80">approve</span>
                  ) : null}
                </span>
                <span className="mt-0.5 block line-clamp-2 text-[10.5px] leading-snug text-mist-500">
                  {entry.description}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <section className="panel flex min-h-[520px] flex-col p-4">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
          <div>
            <h2 className="text-[14px] font-semibold text-white">{agent.name}</h2>
            <p className="text-[11px] text-mist-500">{agent.description}</p>
          </div>
          <div className="flex items-center gap-2">
            {agent.requiresApproval ? <Badge tone="amber">Approval required</Badge> : null}
            <Badge tone="neutral">{quotaLeft} left today</Badge>
          </div>
        </header>

        <div className="flex-1 space-y-3 overflow-y-auto py-4">
          {messages.length === 0 ? (
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
              <p className="text-[12.5px] text-mist-300">
                This agent answers only from your own graph context: profile, evidenced skills, projects,
                organisation memberships and computed matches. It cannot invent credentials or sources, and it
                will not send or publish anything.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {(SUGGESTIONS[agent.slug] ?? SUGGESTIONS.personal_assistant!).map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => void send(suggestion)}
                    className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[11.5px] text-mist-300 transition hover:border-violet-500/30 hover:text-white"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={cn("flex gap-2.5", message.role === "user" ? "justify-end" : "justify-start")}
              >
                {message.role === "assistant" ? (
                  <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 text-violet-300">
                    <Icon name="sparkles" size={13} />
                  </span>
                ) : null}
                <div
                  className={cn(
                    "max-w-[80%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed",
                    message.role === "user"
                      ? "bg-gradient-to-br from-violet-600/80 to-electric-600/70 text-white"
                      : "border border-white/[0.07] bg-white/[0.03] text-mist-200",
                  )}
                >
                  <p className="whitespace-pre-wrap break-words">{message.content}</p>
                </div>
              </div>
            ))
          )}
          {pending ? (
            <div className="flex items-center gap-2 text-[12px] text-mist-500">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-violet-400" />
              {agent.name} is reading your graph…
            </div>
          ) : null}
          <div ref={bottomRef} />
        </div>

        {error ? (
          <div className="mb-3">
            <Alert tone={setupRequired ? "warning" : "error"}>{error}</Alert>
          </div>
        ) : null}

        <form
          onSubmit={(event) => {
            event.preventDefault();
            void send(input);
          }}
          className="flex items-end gap-2 border-t border-white/[0.06] pt-3"
        >
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void send(input);
              }
            }}
            rows={1}
            maxLength={4000}
            placeholder={`Ask the ${agent.name}…`}
            aria-label="Message the agent"
            className="input min-h-[44px] resize-none py-3"
          />
          <Button type="submit" disabled={pending || !input.trim()} className="h-11 w-11 shrink-0 p-0" aria-label="Send">
            <Icon name="send" size={16} />
          </Button>
        </form>
        <p className="mt-2 text-[10.5px] text-mist-600">
          Model: {model ?? "provider default"} · Prompts and replies are stored for your own conversation
          memory only; run metadata records tokens and cost, never content.
        </p>
      </section>
    </div>
  );
}
