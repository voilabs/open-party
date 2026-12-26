import { useSyncExternalStore } from 'react';
import type { RoomClient } from './client';

/** The room you are in. It outlives the page: the sidebar and the mini player read it from here, the room itself writes it. */
export type Live = {
  id: string; name?: string; state: 'live' | 'wait' | 'stop'; label?: string; muted: boolean; unread: number; ratio: number;
  people: { id: string; name: string; image?: string | null; color: string }[];
  client?: RoomClient; toggleMute?: () => void;
};
let cur: Live | null = null; const subs = new Set<() => void>();
const set = (v: Live | null) => { cur = v; subs.forEach((f) => f()); };

export const enterRoom = (id: string) => { if (cur?.id !== id) set({ id, state: 'wait', muted: true, unread: 0, ratio: 16 / 9, people: [] }); };
/** Hangs up: the host drops the room and its connection closes with it. */
export const leaveRoom = () => { if (cur) set(null); };
export const putRoom = (id: string, p: Partial<Live>) => { if (cur?.id === id) set({ ...cur, ...p }); };
export const useLive = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => cur);
