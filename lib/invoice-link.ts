import { createHmac, timingSafeEqual } from "node:crypto";
import { readSecret } from "#partnership-runtime";

const siteOrigin = "https://www.guyfieryeats.com";
const lifetime = 30 * 24 * 60 * 60;

function signature(applicationId: string, expires: number) {
  const secret = readSecret("STAFF_SESSION_SECRET");
  if (!secret || !/^[0-9a-f]{64}$/.test(secret)) return;
  return createHmac("sha256", Buffer.from(secret, "hex"))
    .update("invoice-view:v1:" + applicationId + ":" + expires).digest("hex");
}

export function invoiceLink(applicationId: string) {
  const expires = Math.floor(Date.now() / 1000) + lifetime;
  const mac = signature(applicationId, expires);
  if (!mac) throw new Error("Invoice link signing secret is unavailable.");
  const url = new URL("/invoice", siteOrigin);
  url.hash = new URLSearchParams({ id: applicationId, access: expires + "." + mac }).toString();
  return url.href;
}

export function validInvoiceLink(applicationId: string, token: string) {
  const match = /^(\d{10})\.([0-9a-f]{64})$/.exec(token);
  if (!match) return false;
  const expires = Number(match[1]);
  if (expires <= Math.floor(Date.now() / 1000)) return false;
  const mac = signature(applicationId, expires);
  return Boolean(mac && timingSafeEqual(Buffer.from(mac, "hex"), Buffer.from(match[2], "hex")));
}
