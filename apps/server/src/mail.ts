// Outgoing email. The SMTP server is set in the admin panel (the password stored sealed, seal.ts), or by SMTP_URL in .env when the
// panel has none. Every email comes from a template the panel can edit, in each language (<tr-TR>…</tr-TR><en-GB>…</en-GB>):
// {name}-style words are filled in, and a line like [Button text]({url}) becomes a button,
// a line that starts with # a heading.
import { msg } from './langs';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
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
/** The look every email is sent in, chosen in the panel; the first is what a new install has. */
export const DESIGNS = ['party', 'card', 'brand', 'dark', 'plain'] as const; export type Design = (typeof DESIGNS)[number];
const asDesign = (v: unknown): Design => (DESIGNS as readonly unknown[]).includes(v) ? v as Design : 'party';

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
    const r = render(o.draft ?? (await overrides())[id] ?? T, locale, sample(id, T.vars), (await mailCfg()).design, id);
    await x.t.sendMail({ from: x.from, to, subject: r.subject, text: r.text, ...outgoing(r.html) }); await note({ id, to: hide(to), ok: true });
    steps.push({ key: 'send', ok: true, text: msg('server.mail_test_sent', to) }); }
  catch (e) { const { why, hint } = bad(e); await note({ id, to: hide(to), ok: false, why, hint }); steps.push({ key: 'send', ok: false, text: msg('server.mail_send_failed', why), hint }); }
  return steps;
}

// ---------- templates ----------
const both = (tr: string, en: string) => `<tr-TR>${tr}</tr-TR><en-GB>${en}</en-GB>`;
export const TEMPLATES: Record<string, { label: string; desc: string; vars: string[]; subject: string; body: string }> = {
  verify: { label: 'server.mail_tpl_verify', desc: 'server.mail_tpl_verify_desc', vars: ['name', 'url', 'site'],
    subject: both('{site}: e-postanı doğrula', '{site}: verify your email'),
    body: both('# Hoş geldin {name}!\n\nHesabın hazır, tek bir adım kaldı: bu adresin sana ait olduğunu doğrula. Sonra odanı açıp arkadaşlarını çağırabilirsin.\n\n[E-postamı doğrula]({url})\n\nBu hesabı sen açmadıysan bu e-postayı yok sayabilirsin.',
      '# Welcome, {name}!\n\nYour account is ready, with one step left: confirm that this address is yours. Then open a room and call your friends in.\n\n[Verify my email]({url})\n\nIf you didn\'t sign up, you can ignore this email.') },
  reset: { label: 'server.mail_tpl_reset', desc: 'server.mail_tpl_reset_desc', vars: ['name', 'url', 'site'],
    subject: both('{site}: şifre sıfırlama', '{site}: reset your password'),
    body: both('# Yeni bir şifre belirle\n\nMerhaba {name}, şifreni sıfırlamak için bir istek aldık. Yenisini düğmeden belirleyebilirsin.\n\n[Yeni şifre belirle]({url})\n\nBu isteği sen yapmadıysan bu e-postayı yok say; şifren değişmez.',
      '# Set a new password\n\nHi {name}, we got a request to reset your password. Set a new one with the button below.\n\n[Set a new password]({url})\n\nIf you didn\'t ask for this, ignore this email; your password stays the same.') },
  changeEmail: { label: 'server.mail_tpl_change_email', desc: 'server.mail_tpl_change_email_desc', vars: ['name', 'url', 'site'],
    subject: both('{site}: e-posta değişikliğini onayla', '{site}: confirm your new email'),
    body: both('# Yeni adresini onayla\n\nMerhaba {name}, hesabının e-posta adresini bu adresle değiştirmek istedin. Onaylamak için düğmeye bas.\n\n[Değişikliği onayla]({url})\n\nBunu sen istemediysen düğmeye basma; hiçbir şey değişmez.',
      '# Confirm your new address\n\nHi {name}, you asked to change your account\'s email to this address. Press the button to confirm.\n\n[Confirm the change]({url})\n\nIf this wasn\'t you, leave the button alone; nothing changes.') },
  twoFactor: { label: 'server.mail_tpl_two_factor', desc: 'server.mail_tpl_two_factor_desc', vars: ['name', 'code', 'site'],
    subject: both('{site}: giriş kodun {code}', '{site}: your sign-in code is {code}'),
    body: both('# Giriş kodun\n\nMerhaba {name}, girişi tamamlamak için bu kodu yaz:\n\n**{code}**\n\nKod 5 dakika geçerli. Giriş yapmaya çalışan sen değilsen şifreni değiştir.', '# Your sign-in code\n\nHi {name}, type this code to finish signing in:\n\n**{code}**\n\nThe code is valid for 5 minutes. If this wasn\'t you, change your password.') },
  night: { label: 'server.mail_tpl_night', desc: 'server.mail_tpl_night_desc', vars: ['name', 'title', 'room', 'url', 'site'],
    subject: both('{title} bir saat sonra', '{title} starts in an hour'),
    body: both('# {title} bir saat sonra\n\nMerhaba {name}, patlamış mısırı hazırla: **{title}** bir saat sonra "{room}" odasında başlıyor.\n\n[Odaya git]({url})\n\nBu e-posta, geleceğini söylediğin için gönderildi.',
      '# {title} starts in an hour\n\nHi {name}, get the popcorn ready: **{title}** starts in an hour in "{room}".\n\n[Go to the room]({url})\n\nYou got this email because you said you\'re coming.') },
  alert: { label: 'server.mail_tpl_alert', desc: 'server.mail_tpl_alert_desc', vars: ['title', 'text', 'url', 'site'],
    subject: both('{site}: {title}', '{site}: {title}'),
    body: both('# {title}\n\n{text}\n\n[Yönetim panelini aç]({url})', '# {title}\n\n{text}\n\n[Open the admin panel]({url})') },
  test: { label: 'server.mail_tpl_test', desc: 'server.mail_tpl_test_desc', vars: ['site'],
    subject: both('{site}: deneme e-postası', '{site}: test email'), body: both('# E-postalar yola çıktı\n\nBunu okuyorsan e-posta gönderimi çalışıyor. Başka bir şey yapmana gerek yok.', '# Email works\n\nIf you can read this, emails are going out. There is nothing else to do.') },
};
/** What stands in for the real values in previews and test emails. */
const SAMPLE: Record<string, string> = { name: 'Alex', url: env.publicUrl, code: '482913', room: 'Movie night', title: "Server w2 isn't responding", text: "w2 (Europe) hasn't answered health checks for 3 minutes." };
export const sample = (id: string | undefined, vars: string[]) => Object.fromEntries(vars.filter((v) => v !== 'site').map((v) => [v, id === 'night' && v === 'title' ? 'Animated shorts' : SAMPLE[v] ?? `{${v}}`]));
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
/** A template in one language, filled in: subject, plain text and HTML. The markup is read before the values go in, so a name or a
 *  room's title can't bring a link of its own. `id`: which email it is, for its picture. */
