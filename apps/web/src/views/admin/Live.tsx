import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { locale, percent, tt } from '@/i18n';
import { confirmAsk } from '@/components/ask';
import { Button, Dialog, Select } from '@/components/ui';
import { api } from '@/lib/utils';
import { ListBar, Card, Empty, Facts, Failed, lasted, Line, Loading, num, Page, Pager, Pills, SearchBox, Tag, usePoll, when, type Tone, DataList, Tr, Td } from './kit';

/** Whose room it is, private or not. */
const Owner = ({ r }: { r: any }) => r.ownerId ? <Link href={`/admin/users/${r.ownerId}`} className="text-[13px] font-[500] hover:underline">{r.owner}</Link> : null;
/** Search by room id or owner. */
const hit = (r: any, q: string) => { const k = q.trim().toLocaleLowerCase(); return !k || r.roomId.includes(k) || String(r.owner ?? '').toLocaleLowerCase().includes(k); };
type Sample = { t: number; src: number | null; rtt: number | null; fps: number | null; loss: number | null };
/** Inline SVG sparkline with threshold lines; null samples leave gaps. `low`: smaller is worse (FPS). */
function Spark({ label, data, times, warn, crit, low }: { label: string; times?: number[]; data: (number | null)[]; warn: number; crit: number; low?: boolean }) {
  const W = 320, H = 56; const vals = data.filter((v): v is number => v !== null); const max = Math.max(1, warn * 1.2, crit * (low ? 1.6 : 1.2), ...vals);
  const t0 = times?.[0] ?? 0, t1 = times?.[times.length - 1] ?? 1; const x = (i: number) => (times && t1 > t0 ? ((times[i] - t0) / (t1 - t0)) * W : data.length < 2 ? W : (i / (data.length - 1)) * W), y = (v: number) => H - (v / max) * H; let d = '', pen = false;
  data.forEach((v, i) => { if (v === null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`; pen = true; });
  const last = vals[vals.length - 1];
  const dots = data.map((v, i) => (v !== null && data[i - 1] == null && data[i + 1] == null ? [x(i), y(v)] : null)).filter(Boolean) as number[][];
  return <div><div className="mb-1 flex justify-between text-[13px]"><span className="text-[var(--muted)]">{label}</span><span className="tabular-nums">{last === undefined ? '–' : Math.round(last * 10) / 10}</span></div>
    <svg viewBox={`0 0 ${W} ${H}`} className="h-14 w-full rounded-lg bg-[var(--soft)]" preserveAspectRatio="none" role="img" aria-label={tt('admin.live.chart', label)}>
      <line x1="0" x2={W} y1={y(warn)} y2={y(warn)} stroke="#f59e0b" strokeDasharray="4 4" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      <line x1="0" x2={W} y1={y(crit)} y2={y(crit)} stroke="#ef4444" strokeDasharray="4 4" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      <path d={d} fill="none" stroke="#4F97C8" strokeWidth="2" vectorEffect="non-scaling-stroke" />{dots.map(([cx, cy], i) => <circle key={i} cx={cx} cy={cy} r="2.5" fill="#4F97C8" />)}</svg></div>;
}
type Health = 'ok' | 'warn' | 'crit' | 'none';
const HL: Record<Health, [string, Tone]> = { crit: [tt('admin.live.critical'), 'bad'], warn: [tt('admin.live.warning'), 'warn'], ok: [tt('common.healthy'), 'ok'], none: [tt('admin.live.no_data'), 'off'] };
const val = (v: unknown) => (v === undefined || v === null || v === '' || Number.isNaN(+v!) ? null : +v!);
/** Worst metric wins; missing telemetry is its own state, never "healthy". */
function health(st: any): [Health, string] {
  if (!st?.at || Date.now() - +st.at > 30_000) return ['none', st?.at ? tt('admin.live.no_measurements_in_the_last') : tt('admin.live.no_measurements_from_this_session')];  // stale telemetry is not health
  const rtt = val(st?.rtt), loss = val(st?.loss), fps = val(st?.fps); if (rtt === null && loss === null && fps === null) return ['none', tt('admin.live.no_measurements_from_this_session')];
  const why: string[] = []; let h: Health = 'ok'; const bump = (x: Health, m: string) => { why.push(m); if (x === 'crit' || (x === 'warn' && h === 'ok')) h = x; };
  if (rtt !== null) { if (rtt >= 300) bump('crit', `RTT ${Math.round(rtt)} ms ≥ 300`); else if (rtt >= 150) bump('warn', `RTT ${Math.round(rtt)} ms ≥ 150`); }
  if (loss !== null) { const p = loss * 100; if (p >= 8) bump('crit', tt('admin.live.loss_8', p.toFixed(1))); else if (p >= 3) bump('warn', tt('admin.live.loss_3', p.toFixed(1))); }
  if (fps !== null) { if (fps < 10) bump('crit', `FPS ${Math.round(fps)} < 10`); else if (fps < 20) bump('warn', `FPS ${Math.round(fps)} < 20`); }
  return [h, why.join(' · ') || tt('admin.live.all_measurements_are_within_limits')];
}
export function Live() {
  const [rows, setRows] = useState<any[] | null>(null); const [at, setAt] = useState<Date | null>(null); const [failed, setFailed] = useState(false);
  const [f, setF] = useState<{ h: Health | 'all'; w: string; q: string }>({ h: 'all', w: '', q: '' });
  const hist = useRef(new Map<string, Sample[]>()); const lastSrc = useRef(new Map<string, number>());  /* last accepted measurement per session */ const [diag, setDiag] = useState<string | null>(null);
  // Sustained alerts: 3 consecutive fresh critical samples open one, 3 healthy close it; warnings reset both counters.
  const alerts = useRef(new Map<string, { crit: number; ok: number; since?: number; why?: string; ack?: boolean; toasted?: boolean }>()); const [, bump] = useState(0);
  const evalAlerts = (r: any[]) => { const m = alerts.current; const ids = new Set(r.map((x) => x.id)); for (const k of m.keys()) if (!ids.has(k)) m.delete(k);
    for (const x of r) { const a = hist.current.get(x.id); const last = a?.[a.length - 1]; const st = m.get(x.id) ?? { crit: 0, ok: 0 }; if (!last?.src) { if (!last || Date.now() - (val(x.stats?.at) ?? 0) > 30_000) { st.crit = 0; st.ok = 0; m.set(x.id, st); } continue; } /* no fresh data: pending streaks restart, open incidents stay */ const [h, why] = health(x.stats);
      if (h === 'crit') { st.crit++; st.ok = 0; if (st.crit >= 3 && !st.since) { st.since = Date.now(); st.why = why; st.ack = false; if (!st.toasted) { st.toasted = true; toast.error(tt('admin.live.room_ongoing_problem', x.roomId.slice(0, 8), why)); } } else if (st.since) st.why = why; }
      else if (h === 'ok') { st.ok++; st.crit = 0; if (st.ok >= 3 && st.since) { st.since = undefined; st.toasted = false; } }
      else { st.crit = 0; st.ok = 0; }
      m.set(x.id, st); } bump((n) => n + 1); };
  const seq = useRef(0); const load = () => { const my = ++seq.current; return api<any[]>('/admin/sessions').then((r) => { if (my !== seq.current) return; const h = hist.current; const live = new Set(r.map((x) => x.id));
    for (const k of h.keys()) if (!live.has(k)) { h.delete(k); lastSrc.current.delete(k); }  // ended sessions drop their history
    for (const x of r) { const a = h.get(x.id) ?? []; const at = val(x.stats?.at); const fresh = at && Date.now() - at < 15_000 && lastSrc.current.get(x.id) !== at; if (fresh) lastSrc.current.set(x.id, at!);  // a repeated or stale measurement is a gap, not a point
      a.push({ t: Date.now(), src: fresh ? at! : null, rtt: fresh ? val(x.stats.rtt) : null, fps: fresh ? val(x.stats.fps) : null, loss: fresh ? val(x.stats.loss) : null });
      while (a.length && a[0].t < Date.now() - 5 * 60_000) a.shift(); h.set(x.id, a); }
    evalAlerts(r); setRows(r); setAt(new Date()); setFailed(false); }).catch(() => { if (my !== seq.current) return; setFailed(true); for (const a of hist.current.values()) { a.push({ t: Date.now(), src: null, rtt: null, fps: null, loss: null }); while (a.length && a[0].t < Date.now() - 5 * 60_000) a.shift(); } for (const st of alerts.current.values()) { st.crit = 0; st.ok = 0; } });  /* an outage breaks pending streaks */ };  /* newest request wins */  // keep the last good snapshot
  useEffect(() => { let t = 0, on = true; const tick = () => load().finally(() => { if (on) t = window.setTimeout(tick, 5000); }); tick(); return () => { on = false; clearTimeout(t); }; }, []);  /* next poll after this one settles: slow responses never starve */
  const all = (rows ?? []).map((s) => ({ s, h: health(s.stats) })); const order: Health[] = ['crit', 'warn', 'none', 'ok']; const count = (h: Health) => all.filter((x) => x.h[0] === h).length;
  const workers = [...new Set(all.map((x) => x.s.workerId as string))].sort(); const fw = f.w && workers.includes(f.w) ? f.w : '';  /* a worker that vanished stops filtering */
  const shown = all.filter((x) => (f.h === 'all' || x.h[0] === f.h) && (!fw || x.s.workerId === fw) && hit(x.s, f.q)).sort((a, b) => order.indexOf(a.h[0]) - order.indexOf(b.h[0]));
  const alarms = (rows ?? []).map((x) => ({ x, a: alerts.current.get(x.id) })).filter((o) => o.a?.since); const since = (s: any) => lasted(Date.now() - +new Date(s.startedAt));
  const stop = async (s: any) => { if (!(await confirmAsk({ title: tt('admin.live.stop_this_session'), description: s.viewers == null ? tt('admin.live.room_the_stream_stops', s.roomId) : tt('admin.live.room_the_stream_stops_for', s.roomId, s.viewers), confirm: tt('admin.live.stop'), danger: true }))) return;
    try { await api(`/admin/sessions/${s.roomId}?id=${encodeURIComponent(s.id)}`, { method: 'DELETE' }); toast.success(tt('admin.live.session_stopped')); } catch (e) { toast.error((e as Error).message); } load(); };
  const d = rows?.find((x) => x.id === diag); useEffect(() => { if (diag && rows && !d) setDiag(null); }, [diag, rows, d]);  // session ended: close
  const [hs, why] = d ? health(d.stats) : (['none', ''] as [Health, string]); const a = d ? hist.current.get(d.id) ?? [] : []; const age = d && val(d.stats?.at) ? Math.round((Date.now() - +d.stats.at) / 1000) : null;
  return <Page title={tt('common.live_sessions')} desc={tt('admin.live.shared_browsers_running_now_and')}>
    {alarms.length > 0 && <Card title={tt('admin.live.ongoing_problems')} desc={tt('admin.live.streams_that_have_been_critical')} flush><div>{alarms.map(({ x, a }) => <Line key={x.id} className={a!.ack ? 'opacity-60' : ''}><div className="min-w-0 flex-1 basis-56"><p className="font-mono text-[13px]">{x.roomId.slice(0, 8)}</p><p className="text-sm text-[var(--muted)]">{a!.why} · {tt('common.min', Math.max(1, Math.round((Date.now() - a!.since!) / 60000)))}</p></div><Button size="sm" variant="outline" onClick={() => setDiag(x.id)}>{tt('admin.live.diagnostics')}</Button>{!a!.ack && <Button size="sm" variant="ghost" onClick={() => { a!.ack = true; bump((n) => n + 1); }}>{tt('admin.live.got_it')}</Button>}</Line>)}</div></Card>}
    <Card flush><ListBar><SearchBox value={f.q} onChange={(q) => setF({ ...f, q })} label={tt('admin.live.search_by_room_id_or')} /><Pills<Health | 'all'> label={tt('admin.live.filter_by_health')} value={f.h} onChange={(h) => setF({ ...f, h })} options={[['all', tt('common.all'), all.length], ...order.map((h) => [h, HL[h][0], count(h)] as [Health, string, number])]} />
      {workers.length > 1 && <Select value={fw} onChange={(w) => setF({ ...f, w })} aria-label={tt('common.server')} options={[['', tt('admin.live.all_servers')], ...workers.map((w) => [w, w] as [string, string])]} />}</ListBar>{!rows ? failed ? <Failed why="" retry={load} /> : <Loading n={4} /> : !shown.length ? <Empty>{all.length ? tt('admin.live.no_sessions_match_this_filter') : tt('admin.live.no_sessions_are_running_right')}</Empty> : shown.map(({ s, h }) => <Line key={s.id}>
      <div className="min-w-0 flex-1 basis-56"><p className="flex flex-wrap items-center gap-x-3 gap-y-2"><span title={s.roomId} className="font-mono text-[13px]">{s.roomId.slice(0, 8)}</span><Owner r={s} /><Tag tone={HL[h[0]][1]} title={h[1]}>{HL[h[0]][0]}</Tag></p><p className="mt-1 text-sm text-[var(--muted)]">{s.workerId} · {since(s)} · {s.viewers == null ? tt('admin.live.private_room') : tt('admin.live.watching', s.viewers)}</p></div>
      <dl className="grid grid-cols-4 gap-x-6 text-sm max-sm:w-full">{([[tt('admin.live.delay'), val(s.stats.rtt), ' ms'], ['FPS', val(s.stats.fps), ''], [tt('admin.live.speed'), val(s.stats.kbps) === null ? null : val(s.stats.kbps)! / 1000, ' Mb/s'], [tt('admin.live.loss'), val(s.stats.loss) === null ? null : val(s.stats.loss)! * 100, '%']] as [string, number | null, string][]).map(([k, v, u]) => <div key={k}><dt className="text-[13px] text-[var(--muted)]">{k}</dt><dd className="whitespace-nowrap tabular-nums">{v === null ? '–' : u === '%' ? percent(v.toFixed(1)) : `${u === ' Mb/s' ? v.toFixed(1) : Math.round(v)}${u}`}</dd></div>)}</dl>
      <div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => setDiag(s.id)}>{tt('admin.live.diagnostics')}</Button><Button size="sm" variant="ghost" className="text-red-600 dark:text-red-400" onClick={() => stop(s)}>{tt('admin.live.stop')}</Button></div></Line>)}</Card>
    <p role="status" className={`text-sm ${failed ? 'text-amber-600 dark:text-amber-400' : 'text-[var(--muted)]'}`}>{failed ? tt('admin.live.couldnt_refresh') : ''}{at ? tt('admin.live.last_updated', at.toLocaleTimeString(locale)) : ''}</p>
    {d && <Dialog open onOpenChange={(v) => !v && setDiag(null)} title={tt('admin.live.session_diagnostics')} description={tt('admin.live.room', d.roomId)}><div className="space-y-5">
      <Facts rows={[[tt('common.status'), <span className="flex flex-wrap items-center justify-end gap-2"><Tag tone={HL[hs][1]}>{HL[hs][0]}</Tag><span className="text-sm text-[var(--muted)]">{why}</span></span>], [tt('common.owner'), <Owner r={d} />], [tt('common.server'), d.workerId], [tt('admin.live.encoder'), d.stats?.encoder ?? '–'], [tt('common.picture'), d.stats?.width ? `${d.stats.width} × ${d.stats.height}, ${String(d.stats.codec ?? '').toUpperCase()}` : '–'], [tt('common.viewers'), d.viewers ?? tt('common.private_room')], [tt('common.duration'), since(d)]]} />
      <p className={`text-[13px] ${age === null || age > 15 ? 'text-amber-600 dark:text-amber-400' : 'text-[var(--muted)]'}`}>{tt('admin.live.last_samples_up_to_5', age === null ? tt('admin.live.no_measurements') : age > 15 ? tt('admin.live.out_of_date_sec_ago', age) : tt('admin.live.last_measured_sec_ago', age), a.length)}</p>
      <Spark label={tt('admin.live.delay_ms')} times={a.map((x) => x.t)} data={a.map((x) => x.rtt)} warn={150} crit={300} /><Spark label="FPS" times={a.map((x) => x.t)} data={a.map((x) => x.fps)} warn={20} crit={10} low /><Spark label={tt('admin.live.loss_2')} times={a.map((x) => x.t)} data={a.map((x) => (x.loss === null ? null : x.loss * 100))} warn={3} crit={8} />
    </div></Dialog>}
  </Page>;
}

const WHY: Record<string, string> = { 'room ended': tt('common.this_room_has_ended'), 'stopped by owner': tt('admin.live.closed_by_the_room_owner'), 'max duration': tt('admin.live.longest_time_reached'), idle: tt('admin.live.not_used_for_a_long'), 'no viewers': tt('admin.live.everyone_left'), 'stack restart': tt('admin.live.server_restarted'), 'ended by admin': tt('admin.live.an_admin_closed_the_room'), 'killed by admin': tt('admin.live.stopped_by_an_admin'), 'worker lost': tt('admin.live.lost_connection_to_the_server'), 'start failed': tt('admin.live.failed_to_start') };
const failedOne = (r: any) => r.status === 'crashed' || r.endReason === 'worker lost' || r.endReason === 'start failed';
type Show = 'all' | 'bad' | 'live'; const PER = 25;
export function History() {
  const { data, err, load } = usePoll<any[]>(() => api('/admin/sessions/history'), 0); const [show, setShow] = useState<Show>('all'); const [q, setQ] = useState(''); const [page, setPage] = useState(0); const all = data ?? [];
  const is = (r: any, s: Show) => s === 'all' || (s === 'bad' ? failedOne(r) : r.status === 'running'); const rows = all.filter((r) => is(r, show) && hit(r, q)); const last = Math.max(0, Math.ceil(rows.length / PER) - 1), p = Math.min(page, last);
  const done = all.filter((r) => r.endedAt); const avg = done.length ? done.reduce((a, r) => a + (+new Date(r.endedAt) - +new Date(r.startedAt)), 0) / done.length : 0;
  return <Page title={tt('common.session_history')} desc={data ? tt('admin.live.last_sessions_long_on_average', num(all.length), lasted(avg)) : undefined}>
    <DataList label={tt('common.session_history')} rows={data ? rows : null} err={err} retry={load} skeleton={8} empty={tt('admin.live.no_records')}
      tabs={<Pills<Show> label={tt('admin.live.filter_sessions')} value={show} onChange={(v) => { setShow(v); setPage(0); }} options={([['all', tt('common.all')], ['bad', tt('admin.live.failed')], ['live', tt('admin.live.running')]] as [Show, string][]).map(([v, l]) => [v, l, all.filter((r) => is(r, v)).length])} />}
      bar={<SearchBox value={q} onChange={(v) => { setQ(v); setPage(0); }} label={tt('admin.live.search_by_room_id_or')} />}
      head={[[tt('common.room')], [tt('common.owner')], [tt('common.status')], [tt('common.server'), 'max-md:hidden'], [tt('admin.live.started'), 'max-sm:hidden'], [tt('common.duration'), 'text-right']]}
      row={(r) => <Tr key={r.id}>
        <Td><span title={r.roomId} className="font-mono text-[12.5px]">{r.roomId.slice(0, 8)}</span>{r.private && <span className="ml-2 text-[12px] text-[var(--muted)]">{tt('admin.live.private_room')}</span>}</Td>
        <Td><Owner r={r} /></Td>
        <Td><Tag tone={r.status === 'running' ? 'ok' : failedOne(r) ? 'bad' : 'off'}>{r.status === 'running' ? tt('admin.live.running_2') : WHY[r.endReason] ?? r.endReason ?? tt('common.done')}</Tag></Td>
        <Td className="font-mono text-[12px] text-[var(--muted)] max-md:hidden">{r.workerId}</Td>
        <Td className="whitespace-nowrap text-[var(--muted)] max-sm:hidden">{when(r.startedAt)}</Td>
        <Td className="whitespace-nowrap text-right tabular-nums">{lasted(+new Date(r.endedAt ?? Date.now()) - +new Date(r.startedAt))}</Td></Tr>} />
  </Page>;
}
