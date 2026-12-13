export { getDb } from "../db";

export function readSecret(name: "ACH_DETAILS" | "STAFF_IDENTITIES" | "STAFF_PASSWORDS" | "STAFF_ACCESS_KEYS" | "STAFF_SESSION_SECRET") {
  return process.env[name];
}

export function requestOrigin(request: Request) {
  const url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host;
  return `${process.env.VERCEL === "1" ? "https:" : url.protocol}//${host}`;
}

