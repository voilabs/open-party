import { siteUrl } from '@/lib/runtime';
import { LangInput } from '@/components/ui/LangInput';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight01Icon, ArrowUpRight01Icon, Megaphone01Icon, Undo02Icon } from '@hugeicons/core-free-icons';
import { tt, loc, say } from '@/i18n';
import { Button, Icon, Input, Select, Switch } from '@/components/ui';
import { api, cn } from '@/lib/utils';
import { ago, SaveTop, Card, Failed, Line, Loading, Page, Pills, RoleTag } from './kit';

type V = string | number | boolean; type Vals = Record<string, V>;
type Kind = { type: 'switch' } | { type: 'number'; min: number; max: number; unit: string; inf?: boolean } | { type: 'pick'; options: [string | number, string][] } | { type: 'text'; max: number; mail?: boolean; area?: boolean; ph?: string; langs?: boolean };
type Row = { k: string; t: string; d: string; f: Kind };
const sw = (k: string, t: string, d: string): Row => ({ k, t, d, f: { type: 'switch' } });
const n = (k: string, t: string, d: string, min: number, max: number, unit: string, inf = false): Row => ({ k, t, d, f: { type: 'number', min, max, unit, inf } });
/** Stored for an unlimited number (settings.ts UNLIMITED). */
export const UNLIMITED = -1;
const pick = (k: string, t: string, d: string, options: [string | number, string][]): Row => ({ k, t, d, f: { type: 'pick', options } });
const text = (k: string, t: string, d: string, max: number, o: Partial<Extract<Kind, { type: 'text' }>> = {}): Row => ({ k, t, d, f: { type: 'text', max, ...o } });

const CHAT = [sw('feat_voice', tt('voice.voice_and_camera'), tt('admin.settings.members_talking_and_showing_their')), sw('feat_chat', tt('common.chat'), tt('admin.settings.when_off_no_one_can')), sw('feat_reactions', tt('common.reactions'), tt('admin.settings.emoji_that_float_over_the')), sw('feat_previews', tt('common.link_previews'), tt('admin.settings.title_and_image_of_links')), sw('feat_pointer', tt('admin.settings.pointing_at_the_screen'), tt('admin.settings.the_mark_people_without_control'))];
const TOGETHER = [sw('feat_queue', tt('common.queue'), tt('admin.settings.the_list_of_links_to')), sw('feat_polls', tt('common.polls'), tt('admin.settings.moderators_asking_the_room_a')), sw('feat_breaks', tt('common.breaks'), tt('admin.settings.a_break_screen_with_a')), sw('feat_nights', tt('admin.settings.film_nights'), tt('admin.settings.moderators_planning_a_time_and')), sw('feat_sounds', tt('admin.settings.sound_effects'), tt('admin.settings.short_sounds_everyone_in_the'))];
const BROWSER = [sw('feat_clipboard', tt('common.clipboard'), tt('admin.settings.copy_and_paste_between_your')), sw('feat_route', tt('common.new_connection'), tt('admin.settings.moderators_asking_for_a_new')), sw('feat_homenet', tt('admin.settings.the_owners_own_internet'), tt('admin.settings.room_owners_lending_their'))];
const ROOM = [sw('feat_passwords', tt('common.room_password'), tt('admin.settings.when_off_no_new_passwords')), sw('feat_transfer', tt('common.handing_over_ownership'), tt('admin.settings.a_room_owner_handing_the')), sw('publicRoomsEnabled', tt('common.public_rooms_2'), tt('admin.settings.when_off_discover_stays_empty'))];
const free = tt('admin.settings.room_owner_decides');
/** Smooth motion: whether the people in a room may turn it on for themselves. */
export const SMOOTH = [sw('feat_smooth', tt('admin.stream.frame_generation'), tt('admin.stream.people_in_a_room_can'))];
export const CAPS = [pick('maxQuality', tt('admin.settings.highest_quality'), tt('admin.settings.the_room_owner_cannot_pick'), [[480, '480p'], [720, '720p'], [1080, '1080p']]), pick('maxFps', tt('admin.settings.highest_smoothness'), tt('admin.settings.a_higher_value_works_the'), [[24, '24 FPS'], [30, '30 FPS'], [48, '48 FPS'], [60, '60 FPS']])];
export const LOCKS = [pick('lockQuality', tt('common.quality'), tt('admin.settings.cannot_go_above_the_highest'), [[0, free], [480, '480p'], [720, '720p'], [1080, '1080p']]), pick('lockFps', tt('common.smoothness'), tt('admin.settings.cannot_go_above_the_highest'), [[0, free], [24, '24 FPS'], [30, '30 FPS'], [48, '48 FPS'], [60, '60 FPS']]), pick('lockCodec', tt('common.video_format'), tt('admin.settings.h_264_is_faster_with'), [['', free], ['h264', 'H.264'], ['vp8', 'VP8']]),
  pick('lockViewport', tt('common.screen'), tt('admin.settings.whether_sites_open_in_their'), [['', free], ['desktop', tt('common.desktop')], ['mobile', tt('common.mobile')]]), pick('lockResolution', tt('admin.settings.browser_size'), tt('admin.settings.the_screen_size_of_the'), [['', free], ['1280x720', '1280 × 720'], ['1600x900', '1600 × 900'], ['1920x1080', '1920 × 1080']])];
