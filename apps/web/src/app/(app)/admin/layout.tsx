"use client";

import Admin from "@/views/admin/index";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <Admin>{children}</Admin>;
}
