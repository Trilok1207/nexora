import Link from "next/link";
import { get } from "@/lib/db";
import { getCurrentUser, type SessionUser } from "@/lib/auth";
import { planFor } from "@/lib/plans";
import { logoutAction } from "@/lib/actions/auth";
import { Avatar, ButtonLink } from "@/components/ui";
import { Icon, LogoMark, type IconName } from "@/components/icons";
import { ShellNav, type NavItem } from "@/components/shell-nav";

export async function AppShell({
  user,
  children,
  active,
}: {
  user: SessionUser;
  children: React.ReactNode;
  active?: string;
}) {
  const unreadNotifications = Number(
    (
      await get<{ n: number }>(
        "SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL",
        user.id,
      )
    )?.n ?? 0,
  );
    const unreadMessages = Number(
    (
      await get<{ n: number }>(
        `SELECT COUNT(*) AS n FROM messages m
          JOIN conversation_members cm ON cm.conversation_id = m.conversation_id AND cm.user_id = ?
         WHERE m.sender_id <> ?
           AND (cm.last_read_at IS NULL OR m.created_at > cm.last_read_at)`,
        user.id,
        user.id,
      )
    )?.n ?? 0,
  );
  const plan = planFor(user.plan);
  const isAdminUser = user.role === "admin";

  const primary: NavItem[] = [
    { href: "/app", label: "Dashboard", icon: "home", exact: true },
    { href: "/app/feed", label: "Feed", icon: "layers" },
    { href: "/app/discover", label: "Discover", icon: "compass" },
    { href: "/app/messages", label: "Messages", icon: "message", badge: unreadMessages },
    { href: "/app/notifications", label: "Notifications", icon: "bell", badge: unreadNotifications },
  ];

  const ecosystems: NavItem[] = [
    { href: "/app/opportunities", label: "Opportunities", icon: "briefcase" },
    { href: "/app/projects", label: "Projects", icon: "layers" },
    { href: "/app/communities", label: "Communities", icon: "users" },
    { href: "/app/knowledge", label: "Knowledge hub", icon: "book" },
    { href: "/app/assistant", label: "AI assistant", icon: "sparkles" },
  ];

  const account: NavItem[] = [
    { href: `/u/${user.handle}`, label: "My profile", icon: "user" },
    { href: "/app/settings", label: "Settings & privacy", icon: "settings" },
    { href: "/app/billing", label: "Plan & billing", icon: "chart" },
  ];
  if (isAdminUser) account.push({ href: "/admin", label: "Admin console", icon: "shield" });

  const mobilePrimary: NavItem[] = [
    { href: "/app", label: "Home", icon: "home", exact: true },
    { href: "/app/discover", label: "Discover", icon: "compass" },
    { href: "/app/opportunities", label: "Opportunities", icon: "briefcase" },
    { href: "/app/messages", label: "Messages", icon: "message", badge: unreadMessages },
    { href: `/u/${user.handle}`, label: "Profile", icon: "user" },
  ];

  return (
    <div className="min-h-[100dvh] md:pl-[268px]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[268px] flex-col border-r border-white/[0.06] bg-ink-950/80 backdrop-blur-xl md:flex">
        <div className="flex h-16 items-center gap-2.5 px-5">
          <LogoMark size={32} />
          <div className="leading-tight">
            <p className="text-[15px] font-semibold tracking-[0.18em] text-white">NEXORA</p>
            <p className="text-[10px] tracking-[0.08em] text-mist-500">INTELLIGENT NETWORK</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label="Main navigation">
          <NavGroup items={primary} active={active} onDark />
          <p className="px-3 pb-1.5 pt-5 text-[10px] font-medium uppercase tracking-[0.16em] text-mist-500">
            Ecosystems
          </p>
          <NavGroup items={ecosystems} active={active} onDark />
          <p className="px-3 pb-1.5 pt-5 text-[10px] font-medium uppercase tracking-[0.16em] text-mist-500">
            Account
          </p>
          <NavGroup items={account} active={active} onDark />
        </nav>

        <div className="mx-3 mb-3 rounded-xl border border-violet-500/20 bg-gradient-to-br from-violet-600/15 to-electric-500/10 p-3.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-white">{plan.name} plan</p>
            <Icon name="sparkles" size={14} className="text-violet-300" />
          </div>
          <p className="mt-1 text-[11px] leading-snug text-mist-400">
            {plan.id === "free"
              ? `${plan.limits.aiMessagesPerDay} agent messages / day`
              : `${plan.limits.aiMessagesPerDay} agent messages / day`}
          </p>
          {plan.id === "free" ? (
            <Link href="/app/billing" className="mt-2 inline-block text-[11px] font-medium text-violet-300 hover:text-violet-200">
              Upgrade →
            </Link>
          ) : (
            <Link href="/app/billing" className="mt-2 inline-block text-[11px] font-medium text-violet-300 hover:text-violet-200">
              Manage plan →
            </Link>
          )}
        </div>

        <div className="flex items-center gap-3 border-t border-white/[0.06] px-4 py-3">
          <Link href={`/u/${user.handle}`} className="shrink-0">
            <Avatar name={user.name} hue={user.avatar_hue} size={36} />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-white">{user.name}</p>
            <p className="truncate text-[11px] text-mist-500">@{user.handle}</p>
          </div>
          <form action={logoutAction}>
            <button
              type="submit"
              aria-label="Sign out"
              className="rounded-lg p-2 text-mist-500 transition hover:bg-white/[0.06] hover:text-white"
            >
              <Icon name="logout" size={16} />
            </button>
          </form>
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-white/[0.06] bg-ink-950/80 px-4 backdrop-blur-xl md:h-16 md:px-8">
        <Link href="/app" className="flex items-center gap-2 md:hidden">
          <LogoMark size={26} />
          <span className="text-[13px] font-semibold tracking-[0.16em] text-white">NEXORA</span>
        </Link>

        <form action="/app/discover" className="relative ml-auto w-full max-w-[420px] md:ml-0">
          <Icon
            name="search"
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mist-500"
          />
          <input
            type="search"
            name="q"
            placeholder="Search people, skills, communities…"
            aria-label="Search NEXORA"
            className="input h-9 rounded-full border-white/[0.08] bg-white/[0.03] pl-9 text-[13px]"
          />
        </form>

        <div className="ml-auto flex items-center gap-1">
          <Link
            href="/app/notifications"
            aria-label={`Notifications${unreadNotifications ? `, ${unreadNotifications} unread` : ""}`}
            className="relative rounded-lg p-2 text-mist-400 transition hover:bg-white/[0.06] hover:text-white"
          >
            <Icon name="bell" size={18} />
            {unreadNotifications > 0 ? (
              <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-violet-500 ring-2 ring-ink-950" />
            ) : null}
          </Link>
          <ButtonLink href="/app/assistant" size="sm" variant="secondary" className="hidden sm:inline-flex">
            <Icon name="sparkles" size={14} />
            Assistant
          </ButtonLink>
          <Link href={`/u/${user.handle}`} className="ml-1 md:hidden">
            <Avatar name={user.name} hue={user.avatar_hue} size={30} />
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1180px] px-4 pb-28 pt-5 md:px-8 md:pb-16 md:pt-8">
        {children}
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.07] bg-ink-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
        aria-label="Mobile navigation"
      >
        <div className="mx-auto flex max-w-md items-stretch justify-between px-2">
          {mobilePrimary.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] text-mist-400 transition hover:text-white"
            >
              <span className="relative">
                <Icon name={item.icon as IconName} size={19} />
                {item.badge ? (
                  <span className="absolute -right-1.5 -top-1 h-2 w-2 rounded-full bg-violet-500" />
                ) : null}
              </span>
              {item.label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}

function NavGroup({
  items,
  active,
  onDark,
}: {
  items: NavItem[];
  active?: string;
  onDark?: boolean;
}) {
  return (
    <ShellNav
      items={items}
      active={active}
      className={onDark ? "" : undefined}
    />
  );
}
