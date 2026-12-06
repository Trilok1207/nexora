import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "NEXORA — The Intelligent Network for Human Potential",
    template: "%s · NEXORA",
  },
  description:
    "NEXORA connects people, skills, projects, opportunities and knowledge into an explainable Human Capability Graph — with AI agents that work for you, not on you.",
  applicationName: "NEXORA",
  keywords: [
    "professional network",
    "capability graph",
    "AI agents",
    "opportunity matching",
    "talent discovery",
  ],
  openGraph: {
    title: "NEXORA — The Intelligent Network for Human Potential",
    description:
      "Discover people, build evidence-backed identities, find opportunities, form teams and create knowledge — in one intelligent network.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#05070d",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
