import type { Metadata } from "next";
import { ContactForm } from "@/components/auth-forms";
import { Icon } from "@/components/icons";

export const metadata: Metadata = { title: "Contact" };

export default function ContactPage() {
  return (
    <main className="mx-auto grid max-w-5xl gap-12 px-5 py-16 md:grid-cols-[1fr_1fr] md:py-24">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-violet-300">Contact</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-[-0.03em] text-white">
          Let&apos;s build the intelligent network together.
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-mist-400">
          Whether you are an organisation exploring talent discovery, an institution deploying
          cohorts, or a builder who found a gap — we read everything.
        </p>
        <ul className="mt-8 space-y-4 text-[13px] text-mist-300">
          <li className="flex items-start gap-3">
            <span className="mt-0.5 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-violet-300">
              <Icon name="building" size={15} />
            </span>
            <div>
              <p className="font-medium text-white">Enterprise & organisations</p>
              <p className="text-mist-400">Workspaces, roles, analytics and dedicated AI quotas.</p>
            </div>
          </li>
          <li className="flex items-start gap-3">
            <span className="mt-0.5 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-violet-300">
              <Icon name="shield" size={15} />
            </span>
            <div>
              <p className="font-medium text-white">Trust & safety</p>
              <p className="text-mist-400">
                Report abuse from any post, profile or message. Escalations reach the moderation queue.
              </p>
            </div>
          </li>
          <li className="flex items-start gap-3">
            <span className="mt-0.5 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-violet-300">
              <Icon name="globe" size={15} />
            </span>
            <div>
              <p className="font-medium text-white">Global availability</p>
              <p className="text-mist-400">English-first. Localisation and Razorpay are on the roadmap.</p>
            </div>
          </li>
        </ul>
      </div>

      <div className="panel p-6">
        <h2 className="h3">Send a message</h2>
        <p className="mt-1 text-[12.5px] text-mist-500">
          Messages are recorded for the team even when email delivery is not configured.
        </p>
        <div className="mt-5">
          <ContactForm />
        </div>
      </div>
    </main>
  );
}
