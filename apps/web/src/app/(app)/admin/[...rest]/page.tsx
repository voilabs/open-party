import { redirect } from "next/navigation";

/** An address the panel does not have goes to its overview. */
export default function Unknown() {
  redirect("/admin");
}
