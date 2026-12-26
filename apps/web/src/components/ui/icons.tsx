// The few icons the shadcn components draw, taken from the app's own icon set (Hugeicons) so they match everything else.
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowDown01Icon, ArrowRight01Icon, ArrowUp01Icon, Cancel01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { cn } from '@/lib/utils';

type P = { className?: string };
const make = (icon: any) => ({ className }: P) => <HugeiconsIcon icon={icon} size={16} strokeWidth={1.8} className={cn('size-4', className)} />;
export const XIcon = make(Cancel01Icon);
export const CheckIcon = make(Tick02Icon);
export const ChevronDownIcon = make(ArrowDown01Icon);
export const ChevronUpIcon = make(ArrowUp01Icon);
export const ChevronRightIcon = make(ArrowRight01Icon);
export const CircleIcon = ({ className }: P) => <span className={cn('block size-2 rounded-full bg-current', className)} />;
