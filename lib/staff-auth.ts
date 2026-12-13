import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { readSecret, requestOrigin } from "#partnership-runtime";
import { deriveStaffPassword } from "./staff-password.mjs";

const cookieName = "gfp_staff";
const sessionDuration = 8 * 60 * 60;
const hex256 = /^[0-9a-f]{64}$/;
const passwordHash = /^scrypt:([0-9a-f]{32}):([0-9a-f]{64})$/;

function secretFor(name: "STAFF_PASSWORDS" | "STAFF_ACCESS_KEYS", email: string) {
  try {
    const keys = JSON.parse(readSecret(name) ?? "{}");
    const value = Object.hasOwn(keys, email) ? keys[email] : undefined;
    if (typeof value === "string") return value;
  } catch {
    return undefined;
  }
}

export function staffCredential(email: string) {
  const password = secretFor("STAFF_PASSWORDS", email);
  if (password !== undefined) return passwordHash.test(password) ? password : undefined;
  const legacyKey = secretFor("STAFF_ACCESS_KEYS", email);
  if (legacyKey && hex256.test(legacyKey)) return legacyKey;
}

function signature(payload: string, digest: string) {
  const secret = readSecret("STAFF_SESSION_SECRET");
  if (!secret || !hex256.test(secret)) return;
  return createHmac("sha256", Buffer.from(secret, "hex")).update(payload).update(".").update(digest).digest("hex");
}

function matches(digest: string, candidate: string) {
  return hex256.test(candidate) && timingSafeEqual(Buffer.from(digest, "hex"), Buffer.from(candidate, "hex"));
}

function sessionCookie(request: Request, value: string, maxAge: number) {
  const secure = requestOrigin(request).startsWith("https:");
  return `${cookieName}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;
}

export async function openStaffSession(request: Request, email: string, password: string, credential: string) {
  const stored = passwordHash.exec(credential);
  if (stored) {
    const derived = await deriveStaffPassword(password, Buffer.from(stored[1], "hex"));
    if (!timingSafeEqual(Buffer.from(stored[2], "hex"), derived)) return;
  } else if (!hex256.test(password) || !matches(credential, createHash("sha256").update(password).digest("hex"))) return;
  const expires = Math.floor(Date.now() / 1000) + sessionDuration;
  const payload = Buffer.from(JSON.stringify({ email, expires })).toString("base64url");
  const mac = signature(payload, credential);
  if (mac) return sessionCookie(request, `${payload}.${mac}`, sessionDuration);
}

export function staffSessionEmail(headers: Pick<Headers, "get">) {
  const token = headers.get("cookie")?.match(/(?:^|;\s*)gfp_staff=([\w-]+\.[0-9a-f]{64})(?:;|$)/)?.[1];
  if (!token || token.length > 500) return;
  const [payload, mac] = token.split(".");
  try {
    const { email, expires } = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof email !== "string" || !Number.isSafeInteger(expires) || expires <= Math.floor(Date.now() / 1000)) return;
    const digest = staffCredential(email);
    const expected = digest && signature(payload, digest);
    if (expected && matches(expected, mac)) return email;
  } catch {
    return undefined;
  }
}

export function closeStaffSession(request: Request) {
  return sessionCookie(request, "", 0);
}