const PER_USER = [n('maxRoomsPerUser', tt('admin.settings.rooms_per_person'), tt('admin.settings.rooms_one_person_can_own'), 1, 100, tt('admin.settings.rooms'), true), n('maxSessionsPerUser', tt('admin.settings.open_browsers_per_person'), tt('admin.settings.browsers_running_at_the_same'), 1, 50, tt('admin.settings.browsers'), true),
  n('roomMaxMembers', tt('admin.settings.people_per_room'), tt('admin.settings.the_most_people_the_room'), 2, 50, tt('admin.settings.people'), true),
  n('monthlyHours', tt('admin.settings.monthly_browser_time'), tt('admin.settings.total_browser_time_a_room'), 0, 744, tt('admin.settings.hours'), true)];
const TIME = [n('idleMin', tt('admin.settings.idle_time'), tt('admin.settings.the_browser_goes_to_sleep'), 1, 1440, tt('admin.settings.minutes'), true), n('maxMin', tt('admin.settings.longest_session'), tt('admin.settings.a_browser_stays_open_this'), 5, 10080, tt('admin.settings.minutes'), true), n('reconnectGraceSec', tt('admin.settings.time_to_come_back'), tt('admin.settings.how_long_the_browser_waits'), 10, 3600, tt('admin.settings.seconds'))];
const PAY = [n('pastDueGraceDays', tt('admin.settings.grace_period'), tt('admin.settings.a_subscription_whose_payment_failed'), 0, 30, tt('common.days'))];
const ACCESS = [sw('registrationOpen', tt('admin.settings.new_sign_ups'), tt('admin.settings.when_off_only_existing_accounts')), sw('regionChoice', tt('admin.settings.region_choice'), tt('admin.settings.when_on_they_can_pick')), sw('roomCreationEnabled', tt('admin.settings.opening_rooms'), tt('admin.settings.when_off_only_admins_can')), sw('browsersEnabled', tt('admin.settings.starting_new_browsers'), tt('admin.settings.turn_off_before_maintenance_running')), sw('chatUploads', tt('admin.settings.images_in_chat'), tt('admin.settings.when_off_images_and_screenshots')), sw('avatarUploads', tt('admin.settings.uploading_profile_photos'), tt('admin.settings.when_off_no_new_photos'))];
const NOTICE = [text('announcement', tt('admin.settings.announcement'), tt('admin.settings.shown_to_everyone_above_the'), 300, { area: true, langs: true, ph: tt('admin.settings.maintenance_tonight_between_02_00') })];
const LEGAL = [text('legalName', tt('admin.settings.name_or_company_name'), tt('admin.settings.your_full_name_or_the'), 200), text('legalAddress', tt('common.address'), tt('admin.settings.full_postal_address'), 500, { area: true }), text('legalEmail', tt('admin.settings.contact_email'), tt('admin.settings.privacy_questions_and_requests_arrive'), 320, { mail: true }), text('legalKep', tt('admin.settings.kep_address'), tt('admin.settings.for_companies_in_turkey_otherwise'), 200), text('legalRegistry', tt('admin.settings.registry_or_tax_number'), tt('admin.settings.for_companies_otherwise_leave_it'), 200)];
const ALL = [...CHAT, ...TOGETHER, ...BROWSER, ...ROOM, ...CAPS, ...SMOOTH, ...LOCKS, ...PER_USER, ...TIME, ...PAY, ...ACCESS, ...NOTICE, ...LEGAL]; const BY = new Map(ALL.map((r) => [r.k, r]));
/** The settings of the role editor by page and card, with the same names and controls. The picture's are on the Stream page, for every role at once. */
export const SECTIONS: [string, [string, Row[]][]][] = [
  [tt('admin.settings.room_features'), [[tt('admin.settings.chat_and_reactions'), CHAT], [tt('admin.settings.watching_together'), TOGETHER], [tt('common.the_shared_browser'), BROWSER], [tt('common.room_settings'), ROOM]]],
  [tt('admin.settings.limits'), [[tt('admin.settings.per_person'), PER_USER], [tt('admin.settings.times'), TIME]]],
  [tt('common.access'), [[tt('admin.settings.doors'), ACCESS]]], [tt('common.site'), [[tt('admin.settings.announcement'), NOTICE]]]];
