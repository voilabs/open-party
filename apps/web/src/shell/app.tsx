"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { tt } from "@/i18n";
import { useSession } from "@/lib/auth";
import { useDoor } from "@/lib/legal";
import { tellLanguage } from "@/lib/push";
import { Navigate } from "@/lib/router";
import { Splash } from "@/components/Splash";
import { useRoomLook } from "@/room/theme";
import { VerifyDoor } from "@/views/Auth";
import { Agree } from "@/views/Legal";
import RoomHost from "@/room/Host";

/** The signed-in part of the app. The room (RoomHost) lives here, beside the pages, so it keeps playing while
 *  someone opens another page and comes back. Settings opens without the terms, so anyone can take their data out
 *  or delete the account. */
export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Gate>{children}</Gate>
      <RoomHost />
    </>
  );
}

function Gate({ children }: { children: React.ReactNode }) {
  useRoomLook();
  const path = usePathname();
  const free = path === "/settings" || path.startsWith("/settings/");
  const door = useDoor();
  const { data, isPending, error, refetch } = useSession();
  // A failed session check (server restarting, network blip) is not "signed out": keep the page and retry.
  useEffect(() => { if (!error || data) return; const t = setInterval(() => refetch(), 3000); return () => clearInterval(t); }, [error, data, refetch]);
  const router = useRouter(); const me = data?.user.id;
  useEffect(() => { if (me) tellLanguage(me).catch(() => {}); }, [me]);
  // A pressed notification moves the open app instead of reloading it (public/sw.js).
  useEffect(() => { const sw = navigator.serviceWorker; if (!sw) return; const go = (e: MessageEvent) => { if (typeof e.data?.go === "string" && /^\/[^/\\]/.test(e.data.go)) router.push(e.data.go); }; sw.addEventListener("message", go); return () => sw.removeEventListener("message", go); }, [router]);
  if (isPending) return <Splash label={tt('common.loading')} />;
  if (!data && error) return (
    <div className="grid h-full place-items-center p-6 text-center"><div>
      <p className="font-medium">{tt('common.cant_reach_the_server')}</p>
      <p className="mt-1 text-sm text-[var(--muted)]">{tt('common.trying_again_every_few_seconds')}</p>
      <button className="mt-4 h-9 rounded-xl border border-[var(--line)] px-4 text-sm hover:bg-[var(--soft)]" onClick={() => refetch()}>{tt('common.try_now')}</button>
    </div></div>
  );
  if (!data) return <Navigate to={`/login?next=${encodeURIComponent(path)}`} replace />;
  if (!free && door === undefined) return <Splash label={tt('common.loading')} />;
  // The admin panel stays reachable without a confirmed address: that is where a broken mail server is put right.
  if (!free && door === 'verify' && !/^\/admin(\/|$)/.test(path)) return <VerifyDoor email={data.user.email} next={path} staff={(data.user as any).role === 'admin'} />;
  if (!free && door === 'terms') return <Agree />;
  return <>{children}</>;
}
