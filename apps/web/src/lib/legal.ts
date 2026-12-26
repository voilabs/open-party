import { useEffect, useSyncExternalStore } from 'react';
import { useSession } from './auth';
import { api } from './utils';

/** Has the signed-in user accepted the current terms? undefined = still asking the server, which also enforces it. */
let known: { uid: string; ok: boolean } | null = null; let asking = ''; const subs = new Set<() => void>();
const put = (uid: string, ok: boolean) => { known = { uid, ok }; subs.forEach((f) => f()); };
export async function acceptTerms(uid: string) { await api('/me/terms', { method: 'POST', json: { terms: true } }); put(uid, true); }
export function useTerms() {
  const { data } = useSession(); const uid = data?.user.id;
  const v = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => known);
  useEffect(() => { if (!uid || known?.uid === uid || asking === uid) return; asking = uid; let t = 0;
    const get = () => { api<{ accepted: boolean }>('/me/terms').then((r) => { asking = ''; if (known?.uid !== uid) put(uid, r.accepted); }).catch(() => { t = window.setTimeout(get, 3000); }); };
    get(); return () => { clearTimeout(t); if (asking === uid) asking = ''; }; }, [uid]);
  return uid && v?.uid === uid ? v.ok : undefined;
}

export type Operator = { name: string; address: string; email: string; kep: string; registry: string };
