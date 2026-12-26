import { redirect } from "next/navigation";

/** Polar's metrics are a tab of the Polar page now. */
export default function Page() { redirect("/admin/billing?tab=metrics"); }
