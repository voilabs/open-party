"use client";
// A text an admin writes in several languages: a language picker on the left of the field, one text per language, stored together as
// <tr-TR>…</tr-TR><en-GB>…</en-GB> (plain text when only the default language, English, is filled). Readers get theirs through loc().
import { useEffect, useState } from 'react';
import { Popover as P } from 'radix-ui';
import { ArrowDown01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { BASE, LANGS, joinLangs, parseLangs, tt } from '@/i18n';
import { Icon } from '@/components/ui';
import { RT } from '@/lib/runtime';
import { cn } from '@/lib/utils';

let fresh: [string, string][] | null = null;
const useLangs = () => { const [l, setL] = useState<[string, string][]>(fresh ?? LANGS);
  useEffect(() => { if (fresh) return; fetch(`${RT.apiUrl}/api/oilang/locales`, { credentials: 'omit' }).then((r) => r.json()).then((r: { data: { code: string; native_name: string; is_default: boolean }[] }) => { fresh = [...r.data].sort((a, b) => +b.is_default - +a.is_default).map((y) => [y.code, y.native_name]); setL(fresh); }).catch(() => {}); }, []);
  return l; };
const toMap = (v: string): Record<string, string> => parseLangs(v) ?? (v ? { [BASE]: v } : {});

export function LangInput({ value, onChange, area, maxLength, placeholder, disabled, className, 'aria-label': label, 'aria-labelledby': by }: {
  value: string; onChange: (v: string) => void; area?: boolean; maxLength?: number; placeholder?: string; disabled?: boolean; className?: string; 'aria-label'?: string; 'aria-labelledby'?: string }) {
  const langs = useLangs(); const map = toMap(value); const [cur, setCur] = useState(BASE); const [open, setOpen] = useState(false);
  const text = map[cur] ?? '';
  const set = (t: string) => onChange(joinLangs({ ...map, [cur]: t }));
  const name = (c: string) => langs.find(([k]) => k === c)?.[1] ?? c;
  const field = cn('min-w-0 flex-1 bg-transparent px-3 text-[13px] outline-none placeholder:text-[var(--muted)]/60', area ? 'resize-y py-2.5' : 'h-10');
  return <div className={cn('flex rounded-[12px] bg-[var(--field)] transition-[background-color,box-shadow] hover:bg-[var(--field-hover)] focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_40%,transparent)]', area ? 'items-stretch' : 'items-center', disabled && 'pointer-events-none opacity-60', className)}>
    <P.Root open={open} onOpenChange={setOpen}>
      <P.Trigger asChild><button type="button" aria-label={tt('common.text_language', name(cur))} className={cn('flex shrink-0 items-center gap-1 border-r border-[var(--line)] pl-3 pr-2 text-[12px] font-[600] text-[var(--muted)] hover:text-[var(--fg)]', area ? 'self-start pt-2.5 pb-2' : 'h-6')}>
        {cur.split('-')[0].toUpperCase()}<Icon icon={ArrowDown01Icon} size={12} className={cn('transition-transform', open && 'rotate-180')} /></button></P.Trigger>
      <P.Content align="start" sideOffset={6} className="z-[90] w-56 rounded-[14px] border-0 bg-[var(--pop)] p-1.5 text-[var(--fg)] shadow-[0_20px_50px_-12px_rgba(0,0,0,.5)] data-[state=open]:animate-[op-pop-in_.18s_cubic-bezier(.22,1,.36,1)]">
        {langs.map(([c, n]) => <button key={c} type="button" onClick={() => { setCur(c); setOpen(false); }} className={cn('flex h-9 w-full items-center gap-2.5 rounded-[10px] px-2.5 text-left text-[13px] transition-colors hover:bg-[var(--hover)]', c === cur && 'bg-[var(--sel)]')}>
          <span className="w-6 font-mono text-[11px] text-[var(--subtle)]">{c.split('-')[0].toUpperCase()}</span><span className="flex-1 truncate">{n}</span>
          {map[c]?.trim() ? <Icon icon={Tick02Icon} size={14} className="text-[var(--green)]" /> : <span className="text-[11px] text-[var(--subtle)]">{tt('common.empty')}</span>}</button>)}
        <p className="px-2.5 pb-1 pt-2 text-[11px] leading-snug text-[var(--subtle)]">{tt('common.a_language_left_empty_shows')}</p>
      </P.Content></P.Root>
    {area ? <textarea rows={3} aria-label={label} aria-labelledby={by} maxLength={maxLength} placeholder={cur === BASE ? placeholder : map[BASE] || placeholder} value={text} onChange={(e) => set(e.target.value)} className={field} />
      : <input aria-label={label} aria-labelledby={by} maxLength={maxLength} placeholder={cur === BASE ? placeholder : map[BASE] || placeholder} value={text} onChange={(e) => set(e.target.value)} className={field} />}
  </div>;
}
