import type { NextConfig } from "next";

const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'" + (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""),
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://tile.openstreetmap.org https://*.tile.openstreetmap.org",
  "font-src 'self'",
  "connect-src 'self'" + (process.env.NODE_ENV === "development" ? " ws:" : ""),
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self' https://*.moyasar.com",
].join("; ");

// On Vercel the site is the public demo unless its settings say otherwise: DEMO_MODE=0 starts it as a real service with an empty database.
const cloud = !!process.env.VERCEL;
const config: NextConfig = {
  ...(cloud ? { env: { DEMO_MODE: process.env.DEMO_MODE ?? "1", DEMO_LOCK: process.env.DEMO_LOCK ?? "1" } } : { output: "standalone" as const, outputFileTracingIncludes: { "/**": ["./node_modules/@electric-sql/pglite/dist/*"] } }),
  poweredByHeader: false,
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  outputFileTracingExcludes: { "/**": ["./node_modules/@img/**", "./node_modules/sharp/**", "./data/**", "./.e2e/**", "./dist/**", "./brand/**"] },
  images: { unoptimized: true },
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
        ],
      },
      // The booking URL is a bearer secret: keep it out of referrers, caches and search engines.
      {
        source: "/b/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "private, no-store" },
        ],
      },
    ];
  },
};
export default config;
