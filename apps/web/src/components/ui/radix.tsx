// The shadcn/ui menus, popovers and tooltips under the short names the app's screens use (DM.Item, Pop.Content, …).
// shadcn's Content parts already render in a portal, so Portal here only passes its children through.
import type { ReactNode } from 'react';
import { ContextMenu as CMP, DropdownMenu as DMP, Popover as PopP } from 'radix-ui';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuLabel, ContextMenuSeparator, ContextMenuTrigger } from './context-menu';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuTrigger } from './dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from './popover';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './tooltip';

const Pass = ({ children }: { children?: ReactNode }) => <>{children}</>;
// Sub-menu triggers and radio items draw their own arrow and tick, so they come bare instead of with shadcn's.
export const DM = { Root: DropdownMenu, Trigger: DropdownMenuTrigger, Portal: Pass, Content: DropdownMenuContent, Item: DropdownMenuItem, Label: DropdownMenuLabel, Separator: DropdownMenuSeparator,
  Sub: DropdownMenuSub, SubTrigger: DMP.SubTrigger, SubContent: DropdownMenuSubContent, RadioGroup: DropdownMenuRadioGroup, RadioItem: DMP.RadioItem, ItemIndicator: DMP.ItemIndicator };
export const CM = { Root: ContextMenu, Trigger: ContextMenuTrigger, Portal: Pass, Content: ContextMenuContent, Item: ContextMenuItem, Label: ContextMenuLabel, Separator: ContextMenuSeparator, Primitive: CMP };
export const Pop = { Root: Popover, Trigger: PopoverTrigger, Portal: Pass, Content: PopoverContent, Close: PopP.Close };
export const T = { Provider: TooltipProvider, Root: Tooltip, Trigger: TooltipTrigger, Portal: Pass, Content: TooltipContent };
