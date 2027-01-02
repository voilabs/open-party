import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A self-contained server for the Docker image (apps/web/Dockerfile).
  output: "standalone",
  poweredByHeader: false,
  // Old addresses. The admin plans and role-wide settings now live on the roles pages.
  async redirects() {
    return [
      { source: "/app", destination: "/", permanent: true },
      // Addresses are English; the old Turkish ones still lead to the same pages.
      { source: "/kesfet", destination: "/discover", permanent: true },
      { source: "/r/:id/ayarlar", destination: "/r/:id/settings", permanent: true },
      { source: "/admin/plans", destination: "/admin/roles", permanent: true },
      { source: "/admin/:page(features|limits|access)", destination: "/admin/roles/base#settings", permanent: true },
      // Not /admin/stream itself: browsers remember that it once led to the role page for good.
      { source: "/admin/stream", destination: "/admin/streaming", permanent: false },
    ];
  },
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
