"use client";
// Notifications on this browser: the permission, the browser's push subscription, and what the server has for it.
import { locale } from '@/i18n';
import { api } from './utils';

export type Wants = { rooms: boolean; nights: boolean };
/** 'install': an iPhone gives notifications only to apps on the home screen. */
export type Can = 'yes' | 'install' | 'blocked' | 'no';
export function canPush(): Can {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return ios && !matchMedia('(display-mode: standalone)').matches ? 'install' : 'no';
  return Notification.permission === 'denied' ? 'blocked' : 'yes';
}
const lang = () => (locale.startsWith('tr') ? 'tr' : 'en');
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const text = (b: ArrayBuffer | null) => btoa(String.fromCharCode(...new Uint8Array(b ?? new ArrayBuffer(0)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const existing = async () => (await navigator.serviceWorker.getRegistration('/'))?.pushManager.getSubscription() ?? null;
const put = (s: PushSubscription, w: Wants, hello = false) => api<{ on: Wants }>('/me/push', { method: 'PUT', json: { endpoint: s.endpoint, p256dh: text(s.getKey('p256dh')), auth: text(s.getKey('auth')), lang: lang(), ...w, ...(hello ? { hello } : {}) } }).then((r) => r.on);

export async function pushState(): Promise<Wants | null> {
  if (canPush() !== 'yes') return null; const s = await existing(); if (!s) return null;
  return (await api<{ on: Wants | null }>('/me/push/state', { method: 'POST', json: { endpoint: s.endpoint } })).on;
}
/** Asks for permission when needed, so call it from a press. Null when the person said no. */
export async function pushOn(w: Wants, hello = true): Promise<Wants | null> {
  if ((await Notification.requestPermission()) !== 'granted') return null;
  await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }); const reg = await navigator.serviceWorker.ready;
  const { key } = await api<{ key: string }>('/me/push'); let s = await reg.pushManager.getSubscription();
  if (s && text(s.options.applicationServerKey) !== key) { await s.unsubscribe(); s = null; }  // made for another server key: it would never ring
  s ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
  return put(s, w, hello);
}
export async function pushWants(w: Wants) { const s = await existing(); return s ? put(s, w) : null; }
export async function pushOff() { const s = await existing(); if (!s) return; await api('/me/push', { method: 'DELETE', json: { endpoint: s.endpoint } }); await s.unsubscribe(); }

/** Once per sign-in and language: the server learns the language for emails and notifications. */
export async function tellLanguage(user: string) {
  const mark = `${user}:${lang()}`; try { if (localStorage.getItem('lang:told') === mark) return; } catch { return; }
  await api('/me/preferences', { method: 'PUT', json: { locale: lang() } });
  const on = await pushState().catch(() => null); if (on) await pushWants(on);
  localStorage.setItem('lang:told', mark);
}
