"use client";
// Outgoing email: the SMTP server, whether new accounts must confirm their address, and the templates every email is made from.
// The SMTP password is write-only: the page only learns whether one is set.
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { AnimatePresence, motion } from 'motion/react';
import { Alert02Icon, CheckmarkCircle02Icon, Mail01Icon, RefreshIcon, SentIcon } from '@hugeicons/core-free-icons';
import { LANGS, joinLangs, locale, parseLangs, say, tt } from '@/i18n';
import { confirmAsk } from '@/components/ask';
import { Button, Icon, Input, Select, Switch } from '@/components/ui';
import { LangInput } from '@/components/ui/LangInput';
import { Fade } from '@/components/Motion';
import { useSession } from '@/lib/auth';
import { api, cn } from '@/lib/utils';
import { Card, Empty, Failed, Line, Loading, Page, Pills, SaveTop, Tag, usePoll, when } from './kit';

type Cfg = { host: string; port: number; secure: 'ssl' | 'starttls' | 'none'; user: string; from: string; fromDefault: string; verify: boolean; design: Design; unverified: number; pass: { set: boolean }; env: boolean; ready: boolean };
type Fmt = 'text' | 'html';
type Tpl = { id: string; label: string; desc: string; vars: string[]; subject: string; body: string; format: Fmt; custom: boolean; defaults: { subject: string; body: string } };
const escH = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** The simple text format turned into HTML, so switching keeps what was written: paragraphs, [buttons](url) and **bold**. */
const toHtml = (t: string) => t.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean).map((b) => { const btn = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(b);
  if (btn) return `<p style="margin:28px 0"><a href="${btn[2]}" style="display:inline-block;background:#4F97C8;color:#fff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:12px">${escH(btn[1])}</a></p>`;
  const head = /^# +(.+)$/.exec(b); if (head) return `<h1 class="op-ink" style="margin:0 0 14px;font-size:26px;line-height:1.25">${escH(head[1])}</h1>`;
  return `<p style="margin:0 0 16px">${escH(b).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>').replace(/\n/g, '<br>')}</p>`; }).join('\n');
const convert = (v: string) => { const m = parseLangs(v); return m ? joinLangs(Object.fromEntries(Object.entries(m).map(([k, x]) => [k, toHtml(x)]))) : toHtml(v); };
type Step = { key: string; ok: boolean; text: string; hint?: string };
type Sent = { at: number; id: string; to: string; ok: boolean; why?: string; hint?: string };
type Form = Partial<Record<'host' | 'port' | 'secure' | 'user' | 'pass' | 'from', string>>;
/** What each provider wants; `user` where it is the same for everybody. */
const PRESETS: [string, Form][] = [['Gmail', { host: 'smtp.gmail.com', port: '587', secure: 'starttls' }], ['Outlook', { host: 'smtp.office365.com', port: '587', secure: 'starttls' }], ['Yandex', { host: 'smtp.yandex.com', port: '465', secure: 'ssl' }], ['Zoho', { host: 'smtp.zoho.eu', port: '465', secure: 'ssl' }],
  ['Resend', { host: 'smtp.resend.com', port: '465', secure: 'ssl', user: 'resend' }], ['Brevo', { host: 'smtp-relay.brevo.com', port: '587', secure: 'starttls' }], ['SendGrid', { host: 'smtp.sendgrid.net', port: '587', secure: 'starttls', user: 'apikey' }], ['Amazon SES', { host: 'email-smtp.eu-central-1.amazonaws.com', port: '587', secure: 'starttls' }]];
/** These take no account password: Gmail and Yandex want an app password, the others a key made in their panel. */
const PASS_HINT: Record<string, string> = { Gmail: 'admin.mail.needs_app_password', Yandex: 'admin.mail.needs_app_password', Resend: 'admin.mail.password_is_the_api_key', SendGrid: 'admin.mail.password_is_the_api_key' };

