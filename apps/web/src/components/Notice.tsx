import { useState } from 'react';
import { Cancel01Icon, Megaphone01Icon } from '@hugeicons/core-free-icons';
import { tt, loc } from '@/i18n';
import { Icon } from '@/components/ui';
import { useConfig } from '@/lib/config';

/** The admin's announcement. Closing it hides that text only; a new one shows again. */
export function Notice() {
  const text = loc(useConfig()?.announcement); const [seen, setSeen] = useState(() => { try { return localStorage.getItem('ow:notice'); } catch { return null; } }); if (!text || seen === text) return null;
  return <div role="status" className="mb-6 flex items-start gap-3 rounded-2xl bg-brand/15 py-3 pl-4 pr-2"><Icon icon={Megaphone01Icon} size={20} className="mt-1.5 shrink-0 text-brand" /><p className="min-w-0 flex-1 py-1 text-[15px] [overflow-wrap:anywhere]">{text}</p>
    <button className="grid size-9 shrink-0 place-items-center rounded-[10px] text-[var(--muted)] transition-colors hover:bg-[var(--fg)]/[.07] hover:text-[var(--fg)]" aria-label={tt('common.dismiss_announcement')} onClick={() => { try { localStorage.setItem('ow:notice', text); } catch { /* storage blocked: hidden until the next load */ } setSeen(text); }}><Icon icon={Cancel01Icon} size={17} /></button></div>;
}
