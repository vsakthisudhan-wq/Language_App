import type { NextConfig } from "next";

// Cache Components is left off on purpose: every page here depends on the
// signed-in family, so pages are rendered per request (the classic model).
// See docs/ARCHITECTURE.md, "Decisions".
// The microphone is allowed for this site only (speaking practice); see docs/ARCHITECTURE.md.
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // PGlite (local dev database) ships WASM files; load it with plain Node require.
  serverExternalPackages: ["@electric-sql/pglite"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
