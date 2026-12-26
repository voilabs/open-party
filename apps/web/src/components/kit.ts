import { cn } from '@/lib/utils';

/** A key you can press: it stands on a solid black block, lifts a little under the mouse, and sinks onto the block when pushed. */
export const press = 'border-2 border-black shadow-[3px_3px_0_#000] transition-[translate,box-shadow,background-color] duration-100 ease-out hover:-translate-x-px hover:-translate-y-px hover:shadow-[4px_4px_0_#000] active:translate-x-[3px] active:translate-y-[3px] active:shadow-[0_0_0_#000] focus-visible:!outline-[3px] focus-visible:!outline-offset-[5px] focus-visible:!outline-[#1f4e79] dark:focus-visible:!outline-white disabled:pointer-events-none disabled:translate-x-[3px] disabled:translate-y-[3px] disabled:shadow-none disabled:opacity-60 motion-reduce:transition-none';
export const pill = cn(press, 'inline-flex h-12 items-center justify-center whitespace-nowrap rounded-[14px] px-6 text-[15px] font-bold');
export const main = cn(pill, 'bg-[#4F97C8] text-black hover:bg-[#64a8d6]'), white = cn(pill, 'bg-white text-black hover:bg-[#ffe391]');
/** The bigger block that cards and windows stand on. */
export const block = 'border-2 border-black shadow-[6px_6px_0_#000]';

/** The public site is flat, like the app: solid shapes, no outlines, no drop shadows. `sm` sits in the bar, `lg` is for the main step on a page. */
export const btn = (look: 'main' | 'white' | 'soft' = 'main', size: 'sm' | 'md' | 'lg' = 'md') => cn('inline-flex items-center justify-center whitespace-nowrap rounded-[14px] font-semibold transition-[background-color,scale] duration-150 active:scale-[.97] disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none',
  { main: 'bg-[#09090b] text-white hover:bg-[#2b2b30]', white: 'bg-white text-[#09090b] hover:bg-[#f1f5f8]', soft: 'bg-[#eef3f7] text-[#09090b] hover:bg-[#e2eaf1]' }[look],
  { sm: 'h-11 px-4 text-[15px]', md: 'h-12 px-6 text-[15px]', lg: 'h-14 rounded-[18px] px-7 text-[17px]' }[size]);
export const tile = 'rounded-[28px] bg-white';
