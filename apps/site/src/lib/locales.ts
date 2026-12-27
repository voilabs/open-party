// Languages and words as the panel has them (OILang, on the API). They are read in the background at most once a minute, so
// a page never waits for the API; only the very first visitor after a start does, for a moment. While the API cannot be
// reached, the last answer stands in, and before there is one, the words built into lib/i18n.ts.
import { API } from './api';

/** short: what the cookie shared with the app and ?lang= hold. "tr" and "en" for the first two, else the full code. */
export type Language = { code: string; short: string; name: string; main: boolean };
export type Words = Record<string, string>;
type Known = { languages: Language[]; words: Record<string, Words> };

const CODE = /^[a-z]{2,3}-[A-Z]{2}$/;
const shortOf = (code: string) => (code === 'tr-TR' ? 'tr' : code === 'en-GB' ? 'en' : code);
const BUILT_IN: Known = { words: {}, languages: [
  { code: 'en-GB', short: 'en', name: 'English', main: true }, { code: 'tr-TR', short: 'tr', name: 'Türkçe', main: false }] };

const ask = async <T>(path: string): Promise<T> => {
  const r = await fetch(`${API()}/api/oilang${path}`, { signal: AbortSignal.timeout(5000) });
  const body = r.ok ? await r.json() as { success: boolean; data: T } : null;
  if (!body?.success) throw new Error(`${path}: ${r.status}`);
  return body.data;
};
async function read(): Promise<Known> {
  const rows = (await ask<{ code: string; native_name: string; is_default: boolean }[]>('/locales')).filter((l) => CODE.test(l.code));
  if (!rows.length) return BUILT_IN;
  const words = await Promise.all(rows.map(async ({ code }) => [code, Object.fromEntries(Object.entries(await ask<Words>(`/translations/${code}`) ?? {}).filter(([k, v]) => k.startsWith('site.') && v))] as const));
  return { words: Object.fromEntries(words), languages: rows.map((l) => ({ code: l.code, short: shortOf(l.code), name: l.native_name, main: l.is_default })).sort((a, b) => +b.main - +a.main) };
}

let known = BUILT_IN, next = 0, first: Promise<void> | undefined;
export async function locales(): Promise<Known> {
  if (Date.now() >= next) {
    next = Date.now() + 60_000;
    const run = read().then((v) => { known = v; }).catch((e) => { next = Date.now() + 15_000; console.error(`languages: ${(e as Error).message}`); });
    first ??= Promise.race([run, new Promise<void>((r) => setTimeout(r, 1500))]);
  }
  await first;
  return known;
}

/** ?lang= (the address search engines get), then the cookie, then the browser's own languages, then the panel's default. */
export function pick(all: Language[], request: Request, asked: string | null): Language {
  const cookie = /(?:^|;\s*)OPENPARTY_LOCALE=([A-Za-z-]+)/.exec(request.headers.get('cookie') ?? '')?.[1];
  for (const want of [asked, cookie]) { const hit = want && all.find((l) => l.short === want || l.code === want); if (hit) return hit; }
  for (const part of (request.headers.get('accept-language') ?? '').split(',')) {
    const want = part.split(';')[0].trim().toLowerCase(); if (!want) continue;
    const hit = all.find((l) => l.code.toLowerCase() === want) ?? all.find((l) => l.code.split('-')[0] === want.split('-')[0]); if (hit) return hit;
  }
  return all.find((l) => l.main) ?? all[0];
}
