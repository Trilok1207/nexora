import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#05070d",
          900: "#070b14",
          850: "#0a0f1c",
          800: "#0d1322",
          700: "#121a2d",
          600: "#1a2440",
        },
        violet: {
          400: "#a78bfa",
          500: "#8b5cf6",
          600: "#7c5cff",
          700: "#6538e8",
        },
        electric: {
          300: "#8cc4ff",
          400: "#5aa9ff",
          500: "#2f8cff",
          600: "#1268e0",
        },
        mist: {
          100: "#eef1f8",
          200: "#d7dcea",
          300: "#aab2c8",
          400: "#8b93a7",
          500: "#6b7385",
          600: "#596071",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "SF Pro Text",
          "Segoe UI Variable",
          "Segoe UI",
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
        mono: ["JetBrains Mono", "Cascadia Code", "Consolas", "monospace"],
      },
      boxShadow: {
        panel: "0 1px 0 0 rgba(255,255,255,0.04) inset, 0 24px 60px -30px rgba(0,0,0,0.9)",
        glow: "0 0 0 1px rgba(124,92,255,0.35), 0 20px 60px -20px rgba(124,92,255,0.45)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "pulse-soft": {
          "0%,100%": { opacity: "0.55" },
          "50%": { opacity: "1" },
        },
        drift: {
          "0%,100%": { transform: "translate3d(0,0,0)" },
          "50%": { transform: "translate3d(0,-14px,0)" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.5s cubic-bezier(0.2,0.8,0.2,1) both",
        "pulse-soft": "pulse-soft 2.6s ease-in-out infinite",
        drift: "drift 9s ease-in-out infinite",
      },
    },
  },
  plugins: [],
} satisfies Config;
