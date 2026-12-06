import Link from "next/link";
import { LogoMark } from "@/components/icons";
import { ButtonLink } from "@/components/ui";

export function MarketingHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-ink-950/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-5">
        <Link href="/" className="flex items-center gap-2.5" aria-label="NEXORA home">
          <LogoMark size={30} />
          <span className="text-[15px] font-semibold tracking-[0.18em] text-white">NEXORA</span>
        </Link>

        <nav className="ml-4 hidden items-center gap-6 text-[13px] text-mist-400 md:flex" aria-label="Site">
          <Link href="/#ecosystems" className="transition hover:text-white">Ecosystems</Link>
          <Link href="/#intelligence" className="transition hover:text-white">Intelligence</Link>
          <Link href="/pricing" className="transition hover:text-white">Pricing</Link>
          <Link href="/about" className="transition hover:text-white">About</Link>
          <Link href="/contact" className="transition hover:text-white">Contact</Link>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Link
            href="/login"
            className="rounded-lg px-3 py-2 text-[13px] font-medium text-mist-300 transition hover:bg-white/[0.05] hover:text-white"
          >
            Sign in
          </Link>
          <ButtonLink href="/register" size="sm">
            Join NEXORA
          </ButtonLink>
        </div>
      </div>
    </header>
  );
}

export function MarketingFooter() {
  return (
    <footer className="border-t border-white/[0.06] bg-ink-950/60">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <LogoMark size={26} />
            <span className="text-[13px] font-semibold tracking-[0.18em] text-white">NEXORA</span>
          </div>
          <p className="mt-3 max-w-xs text-[13px] leading-relaxed text-mist-400">
            The Intelligent Network for Human Potential. Evidence-backed identities, explainable
            matching and agents that ask before they act.
          </p>
          <p className="mt-4 text-[11px] text-mist-500">
            © {new Date().getFullYear()} NEXORA. Built for global use · GDPR & DPDP aware.
          </p>
        </div>
        <FooterColumn
          title="Product"
          links={[
            ["Ecosystems", "/#ecosystems"],
            ["Intelligence engine", "/#intelligence"],
            ["Pricing", "/pricing"],
          ]}
        />
        <FooterColumn
          title="Platform"
          links={[
            ["About", "/about"],
            ["Contact", "/contact"],
            ["Sign in", "/login"],
          ]}
        />
        <FooterColumn
          title="Trust"
          links={[
            ["Privacy controls", "/about#privacy"],
            ["Responsible AI", "/about#ai"],
          ]}
        />
      </div>
    </footer>
  );
}

function FooterColumn({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-mist-500">{title}</p>
      <ul className="mt-3 space-y-2 text-[13px] text-mist-400">
        {links.map(([label, href]) => (
          <li key={href}>
            <Link href={href} className="transition hover:text-white">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
