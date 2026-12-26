import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { env } from "./env";

export type User = { id: string; name: string; email: string; username?: string | null; image?: string | null; role?: string | null };
export type Session = { user: User; session: { id: string; expiresAt: string } };

/** Who is signed in, asked from the API with the visitor's own cookie. Once per request. */
export const getSession = cache(async (): Promise<Session | null> => {
  const cookie = (await cookies()).toString();
  if (!cookie) return null;
  try {
    const r = await fetch(`${env.apiInternalUrl}/api/auth/get-session`, { headers: { cookie }, cache: "no-store" });
    if (!r.ok) return null;
    return (await r.json()) as Session | null;
  } catch {
    return null;
  }
});
