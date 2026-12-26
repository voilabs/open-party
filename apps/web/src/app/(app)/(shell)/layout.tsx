"use client";

// The lobby, discover and account pages share one shell (sidebar, friends, tab bar). It sits in this layout, not in
// each page, so moving between them keeps it mounted: no refetching, no redraw of the sidebar.
import Shell from "@/components/Shell";

export default function ShellLayout({ children }: { children: React.ReactNode }) {
  return <Shell>{children}</Shell>;
}