function Row({ label, hint, children }: { label: string; hint?: React.ReactNode; children: React.ReactNode }) {
  return <Line className="items-start py-3.5"><div className="w-full min-w-0 sm:w-56 sm:shrink-0"><div className="text-[13.5px] font-medium">{label}</div>{hint && <div className="mt-0.5 text-[12.5px] leading-snug text-[var(--muted)]">{hint}</div>}</div><div className="min-w-0 flex-1">{children}</div></Line>;
}

export function Mail() {
  const [tab, setTab] = useState<'server' | 'templates' | 'sent'>('server');
  return <Page title={tt('common.email')} desc={tt('admin.mail.verification_password_reset_and_notification')}>
    <Pills value={tab} onChange={setTab} label={tt('common.section')} options={[['server', tt('admin.mail.server_and_test')], ['templates', tt('admin.mail.templates')], ['sent', tt('admin.mail.sent_emails')]]} />
    <Fade k={tab} className="mt-4">{tab === 'server' ? <Server /> : tab === 'templates' ? <Templates /> : <SentList />}</Fade>
  </Page>;
}

const Why = ({ hint }: { hint?: string }) => hint ? <span className="mt-1 block text-[12.5px] leading-snug text-[var(--muted)]">{tt(hint)}</span> : null;

/** Sends one email to any address and says how each step went. `cfg`: the SMTP form as it stands, saved or not; `draft`: the
 *  template being edited. Without a draft the template is chosen here. */
function TestCard({ cfg, off, draft }: { cfg?: Form; off?: string; draft?: { id: string; subject: string; body: string; format: Fmt; lang: string } }) {
  const me = useSession().data?.user.email ?? ''; const [to, setTo] = useState(''); const [id, setId] = useState('verify'); const [lang, setLang] = useState<string>(locale);
  const [busy, setBusy] = useState(false); const [steps, setSteps] = useState<Step[] | null>(null); const { data: list } = usePoll<Tpl[]>(() => (draft ? Promise.resolve([]) : api('/admin/mail/templates')), 0);
  const send = async (e: React.FormEvent) => { e.preventDefault(); if (busy || off) return; setBusy(true); setSteps(null);
    try { setSteps(await api('/admin/mail/test', { method: 'POST', json: { to: to.trim() || undefined, template: draft?.id ?? id, locale: draft?.lang ?? lang, cfg, ...(draft ? { draft: { subject: draft.subject, body: draft.body, format: draft.format } } : {}) } })); } catch (x) { toast.error(say((x as Error).message)); } setBusy(false); };
  return <Card title={tt('admin.mail.send_a_test_email')} desc={off ?? (draft ? tt('admin.mail.test_sends_this_template') : tt('admin.mail.test_uses_the_form'))}>
    <form onSubmit={send} className="flex flex-wrap items-end gap-2 px-4 pb-3">
      <label className="min-w-0 flex-1 basis-56 text-[12.5px] text-[var(--muted)]"><span className="mb-1.5 block">{tt('admin.mail.to')}</span><Input type="email" value={to} onChange={(e) => setTo(e.target.value)} placeholder={me} className="h-10" /></label>
      {!draft && <><label className="min-w-0 basis-52 text-[12.5px] text-[var(--muted)] max-sm:basis-full"><span className="mb-1.5 block">{tt('admin.mail.template')}</span><Select className="w-full" value={id} onChange={setId} options={(list ?? []).map((t) => [t.id, tt(t.label)] as [string, string])} /></label>
        <label className="min-w-0 basis-40 text-[12.5px] text-[var(--muted)] max-sm:basis-full"><span className="mb-1.5 block">{tt('common.language')}</span><Select className="w-full" value={lang} onChange={setLang} options={LANGS} /></label></>}
      <Button type="submit" className="h-10 max-sm:w-full" disabled={busy || !!off}><Icon icon={SentIcon} size={16} />{busy ? tt('admin.mail.sending') : tt('common.send')}</Button>
    </form>
    <AnimatePresence initial={false}>{steps && <motion.div key="steps" role="status" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: .25, ease: [.22, 1, .36, 1] }} className="overflow-hidden">
      {steps.map((x, i) => <motion.div key={x.key} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * .08 }}><Line className="items-start py-2.5"><Icon icon={x.ok ? CheckmarkCircle02Icon : Alert02Icon} size={17} className={cn('mt-0.5 shrink-0', x.ok ? 'text-emerald-400' : 'text-[#EB5757]')} /><span className="min-w-0 flex-1 text-[13px] [overflow-wrap:anywhere]">{say(x.text)}<Why hint={x.hint} /></span></Line></motion.div>)}
      {steps.every((x) => x.ok) && <p className="px-4 pb-3 text-[12.5px] text-[var(--muted)]">{tt('admin.mail.check_spam')}</p>}</motion.div>}</AnimatePresence>
  </Card>;
}

