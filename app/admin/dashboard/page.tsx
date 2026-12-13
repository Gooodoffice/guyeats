import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { signedInStaff } from "../../../lib/staff-access";
import { Staff } from "../../support";

export const metadata: Metadata = { title: "Partnership Desk" };
export const dynamic = "force-dynamic";

export default async function StaffDashboard() {
  if (!await signedInStaff(await headers())) redirect("/admin");
  return <main className="wrap"><Staff /></main>;
}
