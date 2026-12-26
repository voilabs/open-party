"use client";
// A template mounts anew on every navigation (a layout does not), so each page slides in under the steady shell, from the side it comes from.
import { PageSlide } from "@/components/Motion";
export default function Template({ children }: { children: React.ReactNode }) { return <PageSlide scope="settings">{children}</PageSlide>; }