function Server() {
  const { data: s, err, load } = usePoll<Cfg>(() => api('/admin/mail'), 0);
  const [f, setF] = useState<Form>({}); const [busy, setBusy] = useState(false);
  const reset = () => s && setF({ host: s.host, port: String(s.port), secure: s.secure, user: s.user, from: s.from, pass: '' });
  useEffect(() => { reset(); }, [s]);
  if (!s) return <Card flush>{err ? <Failed why={say(err)} retry={load} /> : <Loading n={4} />}</Card>;
  const patch: Record<string, string | null> = {};
  for (const k of ['host', 'port', 'secure', 'user', 'from'] as const) if ((f[k] ?? '') !== String(s[k] ?? '')) patch[k] = f[k]?.trim() || null;
  if (f.pass) patch.pass = f.pass;
  const dirty = Object.keys(patch).length > 0, mine = PRESETS.find(([, v]) => v.host === f.host)?.[0];
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) => setF((o) => ({ ...o, [k]: e.target.value }));
  const put = async (p: Record<string, string | null>, done: string) => { setBusy(true); try { await api('/admin/mail', { method: 'PUT', json: p }); toast.success(done); await load(); return true; } catch (e) { toast.error(say((e as Error).message)); return false; } finally { setBusy(false); } };
  const require = async (v: boolean) => { if (v && s.unverified > 0 && !(await confirmAsk({ title: tt('admin.mail.require_verification'), description: tt('admin.mail.unverified_accounts_will_wait', s.unverified), confirm: tt('admin.mail.require_it') }))) return;
    await put({ verify: v ? '1' : '0' }, v ? tt('admin.mail.verification_required') : tt('admin.mail.verification_optional')); };
  return <div className="space-y-4">
    <section className="a-card flex flex-wrap items-center gap-4 p-5">
      <span className={cn('grid size-11 place-items-center rounded-[14px]', s.ready ? 'bg-emerald-500/15 text-emerald-400' : 'bg-[var(--hover)] text-[var(--muted)]')}><Icon icon={Mail01Icon} size={20} /></span>
      <div className="min-w-0 flex-1 basis-60"><p className="font-[600]">{s.ready ? tt('admin.mail.email_sending_is_on') : tt('common.no_email_server_is_set')}</p>
        <p className="mt-0.5 text-[13px] text-[var(--muted)]">{s.env ? tt('admin.mail.using_smtp_url_from_the') : s.ready ? tt('admin.mail.sending_through', s.host) : tt('admin.mail.no_email_goes_out_until')}</p></div>
    </section>
    <Card title={tt('admin.mail.smtp_server')} desc={tt('admin.mail.your_email_providers_smtp_details')}>
      <Row label={tt('admin.mail.provider')} hint={tt('admin.mail.provider_fills_in')}><div className="flex flex-wrap gap-1.5">{PRESETS.map(([n, v]) => <button key={n} type="button" aria-pressed={mine === n} onClick={() => setF((o) => ({ ...o, ...v, user: v.user ?? (PRESETS.some(([, x]) => x.user && x.user === o.user) ? '' : o.user) }))}
        className={cn('h-9 rounded-[10px] px-3 text-[13px] font-[500] transition-colors', mine === n ? 'bg-brand text-white' : 'bg-[var(--soft)] text-[var(--muted)] hover:text-[var(--fg)]')}>{n}</button>)}</div></Row>
      <Row label={tt('common.server')}><Input value={f.host ?? ''} onChange={set('host')} placeholder="smtp.example.com" aria-label={tt('common.server')} className="h-9 font-mono text-[13px]" /></Row>
      <Row label={tt('admin.mail.port_and_security')} hint={tt('admin.mail.most_providers_want_587_starttls')}><div className="flex flex-wrap gap-2"><Input value={f.port ?? ''} onChange={set('port')} inputMode="numeric" aria-label={tt('admin.mail.port_and_security')} className="h-9 w-24 font-mono text-[13px]" />
        <Select className="min-w-44" value={f.secure ?? 'starttls'} onChange={(v) => setF((o) => ({ ...o, secure: v, port: ['587', '465', ''].includes(o.port ?? '') && v !== 'none' ? (v === 'ssl' ? '465' : '587') : o.port }))} options={[['starttls', 'STARTTLS'], ['ssl', 'SSL / TLS'], ['none', tt('admin.mail.no_encryption')]]} /></div></Row>
      <Row label={tt('common.username_2')} hint={tt('admin.mail.username_is_often_the_address')}><Input value={f.user ?? ''} onChange={set('user')} autoComplete="off" aria-label={tt('common.username_2')} className="h-9 font-mono text-[13px]" /></Row>
      <Row label={tt('common.password')} hint={mine && PASS_HINT[mine] ? tt(PASS_HINT[mine]) : undefined}><div className="flex gap-2"><Input type="password" autoComplete="new-password" value={f.pass ?? ''} onChange={set('pass')} aria-label={tt('common.password')} placeholder={s.pass.set ? tt('admin.mail.saved_type_a_new_one') : tt('admin.mail.smtp_password_or_app_password')} className="h-9 flex-1 font-mono text-[13px]" />
        {s.pass.set && <Button variant="ghost" size="sm" onClick={() => put({ pass: null }, tt('admin.mail.password_removed'))}>{tt('common.delete')}</Button>}</div></Row>
      <Row label={tt('admin.mail.sender')} hint={tt('admin.mail.the_name_and_address_the')}><Input value={f.from ?? ''} onChange={set('from')} placeholder={s.fromDefault} aria-label={tt('admin.mail.sender')} className="h-9 text-[13px]" /></Row>
    </Card>
    <TestCard cfg={f.host?.trim() ? Object.fromEntries(Object.entries(f).filter(([, v]) => v)) : undefined} off={!f.host?.trim() && !s.env ? tt('admin.mail.type_the_server_first') : undefined} />
    <Card title={tt('admin.mail.accounts')} flush><Line className="px-5 py-4"><div className="min-w-0 flex-1 basis-60"><p className="text-[13.5px] font-medium">{tt('common.email_verification_required')}</p>
      <p className="mt-0.5 text-[12.5px] text-[var(--muted)]">{s.ready ? tt('admin.mail.unverified_cant_do_anything') : tt('admin.mail.set_up_an_email_server')}{s.unverified > 0 && <> {tt('admin.mail.unverified_now', s.unverified)}</>}</p></div>
      <Switch checked={s.verify} disabled={busy || !s.ready} aria-label={tt('common.email_verification_required')} onCheckedChange={require} /></Line></Card>
    <SaveTop open={dirty} busy={busy} text={tt('admin.mail.unsaved_smtp_changes')} onDrop={reset} onSave={() => void put(patch, tt('admin.mail.email_settings_saved'))} />
  </div>;
}

