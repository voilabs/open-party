"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
// "/settings" opens the profile. Old links pointed at sections by hash ("/settings#subscription", and before that Turkish
// names): they go to that section's own page now.
const OLD: Record<string, string> = { subscription: "subscription", abonelik: "subscription", security: "security", guvenlik: "security", devices: "security", cihazlar: "security",
  preferences: "preferences", tercihler: "preferences", appearance: "preferences", gorunum: "preferences", data: "data", verilerim: "data", delete: "data", sil: "data", profile: "profile", profil: "profile", billing: "billing" };
export default function SettingsIndex() {
  const router = useRouter();
  useEffect(() => { const h = window.location.hash.slice(1); router.replace(`/settings/${OLD[h] ?? "profile"}${window.location.search}`); }, [router]);
  return null;
}
