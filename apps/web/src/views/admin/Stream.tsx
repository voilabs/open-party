// Everything about the picture on one page: what everyone gets, then the same settings for each role side by side.
import { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowDown01Icon } from '@hugeicons/core-free-icons';
import { loc, tt } from '@/i18n';
import { Badge, badgeOf } from '@/lib/badges';
import { Icon, Select } from '@/components/ui';
import { cn } from '@/lib/utils';
import { Card, Empty, Failed, Loading, Page, Tag } from './kit';
import { CAPS, LOCKS, Rows, settingValue, SMOOTH, useSettingsStore, type RoleRow, type Row } from './Settings';
import { useMe } from '.';

type V = string | number | boolean; type Vals = Record<string, V>;
const MAIN = [...CAPS, ...SMOOTH], SAME = 'same';

/** What a room really gets from these values: a fixed value beats the room's choice, and neither goes above the highest. */
function Gets({ v }: { v: Vals }) {
  const part = (lock: V, max: V, unit: string) => (lock ? tt('admin.stream.always', `${Math.min(+lock, +max)}${unit}`) : tt('admin.stream.at_most', `${max}${unit}`));
  return <span className="flex flex-wrap gap-1.5"><Tag>{part(v.lockQuality, v.maxQuality, 'p')}</Tag><Tag>{part(v.lockFps, v.maxFps, ' FPS')}</Tag><Tag tone={v.feat_smooth ? 'ok' : 'off'}>{v.feat_smooth ? tt('admin.stream.generation_on') : tt('admin.stream.generation_off')}</Tag></span>;
}

/** One setting of one role: everyone's value, or its own. */
function Cell({ role, r, all, off }: { role: RoleRow; r: Row; all: Vals; off: boolean }) {
  const { roleDraft, setRole } = useSettingsStore(); const d = roleDraft[role.id]; const own = d && r.k in d ? d[r.k] : role.overrides[r.k] ?? null, dirty = !!d && r.k in d;
  const list: [V, string][] = r.f.type === 'pick' ? [...r.f.options] : [[true, tt('admin.stream.on')], [false, tt('admin.stream.off')]];
  if (own !== null && !list.some(([o]) => o === own)) list.push([own, settingValue(r.k, own)]);
  return <label className="block min-w-0"><span className="mb-1.5 flex items-center gap-1.5 text-[12px] font-[500] text-[var(--muted)]">{r.t}<AnimatePresence>{dirty && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="size-1.5 rounded-full bg-[var(--accent)]" title={tt('admin.settings.not_saved')} />}</AnimatePresence></span>
    <Select aria-label={`${loc(role.name)}: ${r.t}`} disabled={off} className={cn('w-full min-w-0 text-[13.5px]', own === null && 'text-[var(--muted)]')} value={own === null ? SAME : `=${own}`}
      options={[[SAME, tt('admin.stream.same', settingValue(r.k, all[r.k]))], ...list.map(([o, l]) => [`=${o}`, l] as [string, string])]}
      onChange={(x) => setRole(role.id, r.k, x === SAME ? null : list.find(([o]) => `=${o}` === x)![0])} /></label>;
}

function RoleStream({ role, all, off }: { role: RoleRow; all: Vals; off: boolean }) {
  const { roleDraft } = useSettingsStore(); const v: Vals = { ...all };
  for (const [k, x] of Object.entries({ ...role.overrides, ...roleDraft[role.id] })) if (x !== null) v[k] = x as V; else v[k] = all[k];
  const fixed = LOCKS.filter((r) => { const d = roleDraft[role.id]; return d && r.k in d ? d[r.k] !== null : r.k in role.overrides; }).length;
  const [open, setOpen] = useState(fixed > 0); const b = badgeOf(role.badge);
  return <section aria-label={loc(role.name)} className="px-5 py-5">
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <Link href={`/admin/roles/${role.id}`} className="flex min-w-0 flex-1 basis-48 items-center gap-3 transition-opacity hover:opacity-80"><span className="grid size-9 shrink-0 place-items-center rounded-xl" style={{ background: b ? `${b.color}1f` : 'var(--hover)' }}>{role.badge ? <Badge k={role.badge} size={18} /> : <span className="size-1.5 rounded-full bg-[var(--subtle)]" />}</span><span className="truncate text-[14px] font-[600]">{loc(role.name)}</span></Link>
      <Gets v={v} /></div>
    <div className="mt-4 grid gap-3 sm:grid-cols-3">{MAIN.map((r) => <Cell key={r.k} role={role} r={r} all={all} off={off} />)}</div>
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-lg text-[12.5px] font-[500] text-[var(--muted)] transition-colors hover:text-[var(--fg)]"><Icon icon={ArrowDown01Icon} size={14} className={cn('transition-transform duration-200', !open && '-rotate-90')} />{tt('admin.settings.fixed_values')}{fixed > 0 && <span className="rounded-full bg-[var(--sel)] px-1.5 text-[11px] leading-[18px] tabular-nums text-[var(--fg)]">{fixed}</span>}</button>
    <AnimatePresence initial={false}>{open && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden"><div className="grid gap-3 pb-1 pt-2 sm:grid-cols-3">{LOCKS.map((r) => <Cell key={r.k} role={role} r={r} all={all} off={off} />)}</div></motion.div>}</AnimatePresence>
  </section>;
}

export function Stream() {
  const { store, draft, roles, rolesErr, load } = useSettingsStore(); const me = useMe(); const all = store ? { ...store.values, ...draft } : null; const mine = roles?.filter((r) => !r.base);
  return <Page title={tt('common.stream')} desc={tt('admin.stream.desc')}>
    <Rows title={tt('admin.stream.everyone')} desc={tt('admin.stream.everyone_desc')} rows={MAIN} side={all && <Gets v={all} />} bare />
    <Rows title={tt('admin.settings.fixed_values')} desc={tt('admin.settings.pick_a_value_and_every')} rows={LOCKS} bare />
    <Card title={tt('admin.stream.by_role')} desc={me.admin ? tt('admin.stream.by_role_desc') : tt('admin.stream.only_full_admins')} flush>
      {rolesErr ? <Failed why={rolesErr} retry={load} /> : !all || !mine ? <Loading n={3} /> : mine.length ? <div className="divide-y divide-[var(--line)]">{mine.map((r) => <RoleStream key={r.id} role={r} all={all} off={!me.admin} />)}</div> : <Empty>{tt('admin.roles.no_roles_yet_create_one')}</Empty>}</Card>
  </Page>;
}