export type { Row };
/** What a setting is called and how its value reads, for the log too. */
export const settingName = (k: string) => BY.get(k)?.t ?? k;
export function settingValue(k: string, v: unknown): string {
  const f = BY.get(k)?.f; if (typeof v === 'boolean') return v ? tt('admin.settings.on') : tt('admin.settings.off'); if (v === UNLIMITED && f?.type === 'number' && f.inf) return tt('common.unlimited'); if (f?.type === 'pick') return f.options.find(([o]) => o === v)?.[1] ?? String(v);
  return v === '' ? tt('common.empty') : f?.type === 'number' ? `${v} ${f.unit}` : String(v);
}
export function problem(r: Row, v: V): string {
  const f = r.f; if (f.type === 'number' && !(f.inf && v === UNLIMITED) && (!Number.isInteger(v) || (v as number) < f.min || (v as number) > f.max)) return tt('admin.settings.enter_a_whole_number_between', f.min, f.max);
  if (f.type === 'text' && f.mail && String(v).trim() && !/^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(String(v).trim())) return tt('admin.settings.enter_a_valid_email_address');
  return '';
}

type Store = { values: Vals; defaults: Vals; saved: Record<string, { at: string; by: string | null }>; spec?: Record<string, { global: boolean }> };
/** Admin and Süper Admin: only a Süper Admin gives or takes them. */
export const superOnly = (r: { system?: string }) => r.system === 'admin' || r.system === 'superadmin';
export type RoleRow = { id: string; name: string; color: string; sort: number; base?: boolean; badge?: string; system?: '' | 'superadmin' | 'admin'; products: string[]; overrides: Vals; perms: string[]; manual: number; subscribers: number };
/** Changes to roles made outside their own page, by role: a value, or null for everyone's. */
type RoleDraft = Record<string, Record<string, V | null>>;
const Ctx = createContext<{ store: Store | null; roles: RoleRow[] | null; rolesErr: string; err: string; load: () => void; draft: Vals; set: (k: string, v: V) => void; roleDraft: RoleDraft; setRole: (id: string, k: string, v: V | null) => void; drop: () => void; save: () => void; busy: boolean; bad: boolean }>(null!);
export const useSettingsStore = () => useContext(Ctx);
/** One draft for all settings pages: moving between them keeps what you changed until you save or drop it. */
export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [store, setStore] = useState<Store | null>(null); const [roles, setRoles] = useState<RoleRow[] | null>(null); const [rolesErr, setRolesErr] = useState(''); const [roleDraft, setRoleDraft] = useState<RoleDraft>({}); const [err, setErr] = useState(''); const [draft, setDraft] = useState<Vals>({}); const [busy, setBusy] = useState(false);
  const load = () => { setErr(''); setRolesErr(''); api<Store>('/admin/settings').then(setStore).catch((e) => setErr(e.message)); api<RoleRow[]>('/admin/roles').then(setRoles).catch((e) => setRolesErr(e.message)); }; useEffect(load, []); const dirty = Object.keys(draft).length > 0 || Object.keys(roleDraft).length > 0;
  useEffect(() => { if (!dirty) return; const f = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener('beforeunload', f); return () => removeEventListener('beforeunload', f); }, [dirty]);
  const set = (k: string, v: V) => setDraft((d) => { const o = { ...d }; if (store && store.values[k] === v) delete o[k]; else o[k] = v; return o; });
  const setRole = (id: string, k: string, v: V | null) => setRoleDraft((d) => { const mine = { ...d[id] }; if ((roles?.find((r) => r.id === id)?.overrides[k] ?? null) === v) delete mine[k]; else mine[k] = v;
    const o = { ...d, [id]: mine }; if (!Object.keys(mine).length) delete o[id]; return o; });
  const bad = Object.entries(draft).some(([k, v]) => problem(BY.get(k)!, v));
  // Going back to the default is stored as "no value of my own", so a later .env change applies again.
  const save = async () => { if (!store || bad) return; setBusy(true);
    try {
      if (Object.keys(draft).length) { await api('/admin/settings', { method: 'PUT', json: Object.fromEntries(Object.entries(draft).map(([k, v]) => [k, v === store.defaults[k] ? null : v])) }); setDraft({}); setStore(await api<Store>('/admin/settings')); }
      if (Object.keys(roleDraft).length) {
        // On top of each role as it is now: what somebody changed on its own page meanwhile stays.
        let now = await api<RoleRow[]>('/admin/roles');
        for (const [id, d] of Object.entries(roleDraft)) { const r = now.find((x) => x.id === id);
          if (r) now = await api<RoleRow[]>(`/admin/roles/${id}`, { method: 'PATCH', json: { overrides: Object.fromEntries(Object.entries({ ...r.overrides, ...d }).filter(([, v]) => v !== null)) } });
          setRoleDraft((all) => { const o = { ...all }; delete o[id]; return o; }); }
        setRoles(now); }
      toast.success(tt('common.saved')); } catch (e) { toast.error(say((e as Error).message)); } setBusy(false); };
  return <Ctx.Provider value={{ store, roles, rolesErr, err, load, draft, set, roleDraft, setRole, drop: () => { setDraft({}); setRoleDraft({}); }, save, busy, bad }}>{children}</Ctx.Provider>;
}
export function SaveBar({ rail }: { rail: boolean }) {
  const { draft, roleDraft, drop, save, busy, bad } = useContext(Ctx); const keys = [...Object.keys(draft), ...Object.values(roleDraft).flatMap((d) => Object.keys(d))];
  return <SaveTop open={keys.length > 0} busy={busy} bad={bad} onDrop={drop} onSave={save} title={keys.map(settingName).join(', ')} text={bad ? tt('common.a_field_needs_fixing') : keys.length === 1 ? tt('admin.settings.changed', settingName(keys[0])) : tt('admin.settings.settings_changed', keys.length)} />;

}

