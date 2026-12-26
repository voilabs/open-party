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
      { source: "/admin/:page(features|stream|limits|access)", destination: "/admin/roles/base#settings", permanent: true },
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
