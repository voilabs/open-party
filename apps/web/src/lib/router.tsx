"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Sends the browser to `to` once rendered, for a screen that decides on the client where it belongs. */
export function Navigate({ to, replace }: { to: string; replace?: boolean }) {
  const router = useRouter();
  useEffect(() => { if (replace) router.replace(to); else router.push(to); }, [router, to, replace]);
  return null;
}
