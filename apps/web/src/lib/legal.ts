import { useEffect, useSyncExternalStore } from 'react';
import { useSession } from './auth';
import { api } from './utils';

/** May the signed-in user go in? Asked from the server, which also enforces it: first a confirmed email address where one is
 *  required ('verify'), then the current terms ('terms'). undefined = still asking. */
export type Door = 'open' | 'verify' | 'terms';
let known: { uid: string; door: Door } | null = null; let asking = ''; const subs = new Set<() => void>();
const put = (uid: string, door: Door) => { if (known?.uid === uid && known.door === door) return; known = { uid, door }; subs.forEach((f) => f()); };
const ask = async (uid: string) => { const r = await api<{ accepted: boolean; verify?: boolean }>('/me/terms'); put(uid, r.verify ? 'verify' : r.accepted ? 'open' : 'terms'); };
export async function acceptTerms(uid: string) { await api('/me/terms', { method: 'POST', json: { terms: true } }); await ask(uid).catch(() => put(uid, 'open')); }
/** Has the address been confirmed meanwhile, or is it asked for from now on? */
export const askDoor = async () => { if (known) await ask(known.uid); };
if (typeof window !== 'undefined') window.addEventListener('op:verify', () => { askDoor().catch(() => {}); });
export function useDoor() {
  const { data } = useSession(); const uid = data?.user.id;
  const v = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => known);
  useEffect(() => { if (!uid || known?.uid === uid || asking === uid) return; asking = uid; let t = 0;
    const get = () => { ask(uid).then(() => { asking = ''; }).catch(() => { t = window.setTimeout(get, 3000); }); };
    get(); return () => { clearTimeout(t); if (asking === uid) asking = ''; }; }, [uid]);
  return uid && v?.uid === uid ? v.door : undefined;
}

/** When the confirmation link last went out to an address: every page that offers it waits the same minute. */
export const verifySent = {
  at: (email: string) => (typeof window === 'undefined' ? 0 : Number(sessionStorage.getItem(`verify:sent:${email}`)) || 0),
  now: (email: string) => { const t = Date.now(); sessionStorage.setItem(`verify:sent:${email}`, String(t)); return t; },
};

export type Operator = { name: string; address: string; email: string; kep: string; registry: string };
