import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: process.env.NEXT_STANDALONE === "1" ? "standalone" : undefined,
  async redirects() {
    return [
      { source: "/dashboard", destination: "/live" },
      { source: "/moderation/:type", destination: "/live/moderation/:type" },
      { source: "/history", destination: "/live/history" },
      { source: "/review-queue", destination: "/live/reviews" },
      { source: "/analytics", destination: "/live/admin/analytics" },
      { source: "/users", destination: "/live/admin/users" },
      { source: "/policies", destination: "/live/admin/policies" },
      { source: "/settings", destination: "/live/profile" },
      {
        source: "/submissions/:id/rewrite",
        destination: "/live/submissions/:id",
      },
      { source: "/submissions/:id", destination: "/live/submissions/:id" },
    ].map((route) => ({ ...route, permanent: true }));
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
          },
        ],
      },
    ];
  },
  distDir: process.env.NEXT_DIST_DIR || ".next",
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
