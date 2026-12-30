// Outgoing email. The SMTP server is set in the admin panel (the password stored sealed, seal.ts), or by SMTP_URL in .env when the
// panel has none. Every email comes from a template the panel can edit, in each language (<tr-TR>…</tr-TR><en-GB>…</en-GB>):
// {name}-style words are filled in, and a line like [Button text]({url}) becomes a button.
import { msg } from './langs';
import nodemailer, { type Transporter } from 'nodemailer';
import { count, eq, inArray, like } from 'drizzle-orm';
import { db, schema } from './db';
import { env } from './env';
import { open, seal } from './seal';
import { onForget } from './settings';
import { pickLang } from './langs';

const S = schema.systemSettings;
const K = { host: 'mail.host', port: 'mail.port', secure: 'mail.secure', user: 'mail.user', pass: 'mail.pass', from: 'mail.from', verify: 'mail.verify', design: 'mail.design' } as const;
type Field = keyof typeof K;
export type Secure = 'ssl' | 'starttls' | 'none';
export type MailCfg = { host: string; port: number; secure: Secure; user: string; pass: string; from: string; verify: boolean; design: Design };
/** The look every email is sent in, chosen in the panel. */
export const DESIGNS = ['card', 'brand', 'dark', 'plain'] as const; export type Design = (typeof DESIGNS)[number];
const asDesign = (v: unknown): Design => (DESIGNS as readonly unknown[]).includes(v) ? v as Design : 'card';

let cache: { at: number; v: MailCfg } | null = null, tx: { id: string; t: Transporter } | null = null;
export const forgetMail = () => { cache = null; tx = null; };
onForget(forgetMail);
export async function mailCfg(): Promise<MailCfg> {
  if (cache && Date.now() - cache.at < 10_000) return cache.v;
  const rows = await db.select().from(S).where(inArray(S.key, Object.values(K)));
  const m = new Map(rows.map((r) => [r.key, typeof r.value === 'string' ? r.value : String(r.value ?? '')]));
  let pass = ''; try { pass = m.get(K.pass) ? open(m.get(K.pass)!) : ''; } catch { console.error('[mail] the stored SMTP password cannot be decrypted (DATA_KEY changed?)'); }
  const sec = m.get(K.secure);
  const v: MailCfg = { host: m.get(K.host) ?? '', port: +(m.get(K.port) ?? '') || 587, secure: sec === 'ssl' || sec === 'none' ? sec : 'starttls', user: m.get(K.user) ?? '', pass, from: m.get(K.from) ?? '', verify: m.get(K.verify) === '1', design: asDesign(m.get(K.design)) };
  cache = { at: Date.now(), v }; return v;
}
/** Where mail goes out: the panel's server, else SMTP_URL, else nowhere. */
const dial = (c: MailCfg) => nodemailer.createTransport({ host: c.host, port: c.port, secure: c.secure === 'ssl', requireTLS: c.secure === 'starttls', ignoreTLS: c.secure === 'none', auth: c.user ? { user: c.user, pass: c.pass } : undefined, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 });
async function transport(): Promise<{ t: Transporter; from: string } | null> {
  const c = await mailCfg();
  if (c.host) { const id = [c.host, c.port, c.secure, c.user, c.pass].join('|');
    if (!tx || tx.id !== id) tx = { id, t: dial(c) };
    return { t: tx.t, from: c.from || env.mailFrom }; }
  if (env.smtpUrl) { if (!tx || tx.id !== 'env') tx = { id: 'env', t: nodemailer.createTransport(env.smtpUrl) }; return { t: tx.t, from: env.mailFrom }; }
  return null;
}
export const mailReady = async () => !!(await mailCfg()).host || !!env.smtpUrl;
/** Is an email address required to be confirmed before signing in? Only while mail can go out. */
export const verifyRequired = async () => (await mailCfg()).verify && (await mailReady());
/** Must this account confirm its address before it may use anything? Also for whoever was signed in before the switch went on. */
export async function mustVerify(u: { id: string; emailVerified?: boolean | null }) {
  if (u.emailVerified || !(await verifyRequired())) return false;
  const [r] = await db.select({ ok: schema.user.emailVerified }).from(schema.user).where(eq(schema.user.id, u.id)); return !r?.ok;  // the session's copy may be a moment old
}

