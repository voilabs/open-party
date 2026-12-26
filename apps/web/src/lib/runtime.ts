// Runtime settings the root layout writes into the page before any script runs (window.__OP__), so one built image
// serves every host. Only read in the browser: every screen that imports this is client-only.
export type Runtime = { apiUrl: string; siteUrl: string; cookieDomain: string };
declare global { interface Window { __OP__?: Runtime } }

export const RT: Runtime = (typeof window !== "undefined" && window.__OP__) || { apiUrl: "", siteUrl: "", cookieDomain: "" };

/** The server hands out its own files as "/api/…" paths (uploaded avatars, chat media): they live on the API host. */
export const absApi = <T extends string | null | undefined>(u: T): T => (typeof u === "string" && u.startsWith("/api/") ? ((RT.apiUrl + u) as T) : u);

/** The marketing site's pages (home, privacy, terms). */
export const siteUrl = (path = "") => RT.siteUrl + path;
