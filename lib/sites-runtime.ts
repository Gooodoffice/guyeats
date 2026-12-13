import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "../db/schema";

export function getDb() {
  if (!env.DB) throw new Error("Cloudflare D1 binding DB is unavailable.");
  return drizzle(env.DB, { schema });
}

export function readSecret(name: "ACH_DETAILS" | "STAFF_IDENTITIES" | "STAFF_PASSWORDS" | "STAFF_ACCESS_KEYS" | "STAFF_SESSION_SECRET") {
  return env[name];
}

export function requestOrigin(request: Request) {
  return new URL(request.url).origin;
}

