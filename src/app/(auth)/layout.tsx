import Link from "next/link";
import { LogoMark, Icon } from "@/components/icons";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-[100dvh] lg:grid-cols-[1.05fr_0.95fr]">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <Link href="/" className="flex w-fit items-center gap-2.5" aria-label="NEXORA home">
          <LogoMark size={30} />
          <span className="text-[14px] font-semibold tracking-[0.18em] text-white">NEXORA</span>
        </Link>
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[420px] animate-fade-up">{children}</div>
        </div>
        <p className="text-center text-[11px] text-mist-500">
          Evidence-backed identities · Explainable matching · You approve every action
        </p>
      </div>

      <div className="relative hidden overflow-hidden border-l border-white/[0.06] bg-ink-900/40 lg:block">
        <div className="absolute inset-0 grid-fade opacity-60" aria-hidden="true" />
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(700px 420px at 70% 20%, rgba(124,92,255,0.22), transparent 65%), radial-gradient(600px 400px at 20% 90%, rgba(47,140,255,0.16), transparent 60%)",
          }}
          aria-hidden="true"
        />
        <div className="relative flex h-full flex-col justify-center px-14">
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-violet-300">
            The intelligent network
          </p>
          <h2 className="mt-4 max-w-md text-4xl font-semibold leading-[1.1] tracking-[-0.03em] text-white">
            Build a graph of what you can actually do.
          </h2>
          <p className="mt-4 max-w-sm text-[14px] leading-relaxed text-mist-400">
            Skills with evidence. Opportunities with reasons. Agents that prepare the work and wait
            for your approval before they act.
          </p>
          <ul className="mt-9 space-y-4">
            {[
              ["shield", "Privacy-first by default — you control visibility"],
              ["sparkles", "12 specialist agents on a single model gateway"],
              ["chart", "Token and cost transparency on every run"],
            ].map(([icon, label]) => (
              <li key={label} className="flex items-center gap-3 text-[13px] text-mist-300">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-violet-300">
                  <Icon name={icon as "shield"} size={15} />
                </span>
                {label}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