/** The last hundred emails and what became of them. */
function SentList() {
  const { data, err, load } = usePoll<Sent[]>(() => api('/admin/mail/sent'), 10_000); const { data: list } = usePoll<Tpl[]>(() => api('/admin/mail/templates'), 0);
  const name = (id: string) => { const t = list?.find((x) => x.id === id); return t ? tt(t.label) : id; };
  return <Card title={tt('admin.mail.sent_emails')} desc={tt('admin.mail.sent_emails_desc')} flush>
    {!data ? (err ? <Failed why={say(err)} retry={load} /> : <Loading n={5} />) : !data.length ? <Empty>{tt('admin.mail.nothing_sent_yet')}</Empty>
      : data.map((m, i) => <Line key={`${m.at}-${i}`} className="items-start px-5"><Icon icon={m.ok ? CheckmarkCircle02Icon : Alert02Icon} size={17} className={cn('mt-0.5 shrink-0', m.ok ? 'text-emerald-400' : 'text-[#EB5757]')} />
        <div className="min-w-0 flex-1 basis-52"><p className="text-[13.5px] font-medium">{name(m.id)} <span className="font-normal text-[var(--muted)]">{m.to}</span></p>{!m.ok && <p className="mt-0.5 text-[12.5px] text-[#EB5757] [overflow-wrap:anywhere]">{m.why}<Why hint={m.hint} /></p>}</div>
        <time className="shrink-0 text-[12.5px] text-[var(--muted)]" dateTime={new Date(m.at).toISOString()}>{when(m.at)}</time></Line>)}</Card>;
}

