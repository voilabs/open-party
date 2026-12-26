"use client";

// The screens run only in the browser (they read the page's cookies, storage and size as they load), so each one is
// loaded client-side. The server still answers every route, sets the security headers and the runtime settings.
import dynamic from "next/dynamic";

import { Splash } from "@/components/Splash";

export const RootShell = dynamic(() => import("@/shell/root"), { ssr: false, loading: () => <Splash /> });
export const AppShell = dynamic(() => import("@/shell/app"), { ssr: false, loading: () => <Splash /> });
