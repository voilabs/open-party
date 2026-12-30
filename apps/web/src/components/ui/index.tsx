import { tt } from '@/i18n';
import * as React from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { SquareLock02Icon } from '@hugeicons/core-free-icons';
import { cn } from '@/lib/utils';
import { absApi } from '@/lib/runtime';
import { OpenParty } from '@/components/Birds';
import { Button as UiButton } from './button';
import { Input as UiInput } from './input';
import { Label as UiLabel } from './label';
import { Select as UiSelect, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select';
import { Switch as UiSwitch } from './switch';
import { Checkbox as UiCheckbox } from './checkbox';
import { Dialog as UiDialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from './dialog';
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle, DrawerTrigger } from './drawer';
import { Avatar as UiAvatar, AvatarFallback, AvatarImage } from './avatar';
import { AutoHeight, Swap } from '@/components/Motion';

// The app's own building blocks, made from the shadcn/ui components beside this file (button.tsx, dialog.tsx, …).
// Their props stay as the app has always used them, so every screen picks up shadcn without changing its calls.

type Variant = 'primary' | 'brand' | 'ghost' | 'outline' | 'danger' | 'soft';
type Size = 'sm' | 'md' | 'icon' | 'iconSm';
const VARIANT = { primary: 'default', brand: 'brand', ghost: 'ghost', outline: 'outline', danger: 'destructive', soft: 'secondary' } as const;
const SIZE = { sm: 'sm', md: 'default', icon: 'icon', iconSm: 'icon-sm' } as const;
export const Button = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant | null; size?: Size | null }>(({ variant, size, ...p }, ref) =>
  <UiButton ref={ref} data-btn="" variant={VARIANT[variant ?? 'primary']} size={SIZE[size ?? 'md']} {...p} data-variant={variant ?? 'primary'} data-size={size ?? 'md'} />);
export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) =>
  <UiInput ref={ref} data-field="" className={cn('[&::-webkit-inner-spin-button]:appearance-none', className)} {...p} />);
export const Label = ({ className, ...p }: React.LabelHTMLAttributes<HTMLLabelElement>) => <UiLabel className={cn('mb-1.5 block text-sm font-medium', className)} {...p} />;
export const Field = ({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) => <div className="min-w-0 [&>[data-select]]:w-full"><Label>{label}</Label>{children}{hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}</div>;
/** A list of choices. Radix reserves '' for "nothing chosen", so it is mapped. */
const EMPTY = '__empty';
export function Select({ value, onChange, options, className, disabled, 'aria-label': label }: { value: string | number; onChange: (v: string) => void; options: ([string | number, string] | [string | number, string, boolean])[]; className?: string; disabled?: boolean; 'aria-label'?: string }) {
  const enc = (v: string | number) => (v === '' ? EMPTY : String(v));
  return <UiSelect value={enc(value)} onValueChange={(v) => onChange(v === EMPTY ? '' : v)} disabled={disabled}>
    <SelectTrigger data-select="" aria-label={label} className={cn('h-10 min-w-36 cursor-pointer text-[15px] shadow-none max-sm:h-11', className)}><SelectValue /></SelectTrigger>
    <SelectContent position="popper" side="bottom" align="end" sideOffset={8} className="z-[90]">{options.map(([v, l, premium]) => <SelectItem key={v} value={enc(v)} disabled={!!premium} className="h-10 cursor-pointer text-[15px] max-sm:h-11">
      <span className={premium ? 'opacity-50' : undefined}>{l}</span>{premium && <PremiumBadge />}</SelectItem>)}</SelectContent>
  </UiSelect>;
}
/** Marks a choice that needs the Premium plan (an option the owner's plan does not include). */
export const PremiumBadge = ({ className }: { className?: string }) => <span className={cn('ml-auto inline-flex h-5 shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2 text-[11px] font-medium text-amber-700 dark:text-amber-300', className)}><HugeiconsIcon icon={SquareLock02Icon} size={11} strokeWidth={2} />Premium</span>;
export const Checkbox = ({ checked, onCheckedChange, required, className }: { checked: boolean; onCheckedChange: (v: boolean) => void; required?: boolean; className?: string }) =>
  <UiCheckbox checked={checked} required={required} onCheckedChange={(v) => onCheckedChange(v === true)} className={cn('size-5 rounded-[6px] border-2 border-current/50 data-[state=checked]:border-brand data-[state=checked]:bg-brand data-[state=checked]:text-white', className)} />;
export const Switch = ({ checked, onCheckedChange, disabled, 'aria-label': label }: { checked: boolean; onCheckedChange: (v: boolean) => void; disabled?: boolean; 'aria-label'?: string }) =>
  <UiSwitch checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} aria-label={label} />;
export const useMedia = (q: string) => {
  const [n, setN] = React.useState(() => typeof matchMedia !== 'undefined' && matchMedia(q).matches);
  React.useEffect(() => { const m = matchMedia(q); const f = () => setN(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, [q]);
  return n;
};
export const useNarrow = (px = 640) => useMedia(`(max-width: ${px - 1}px)`);
/** A dialog on desktop, a bottom drawer on phones: same props, same content. */
export function Dialog({ open, onOpenChange, title, description, children, trigger }: { open?: boolean; onOpenChange?: (v: boolean) => void; title: string; description?: string; children: React.ReactNode; trigger?: React.ReactNode }) {
  const narrow = useNarrow(640);
  if (narrow) return <Drawer open={open} onOpenChange={onOpenChange}>
    {trigger && <DrawerTrigger asChild>{trigger}</DrawerTrigger>}
    <DrawerContent className="max-h-[92dvh] rounded-t-[28px] bg-card">
      <DrawerHeader className="px-6 text-left"><DrawerTitle className="text-lg font-semibold"><Swap k={title}>{title}</Swap></DrawerTitle>
        <DrawerDescription className={description ? undefined : 'sr-only'}>{description || title}</DrawerDescription></DrawerHeader>
      <div className="overflow-y-auto px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-1"><AutoHeight>{children}</AutoHeight></div>
    </DrawerContent>
  </Drawer>;
  return <UiDialog open={open} onOpenChange={onOpenChange}>
    {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
    <DialogContent className="block w-[min(92vw,460px)]" aria-describedby={undefined}>
      <DialogHeader className="mb-5 pr-10 text-left"><DialogTitle className="text-lg leading-tight"><Swap k={title}>{title}</Swap></DialogTitle>
        <DialogDescription className={description ? undefined : 'sr-only'}>{description || title}</DialogDescription></DialogHeader>
      <AutoHeight>{children}</AutoHeight>
    </DialogContent>
  </UiDialog>;
}
export const Avatar = ({ src, name, size = 32, color }: { src?: string | null; name: string; size?: number; color?: string }) =>
  <UiAvatar style={{ width: size, height: size }}>{src && <AvatarImage src={absApi(src)} alt="" draggable={false} />}
    <AvatarFallback className="text-xs font-semibold text-white" style={{ background: color || '#4F97C8', fontSize: Math.max(11, size * 0.4) }}>{name.slice(0, 1).toUpperCase()}</AvatarFallback></UiAvatar>;
export const Icon = ({ icon, size = 18, className }: { icon: any; size?: number; className?: string }) => <HugeiconsIcon icon={icon} size={size} strokeWidth={1.7} className={className} />;
export const Logo = ({ className }: { className?: string }) => <OpenParty className={cn('h-7', className)} />;
