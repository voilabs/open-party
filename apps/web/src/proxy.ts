import { NextResponse, type NextRequest } from "next/server";

// Security headers for every page, with a fresh script nonce per request. The API host comes from the runtime
// environment, so the same image works locally (http) and in production (https).
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  const api = (process.env.API_URL || "http://api.openparty.localhost:8080").replace(/\/$/, "");
  const ws = api.replace(/^http/, "ws");
  const https = api.startsWith("https://");
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    // Radix and sonner position things with inline style attributes, which a nonce cannot cover.
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${api} https://*.giphy.com https://cdn.jsdelivr.net https://fonts.gstatic.com`,
    `media-src 'self' blob: ${api}`,
    "font-src 'self'",
    // Region pings time each worker region's own address (any https host the admin adds).
    `connect-src 'self' ${api} ${ws} https: wss:${dev ? " ws:" : ""}`,
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    `form-action 'self' ${api}`,
    "frame-ancestors 'none'",
    ...(https ? ["upgrade-insecure-requests"] : []),
  ].join("; ");

  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set("Content-Security-Policy", csp);
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Permissions-Policy", "camera=(self), microphone=(self), geolocation=()");
  return res;
}

export const config = {
  matcher: [
    { source: "/((?!_next/static|_next/image|favicon.svg|icons/).*)", missing: [{ type: "header", key: "next-router-prefetch" }, { type: "header", key: "purpose", value: "prefetch" }] },
  ],
};