const hide = (to: string) => to.replace(/(.).+@/, '$1***@');
// The last emails and what became of them, for the panel. Addresses are masked and it is all gone after two weeks.
const LOG = 'ow:maillog';
export type Sent = { at: number; id: string; to: string; ok: boolean; why?: string; hint?: string };
async function note(e: Omit<Sent, 'at'>) { try { const { redis } = await import('./redis'); await redis.multi().lpush(LOG, JSON.stringify({ at: Date.now(), ...e })).ltrim(LOG, 0, 99).expire(LOG, 14 * 86400).exec(); } catch (x) { console.warn('[mail] log', (x as Error).message); } }
export const sentMail = async (): Promise<Sent[]> => (await (await import('./redis')).redis.lrange(LOG, 0, 99)).map((x) => JSON.parse(x));
/** What an SMTP failure most likely means, as a text key; null when it says nothing we know. */
function hintOf(e: any): string | undefined {
  const code = String(e?.code ?? ''), said = String(e?.message ?? '');
  if (code === 'EAUTH' || e?.responseCode === 535) return 'server.mail_hint_auth';
  if (code === 'EDNS' || /ENOTFOUND|EAI_AGAIN/.test(code + said)) return 'server.mail_hint_dns';
  if (/wrong version number|STARTTLS|SSL routines|packet length|certificate/i.test(said)) return 'server.mail_hint_tls';
  if (/ETIMEDOUT|ECONNREFUSED|ECONNECTION|ETIMEOUT|EHOSTUNREACH|Greeting never received/.test(code + said)) return 'server.mail_hint_connect';
  if (code === 'EENVELOPE' || [550, 553, 554].includes(e?.responseCode)) return 'server.mail_hint_sender';
}

