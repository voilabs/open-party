"use client";

import { Toaster } from "sonner";
import { Alert02Icon, AlertCircleIcon, CheckmarkCircle02Icon, InformationCircleIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/ui";
import { AskHost } from "@/components/ask";
import { ReportHost } from "@/components/Report";
import { Tips } from "@/lib/tips";

/** What every page has: the dialogs opened from anywhere, the tips and the toasts. */
export default function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <AskHost />
      <ReportHost />
      <Tips />
      <Toaster position="top-center" offset={16} mobileOffset={12} gap={8} visibleToasts={3} expand style={{ fontFamily: "inherit" }}
        icons={{ success: <Icon icon={CheckmarkCircle02Icon} size={20} />, error: <Icon icon={AlertCircleIcon} size={20} />, warning: <Icon icon={Alert02Icon} size={20} />, info: <Icon icon={InformationCircleIcon} size={20} /> }}
        toastOptions={{ unstyled: true, classNames: {
          toast: "!inset-x-0 mx-auto flex min-h-12 !w-fit max-w-[min(92vw,440px)] items-center gap-3 rounded-[18px] border border-[var(--line)] bg-[var(--panel)] px-4 py-2 text-[15px] text-[var(--fg)] shadow-[0_16px_40px_-12px_rgba(0,0,0,.45)]",
          icon: "grid size-5 shrink-0 place-items-center [&_.sonner-loader]:!static [&_.sonner-loader]:!transform-none [&_.sonner-loading-wrapper]:!static",
          success: "[&_[data-icon]]:text-emerald-500", error: "[&_[data-icon]]:text-red-500", warning: "[&_[data-icon]]:text-amber-500", info: "[&_[data-icon]]:text-brand", loading: "",
          content: "flex min-w-0 flex-1 flex-col justify-center", title: "font-medium leading-snug [overflow-wrap:anywhere]", description: "mt-0.5 line-clamp-2 text-[13px] leading-snug text-[var(--muted)] [overflow-wrap:anywhere]",
          actionButton: "-mr-2 h-8 shrink-0 rounded-full bg-[var(--fg)] px-3.5 text-[13px] font-medium text-[var(--bg)] transition-opacity hover:opacity-85",
          cancelButton: "h-8 shrink-0 rounded-full px-3 text-[13px] text-[var(--muted)] transition-colors hover:text-[var(--fg)]",
          closeButton: "order-last -mr-2 grid size-8 shrink-0 place-items-center rounded-full text-[var(--muted)] hover:text-[var(--fg)] [&>svg]:size-3.5",
        } }} />
    </>
  );
}
