import type { ReactNode, SVGProps } from "react";

type IconName =
  | "home"
  | "compass"
  | "briefcase"
  | "layers"
  | "users"
  | "sparkles"
  | "bell"
  | "message"
  | "bookmark"
  | "plus"
  | "search"
  | "arrowRight"
  | "check"
  | "settings"
  | "logout"
  | "chart"
  | "shield"
  | "book"
  | "link"
  | "heart"
  | "globe"
  | "building"
  | "user"
  | "calendar"
  | "lock"
  | "send"
  | "close"
  | "external"
  | "trash"
  | "menu"
  | "filter"
  | "spark"
  | "clock";

const ICONS: Record<IconName, ReactNode> = {
  home: <path d="M3 10.7 12 3.5l9 7.2M5.7 9.6V20h12.6V9.6M9.6 20v-5.6h4.8V20" />,
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.6 8.4-2 5.2-5.2 2 2-5.2z" />
    </>
  ),
  briefcase: (
    <>
      <rect x="3" y="7.5" width="18" height="12.5" rx="2" />
      <path d="M9 7.5V5.8A1.8 1.8 0 0 1 10.8 4h2.4A1.8 1.8 0 0 1 15 5.8v1.7M3 12.5h18" />
    </>
  ),
  layers: <path d="m12 3 8.5 4.7L12 12.4 3.5 7.7zM3.5 12.2 12 16.9l8.5-4.7M3.5 16.6 12 21.3l8.5-4.7" />,
  users: (
    <>
      <circle cx="9" cy="8.5" r="3.4" />
      <path d="M2.8 20c0-3.3 2.8-5.4 6.2-5.4s6.2 2.1 6.2 5.4M16.2 5.6a3.2 3.2 0 0 1 0 6M18 14.9c2 .6 3.2 2.1 3.2 4.2" />
    </>
  ),
  sparkles: <path d="M12 3.2l1.7 4.6 4.6 1.7-4.6 1.7L12 15.8l-1.7-4.6L5.7 9.5l4.6-1.7zM18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8zM5.2 3l.6 1.6L7.4 5.2l-1.6.6L5.2 7.4l-.6-1.6L3 5.2l1.6-.6z" />,
  bell: <path d="M18 16.5H6l1.2-2.1V10a4.8 4.8 0 0 1 9.6 0v4.4zM10 19.5a2 2 0 0 0 4 0" />,
  message: <path d="M20.5 11.6a7.9 7.9 0 0 1-8.5 7.9 8.7 8.7 0 0 1-3.1-.7L4 20.3l1.5-4.6a7.8 7.8 0 0 1-.9-3.7A7.9 7.9 0 0 1 12.6 4a7.9 7.9 0 0 1 7.9 7.6z" />,
  bookmark: <path d="M6.5 4.5h11v16l-5.5-4-5.5 4z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </>
  ),
  arrowRight: <path d="M5 12h14M13 6l6 6-6 6" />,
  check: <path d="m4.5 12.5 5 5L20 7" />,
  settings: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 3v2.2M12 18.8V21M4.2 7.5l1.9 1.1M17.9 15.4l1.9 1.1M4.2 16.5l1.9-1.1M17.9 8.6l1.9-1.1" />
    </>
  ),
  logout: <path d="M14.5 4.5H19a1.5 1.5 0 0 1 1.5 1.5v12A1.5 1.5 0 0 1 19 19.5h-4.5M10 8l-4 4 4 4M6 12h9" />,
  chart: <path d="M4 20V4M4 20h16M8 16v-4M12.5 16V8M17 16v-6" />,
  shield: <path d="M12 3.5 5 6v5.5c0 4 2.9 7.4 7 9 4.1-1.6 7-5 7-9V6zM9.2 12.2l2 2 3.6-4" />,
  book: <path d="M4.5 5.5A2 2 0 0 1 6.5 4H19v16H6.5a2 2 0 0 0-2 2zM4.5 18.5V5.5M8.5 8h6.5M8.5 11.5h6.5" />,
  link: <path d="M10.5 13.5a4 4 0 0 0 5.6 0l2.6-2.6a4 4 0 1 0-5.6-5.6L11.6 6.8M13.5 10.5a4 4 0 0 0-5.6 0l-2.6 2.6a4 4 0 1 0 5.6 5.6l1.5-1.5" />,
  heart: <path d="M12 20s-7.5-4.6-7.5-9.4A4.1 4.1 0 0 1 12 7.8a4.1 4.1 0 0 1 7.5 2.8C19.5 15.4 12 20 12 20z" />,
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.6 2.6 2.6 15 0 18M12 3c-2.6 2.6-2.6 15 0 18" />
    </>
  ),
  building: (
    <>
      <rect x="4" y="3.5" width="11" height="17" rx="1.5" />
      <path d="M15 9.5h4.5v11H15M7.5 7.5h4M7.5 11h4M7.5 14.5h4M7.5 18h4" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8.5" r="3.6" />
      <path d="M5.5 20c0-3.6 2.9-5.8 6.5-5.8s6.5 2.2 6.5 5.8" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5.5" width="17" height="15" rx="2" />
      <path d="M3.5 10h17M8 3.5v4M16 3.5v4" />
    </>
  ),
  lock: (
    <>
      <rect x="4.5" y="10" width="15" height="10" rx="2" />
      <path d="M8 10V7.5a4 4 0 0 1 8 0V10" />
    </>
  ),
  send: <path d="M20.5 3.5 3.8 10.2l7 2.9 2.9 7zM20.5 3.5l-6.8 16.6" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  external: <path d="M14 4h6v6M20 4l-8 8M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />,
  trash: <path d="M4.5 7h15M9.5 4h5M7 7l.8 13h8.4L17 7M10.5 10.5v6M13.5 10.5v6" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  filter: <path d="M3.5 5h17l-6.8 8v6l-3.4-2v-4z" />,
  spark: <path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
};

export function Icon({
  name,
  size = 18,
  className,
  ...props
}: { name: IconName; size?: number } & Omit<SVGProps<SVGSVGElement>, "name">) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {ICONS[name]}
    </svg>
  );
}

export function LogoMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="nexora-mark" x1="0" y1="0" x2="40" y2="40">
          <stop stopColor="#A78BFA" />
          <stop offset="0.55" stopColor="#7C5CFF" />
          <stop offset="1" stopColor="#2F8CFF" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="38" height="38" rx="11" fill="url(#nexora-mark)" opacity="0.16" />
      <rect x="1" y="1" width="38" height="38" rx="11" stroke="url(#nexora-mark)" strokeOpacity="0.5" />
      <path
        d="M12 28V13l16 15V13"
        stroke="url(#nexora-mark)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="13" r="2.3" fill="#C4B5FD" />
      <circle cx="28" cy="28" r="2.3" fill="#5AA9FF" />
    </svg>
  );
}

export type { IconName };
