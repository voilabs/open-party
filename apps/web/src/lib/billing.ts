import { useEffect, useState } from 'react';
import { tt } from '@/i18n';
import { api } from './utils';

export type RoleTagT = { id: string; name: string; color: string };
export type PlanLimits = { plan: 'free' | 'premium'; roles: RoleTagT[]; maxQuality: number; maxFps: number; maxMembers: number; blocked: string[]; monthlySeconds: number; maxBrowsers: number; maxRooms: number; unlimited: string[] };
export type Usage = { usedSeconds: number; allowanceSeconds: number; resetsAt: string; browsers: number; maxBrowsers: number; unlimitedTime?: boolean; unlimitedBrowsers?: boolean };
/** A role on sale: what it gives and whether this account's subscription is for it. */
export type Offer = RoleTagT & { limits: PlanLimits; owned: boolean };
export type Billing = { plan: 'free' | 'premium'; roles: RoleTagT[]; planRoles?: RoleTagT[]; mine: PlanLimits; offers: Offer[]; enabled: boolean; portal?: boolean; sandbox: boolean; manual: null; customer: boolean;
  plans: { free: PlanLimits; premium: PlanLimits }; subscription: { status: string; periodEnd: string | null; cancelAtPeriodEnd: boolean; graceUntil: string | null } | null; usage: Usage };

let last: Billing | null = null;
/** The signed-in account's plan and both plans' limits. Asked again whenever a page needs it, with the last answer shown meanwhile. */
export function useBilling() {
  const [b, setB] = useState(last); const [tick, setTick] = useState(0);
  useEffect(() => { let on = true; api<Billing>('/me/billing').then((r) => { last = r; if (on) setB(r); }).catch(() => {}); return () => { on = false; }; }, [tick]);
  return { billing: b, reload: () => setTick((t) => t + 1) };
}

/** What the best role on sale gives. Nothing while this server sells none: then nobody is told about Premium. */
export const onSale = (b?: Billing | null) => (b?.enabled ? b.plans.premium : undefined);
/** Quality and FPS choices. What you can't have and can't buy either is not shown at all; what a role on sale gives is shown
 *  with a Premium badge and cannot be picked. */
const opts = (all: [number, string][], own?: number, top?: number): [number, string, boolean][] => all.filter(([v]) => v <= Math.max(own ?? (top === undefined ? Infinity : 0), top ?? 0)).map(([v, l]) => [v, l, own !== undefined && v > own]);
export const qualityOptions = (own?: number, top?: number) => opts([[480, '480p'], [720, '720p'], [1080, '1080p']], own, top);
export const fpsOptions = (own?: number, top?: number, long = false) => opts([[24, long ? tt('common.film_24') : '24'], [30, long ? tt('common.normal_30') : '30'], [48, long ? tt('common.smooth_48') : '48'], [60, long ? tt('common.extra_smooth_60') : '60']], own, top);
/** The highest frame rate a plan allows. */
export const bestFps = (max: number) => [60, 48, 30].find((f) => f <= max) ?? 24;
/** Browser time as people read it: "3 sa 20 dk", "45 dk". */
export const hours = (sec: number) => { const m = Math.max(0, Math.floor(sec / 60)); return m < 60 ? tt('common.min', m) : m % 60 ? tt('common.h_min', Math.floor(m / 60), m % 60) : tt('common.h', m / 60); };
/** Where "upgrade" goes: the account's subscription page. */
export const UPGRADE = '/settings/subscription/plans';
