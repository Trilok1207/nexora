import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Database drivers are loaded at runtime, never bundled: `pg` in production
  // and PGlite (WASM Postgres) for local work without DATABASE_URL.
  serverExternalPackages: ["pg", "@electric-sql/pglite"],
  // Migrations are read from disk at runtime by src/lib/db.ts, so they must be
  // traced into the server bundle.
  outputFileTracingIncludes: {
    "/**": ["./db/migrations/**"],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "1mb",
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
