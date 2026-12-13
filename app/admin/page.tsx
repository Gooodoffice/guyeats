import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { signedInStaff } from "../../lib/staff-access";
import { StaffLogin } from "./staff-login";

export const metadata: Metadata = { title: "Staff sign in | Partnership Desk" };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  if (await signedInStaff(await headers())) redirect("/admin/dashboard");
  return <StaffLogin />;
}