export function Control({ r, v, set, id }: { r: Row; v: V; set: (v: V) => void; id: string }) {
  const f = r.f; const err = problem(r, v);
  if (f.type === 'switch') return <span role="group" aria-labelledby={id}><Switch checked={v as boolean} onCheckedChange={set} /></span>;
  if (f.type === 'pick') { const options = f.options.some(([o]) => o === v) ? f.options : [...f.options, [v as string, String(v).replace('x', ' × ')] as [string, string]]; const numeric = typeof f.options[0][0] === 'number'; return <Select aria-label={r.t} className="max-sm:w-full sm:min-w-52" value={v as string} options={options} onChange={(x) => set(numeric ? +x : x)} />; }
  if (f.type === 'number') { const inf = f.inf && v === UNLIMITED;
    return <span className="flex flex-wrap items-center gap-3">{!inf && <><Input aria-labelledby={id} type="number" inputMode="numeric" min={f.min} max={f.max} aria-invalid={!!err} className="h-9 w-24 text-right tabular-nums" value={Number.isNaN(v) ? '' : String(v)} onChange={(e) => set(e.target.value === '' ? NaN : Number(e.target.value))} /><span className="w-14 text-sm text-[var(--muted)]">{f.unit}</span></>}
      {f.inf && <label className={cn('inline-flex h-9 cursor-pointer select-none items-center gap-2 rounded-lg border px-2.5 text-[13px] transition-colors', inf ? 'border-brand/40 bg-brand/10 font-medium text-brand' : 'border-[var(--line)] text-[var(--muted)] hover:text-[var(--fg)]')}>
        <input type="checkbox" className="accent-[var(--color-brand)]" checked={!!inf} onChange={(e) => set(e.target.checked ? UNLIMITED : f.min === 0 ? 1 : f.min)} />∞ {tt('common.unlimited')}</label>}</span>; }
  if (f.langs) return <LangInput aria-labelledby={id} area={f.area} maxLength={f.max} placeholder={f.ph} value={String(v)} onChange={set} />;
  return f.area ? <textarea aria-labelledby={id} rows={3} maxLength={f.max} placeholder={f.ph} value={String(v)} onChange={(e) => set(e.target.value)} className="w-full resize-y rounded-[12px] bg-[var(--field)] px-3.5 py-2.5 text-[13px] outline-none transition-[background-color,box-shadow] placeholder:text-[var(--muted)]/60 hover:bg-[var(--field-hover)] focus:bg-[var(--field)] focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_40%,transparent)]" />
    : <Input aria-labelledby={id} type={f.mail ? 'email' : 'text'} maxLength={f.max} aria-invalid={!!err} className="h-10" value={String(v)} onChange={(e) => set(e.target.value)} />;
}
/** Roles that give this setting another value: shown under it, each a link to the role. */
const Others = ({ k, roles }: { k: string; roles: RoleRow[] }) => { const o = roles.filter((r) => k in r.overrides); if (!o.length) return null;
  return <p className="mt-2 flex flex-wrap items-center gap-1.5 text-[12.5px] text-[var(--muted)]">{tt('admin.settings.in_roles')}{o.map((r) => <Link key={r.id} href={`/admin/roles/${r.id}#${k}`} className="inline-flex items-center gap-1.5 hover:opacity-80"><RoleTag name={`${r.name}: ${settingValue(k, r.overrides[k])}`} badge={r.badge} /></Link>)}</p>; };
