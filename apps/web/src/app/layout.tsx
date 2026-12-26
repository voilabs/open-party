import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
import { publicConfig } from "@/lib/env";
import { RootShell } from "./shells";
import "./globals.css";

export const metadata: Metadata = {
  title: "open party",
  icons: { icon: "/favicon.svg", apple: "/icons/apple.png" },
  appleWebApp: { capable: true, title: "Open Party", statusBarStyle: "black-translucent" },
  referrer: "no-referrer",
};
export const viewport: Viewport = { themeColor: "#0f1113", width: "device-width", initialScale: 1, viewportFit: "cover", interactiveWidget: "resizes-content" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const lang = (await cookies()).get("OPENPARTY_LOCALE")?.value === "en" ? "en" : "tr";
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  // Runtime settings for the browser, before any script: the same image serves every host.
  const boot = `window.__OP__=${JSON.stringify(publicConfig()).replace(/</g, "\\u003c")}`;
  return (
    // The app always wears the room look (dark, data-room-theme): right colours from the first frame.
    <html lang={lang} className="dark" data-room-theme="" suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: boot }} />
      </head>
      <body>
        <RootShell>{children}</RootShell>
      </body>
    </html>
  );
}
