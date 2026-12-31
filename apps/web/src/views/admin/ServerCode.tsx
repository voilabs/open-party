"use client";
// The code a new machine needs to join this site, with the command to run there: what `openparty code` prints on the main server.
// It holds the installation's secrets, so only a Süper Admin gets it, on request, and it is gone when the dialog closes.
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { AnimatePresence, motion } from 'motion/react';
import { Copy01Icon, HardDriveIcon, Route01Icon, SquareLock02Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { say, tt } from '@/i18n';
import { Button, Dialog, Icon } from '@/components/ui';
import { api, cn } from '@/lib/utils';

type Kind = 'node' | 'turn';
const KINDS: [Kind, string, string, any][] = [['node', tt('admin.workers.code_node'), tt('admin.workers.code_node_desc'), HardDriveIcon], ['turn', tt('admin.workers.code_turn'), tt('admin.workers.code_turn_desc'), Route01Icon]];

export function Copyable({ label, text, only }: { label: string; text: string; only?: string }) {
  const [ok, setOk] = useState(false);
  const copy = (what: string) => navigator.clipboard.writeText(what).then(() => { setOk(true); setTimeout(() => setOk(false), 1800); }, () => toast.error(tt('common.couldnt_copy')));
  return <div><div className="mb-1.5 flex items-center justify-between gap-3"><p className="text-[12.5px] font-[500] text-[var(--muted)]">{label}</p>
    <button type="button" onClick={() => copy(text)} className="inline-flex h-7 items-center gap-1.5 rounded-[9px] px-2 text-[12.5px] font-[500] transition-colors hover:bg-[var(--hover)]"><AnimatePresence mode="wait" initial={false}><motion.span key={String(ok)} initial={{ scale: .6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: .6, opacity: 0 }} transition={{ duration: .12 }} className="inline-flex"><Icon icon={ok ? Tick02Icon : Copy01Icon} size={14} className={ok ? 'text-emerald-400' : undefined} /></motion.span></AnimatePresence>{ok ? tt('common.copied') : tt('common.copy')}</button></div>
    <code className="block rounded-[12px] bg-[var(--field)] p-3 text-[12px] leading-relaxed"><span className="line-clamp-3 select-all [overflow-wrap:anywhere]">{text}</span></code>
    {only && <button type="button" onClick={() => copy(only)} className="mt-1.5 text-[12.5px] font-[500] text-[var(--muted)] underline-offset-4 transition-colors hover:text-[var(--fg)] hover:underline">{tt('admin.workers.code_only')}</button>}</div>;
}

/** The command that sets up a new machine of this kind. */
export const setupCommand = (kind: Kind, code: string) => `curl -fsSL https://openparty.me/install.sh | sudo sh -s -- --mode ${kind} --join ${code}`;

export function ServerCode({ open, onOpenChange, onAdd }: { open: boolean; onOpenChange: (v: boolean) => void; onAdd: () => void }) {
  const [kind, setKind] = useState<Kind>('node'); const [code, setCode] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { if (!open) { setCode(''); setKind('node'); } }, [open]);
  const make = async () => { setBusy(true); try { setCode((await api<{ code: string }>('/admin/workers/code', { method: 'POST', json: { kind } })).code); } catch (e) { toast.error(say((e as Error).message)); } setBusy(false); };
  return <Dialog open={open} onOpenChange={onOpenChange} title={tt('admin.workers.server_code')} description={tt('admin.workers.server_code_desc')}>
    <div className="space-y-4">
      <div role="radiogroup" aria-label={tt('admin.workers.server_code')} className="grid gap-2 sm:grid-cols-2">{KINDS.map(([k, name, desc, ic]) => { const on = kind === k;
        return <button key={k} type="button" role="radio" aria-checked={on} onClick={() => { setKind(k); setCode(''); }} className="relative rounded-[16px] bg-[var(--soft)] p-3.5 text-left transition-colors hover:bg-[var(--hover)]">
          {on && <motion.span layoutId="code-kind" transition={{ type: 'spring', bounce: 0.18, duration: 0.45 }} className="absolute inset-0 rounded-[16px] ring-2 ring-[var(--fg)]/60" />}
          <Icon icon={ic} size={18} className={on ? undefined : 'text-[var(--muted)]'} /><span className="mt-2 block text-[13.5px] font-[600]">{name}</span><span className={cn('mt-0.5 block text-[12px] leading-snug text-[var(--muted)]')}>{desc}</span></button>; })}</div>
      {!code ? <Button className="w-full" disabled={busy} onClick={make}>{busy ? tt('admin.workers.code_making') : tt('admin.workers.code_make')}</Button>
        : <motion.div key={kind} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .25, ease: [0.22, 1, 0.36, 1] }} className="space-y-4">
          <Copyable label={tt('admin.workers.code_command')} text={setupCommand(kind, code)} only={code} />
          <p className="flex gap-2.5 rounded-[12px] bg-amber-500/10 p-3 text-[12.5px] leading-relaxed"><Icon icon={SquareLock02Icon} size={16} className="mt-0.5 shrink-0 text-amber-500" />{tt('admin.workers.code_warning')}</p>
          {kind === 'node' ? <div className="flex flex-wrap items-center justify-between gap-3"><p className="min-w-0 flex-1 basis-52 text-[12.5px] leading-relaxed text-[var(--muted)]">{tt('admin.workers.code_then_add')}</p><Button size="sm" variant="soft" onClick={() => { onOpenChange(false); onAdd(); }}>{tt('admin.workers.add_server')}</Button></div>
            : <p className="text-[12.5px] leading-relaxed text-[var(--muted)]">{tt('admin.workers.code_then_turn')}</p>}
        </motion.div>}
    </div>
  </Dialog>;
}
