// Friends: one shared list (polled while the tab is visible), the actions on it, and knocking on a friend's private room.
import { useEffect, useSyncExternalStore } from 'react';
import { toast } from 'sonner';
import { tt } from '@/i18n';
import { api } from '@/lib/utils';
import { ask } from '@/components/ask';

export type Activity = { roomId: string; name: string | null; visibility: 'public' | 'private'; live: boolean; hasPassword: boolean; action: 'open' | 'join' | 'knock' | 'none' };
export type Friend = { id: string; name: string; username: string | null; image: string | null; activity?: Activity | null; at?: string };
export type Friends = { friends: Friend[]; incoming: Friend[]; outgoing: Friend[] };
export type Relation = 'self' | 'friends' | 'outgoing' | 'incoming' | 'none';

let data: Friends | null = null; const subs = new Set<() => void>(); let timer: ReturnType<typeof setInterval> | undefined; let users = 0;
const emit = () => subs.forEach((f) => f());
export const refreshFriends = () => api<Friends>('/friends').then((d) => { data = d; emit(); return d; }).catch(() => data);
/** The shared list; mounting the first user starts a 20 s refresh, the last one stops it. */
export function useFriends() {
  useEffect(() => { users++; if (users === 1) { refreshFriends(); timer = setInterval(() => { if (document.visibilityState === 'visible') refreshFriends(); }, 20_000); }
    return () => { users--; if (!users) clearInterval(timer); }; }, []);
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => data);
}
/** A friend in the same room changed their picture: no need to wait for the next refresh. */
export const friendFace = (id: string, image: string) => { if (!data) return; const f = (l: Friend[]) => l.map((x) => (x.id === id ? { ...x, image } : x)); data = { friends: f(data.friends), incoming: f(data.incoming), outgoing: f(data.outgoing) }; emit(); };
export const forgetFriends = () => { data = null; emit(); };

const call = async (p: Promise<{ relation: Relation }>, ok?: (r: Relation) => string) => { try { const r = await p; refreshFriends(); if (ok) toast.success(ok(r.relation)); return r.relation; } catch (e) { toast.error((e as Error).message); return null; } };
export const addFriend = (uid: string) => call(api(`/friends/${uid}`, { method: 'POST' }), (r) => r === 'friends' ? tt('common.youre_friends_now') : tt('common.friend_request_sent'));
export const addByName = (username: string) => call(api('/friends', { method: 'POST', json: { username } }), (r) => r === 'friends' ? tt('common.youre_friends_now') : tt('common.friend_request_sent'));
export const dropFriend = (uid: string, msg?: string) => call(api(`/friends/${uid}`, { method: 'DELETE' }), msg ? () => msg : undefined);

/** Says what a friend is doing, the way the list and the card show it. */
export const activityText = (a?: Activity | null) => !a ? tt('common.offline') : a.name ? tt('common.in', a.name) : tt('common.in_a_private_room');

const knocking = new Set<string>();
/** Opens, joins or knocks on the room a friend is in. `go` navigates to the room once inside. */
export async function enterRoom(a: Activity, go: (path: string) => void) {
  if (a.action === 'open') return go(`/r/${a.roomId}`);
  if (a.action === 'join') {
    try { let password; if (a.hasPassword) { const p = await ask({ title: a.name ?? tt('common.room'), description: tt('common.this_room_has_a_password'), confirm: tt('common.join'), input: { label: tt('common.room_password'), type: 'password' } }); if (p === null) return; password = p; }
      await api(`/rooms/${a.roomId}/join`, { method: 'POST', json: { password } }); go(`/r/${a.roomId}`); } catch (e) { toast.error((e as Error).message); }
    return;
  }
  if (a.action !== 'knock' || knocking.has(a.roomId)) return;
  try { const r = await api<{ state: string }>(`/rooms/${a.roomId}/knock`, { method: 'POST' }); if (r.state === 'accepted') return go(`/r/${a.roomId}`); }
  catch (e) { toast.error((e as Error).message); return; }
  knocking.add(a.roomId); const id = `knock-${a.roomId}`; let stop = false;
  const cancel = () => { stop = true; knocking.delete(a.roomId); api(`/rooms/${a.roomId}/knock`, { method: 'DELETE' }).catch(() => {}); };
  toast.loading(tt('common.you_knocked_waiting_for_someone'), { id, duration: Infinity, action: { label: tt('common.cancel'), onClick: cancel } });
  const until = Date.now() + 125_000;
  while (!stop && Date.now() < until) {
    await new Promise((r) => setTimeout(r, 2000)); if (stop) break;
    const s = await api<{ state: string }>(`/rooms/${a.roomId}/knock`).catch(() => ({ state: 'waiting' }));
    if (s.state === 'accepted') { knocking.delete(a.roomId); toast.success(tt('common.youre_in'), { id, duration: 3000, action: undefined }); go(`/r/${a.roomId}`); return; }
    if (s.state === 'denied') { knocking.delete(a.roomId); toast.error(tt('common.they_didnt_let_you_in'), { id, duration: 4000, action: undefined }); return; }
    if (s.state === 'expired') break;
  }
  knocking.delete(a.roomId); if (!stop) toast(tt('common.nobody_answered_the_door'), { id, duration: 4000, action: undefined }); else toast.dismiss(id);
}
export const enterLabel = (a: Activity) => a.action === 'open' ? tt('common.go_to_room') : a.action === 'join' ? tt('common.join') : a.action === 'knock' ? tt('common.knock') : null;