// ---------- the panel's SMTP form ----------
const unverified = async () => (await db.select({ n: count() }).from(schema.user).where(eq(schema.user.emailVerified, false)))[0].n;
export async function mailAdmin() {
  const c = await mailCfg();
  return { host: c.host, port: c.port, secure: c.secure, user: c.user, from: c.from, fromDefault: env.mailFrom, verify: c.verify, design: c.design, unverified: await unverified(), pass: { set: !!c.pass, hint: c.pass ? '••••••' : '' }, env: !c.host && !!env.smtpUrl, ready: await mailReady() };
}
const VALID: Partial<Record<Field, RegExp>> = { host: /^[a-z0-9.-]{3,253}$/i, port: /^\d{2,5}$/, secure: /^(ssl|starttls|none)$/, user: /^\S{1,200}$/, pass: /^.{1,300}$/, from: /^.{0,120}<?[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+>?$/, verify: /^[01]$/, design: new RegExp(`^(${DESIGNS.join('|')})$`) };
const SAY: Partial<Record<Field, string>> = { host: 'server.mail_bad_host', port: 'server.mail_bad_port', secure: 'server.mail_bad_secure', user: 'server.mail_bad_user', pass: 'server.mail_bad_pass', from: 'server.mail_bad_from', verify: 'server.invalid_value' };
export class MailError extends Error { constructor(public status: number, msg: string) { super(msg); } }
export async function setMail(p: Partial<Record<Field, string | null>>, by: string) {
  const todo = Object.entries(p).filter(([k]) => k in K) as [Field, string | null][];
  for (const [k, v] of todo) if (v && !VALID[k]?.test(String(v).trim())) throw new MailError(400, SAY[k] ?? 'server.invalid_value');
  await db.transaction(async (t) => { for (const [k, v] of todo) {
    if (v == null || !String(v).trim()) { await t.delete(S).where(eq(S.key, K[k])); continue; }
    const value = k === 'pass' ? seal(String(v)) : String(v).trim();
    await t.insert(S).values({ key: K[k], value, updatedBy: by }).onConflictDoUpdate({ target: S.key, set: { value, updatedAt: new Date(), updatedBy: by } });
  } });
  const { redis } = await import('./redis'); cache = null; tx = null; await redis.publish('ow:settings', '1');
  if (p.verify === '1') await redis.publish('ow:verify', '1');  // whoever is in a room without a confirmed address leaves it
}
type Draft = Partial<Record<'host' | 'port' | 'secure' | 'user' | 'pass' | 'from', string>>;
/** Connect and log in to the SMTP server, then send one email. `cfg` is the form as it stands, saved or not; `draft` a template
 *  being edited. One line per step. */
export async function testMail(to: string, locale: string, o: { template?: string; cfg?: Draft; draft?: Tpl } = {}) {
  const id = o.template ?? 'test', T = TEMPLATES[id]; if (!T) throw new MailError(404, 'server.template_not_found');
  type Step = { key: string; ok: boolean; text: string; hint?: string }; const steps: Step[] = [];
  let x = await transport(); const c = o.cfg;
  if (c?.host) {
    for (const k of ['host', 'port', 'secure', 'user', 'pass', 'from'] as const) { const v = c[k]?.trim(); if (v && !VALID[k]!.test(v)) throw new MailError(400, SAY[k]!); }
    const saved = await mailCfg(), same = c.host.trim() === saved.host;  // the saved password goes to no other server than its own
    x = { t: dial({ ...saved, host: c.host.trim(), port: +(c.port ?? '') || 587, secure: (c.secure as Secure) ?? 'starttls', user: c.user?.trim() ?? '', pass: c.pass || (same ? saved.pass : '') }), from: c.from?.trim() || env.mailFrom };
  }
  if (!x) return [{ key: 'cfg', ok: false, text: 'common.no_email_server_is_set' }] as Step[];
  const bad = (e: unknown) => ({ why: (e as Error).message.slice(0, 200), hint: hintOf(e) });
  try { await x.t.verify(); steps.push({ key: 'connect', ok: true, text: 'server.mail_connected' }); }
  catch (e) { const { why, hint } = bad(e); await note({ id, to: hide(to), ok: false, why, hint }); return [{ key: 'connect', ok: false, text: msg('server.mail_connect_failed', why), hint }] as Step[]; }
  try {
    const r = render(o.draft ?? (await overrides())[id] ?? T, locale, Object.fromEntries(T.vars.filter((v) => v !== 'site').map((v) => [v, SAMPLE[v] ?? `{${v}}`])), (await mailCfg()).design);
    await x.t.sendMail({ from: x.from, to, subject: r.subject, text: r.text, html: r.html }); await note({ id, to: hide(to), ok: true });
    steps.push({ key: 'send', ok: true, text: msg('server.mail_test_sent', to) }); }
  catch (e) { const { why, hint } = bad(e); await note({ id, to: hide(to), ok: false, why, hint }); steps.push({ key: 'send', ok: false, text: msg('server.mail_send_failed', why), hint }); }
  return steps;
}

// ---------- templates ----------
const both = (tr: string, en: string) => `<tr-TR>${tr}</tr-TR><en-GB>${en}</en-GB>`;
export const TEMPLATES: Record<string, { label: string; desc: string; vars: string[]; subject: string; body: string }> = {
  verify: { label: 'server.mail_tpl_verify', desc: 'server.mail_tpl_verify_desc', vars: ['name', 'url', 'site'],
    subject: both('{site}: e-postanı doğrula', '{site}: verify your email'),
    body: both('Merhaba {name},\n\n{site} hesabını açtığın için teşekkürler. E-posta adresinin sana ait olduğunu doğrulamak için düğmeye bas.\n\n[E-postamı doğrula]({url})\n\nBu hesabı sen açmadıysan bu e-postayı yok sayabilirsin.',
      'Hi {name},\n\nThanks for joining {site}. Press the button to confirm this email address is yours.\n\n[Verify my email]({url})\n\nIf you didn\'t sign up, you can ignore this email.') },
  reset: { label: 'server.mail_tpl_reset', desc: 'server.mail_tpl_reset_desc', vars: ['name', 'url', 'site'],
    subject: both('{site}: şifre sıfırlama', '{site}: reset your password'),
    body: both('Merhaba {name},\n\nŞifreni sıfırlamak için bir istek aldık. Yeni şifreni düğmeden belirleyebilirsin.\n\n[Yeni şifre belirle]({url})\n\nBu isteği sen yapmadıysan bu e-postayı yok say; şifren değişmez.',
      'Hi {name},\n\nWe got a request to reset your password. Set a new one with the button below.\n\n[Set a new password]({url})\n\nIf you didn\'t ask for this, ignore this email; your password stays the same.') },
  changeEmail: { label: 'server.mail_tpl_change_email', desc: 'server.mail_tpl_change_email_desc', vars: ['name', 'url', 'site'],
    subject: both('{site}: e-posta değişikliğini onayla', '{site}: confirm your new email'),
    body: both('Merhaba {name},\n\nHesabının e-posta adresini bu adresle değiştirmek istedin. Onaylamak için düğmeye bas.\n\n[Değişikliği onayla]({url})', 'Hi {name},\n\nYou asked to change your account\'s email to this address. Press the button to confirm.\n\n[Confirm the change]({url})') },
  twoFactor: { label: 'server.mail_tpl_two_factor', desc: 'server.mail_tpl_two_factor_desc', vars: ['name', 'code', 'site'],
    subject: both('{site}: giriş kodun {code}', '{site}: your sign-in code is {code}'),
    body: both('Merhaba {name},\n\nGiriş kodun:\n\n**{code}**\n\nKod 5 dakika geçerli. Giriş yapmaya çalışan sen değilsen şifreni değiştir.', 'Hi {name},\n\nYour sign-in code:\n\n**{code}**\n\nThe code is valid for 5 minutes. If this wasn\'t you, change your password.') },
  night: { label: 'server.mail_tpl_night', desc: 'server.mail_tpl_night_desc', vars: ['name', 'title', 'room', 'url', 'site'],
    subject: both('{title} bir saat sonra', '{title} starts in an hour'),
    body: both('Merhaba {name},\n\n**{title}** bir saat sonra "{room}" odasında başlıyor.\n\n[Odaya git]({url})\n\nBu e-posta, geleceğini söylediğin için gönderildi.',
      'Hi {name},\n\n**{title}** starts in an hour in "{room}".\n\n[Go to the room]({url})\n\nYou got this email because you said you\'re coming.') },
  alert: { label: 'server.mail_tpl_alert', desc: 'server.mail_tpl_alert_desc', vars: ['title', 'text', 'url', 'site'],
    subject: both('{site}: {title}', '{site}: {title}'),
    body: both('{text}\n\n[Yönetim panelini aç]({url})', '{text}\n\n[Open the admin panel]({url})') },
  test: { label: 'server.mail_tpl_test', desc: 'server.mail_tpl_test_desc', vars: ['site'],
    subject: both('{site}: deneme e-postası', '{site}: test email'), body: both('E-posta gönderimi çalışıyor.', 'Email sending works.') },
};
/** What stands in for the real values in previews and test emails. */
export const SAMPLE: Record<string, string> = { name: 'Alex', url: env.publicUrl, code: '482913', room: 'Movie night', title: "Server w2 isn't responding", text: "w2 (Europe) hasn't answered health checks for 3 minutes." };
const TPL = 'mail.tpl.';
export type Format = 'text' | 'html';
type Tpl = { subject: string; body: string; format?: Format };
async function overrides(): Promise<Record<string, Tpl>> {
  const rows = await db.select().from(S).where(like(S.key, `${TPL}%`));
  return Object.fromEntries(rows.map((r) => { try { return [r.key.slice(TPL.length), typeof r.value === 'string' ? JSON.parse(r.value) : r.value]; } catch { return [r.key.slice(TPL.length), null]; } }).filter(([, v]) => v));
}
export async function templatesAdmin() {
  const o = await overrides();
  return Object.entries(TEMPLATES).map(([id, t]) => ({ id, label: t.label, desc: t.desc, vars: t.vars, subject: o[id]?.subject ?? t.subject, body: o[id]?.body ?? t.body, format: (o[id]?.format ?? 'text') as Format, custom: !!o[id], defaults: { subject: t.subject, body: t.body } }));
}
export async function setTemplate(id: string, p: Tpl | null, by: string) {
  if (!TEMPLATES[id]) throw new MailError(404, 'server.template_not_found');
  if (!p) { await db.delete(S).where(eq(S.key, TPL + id)); return; }
  if (!p.subject.trim() || !p.body.trim()) throw new MailError(400, 'server.subject_and_text_cant_be');
  const value = JSON.stringify({ subject: p.subject, body: p.body, format: p.format === 'html' ? 'html' : 'text' });
  await db.insert(S).values({ key: TPL + id, value, updatedBy: by }).onConflictDoUpdate({ target: S.key, set: { value, updatedAt: new Date(), updatedBy: by } });
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
/** A template in one language, filled in: subject, plain text and HTML. */
export function render(t: Tpl, locale: string, vars: Record<string, string>, design: Design = 'card') {
  const v = { site: 'open party', ...vars };
  const subject = fill(pickLang(t.subject, locale), v).replace(/[\r\n]+/g, ' ').trim();
  if (t.format === 'html') return renderHtml(pickLang(t.body, locale), v, subject, design);
  const body = fill(pickLang(t.body, locale), v);
  const text = body.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1: $2').replace(/\*\*([^*]+)\*\*/g, '$1');
  const blocks = body.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean).map((b) => {
    const btn = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(b);
    if (btn) return `<p style="margin:28px 0"><a href="${esc(btn[2])}" style="display:inline-block;background:#4F97C8;color:#fff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:12px">${esc(btn[1])}</a></p>`;
    const code = /^\*\*([^*]+)\*\*$/.exec(b);
    if (code) return `<p style="margin:24px 0;font-size:30px;font-weight:700;letter-spacing:6px;font-family:ui-monospace,Menlo,monospace">${esc(code[1])}</p>`;
    return `<p style="margin:0 0 16px">${esc(b).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" style="color:#4F97C8">$1</a>').replace(/\n/g, '<br>')}</p>`; });
  return { subject, text, html: frame(blocks.join(''), v.site, design) };
}
const FONT = 'font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif';
function frame(inner: string, site: string, design: Design) {
  const s = esc(site), page = (bg: string, fg: string, body: string) => `<!doctype html><html><body style="margin:0;background:${bg};${FONT};color:${fg}">\n${body}</body></html>`;
  const foot = (c: string) => `<p style="margin:20px 4px 0;font-size:12px;color:${c}">${s}</p>`, wrap = (body: string) => `<div style="max-width:520px;margin:0 auto;padding:40px 20px">${body}</div>`;
  if (design === 'brand') return page('#eef4f9', '#1d1f23', wrap(`<div style="background:#fff;border-radius:20px;overflow:hidden"><div style="background:#4F97C8;padding:26px 32px;color:#fff;font-size:20px;font-weight:700">${s}</div>\n<div style="padding:32px;font-size:15px;line-height:1.6">${inner}</div></div>${foot('#7f8b96')}`));
  if (design === 'dark') return page('#0f1113', '#f1f2f3', wrap(`<p style="margin:0 0 24px;font-weight:700;font-size:16px;color:#f1f2f3">${s}</p>\n<div style="background:#1a1d20;border-radius:20px;padding:32px;font-size:15px;line-height:1.6;color:#f1f2f3">${inner}</div>${foot('#8a8f98')}`));
  if (design === 'plain') return page('#ffffff', '#1d1f23', wrap(`<div style="font-size:15px;line-height:1.6">${inner}</div><p style="margin:28px 0 0;padding-top:16px;border-top:1px solid #e6e8eb;font-size:12px;color:#8a8f98">${s}</p>`));
  return page('#f4f5f7', '#1d1f23', wrap(`<p style="margin:0 0 24px;font-weight:700;font-size:16px">${s}</p>\n<div style="background:#fff;border-radius:20px;padding:32px;font-size:15px;line-height:1.6">${inner}</div>${foot('#8a8f98')}`));
}
/** An HTML template: the admin's markup with the values filled in (escaped, so a name can't add markup). A whole document
 *  (<html> or <!doctype>) goes out as it is; a fragment is put in the standard frame. The plain-text part is made from it. */
function renderHtml(src: string, v: Record<string, string>, subject: string, design: Design) {
  const body = src.replace(/\{(\w+)\}/g, (m, k) => (k in v ? esc(v[k]) : m));
  const html = /^\s*(<!doctype|<html)/i.test(body) ? body : frame(body, v.site, design);
  const text = body.replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, '').replace(/<a\s[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, '$2: $1')
    .replace(/<br\s*\/?>|<\/(p|div|h\d|li|tr)>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return { subject, text: text || subject, html };
}
/** The reader's language for an email: the language the site sent (x-lang), matched to a language the panel has. */
export async function localeOf(req?: Request | null) {
  const l = req?.headers.get('x-lang') ?? ''; if (!l) return 'en-GB'; if (/^[a-z]{2,3}-[A-Z]{2}$/.test(l)) return l;
  if (l === 'tr') return 'tr-TR'; if (l === 'en') return 'en-GB';
  try { const { oilang } = await import('./i18n'); const { data } = await oilang.locales.list(); return data?.find((x) => x.code.startsWith(`${l}-`))?.code ?? 'en-GB'; } catch { return 'en-GB'; }
}
export async function sendTemplate(id: keyof typeof TEMPLATES | string, to: string, vars: Record<string, string>, locale: string) {
  const t = (await overrides())[id] ?? TEMPLATES[id]; if (!t) throw new Error(`no mail template ${id}`);
  const x = await transport(); if (!x) { console.warn('[mail] no SMTP server set;', id, 'to', hide(to), 'not sent'); return; }
  const r = render(t, locale, vars, (await mailCfg()).design);
  try { await x.t.sendMail({ from: x.from, to, subject: r.subject, text: r.text, html: r.html }); await note({ id, to: hide(to), ok: true }); }
  catch (e) { const why = (e as Error).message.slice(0, 200); console.warn('[mail]', id, 'to', hide(to), 'failed:', why); await note({ id, to: hide(to), ok: false, why, hint: hintOf(e) }); throw e; }
}