/** A card of settings. Switches and pickers sit on the right of their row; text fields get the full width under their label.
 *  bare: without the roles that have another value, where the page shows the roles itself. */
export function Rows({ title, desc, rows, side, bare }: { title: string; desc?: string; rows: Row[]; side?: React.ReactNode; bare?: boolean }) {
  const { store, roles: every, err, load, draft, set } = useContext(Ctx); const roles = bare ? [] : every ?? [];
  return <Card title={title} desc={desc} side={side} flush>{!store ? err ? <Failed why={err} retry={load} /> : <Loading n={rows.length} /> : <div className="divide-y divide-[var(--line)]">{rows.map((r) => { const v = r.k in draft ? draft[r.k] : store.values[r.k], def = store.defaults[r.k], own = store.saved[r.k], bad = problem(r, v), wide = r.f.type === 'text', dirty = r.k in draft;
    const meta = bad ? <p role="alert" className="mt-1.5 text-[12.5px] text-[var(--red)]">{bad}</p> : (v !== def || own) && <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[var(--subtle)]">{own && <span>{own.by ? tt('admin.settings.changed_by', own.by, ago(own.at)) : tt('admin.settings.changed_2', ago(own.at))}</span>}{v !== def && <button type="button" className="inline-flex items-center gap-1 text-[var(--muted)] transition-colors hover:text-[var(--fg)]" onClick={() => set(r.k, def)}><Icon icon={Undo02Icon} size={12} />{def === '' ? tt('common.clear') : tt('admin.settings.back_to_default', settingValue(r.k, def))}</button>}</p>;
    const head = <><p id={`s-${r.k}`} className="flex items-center gap-2 text-[13.5px] font-[550]">{r.t}<AnimatePresence>{dirty && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="size-1.5 rounded-full bg-[var(--accent)]" title={tt('admin.settings.not_saved')} />}</AnimatePresence></p><p className="mt-0.5 max-w-[60ch] text-[12.5px] leading-relaxed text-[var(--muted)]">{r.d}</p></>;
    return <div key={r.k} className={cn('px-5 py-4 transition-colors', dirty && 'bg-[color-mix(in_srgb,var(--accent)_6%,transparent)]')}>
      {wide ? <>{head}<div className="mt-3"><Control r={r} v={v} set={(x) => set(r.k, x)} id={`s-${r.k}`} /></div>{meta}<Others k={r.k} roles={roles} /></>
        : <div className="flex flex-wrap items-center gap-x-10 gap-y-3"><div className="min-w-0 flex-1 basis-64">{head}{meta}<Others k={r.k} roles={roles} /></div><div className="shrink-0 max-sm:w-full"><Control r={r} v={v} set={(x) => set(r.k, x)} id={`s-${r.k}`} /></div></div>}</div>; })}</div>}</Card>;
}
function AllOf({ rows }: { rows: Row[] }) {
  const { store, draft, set } = useContext(Ctx); if (!store) return null; const val = (k: string) => (k in draft ? draft[k] : store.values[k]); const every = rows.every((r) => val(r.k) === true);
  return <Button size="sm" variant="outline" onClick={() => rows.forEach((r) => set(r.k, !every))}>{every ? tt('common.turn_all_off') : tt('admin.settings.turn_all_on')}</Button>;
}

