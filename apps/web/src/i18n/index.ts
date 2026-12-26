import { createElement, Fragment, isValidElement } from 'react';
import en from './en';
import tr from './tr';
import { RT } from '@/lib/runtime';

/** Every text has a key (admin.languages.add_language). The built-in dictionaries hold English (the default) and Türkçe; the words
 *  admins manage in the panel (OILang) are laid over them, from the copy this browser kept last time. A key nobody has shows in English. */
export type Lang = string;
const COOKIE = 'OPENPARTY_LOCALE';
const store = (k: string) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const keep = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full or blocked */ } };
/** The languages the panel has, as this browser last saw them: [code, own name]. */
export const LANGS: [string, string][] = (Array.isArray(store('ow:langs')) && store('ow:langs').length ? store('ow:langs') : [['en-GB', 'English'], ['tr-TR', 'Türkçe']]) as [string, string][];
/** The cookie is shared with the site, which knows "tr" and "en"; any other language is stored as its full code. */
const full = (c: string) => (c === 'tr' ? 'tr-TR' : c === 'en' ? 'en-GB' : c);
const short = (c: string) => (c === 'tr-TR' ? 'tr' : c === 'en-GB' ? 'en' : c);
function pick(): string {
  const c = /(?:^|;\s*)OPENPARTY_LOCALE=([A-Za-z-]+)/.exec(document.cookie)?.[1]; if (c && LANGS.some(([k]) => k === full(c))) return full(c);
  const nav = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const n of nav) { const hit = LANGS.find(([k]) => k.toLowerCase() === n.toLowerCase()) ?? LANGS.find(([k]) => k.split('-')[0] === n.split('-')[0].toLowerCase()); if (hit) return hit[0]; }
  return 'en-GB';
}
/** Fixed for the life of the page: changing it reloads, so no text can stay behind in the old language. */
export const locale: string = pick();
export const lang: string = locale.split('-')[0];
document.documentElement.lang = lang;
const fetchDict = (l: string) => fetch(`${RT.apiUrl}/api/oilang/translations/${l}`, { credentials: 'omit' }).then((r) => (r.ok ? r.json() : null)).then((r) => (r?.success ? r.data as Record<string, string> : null)).catch(() => null);
export async function setLang(l: string) {
  if (l === locale) return;
  const d = await fetchDict(l); if (d) keep(`ow:i18n:${l}`, d);
  const domain = RT.cookieDomain ? `; domain=${RT.cookieDomain}` : '';
  document.cookie = `${COOKIE}=${short(l)}; path=/; max-age=31536000; samesite=lax${domain}`;
  location.reload();
}
// Fresh words and languages for the next page load; this one keeps what it started with.
if (RT.apiUrl !== undefined) setTimeout(() => {
  void fetchDict(locale).then((d) => d && keep(`ow:i18n:${locale}`, d));
  void fetch(`${RT.apiUrl}/api/oilang/locales`, { credentials: 'omit' }).then((r) => (r.ok ? r.json() : null)).then((r: { success: boolean; data: { code: string; native_name: string }[] } | null) => r?.success && r.data.length && keep('ow:langs', r.data.map((x) => [x.code, x.native_name]))).catch(() => {});
}, 1500);

const dict: Record<string, string> = { ...(lang === 'tr' ? tr : en), ...((store(`ow:i18n:${locale}`) as Record<string, string> | null) ?? {}) };
/** A text an admin wrote in several languages, stored as <en-GB>…</en-GB><tr-TR>…</tr-TR>: the reader's, else English, else the first.
 *  Text without tags is the same for everyone. */
export function parseLangs(s: string | null | undefined): Record<string, string> | null {
  if (!s || !s.includes('</')) return null; const out: Record<string, string> = {}; const re = /<([a-z]{2,3}-[A-Z]{2})>([\s\S]*?)<\/\1>/g; let m: RegExpExecArray | null;
  while ((m = re.exec(s))) out[m[1]] = m[2]; return Object.keys(out).length ? out : null;
}
/** The default language: a text an admin wrote only in it is stored plain, and a language left empty falls back to it. */
export const BASE = 'en-GB';
export const joinLangs = (m: Record<string, string>) => { const e = Object.entries(m).filter(([, v]) => v.trim()); return e.length === 1 && e[0][0] === BASE ? e[0][1] : e.map(([k, v]) => `<${k}>${v}</${k}>`).join(''); };
export function loc(s: string | null | undefined, l: string = locale): string { const m = parseLangs(s); if (!m) return s ?? ''; return m[l] || m[BASE] || m['tr-TR'] || Object.values(m)[0] || ''; }
/** Text in the reader's language. {0}, {1}… take the extra arguments; elements are allowed where the result is rendered. */
export function tt(key: string, ...args: unknown[]): string {
  const s = dict[key] ?? en[key] ?? key; if (!args.length) return s;
  const parts = s.split(/\{(\d)\}/).map((p, i) => (i % 2 ? args[+p] : p));
  if (parts.some((p) => isValidElement(p) || Array.isArray(p))) return createElement(Fragment, null, ...(parts as React.ReactNode[])) as unknown as string;
  return parts.map((p) => (p == null || typeof p === 'boolean' ? '' : String(p))).join('');
}
export const percent = (n: number | string) => (lang === 'tr' ? `%${n}` : `${n}%`);

/** What the server said, in the reader's language: a key, or a key with its values. Anything else comes back as it is. */
export function say(m: string): string {
  if (typeof m !== 'string') return m; if (dict[m] ?? en[m]) return tt(m);
  // a key with values: server.max_active_rooms["3"]
  const x = /^([a-z][a-z0-9_]*(?:\.[a-z0-9_]+)+)(\[.*\])$/s.exec(m);
  if (x) try { return tt(x[1], ...(JSON.parse(x[2]) as string[]).map((a) => loc(say(a)))); } catch { /* not ours */ }
  return m;
}
