import type { Metadata } from "next";
import { Invoice } from "./invoice";

export const metadata: Metadata = {
  title: "Invoice | Guy Fieri Eats",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default function InvoicePage() {
  return <main className="wrap"><Invoice /></main>;
}
