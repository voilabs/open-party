import "server-only";

// Read at request time, so one Docker image serves every environment: nothing here is baked in at build.
const trim = (v: string | undefined) => (v || "").trim().replace(/\/$/, "");

export const env = {
  /** The API as the browser reaches it (api.openparty.me). */
  apiUrl: trim(process.env.API_URL) || "http://api.openparty.localhost:8080",
  /** The API as this server reaches it: inside Docker, straight to the backend container. */
  apiInternalUrl: trim(process.env.API_INTERNAL_URL) || trim(process.env.API_URL) || "http://api.openparty.localhost:8080",
  /** The marketing site (openparty.me): home, privacy and terms live there. */
  siteUrl: trim(process.env.SITE_URL) || "http://openparty.localhost:8080",
  /** Parent domain for the shared language cookie. */
  cookieDomain: (process.env.COOKIE_DOMAIN || "").trim(),
};

/** What client components need to know: passed down from the root layout. */
export type PublicConfig = { apiUrl: string; siteUrl: string; cookieDomain: string };
export const publicConfig = (): PublicConfig => ({ apiUrl: env.apiUrl, siteUrl: env.siteUrl, cookieDomain: env.cookieDomain });
