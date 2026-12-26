"use client";
// Outgoing email: the SMTP server, whether new accounts must confirm their address, and the templates every email is made from.
// The SMTP password is write-only: the page only learns whether one is set.
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { AnimatePresence, motion } from 'motion/react';
import { Alert02Icon, CheckmarkCircle02Icon, Mail01Icon, RefreshIcon } from '@hugeicons/core-free-icons';
import { LANGS, joinLangs, locale, parseLangs, say, tt } from '@/i18n';
import { confirmAsk } from '@/components/ask';
import { Button, Icon, Input, Select, Switch } from '@/components/ui';
import { LangInput } from '@/components/ui/LangInput';
import { Fade } from '@/components/Motion';
import { api, cn } from '@/lib/utils';
import { Card, Failed, Line, Loading, Page, Pills, SaveTop, Tag, usePoll } from './kit';

type Cfg = { host: string; port: number; secure: 'ssl' | 'starttls' | 'none'; user: string; from: string; verify: boolean; pass: { set: boolean }; env: boolean; ready: boolean };
type Fmt = 'text' | 'html';
type Tpl = { id: string; label: string; desc: string; vars: string[]; subject: string; body: string; format: Fmt; custom: boolean; defaults: { subject: string; body: string } };
const escH = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** The simple text format turned into HTML, so switching keeps what was written: paragraphs, [buttons](url) and **bold**. */
const toHtml = (t: string) => t.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean).map((b) => { const btn = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(b);
  if (btn) return `<p style="margin:28px 0"><a href="${btn[2]}" style="display:inline-block;background:#4F97C8;color:#fff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:12px">${escH(btn[1])}</a></p>`;
  return `<p style="margin:0 0 16px">${escH(b).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>').replace(/\n/g, '<br>')}</p>`; }).join('\n');
const convert = (v: string) => { const m = parseLangs(v); return m ? joinLangs(Object.fromEntries(Object.entries(m).map(([k, x]) => [k, toHtml(x)]))) : toHtml(v); };
type Step = { key: string; ok: boolean; text: string };
const PRESETS: [string, Partial<Record<'host' | 'port' | 'secure', string>>][] = [['Gmail', { host: 'smtp.gmail.com', port: '587', secure: 'starttls' }], ['Outlook', { host: 'smtp.office365.com', port: '587', secure: 'starttls' }],
  ['Resend', { host: 'smtp.resend.com', port: '465', secure: 'ssl' }], ['Brevo', { host: 'smtp-relay.brevo.com', port: '587', secure: 'starttls' }], ['Amazon SES', { host: 'email-smtp.eu-central-1.amazonaws.com', port: '587', secure: 'starttls' }]];

function Row({ label, hint, children }: { label: string; hint?: React.ReactNode; children: React.ReactNode }) {
  return <Line className="items-start py-3.5"><div className="w-full min-w-0 sm:w-56 sm:shrink-0"><div className="text-[13.5px] font-medium">{label}</div>{hint && <div className="mt-0.5 text-[12.5px] leading-snug text-[var(--muted)]">{hint}</div>}</div><div className="min-w-0 flex-1">{children}</div></Line>;
}

export function Mail() {
  const [tab, setTab] = useState<'server' | 'templates'>('server');
  return <Page title={tt('common.email')} desc={tt('admin.mail.verification_password_reset_and_notification')}>
    <Pills value={tab} onChange={setTab} label={tt('common.section')} options={[['server', tt('common.server')], ['templates', tt('admin.mail.templates')]]} />
    <Fade k={tab} className="mt-4">{tab === 'server' ? <Server /> : <Templates />}</Fade>
  </Page>;
}