export const Features = () => { const { store, draft } = useContext(Ctx); const rows = [...CHAT, ...TOGETHER, ...BROWSER, ...ROOM]; const on = store ? rows.filter((r) => (r.k in draft ? draft[r.k] : store.values[r.k])).length : 0;
  return <Page title={tt('admin.settings.room_features')} desc={`${tt('admin.settings.a_feature_you_turn_off')}${store ? ` ${tt('admin.settings.of_features_are_on', rows.length, on)}` : ''}`}><Rows title={tt('admin.settings.chat_and_reactions')} rows={CHAT} side={<AllOf rows={CHAT} />} /><Rows title={tt('admin.settings.watching_together')} rows={TOGETHER} side={<AllOf rows={TOGETHER} />} /><Rows title={tt('common.the_shared_browser')} rows={BROWSER} side={<AllOf rows={BROWSER} />} /><Rows title={tt('common.room_settings')} desc={tt('admin.settings.quality_smoothness_and_view_are')} rows={ROOM} side={<AllOf rows={ROOM} />} /></Page>; };
export const Limits = () => <Page title={tt('admin.settings.limits')} desc={tt('admin.settings.everyones_limits_on_people_and')}><Rows title={tt('admin.settings.per_person')} rows={PER_USER} /><Rows title={tt('admin.settings.times')} rows={TIME} /><Rows title={tt('admin.settings.payment')} rows={PAY} /></Page>;
export const Access = () => <Page title={tt('common.access')} desc={tt('admin.settings.who_can_sign_up_and')}><Rows title={tt('admin.settings.doors')} rows={ACCESS} /></Page>;
/** Genel: what everyone sees on top of the app, whether new people can join, and where everyone's room values live. */
export function General() {
  const { store, draft, roles } = useContext(Ctx); const text = String((store ? ('announcement' in draft ? draft.announcement : store.values.announcement) : '') ?? '').trim(); const shown = loc(text); const base = roles?.find((r) => r.base);
  return <Page title={tt('common.general')} desc={tt('admin.settings.the_announcement_the_app_shows')}>
    <div className="space-y-4">
      <Rows title={tt('admin.settings.announcement_to_everyone')} rows={NOTICE} />
      <Card title={tt('common.preview')} desc={tt('admin.settings.once_saved_it_looks_like')}>
        <div className="rounded-[20px] bg-[var(--bg)] p-4"><AnimatePresence mode="wait" initial={false}>{text
          ? <motion.div key="on" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }} className="flex items-start gap-3 rounded-2xl bg-brand/15 py-3 pl-4 pr-4"><Icon icon={Megaphone01Icon} size={20} className="mt-0.5 shrink-0 text-brand" /><p className="min-w-0 flex-1 whitespace-pre-line text-[14px] [overflow-wrap:anywhere]">{shown}</p></motion.div>
          : <motion.p key="off" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="py-3 text-center text-[13px] text-[var(--muted)]">{tt('admin.settings.the_announcement_is_empty_nothing')}</motion.p>}</AnimatePresence></div></Card>
      <Rows title={tt('admin.settings.joined')} rows={ACCESS.filter((r) => r.k === 'registrationOpen')} />
      {base && <Link href={`/admin/roles/${base.id}#settings`} className="a-card group flex items-center gap-4 p-5 transition-colors hover:bg-[var(--soft)]">
        <span className="min-w-0 flex-1"><span className="block text-[14px] font-[600]">{tt('admin.settings.everyones_values')}</span><span className="mt-0.5 block text-[12.5px] text-[var(--muted)]">{tt('admin.settings.room_features_limits_and_region', base.name)}</span></span>
        <Icon icon={ArrowRight01Icon} size={18} className="shrink-0 text-[var(--muted)] transition-transform group-hover:translate-x-0.5" /></Link>}
    </div></Page>;
}

