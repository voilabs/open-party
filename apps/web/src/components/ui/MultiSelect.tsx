"use client";
// shadcn's multi-select pattern (kept in place, not portalled, so it inherits the page's colours): a Popover holding a Command list; the chosen values are badges in the trigger.
import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowDown01Icon, Cancel01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { tt } from '@/i18n';
import { Icon } from '@/components/ui';
import { Popover as P } from 'radix-ui';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { cn } from '@/lib/utils';

export type MultiOption = { value: string; label: string; icon?: React.ReactNode; hint?: string };
export function MultiSelect({ value, onChange, options, placeholder, empty, label, search, className }: {
  value: string[]; onChange: (v: string[]) => void; options: MultiOption[]; placeholder?: string; empty?: string; label: string; search?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const toggle = (v: string) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  const chosen = value.map((v) => options.find((o) => o.value === v)).filter(Boolean) as MultiOption[];
  return <P.Root open={open} onOpenChange={setOpen}>
    <P.Trigger asChild><button type="button" role="combobox" aria-expanded={open} aria-label={label}
      className={cn('flex min-h-10 w-full items-center gap-1.5 rounded-[12px] bg-[var(--field)] py-1.5 pl-2 pr-3 text-left transition-[background-color,box-shadow] hover:bg-[var(--field-hover)] focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_40%,transparent)]', open && 'shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_40%,transparent)]', className)}>
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
        {!chosen.length && <span className="px-1.5 text-[13px] text-[var(--muted)]">{placeholder}</span>}
        <AnimatePresence initial={false}>{chosen.map((o) => <motion.span key={o.value} layout initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.85 }} transition={{ duration: 0.15 }}
          className="inline-flex h-7 items-center gap-1.5 rounded-[8px] bg-[var(--soft)] pl-2 pr-1 text-[12.5px] font-[500]">{o.icon}{o.label}
          <span role="button" tabIndex={-1} aria-label={tt('common.remove_2', o.label)} onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); }} onClick={(e) => { e.stopPropagation(); toggle(o.value); }} className="grid size-5 place-items-center rounded-[6px] text-[var(--muted)] transition-colors hover:bg-[var(--hover)] hover:text-[var(--fg)]"><Icon icon={Cancel01Icon} size={12} /></span></motion.span>)}</AnimatePresence>
      </span>
      <Icon icon={ArrowDown01Icon} size={15} className={cn('shrink-0 text-[var(--muted)] transition-transform duration-200', open && 'rotate-180')} />
    </button></P.Trigger>
    {/* no portal: the panel's colours are set on the admin frame */}
    <P.Content align="start" sideOffset={6} className="z-[90] w-[var(--radix-popover-trigger-width)] overflow-hidden rounded-[16px] border-0 bg-[var(--pop)] p-0 shadow-[0_20px_50px_-12px_rgba(0,0,0,.5)] data-[state=open]:animate-[op-pop-in_.2s_cubic-bezier(.22,1,.36,1)]">
      <Command><CommandInput placeholder={search ?? tt('common.search')} />
        <CommandList><CommandEmpty>{empty ?? tt('common.no_match')}</CommandEmpty>
          <CommandGroup>{options.map((o) => { const on = value.includes(o.value); return <CommandItem key={o.value} value={o.label} onSelect={() => toggle(o.value)}>
            <span className={cn('grid size-[18px] shrink-0 place-items-center rounded-[6px] transition-colors', on ? 'bg-[var(--accent)] text-white' : 'ring-1 ring-inset ring-[var(--line)]')}>{on && <Icon icon={Tick02Icon} size={12} />}</span>
            {o.icon}<span className="min-w-0 flex-1"><span className="block truncate font-[500]">{o.label}</span>{o.hint && <span className="block truncate text-[12px] text-[var(--muted)]">{o.hint}</span>}</span></CommandItem>; })}</CommandGroup>
          {value.length > 0 && <div className="border-t border-[var(--line)] p-1.5"><CommandItem onSelect={() => onChange([])} className="justify-center text-[var(--muted)]">{tt('common.clear_selection')}</CommandItem></div>}
        </CommandList></Command>
    </P.Content>
  </P.Root>;
}