function Server() {
  const { data: s, err, load } = usePoll<Cfg>(() => api('/admin/mail'), 0);
  const [f, setF] = useState<Record<string, string>>({}); const [busy, setBusy] = useState(false); const [steps, setSteps] = useState<Step[] | null>(null); const [testing, setTesting] = useState(false);
  const reset = () => s && setF({ host: s.host, port: String(s.port), secure: s.secure, user: s.user, from: s.from, pass: '' });
  useEffect(() => { reset(); }, [s]);
  if (!s) return <Card flush>{err ? <Failed why={say(err)} retry={load} /> : <Loading n={4} />}</Card>;
  const patch: Record<string, string | null> = {};
  for (const k of ['host', 'port', 'secure', 'user', 'from'] as const) if ((f[k] ?? '') !== String(s[k] ?? '')) patch[k] = f[k]?.trim() || null;
  if (f.pass) patch.pass = f.pass;
  const dirty = Object.keys(patch).length > 0;
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF((o) => ({ ...o, [k]: e.target.value }));
  const put = async (p: Record<string, string | null>, done: string) => { setBusy(true); try { await api('/admin/mail', { method: 'PUT', json: p }); toast.success(done); await load(); return true; } catch (e) { toast.error(say((e as Error).message)); return false; } finally { setBusy(false); } };
  const test = async () => { setTesting(true); setSteps(null); try { setSteps(await api('/admin/mail/test', { method: 'POST' })); } catch (e) { toast.error(say((e as Error).message)); } setTesting(false); };
  return <div className="space-y-4">
    <section className="a-card flex flex-wrap items-center gap-4 p-5">
      <span className={cn('grid size-11 place-items-center rounded-[14px]', s.ready ? 'bg-emerald-500/15 text-emerald-400' : 'bg-[var(--hover)] text-[var(--muted)]')}><Icon icon={Mail01Icon} size={20} /></span>
      <div className="min-w-0 flex-1 basis-60"><p className="font-[600]">{s.ready ? tt('admin.mail.email_sending_is_on') : tt('common.no_email_server_is_set')}</p>
        <p className="mt-0.5 text-[13px] text-[var(--muted)]">{s.env ? tt('admin.mail.using_smtp_url_from_the') : s.ready ? tt('admin.mail.sending_through', s.host) : tt('admin.mail.no_email_goes_out_until')}</p></div>
      <Button variant="soft" size="sm" disabled={!s.ready || testing || dirty} onClick={test} title={dirty ? tt('common.save_first') : undefined}>{testing ? tt('common.testing') : tt('admin.mail.send_a_test_email')}</Button>
    </section>
    <AnimatePresence>{steps && <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><Card title={steps.every((x) => x.ok) ? tt('admin.mail.sending_works') : tt('admin.mail.there_is_a_problem_with')}>
      {steps.map((x, i) => <motion.div key={x.key} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * .08 }}><Line><Icon icon={x.ok ? CheckmarkCircle02Icon : Alert02Icon} size={17} className={x.ok ? 'text-emerald-400' : 'text-[#EB5757]'} /><span className="min-w-0 flex-1 text-[13px]">{say(x.text)}</span></Line></motion.div>)}</Card></motion.div>}</AnimatePresence>
    <Card title={tt('admin.mail.smtp_server')} desc={tt('admin.mail.your_email_providers_smtp_details')} side={<div className="flex flex-wrap gap-1">{PRESETS.map(([n, v]) => <button key={n} type="button" onClick={() => setF((o) => ({ ...o, ...v }))} className="rounded-full bg-[var(--soft)] px-2.5 py-1 text-[12px] text-[var(--muted)] transition-colors hover:text-[var(--fg)]">{n}</button>)}</div>}>
      <Row label={tt('common.server')}><Input value={f.host ?? ''} onChange={set('host')} placeholder="smtp.ornek.com" className="h-9 font-mono text-[13px]" /></Row>
      <Row label={tt('admin.mail.port_and_security')} hint={tt('admin.mail.most_providers_want_587_starttls')}><div className="flex flex-wrap gap-2"><Input value={f.port ?? ''} onChange={set('port')} inputMode="numeric" className="h-9 w-24 font-mono text-[13px]" />
        <Select className="min-w-44" value={f.secure ?? 'starttls'} onChange={(v) => setF((o) => ({ ...o, secure: v }))} options={[['starttls', 'STARTTLS'], ['ssl', 'SSL / TLS'], ['none', tt('common.no_password')]]} /></div></Row>
      <Row label={tt('common.username_2')}><Input value={f.user ?? ''} onChange={set('user')} autoComplete="off" className="h-9 font-mono text-[13px]" /></Row>
      <Row label={tt('common.password')}><div className="flex gap-2"><Input type="password" autoComplete="new-password" value={f.pass ?? ''} onChange={set('pass')} placeholder={s.pass.set ? tt('admin.mail.saved_type_a_new_one') : tt('admin.mail.smtp_password_or_app_password')} className="h-9 flex-1 font-mono text-[13px]" />
        {s.pass.set && <Button variant="ghost" size="sm" onClick={() => put({ pass: null }, tt('admin.mail.password_removed'))}>{tt('common.delete')}</Button>}</div></Row>
      <Row label={tt('admin.mail.sender')} hint={tt('admin.mail.the_name_and_address_the')}><Input value={f.from ?? ''} onChange={set('from')} placeholder="open party <no-reply@openparty.me>" className="h-9 text-[13px]" /></Row>
    </Card>
    <Card title={tt('admin.mail.sign_up')} flush><Line className="px-5 py-4"><div className="min-w-0 flex-1 basis-60"><p className="text-[13.5px] font-medium">{tt('common.email_verification_required')}</p>
      <p className="mt-0.5 text-[12.5px] text-[var(--muted)]">{s.ready ? tt('admin.mail.when_on_new_accounts_cant') : tt('admin.mail.set_up_an_email_server')}</p></div>
      <Switch checked={s.verify} disabled={busy || !s.ready} onCheckedChange={(v) => put({ verify: v ? '1' : '0' }, v ? tt('admin.mail.verification_required') : tt('admin.mail.verification_optional'))} /></Line></Card>
    <SaveTop open={dirty} busy={busy} text={tt('admin.mail.unsaved_smtp_changes')} onDrop={reset} onSave={async () => { if (await put(patch, tt('admin.mail.email_settings_saved'))) setSteps(null); }} />
  </div>;
}