/** Yasal bilgiler: the operator's details, with the privacy and terms pages' footer drawn next to them as they are typed. */
export function Legal() {
  const { store, draft } = useContext(Ctx); const v = (k: string) => String((k in draft ? draft[k] : store?.values[k]) ?? '').trim();
  const lines = useMemo(() => (store ? [v('legalName'), v('legalAddress'), v('legalEmail'), v('legalKep') && `KEP: ${v('legalKep')}`, v('legalRegistry')].filter(Boolean) : []), [store, draft]);
  return <Page title={tt('common.legal_details')} desc={tt('admin.settings.shown_as_the_sites_operator')}>
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
      <Rows title={tt('admin.settings.who_runs_the_site')} rows={LEGAL} />
      <div className="space-y-3 xl:sticky xl:top-6">
        <div className="a-card overflow-hidden"><div className="border-b border-[var(--line)] px-5 py-3 text-[12px] font-[500] text-[var(--muted)]">{tt('admin.settings.how_it_looks_on_the')}</div>
          <div className="px-5 py-5"><p className="text-[11px] font-[600] uppercase tracking-wide text-[var(--subtle)]">{tt('admin.settings.data_controller')}</p>
            <AnimatePresence mode="popLayout" initial={false}>{lines.length ? lines.map((l, i) => <motion.p key={l + i} layout initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={cn('whitespace-pre-line [overflow-wrap:anywhere]', i === 0 ? 'mt-2 text-[16px] font-[600]' : 'mt-1 text-[13.5px] text-[var(--muted)]')}>{l}</motion.p>)
              : <motion.p key="none" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-2 text-[13px] text-[var(--muted)]">{tt('admin.settings.nothing_entered_yet_the_pages')}</motion.p>}</AnimatePresence></div></div>
        <div className="flex gap-2"><a href={siteUrl('/privacy')} target="_blank" className="flex-1 rounded-[12px] bg-[var(--field)] px-3 py-2.5 text-center text-[13px] font-[500] transition-colors hover:bg-[var(--field-hover)]">{tt('common.privacy')}<Icon icon={ArrowUpRight01Icon} size={14} className="ml-1 inline" /></a><a href={siteUrl('/terms')} target="_blank" className="flex-1 rounded-[12px] bg-[var(--field)] px-3 py-2.5 text-center text-[13px] font-[500] transition-colors hover:bg-[var(--field-hover)]">{tt('common.terms_of_use')}<Icon icon={ArrowUpRight01Icon} size={14} className="ml-1 inline" /></a></div>
      </div>
    </div></Page>;
}
