"use client"
// shadcn/ui Command (cmdk), on the app's own tokens.
import * as React from "react"
import { Command as CommandPrimitive } from "cmdk"
import { Search01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { cn } from "@/lib/utils"

function Command({ className, ...props }: React.ComponentProps<typeof CommandPrimitive>) {
  return <CommandPrimitive data-slot="command" className={cn("flex h-full w-full flex-col overflow-hidden rounded-[inherit] bg-transparent text-[var(--fg)]", className)} {...props} />
}
function CommandInput({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Input>) {
  return <div data-slot="command-input-wrapper" className="flex h-10 items-center gap-2 border-b border-[var(--line)] px-3">
    <HugeiconsIcon icon={Search01Icon} size={15} className="shrink-0 text-[var(--muted)]" />
    <CommandPrimitive.Input data-slot="command-input" className={cn("flex h-10 w-full border-0 bg-transparent text-[13px] !shadow-none !outline-none !ring-0 placeholder:text-[var(--muted)] disabled:cursor-not-allowed disabled:opacity-50", className)} {...props} />
  </div>
}
function CommandList({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.List>) {
  return <CommandPrimitive.List data-slot="command-list" className={cn("max-h-[280px] scroll-py-1 overflow-x-hidden overflow-y-auto p-1.5", className)} {...props} />
}
function CommandEmpty(props: React.ComponentProps<typeof CommandPrimitive.Empty>) {
  return <CommandPrimitive.Empty data-slot="command-empty" className="py-6 text-center text-[13px] text-[var(--muted)]" {...props} />
}
function CommandGroup({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Group>) {
  return <CommandPrimitive.Group data-slot="command-group" className={cn("overflow-hidden text-[var(--fg)] [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[12px] [&_[cmdk-group-heading]]:font-[500] [&_[cmdk-group-heading]]:text-[var(--muted)]", className)} {...props} />
}
function CommandSeparator({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Separator>) {
  return <CommandPrimitive.Separator data-slot="command-separator" className={cn("-mx-1.5 my-1 h-px bg-[var(--line)]", className)} {...props} />
}
function CommandItem({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Item>) {
  return <CommandPrimitive.Item data-slot="command-item" className={cn("relative flex cursor-default select-none items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-[13px] outline-none transition-colors data-[disabled=true]:pointer-events-none data-[selected=true]:bg-[var(--hover)] data-[disabled=true]:opacity-50", className)} {...props} />
}
export { Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem, CommandSeparator }