export function render(t: Tpl, locale: string, vars: Record<string, string>, design: Design = 'party', id = 'test') {
  const v: Record<string, string> = { site: 'open party', ...vars };
  const subject = fill(pickLang(t.subject, locale), v).replace(/[\r\n]+/g, ' ').trim();
  if (t.format === 'html') return renderHtml(pickLang(t.body, locale), v, subject, design, id);
  const body = pickLang(t.body, locale), party = design === 'party', safe = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, esc(x).replace(/\n/g, '<br>')]));
  const text = fill(body.replace(/^# +/gm, '').replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1: $2').replace(/\*\*([^*]+)\*\*/g, '$1'), v);
  const blocks = body.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean).map((b) => {
    const head = /^# +(.+)$/.exec(b);
    if (head) return `<h1 class="op-ink" style="margin:0 0 14px;font-size:${party ? 26 : 21}px;line-height:1.25;font-weight:${party ? 800 : 700};letter-spacing:-.02em${party ? `;color:${INK}` : ''}">${esc(head[1])}</h1>`;
    const btn = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(b);
    if (btn) return party ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:26px 0"><tr><td class="op-btn" bgcolor="${INK}" style="background:${INK};border-radius:999px"><a class="op-btn-t" href="${esc(btn[2])}" style="display:inline-block;padding:14px 28px;color:#ffffff;font-size:15px;line-height:20px;font-weight:700;text-decoration:none">${esc(btn[1])}</a></td></tr></table>`
      : `<p style="margin:28px 0"><a href="${esc(btn[2])}" style="display:inline-block;background:#4F97C8;color:#fff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:12px">${esc(btn[1])}</a></p>`;
    const code = /^\*\*([^*]+)\*\*$/.exec(b);
    if (code) return party ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0"><tr><td align="center" bgcolor="${FIELD[id] ?? FIELD.test}" style="background:${FIELD[id] ?? FIELD.test};border-radius:18px;padding:20px 12px;color:${INK};font-size:34px;line-height:40px;font-weight:800;letter-spacing:8px;font-family:ui-monospace,Menlo,Consolas,monospace">${esc(code[1])}</td></tr></table>`
      : `<p style="margin:24px 0;font-size:30px;font-weight:700;letter-spacing:6px;font-family:ui-monospace,Menlo,monospace">${esc(code[1])}</p>`;
    return `<p style="margin:0 0 16px">${esc(b).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" style="color:#4F97C8">$1</a>').replace(/\n/g, '<br>')}</p>`; });
  return { subject, text, html: frame(fill(blocks.join(''), safe), v.site, design, id, text) };
}
// The pictures of the Party look (scripts/mail-art.ts), written as cid: until the email leaves or is shown on a page.
const INK = '#1b2430';
const FIELD: Record<string, string> = { verify: '#cfe6f6', reset: '#fff1c9', changeEmail: '#d7f7e2', twoFactor: '#fde0ea', night: '#e8e0fd', alert: '#fde7d8', test: '#cfe6f6' };
const art = new Map<string, Buffer>();
const pic = (n: string) => { let b = art.get(n); if (!b) art.set(n, b = readFileSync(new URL(`./mail-art/${n}.png`, import.meta.url))); return b; };
const CID = /cid:op-(\w+)@openparty/g, known = (n: string) => n === 'logo' || n in FIELD;
/** Can a mail program reach the API's address? Not on a computer at home or in an office network. */
const reachable = (() => { try { const h = new URL(env.apiUrl).hostname; return h.includes('.') && !/(^|\.)(localhost|local|lan|home|internal|intranet|test|invalid|arpa)$/.test(h) && !/^(0|10|127|169\.254|192\.168|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\./.test(h); } catch { return false; } })();
/** The address of a picture; it changes with the drawing, since mail programs keep what they have once fetched. */
const picUrl = (n: string) => `${env.apiUrl}/api/mail-art/${n}.png?v=${createHash('sha256').update(pic(n)).digest('hex').slice(0, 8)}`;
export const mailArt = (file: string) => { const n = /^(\w+)\.png$/.exec(file)?.[1]; return n && known(n) ? pic(n) : null; };
/** An email as it leaves. Its pictures come from our address (attached ones are listed as files in Gmail); where nobody outside can
 *  reach that, they travel inside. */
export const outgoing = (html: string, open = reachable) => open ? { html: html.replace(CID, (m, n) => (known(n) ? picUrl(n) : m)), attachments: [] }
  : { html, attachments: [...new Set([...html.matchAll(CID)].map((m) => m[1]))].filter(known).map((n) => ({ filename: `${n}.png`, content: pic(n), contentType: 'image/png', cid: `op-${n}@openparty`, contentDisposition: 'inline' as const })) };
/** The same email for a page: its pictures written into it. */
export const forPage = (html: string) => html.replace(CID, (m, n) => (known(n) ? `data:image/png;base64,${pic(n).toString('base64')}` : m));

const FONT = 'font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif';
function frame(inner: string, site: string, design: Design, id: string, text: string) {
  if (design === 'party') return party(inner, site, id, text);
  const s = esc(site), page = (bg: string, fg: string, body: string) => `<!doctype html><html><body style="margin:0;background:${bg};${FONT};color:${fg}">\n${body}</body></html>`;
  const foot = (c: string) => `<p style="margin:20px 4px 0;font-size:12px;color:${c}">${s}</p>`, wrap = (body: string) => `<div style="max-width:520px;margin:0 auto;padding:40px 20px">${body}</div>`;
  if (design === 'brand') return page('#eef4f9', '#1d1f23', wrap(`<div style="background:#fff;border-radius:20px;overflow:hidden"><div style="background:#4F97C8;padding:26px 32px;color:#fff;font-size:20px;font-weight:700">${s}</div>\n<div style="padding:32px;font-size:15px;line-height:1.6">${inner}</div></div>${foot('#7f8b96')}`));
  if (design === 'dark') return page('#0f1113', '#f1f2f3', wrap(`<p style="margin:0 0 24px;font-weight:700;font-size:16px;color:#f1f2f3">${s}</p>\n<div style="background:#1a1d20;border-radius:20px;padding:32px;font-size:15px;line-height:1.6;color:#f1f2f3">${inner}</div>${foot('#8a8f98')}`));
  if (design === 'plain') return page('#ffffff', '#1d1f23', wrap(`<div style="font-size:15px;line-height:1.6">${inner}</div><p style="margin:28px 0 0;padding-top:16px;border-top:1px solid #e6e8eb;font-size:12px;color:#8a8f98">${s}</p>`));
  return page('#f4f5f7', '#1d1f23', wrap(`<p style="margin:0 0 24px;font-weight:700;font-size:16px">${s}</p>\n<div style="background:#fff;border-radius:20px;padding:32px;font-size:15px;line-height:1.6">${inner}</div>${foot('#8a8f98')}`));
}
/** Our own look: the email's scene on top, its text under it, and the logo with the address of this site at the bottom. Tables,
 *  because Outlook knows nothing else; dark where the reader's mail program is. */
function party(inner: string, site: string, id: string, text: string) {
  const s = esc(site), scene = id in FIELD ? id : 'test', host = esc(new URL(env.publicUrl).host), peek = esc(text.replace(/\s+/g, ' ').slice(0, 140));
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><style>
@media (prefers-color-scheme:dark){.op-bg{background:#0f1113!important}.op-card{background:#1a1d20!important;color:#d5dade!important}.op-ink{color:#f1f4f6!important}.op-btn{background:#f1f4f6!important}.op-btn-t{color:${INK}!important}.op-foot{color:#9aa3ab!important}}
@media (max-width:480px){.op-pad{padding:26px 22px 14px!important}}
</style></head><body class="op-bg" style="margin:0;padding:0;background:#f3f6f8;${FONT};color:#3c4752">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${peek}</div>
<table class="op-bg" role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f3f6f8" style="background:#f3f6f8"><tr><td align="center" style="padding:32px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px">
<tr><td bgcolor="${FIELD[scene]}" style="background:${FIELD[scene]};border-radius:26px 26px 0 0;overflow:hidden;line-height:0;font-size:0"><img src="cid:op-${scene}@openparty" width="560" alt="" style="display:block;width:100%;max-width:560px;height:auto;border:0;border-radius:26px 26px 0 0"></td></tr>
<tr><td class="op-card op-pad" bgcolor="#ffffff" style="background:#ffffff;border-radius:0 0 26px 26px;padding:34px 38px 20px;font-size:16px;line-height:1.6;color:#3c4752">${inner}</td></tr>
<tr><td style="padding:22px 10px 0"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding-right:11px"><img src="cid:op-logo@openparty" width="34" height="34" alt="" style="display:block;border:0;border-radius:10px"></td>
<td class="op-foot" style="font-size:13px;line-height:18px;color:#66727d"><strong class="op-ink" style="color:${INK}">${s}</strong><br>${host}</td></tr></table></td></tr>
</table></td></tr></table></body></html>`;
}
/** An HTML template: the admin's markup with the values filled in (escaped, so a name can't add markup). A whole document
 *  (<html> or <!doctype>) goes out as it is; a fragment is put in the standard frame. The plain-text part is made from it. */
function renderHtml(src: string, v: Record<string, string>, subject: string, design: Design, id: string) {
  const body = src.replace(/\{(\w+)\}/g, (m, k) => (k in v ? esc(v[k]) : m));
  const text = body.replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, '').replace(/<a\s[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, '$2: $1')
    .replace(/<br\s*\/?>|<\/(p|div|h\d|li|tr)>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  const html = /^\s*(<!doctype|<html)/i.test(body) ? body : frame(body, v.site, design, id, text);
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
  const r = render(t, locale, vars, (await mailCfg()).design, id);
  try { await x.t.sendMail({ from: x.from, to, subject: r.subject, text: r.text, ...outgoing(r.html) }); await note({ id, to: hide(to), ok: true }); }
  catch (e) { const why = (e as Error).message.slice(0, 200); console.warn('[mail]', id, 'to', hide(to), 'failed:', why); await note({ id, to: hide(to), ok: false, why, hint: hintOf(e) }); throw e; }
}
