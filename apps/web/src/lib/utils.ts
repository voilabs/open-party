import { say, tt } from '@/i18n';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { RT } from './runtime';
/** The server stores "no limit on people" as this; never show it as a number. */
export const NOLIMIT = 1_000_000; export const limitless = (n?: number | null) => (n ?? 0) >= NOLIMIT;
/** "3/10" or, without a limit, "3". */
export const seats = (members: number, max: number) => limitless(max) ? String(members) : `${members}/${max}`;
export const cn = (...c: ClassValue[]) => twMerge(clsx(c));
export async function api<T = any>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init;
  const r = await fetch(RT.apiUrl + '/api' + path, { credentials: 'include', ...rest, headers: { ...(json !== undefined ? { 'content-type': 'application/json' } : {}), ...(rest.headers || {}) }, body: json !== undefined ? JSON.stringify(json) : rest.body });
  const d = await r.json().catch(() => ({}));
  if (r.status === 403 && d.error === 'server.verify_your_email_first') window.dispatchEvent(new Event('op:verify'));  // the door (shell/app.tsx) asks again
  if (!r.ok) throw Object.assign(new Error(say(d.error || d.message) || tt('common.error', r.status)), { status: r.status });
  return d as T;
}
export function setTheme(t: 'light' | 'dark' | 'system') {
  localStorage.theme = t; applyTheme();
}
/** Puts the saved theme on the page (dark until one is chosen); a room calls it when it hands the page back. */
export function applyTheme() {
  const t = localStorage.theme ?? 'dark';
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
}

/** OILang's routes answer { success, message, data } even when they fail: the data, or the message as an error. */
export async function oil<T = any>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const r = await api<{ success: boolean; message?: string; data: T }>('/oilang' + path, init);
  if (r && r.success === false) throw new Error(r.message || 'common.that_didnt_work'); return r.data;
}