function Templates() {
  const { data, err, load } = usePoll<Tpl[]>(() => api('/admin/mail/templates'), 0);
  const [sel, setSel] = useState('verify'); const [d, setD] = useState<{ subject: string; body: string; format: Fmt } | null>(null); const [busy, setBusy] = useState(false);
  const [view, setView] = useState(locale); const [html, setHtml] = useState('');
  const t = data?.find((x) => x.id === sel);
  useEffect(() => { if (t) setD({ subject: t.subject, body: t.body, format: t.format }); }, [t?.id, t?.subject, t?.body, t?.format]);
  useEffect(() => { if (!d || !t) return; const h = setTimeout(() => api<{ html: string }>('/admin/mail/preview', { method: 'POST', json: { ...d, locale: view, vars: t.vars } }).then((r) => setHtml(r.html)).catch(() => {}), 250); return () => clearTimeout(h); }, [d?.subject, d?.body, d?.format, view, t?.id]);
  if (!data) return <Card flush>{err ? <Failed why={say(err)} retry={load} /> : <Loading n={4} />}</Card>;
  const dirty = !!t && !!d && (d.subject !== t.subject || d.body !== t.body || d.format !== t.format);
  const save = async (p: { subject?: string; body?: string; format?: Fmt }, done: string) => { setBusy(true); try { await api(`/admin/mail/templates/${sel}`, { method: 'PUT', json: p }); toast.success(done); await load(); } catch (e) { toast.error(say((e as Error).message)); } setBusy(false); };
  return <div className="grid items-start gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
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
            {d.format === 'text' && <><span className="ml-2">{tt('admin.mail.button')}</span><code className="rounded-md bg-[var(--soft)] px-1.5 py-0.5 text-[var(--fg)]">[Text]({'{url}'})</code><span className="ml-2">{tt('admin.mail.bold')}</span><code className="rounded-md bg-[var(--soft)] px-1.5 py-0.5 text-[var(--fg)]">**yazı**</code></>}</div>
        </div></Card>
      <Card title={tt('common.preview')} side={<Select className="min-w-40" value={view} onChange={setView} options={LANGS} />} flush>
        <iframe title={tt('common.preview')} sandbox="" srcDoc={html} className="h-[520px] w-full rounded-b-[24px] bg-[#f4f5f7]" /></Card>
      <SaveTop open={dirty} busy={busy} text={tt('admin.mail.unsaved_template_changes')} onDrop={() => setD({ subject: t.subject, body: t.body, format: t.format })} onSave={() => save(d, tt('admin.mail.template_saved'))} />
    </div>}
  </div>;
}
