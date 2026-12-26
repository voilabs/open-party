import { tt } from '@/i18n';
import { useEffect, useState } from 'react';
import { Button, Dialog, Input } from './ui';

/** Promise-based replacement for window.confirm/prompt, rendered with the app's Dialog (a vaul drawer on phones). */
type Req = { title: string; description?: string; confirm?: string; danger?: boolean; input?: { label: string; type?: string; optional?: boolean }; done: (v: string | null) => void };
let push: ((r: Req) => void) | null = null;
// Requests wait their turn: a second ask() while one is open is queued, never dropped with its promise unresolved.
const waiting: Req[] = []; let busy = false;

export function ask(o: Omit<Req, 'done'>): Promise<string | null> {
  return new Promise((done) => { if (!push) return done(null); const r = { ...o, done }; if (busy) waiting.push(r); else { busy = true; push(r); } });
}
export const confirmAsk = async (o: Omit<Req, 'done' | 'input'>) => (await ask(o)) !== null;

export function AskHost() {
  const [r, setR] = useState<Req | null>(null); const [v, setV] = useState('');
  useEffect(() => { push = (x) => { setV(''); setR(x); }; return () => { push = null; }; }, []);
  const close = (val: string | null) => { r?.done(val); const next = waiting.shift(); if (next) { setV(''); setR(next); } else { busy = false; setR(null); } };
  return (
    <Dialog open={!!r} onOpenChange={(o) => { if (!o) close(null); }} title={r?.title ?? ''} description={r?.description}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (r?.input && !r.input.optional && !v) return; close(v); }}>
        {r?.input && <label className="block space-y-1.5 text-sm"><span className="text-[var(--muted)]">{r.input.label}</span>
          <Input autoFocus type={r.input.type ?? 'text'} value={v} onChange={(e) => setV(e.target.value)} required={!r.input.optional} maxLength={128} /></label>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => close(null)}>{tt('common.cancel')}</Button>
          <Button autoFocus={!r?.input} variant={r?.danger ? 'danger' : 'primary'}>{r?.confirm ?? tt('common.ok')}</Button>
        </div>
      </form>
    </Dialog>
  );
}
