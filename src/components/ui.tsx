import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import Link from "next/link";
import { cn, initials } from "@/lib/utils";
import { Icon, type IconName } from "@/components/icons";

/* ---------------------------------- Button --------------------------------- */

type Variant = "primary" | "secondary" | "ghost" | "danger" | "outline";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-gradient-to-r from-violet-600 to-electric-500 text-white shadow-[0_10px_30px_-12px_rgba(124,92,255,0.8)] hover:brightness-110 active:brightness-95",
  secondary:
    "border border-white/10 bg-white/[0.06] text-mist-100 hover:border-white/20 hover:bg-white/[0.1]",
  outline:
    "border border-violet-500/40 bg-violet-500/[0.06] text-violet-200 hover:bg-violet-500/[0.14]",
  ghost: "text-mist-300 hover:bg-white/[0.06] hover:text-white",
  danger: "border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20",
};

const SIZES: Record<Size, string> = {
  sm: "h-8 gap-1.5 rounded-lg px-3 text-[13px]",
  md: "h-10 gap-2 rounded-xl px-4 text-sm",
  lg: "h-12 gap-2 rounded-xl px-6 text-[15px]",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return (
    <button
      className={cn(
        "inline-flex select-none items-center justify-center font-medium transition disabled:pointer-events-none disabled:opacity-50",
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
  icon,
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
  icon?: IconName;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex select-none items-center justify-center font-medium transition",
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
    >
      {children}
      {icon ? <Icon name={icon} size={15} /> : null}
    </Link>
  );
}

/* ---------------------------------- Card ---------------------------------- */

export function Card({
  className,
  children,
  as: As = "div",
}: {
  className?: string;
  children: ReactNode;
  as?: "div" | "section" | "article" | "li";
}) {
  return <As className={cn("panel p-5", className)}>{children}</As>;
}

export function SectionHeading({
  title,
  subtitle,
  action,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-4 flex items-end justify-between gap-4", className)}>
      <div>
        <h2 className="h2">{title}</h2>
        {subtitle ? <p className="mt-1 text-sm text-mist-400">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

/* ---------------------------------- Badge --------------------------------- */

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: "neutral" | "violet" | "blue" | "green" | "amber" | "rose";
  className?: string;
}) {
  const tones = {
    neutral: "border-white/10 bg-white/[0.05] text-mist-300",
    violet: "border-violet-500/30 bg-violet-500/10 text-violet-300",
    blue: "border-electric-500/30 bg-electric-500/10 text-electric-400",
    green: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
    amber: "border-amber-500/30 bg-amber-500/10 text-amber-300",
    rose: "border-rose-500/30 bg-rose-500/10 text-rose-300",
  } as const;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/* --------------------------------- Avatar --------------------------------- */

export function Avatar({
  name,
  hue = 262,
  size = 40,
  className,
}: {
  name: string;
  hue?: number;
  size?: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white/95 ring-1 ring-white/15",
        className,
      )}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        background: `linear-gradient(140deg, hsl(${hue} 68% 44%), hsl(${(hue + 52) % 360} 78% 30%))`,
      }}
    >
      {initials(name)}
    </span>
  );
}

/* --------------------------------- Inputs --------------------------------- */

export function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className="label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint && !error ? <p className="mt-1.5 text-xs text-mist-500">{hint}</p> : null}
      {error ? (
        <p className="mt-1.5 text-xs text-rose-400" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn("input", className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn("input min-h-[96px] resize-y", className)} {...props} />;
}

export function Select({
  className,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn("input appearance-none pr-9", className)} {...props}>
      {children}
    </select>
  );
}

/* --------------------------------- Alerts --------------------------------- */

export function Alert({
  children,
  tone = "info",
  title,
}: {
  children?: ReactNode;
  tone?: "info" | "success" | "error" | "warning";
  title?: string;
}) {
  const tones = {
    info: "border-electric-500/25 bg-electric-500/[0.07] text-mist-200",
    success: "border-emerald-500/25 bg-emerald-500/[0.07] text-emerald-100",
    error: "border-rose-500/30 bg-rose-500/[0.08] text-rose-100",
    warning: "border-amber-500/25 bg-amber-500/[0.07] text-amber-100",
  } as const;
  const icons = {
    info: "sparkles",
    success: "check",
    error: "close",
    warning: "shield",
  } as const;
  return (
    <div className={cn("flex gap-3 rounded-xl border px-4 py-3 text-sm", tones[tone])} role="status">
      <Icon name={icons[tone]} size={17} className="mt-0.5 shrink-0 opacity-80" />
      <div>
        {title ? <p className="font-medium">{title}</p> : null}
        {children ? <div className={cn(title && "mt-1", "text-[13px] opacity-90")}>{children}</div> : null}
      </div>
    </div>
  );
}

/* -------------------------------- Empty state ------------------------------ */

export function EmptyState({
  icon = "sparkles",
  title,
  description,
  action,
}: {
  icon?: IconName;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-white/[0.015] px-6 py-12 text-center">
      <span className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-full bg-violet-500/10 text-violet-300 ring-1 ring-violet-500/20">
        <Icon name={icon} size={20} />
      </span>
      <h3 className="h3">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-mist-400">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

/* --------------------------------- Progress -------------------------------- */

export function Progress({ value, label }: { value: number; label?: string }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div>
      {label ? (
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="text-mist-400">{label}</span>
          <span className="font-medium text-mist-300">{clamped}%</span>
        </div>
      ) : null}
      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]"
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? "Progress"}
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-violet-500 to-electric-500 transition-all"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}

/* ---------------------------------- Stats --------------------------------- */

export function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="panel-quiet px-4 py-3">
      <p className="text-[11px] uppercase tracking-[0.14em] text-mist-500">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums text-white">{value}</p>
      {hint ? <p className="mt-0.5 text-[11px] text-mist-400">{hint}</p> : null}
    </div>
  );
}

/* ------------------------------- Pagination -------------------------------- */

export function Pagination({
  page,
  pageCount,
  basePath,
  query = {},
}: {
  page: number;
  pageCount: number;
  basePath: string;
  query?: Record<string, string | undefined>;
}) {
  if (pageCount <= 1) return null;
  const buildHref = (next: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value) params.set(key, value);
    }
    if (next > 1) params.set("page", String(next));
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };
  return (
    <nav className="mt-6 flex items-center justify-between" aria-label="Pagination">
      {page > 1 ? (
        <ButtonLink href={buildHref(page - 1)} variant="secondary" size="sm">
          Previous
        </ButtonLink>
      ) : (
        <span className="text-xs text-mist-500">Page {page} of {pageCount}</span>
      )}
      {page < pageCount ? (
        <ButtonLink href={buildHref(page + 1)} variant="secondary" size="sm">
          Next
        </ButtonLink>
      ) : (
        <span className="text-xs text-mist-500">End of results</span>
      )}
    </nav>
  );
}
