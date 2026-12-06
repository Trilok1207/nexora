"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Icon, type IconName } from "@/components/icons";

export type NavItem = {
  href: string;
  label: string;
  icon: IconName;
  badge?: number;
  exact?: boolean;
};

export function ShellNav({
  items,
  active,
  className,
}: {
  items: NavItem[];
  active?: string;
  className?: string;
}) {
  const pathname = usePathname() ?? "";
  return (
    <ul className={cn("space-y-0.5", className)}>
      {items.map((item) => {
        const current =
          active === item.href ||
          (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={current ? "page" : undefined}
              className={cn(
                "group flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] transition",
                current
                  ? "bg-white/[0.07] font-medium text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.05)]"
                  : "text-mist-400 hover:bg-white/[0.04] hover:text-mist-100",
              )}
            >
              <Icon
                name={item.icon}
                size={17}
                className={current ? "text-violet-300" : "text-mist-500 group-hover:text-mist-300"}
              />
              <span className="flex-1 truncate">{item.label}</span>
              {item.badge ? (
                <span className="rounded-full bg-violet-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-violet-200">
                  {item.badge > 9 ? "9+" : item.badge}
                </span>
              ) : null}
              {current ? <span className="h-1 w-1 rounded-full bg-violet-400" /> : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