const DESIGNS = [['party', 'admin.mail.design_party'], ['card', 'admin.mail.design_card'], ['brand', 'admin.mail.design_brand'], ['dark', 'admin.mail.design_dark'], ['plain', 'admin.mail.design_plain']] as const;
type Design = (typeof DESIGNS)[number][0];
/** A small drawing of each look. */
function Look({ d }: { d: Design }) {
  const dark = d === 'dark', bar = dark ? '#3a3f45' : '#d5d9de', ink = dark ? '#f1f2f3' : '#1d1f23';
  return <svg viewBox="0 0 120 84" className="block w-full rounded-[10px]" aria-hidden><rect width="120" height="84" fill={{ party: '#f3f6f8', card: '#f4f5f7', brand: '#e3edf5', dark: '#0f1113', plain: '#fff' }[d]} />
    {d !== 'brand' && d !== 'plain' && d !== 'party' && <rect x="24" y="9" width="22" height="4" rx="2" fill={ink} />}
    {d !== 'plain' && <rect x="22" y={d === 'brand' || d === 'party' ? 10 : 18} width="76" height={d === 'brand' || d === 'party' ? 62 : 54} rx="6" fill={dark ? '#1f2327' : '#fff'} />}
    {d === 'brand' && <><path d="M28 10h64a6 6 0 0 1 6 6v10H22V16a6 6 0 0 1 6-6Z" fill="#4F97C8" /><rect x="29" y="16" width="24" height="4" rx="2" fill="#fff" /></>}
    {d === 'party' && <><path d="M28 10h64a6 6 0 0 1 6 6v17H22V16a6 6 0 0 1 6-6Z" fill="#cfe6f6" /><path d="M33 33c-1-10 3-17 9-17s10 7 9 17Z" fill="#4F97C8" /><circle cx="39.5" cy="25" r="1.1" fill="#1b2430" /><circle cx="44.5" cy="25" r="1.1" fill="#1b2430" /><rect x="66" y="17" width="19" height="12" rx="2.5" fill="#fff" /><path d="m68 19 7.5 5.5 7.5-5.5" fill="none" stroke="#4F97C8" strokeWidth="1.4" /></>}
    <rect x="30" y={d === 'plain' ? 16 : d === 'party' ? 39 : 32} width="50" height="4" rx="2" fill={bar} /><rect x="30" y={d === 'plain' ? 24 : d === 'party' ? 46 : 40} width="58" height="4" rx="2" fill={bar} /><rect x="30" y={d === 'plain' ? 36 : d === 'party' ? 56 : 52} width="30" height="10" rx={d === 'party' ? 5 : 4} fill={d === 'party' ? '#1b2430' : '#4F97C8'} />
    {d === 'plain' && <><rect x="30" y="58" width="60" height="1" fill={bar} /><rect x="30" y="64" width="22" height="3" rx="1.5" fill={bar} /></>}</svg>;
}
function Designs({ value, busy, onPick }: { value?: Design; busy: boolean; onPick: (d: Design) => void }) {
  return <Card title={tt('admin.mail.design')} desc={tt('admin.mail.design_desc')}><div role="radiogroup" aria-label={tt('admin.mail.design')} className="grid grid-cols-2 gap-3 px-4 pb-4 sm:grid-cols-3 xl:grid-cols-5">{DESIGNS.map(([d, l]) => { const on = value === d;
    return <button key={d} type="button" role="radio" aria-checked={on} disabled={busy} onClick={() => !on && onPick(d)} className={cn('relative rounded-[16px] bg-[var(--soft)] p-2 text-left transition-transform duration-150 active:scale-[.98]', !on && 'hover:bg-[var(--hover)]')}>
      {on && <motion.span layoutId="mail-design" className="absolute inset-0 rounded-[16px] shadow-[inset_0_0_0_2px_var(--color-brand)]" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
      <Look d={d} /><span className="relative mt-2 flex items-center justify-between px-1 pb-0.5 text-[13px] font-[500]">{tt(l)}{on && <Icon icon={CheckmarkCircle02Icon} size={16} className="text-brand" />}</span></button>; })}</div></Card>;
}

function Templates() {
  const { data, err, load } = usePoll<Tpl[]>(() => api('/admin/mail/templates'), 0);
  const [sel, setSel] = useState('verify'); const [d, setD] = useState<{ subject: string; body: string; format: Fmt } | null>(null); const [busy, setBusy] = useState(false);
  const [view, setView] = useState(locale); const [html, setHtml] = useState(''); const { data: cfg, load: loadCfg } = usePoll<Cfg>(() => api('/admin/mail'), 0); const [design, setDesign] = useState<Design>();
  useEffect(() => { if (cfg) setDesign(cfg.design); }, [cfg?.design]);
  const t = data?.find((x) => x.id === sel);
  useEffect(() => { if (t) setD({ subject: t.subject, body: t.body, format: t.format }); }, [t?.id, t?.subject, t?.body, t?.format]);
  useEffect(() => { if (!d || !t) return; const h = setTimeout(() => api<{ html: string }>('/admin/mail/preview', { method: 'POST', json: { ...d, id: t.id, design, locale: view, vars: t.vars } }).then((r) => setHtml(r.html)).catch(() => {}), 250); return () => clearTimeout(h); }, [d?.subject, d?.body, d?.format, view, t?.id, design]);
  if (!data) return <Card flush>{err ? <Failed why={say(err)} retry={load} /> : <Loading n={4} />}</Card>;
  const dirty = !!t && !!d && (d.subject !== t.subject || d.body !== t.body || d.format !== t.format);
  const save = async (p: { subject?: string; body?: string; format?: Fmt }, done: string) => { setBusy(true); try { await api(`/admin/mail/templates/${sel}`, { method: 'PUT', json: p }); toast.success(done); await load(); } catch (e) { toast.error(say((e as Error).message)); } setBusy(false); };
  const pick = async (to: Design) => { const was = design; setDesign(to); setBusy(true); try { await api('/admin/mail', { method: 'PUT', json: { design: to } }); toast.success(tt('admin.mail.design_saved')); await loadCfg(); } catch (e) { setDesign(was); toast.error(say((e as Error).message)); } setBusy(false); };
  return <div className="space-y-4"><Designs value={design} busy={busy} onPick={pick} />
  <div className="grid items-start gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
    <div className="a-card p-1.5 lg:sticky lg:top-6">{data.map((x) => { const on = x.id === sel;
      return <button key={x.id} type="button" onClick={async () => { if (dirty && !(await confirmAsk({ title: tt('admin.mail.discard_changes'), description: tt('admin.mail.this_template_has_changes_you'), confirm: tt('admin.mail.discard_and_switch') }))) return; setSel(x.id); }} className={cn('relative w-full rounded-[14px] px-3.5 py-3 text-left transition-colors', !on && 'hover:bg-[var(--hover)]')}>
        {on && <motion.span layoutId="tpl-sel" className="absolute inset-0 rounded-[14px] bg-[var(--sel)]" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
        <span className="relative flex items-center gap-2"><span className="flex-1 truncate text-[13.5px] font-[600]">{tt(x.label)}</span>{x.custom && <Tag tone="brand">{tt('admin.mail.edited')}</Tag>}</span>
        <span className="relative mt-0.5 block text-[12px] leading-snug text-[var(--muted)]">{tt(x.desc)}</span></button>; })}</div>
    {t && d && <div className="min-w-0 space-y-4">
      <Card title={tt(t.label)} desc={tt('admin.mail.use_the_language_button_on')} side={t.custom ? <Button size="sm" variant="ghost" disabled={busy} onClick={async () => { if (await confirmAsk({ title: tt('admin.mail.reset_to_default_2'), description: tt('admin.mail.your_changes_to_this_template'), confirm: tt('admin.mail.reset_to_default') })) await save({}, tt('admin.mail.template_reset_to_default')); }}><Icon icon={RefreshIcon} size={14} />{tt('admin.mail.reset_to_default')}</Button> : undefined}>
        <div className="space-y-4">
          <div><p className="mb-1.5 text-[12.5px] font-[500] text-[var(--muted)]">{tt('admin.mail.subject')}</p><LangInput value={d.subject} onChange={(subject) => setD({ ...d, subject })} maxLength={200} aria-label={tt('admin.mail.subject')} /></div>
          <div><div className="mb-1.5 flex items-center justify-between gap-3"><p className="text-[12.5px] font-[500] text-[var(--muted)]">{d.format === 'html' ? 'HTML' : tt('admin.mail.text')}</p>
            <Pills value={d.format} label={tt('admin.mail.format')} onChange={(f: Fmt) => setD({ ...d, format: f, body: f === 'html' && d.format === 'text' ? convert(d.body) : d.body })} options={[['text', tt('admin.mail.text')], ['html', 'HTML']]} /></div>
            <LangInput area value={d.body} onChange={(body) => setD({ ...d, body })} maxLength={20000} aria-label={tt('admin.mail.text')} className={cn('[&_textarea]:font-mono [&_textarea]:text-[12.5px]', d.format === 'html' ? '[&_textarea]:min-h-80' : '[&_textarea]:min-h-52')} />
            {d.format === 'html' && <p className="mt-1.5 text-[12px] text-[var(--muted)]">{tt('admin.mail.a_fragment_is_placed_inside')}</p>}</div>
          <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[var(--muted)]"><span>{tt('admin.mail.variables')}</span>{t.vars.map((v) => <code key={v} className="rounded-md bg-[var(--soft)] px-1.5 py-0.5 text-[var(--fg)]">{`{${v}}`}</code>)}
            {d.format === 'text' && <><span className="ml-2">{tt('admin.mail.heading')}</span><code className="rounded-md bg-[var(--soft)] px-1.5 py-0.5 text-[var(--fg)]"># text</code><span className="ml-2">{tt('admin.mail.button')}</span><code className="rounded-md bg-[var(--soft)] px-1.5 py-0.5 text-[var(--fg)]">[Text]({'{url}'})</code><span className="ml-2">{tt('admin.mail.bold')}</span><code className="rounded-md bg-[var(--soft)] px-1.5 py-0.5 text-[var(--fg)]">**text**</code></>}</div>
        </div></Card>
      <Card title={tt('common.preview')} side={<Select className="min-w-40" value={view} onChange={setView} options={LANGS} />} flush>
        <iframe title={tt('common.preview')} sandbox="" srcDoc={html} className="h-[680px] w-full rounded-b-[24px] bg-[#f4f5f7]" /></Card>
      <TestCard key={t.id} draft={{ id: t.id, ...d, lang: view }} off={!d.subject.trim() || !d.body.trim() ? tt('server.subject_and_text_cant_be') : cfg && !cfg.ready ? tt('common.no_email_server_is_set') : undefined} />
      <SaveTop open={dirty} busy={busy} text={tt('admin.mail.unsaved_template_changes')} onDrop={() => setD({ subject: t.subject, body: t.body, format: t.format })} onSave={() => save(d, tt('admin.mail.template_saved'))} />
    </div>}
  </div></div>;
}
