import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { parseEnv } from "node:util";
import { deriveStaffPassword } from "../lib/staff-password.mjs";

const roles = ["Administrator", "Stacey", "Zuri", "Sloane"];
const targets = { "--next": ".env.local", "--production": ".env.staff.production" };
const [role, target] = process.argv.slice(2);
if (!roles.includes(role) || (target && !Object.hasOwn(targets, target)) || !process.stdin.isTTY) {
  throw new Error("Run npm run staff:setup -- Administrator in a private terminal. Other roles are Stacey, Zuri, and Sloane. Add --next for local Next.js or --production for Vercel.");
}

const file = target ? targets[target] : ".dev.vars";
let contents = existsSync(file) ? readFileSync(file, "utf8") : "";
const existing = parseEnv(contents);
const identities = JSON.parse(existing.STAFF_IDENTITIES ?? "{}");
const passwords = JSON.parse(existing.STAFF_PASSWORDS ?? "{}");

let hidden = false;
const output = new Writable({ write(chunk, encoding, next) {
  if (hidden) next();
  else process.stdout.write(chunk, encoding, next);
} });
const prompt = createInterface({ input: process.stdin, output, terminal: true });
let email;
let password;
try {
  email = (await prompt.question("Staff email address: ")).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new Error("Enter a valid staff email address.");
  if (Object.entries(identities).some(([address, assigned]) => assigned === role && address !== email)) {
    throw new Error("This role already has a different email in the local configuration.");
  }
  process.stdout.write("Password (hidden): ");
  hidden = true;
  password = await prompt.question("");
  process.stdout.write("\n");
  if (password.length < 14 || password.length > 256) throw new Error("Choose a password with 14 to 256 characters.");
  process.stdout.write("Confirm password (hidden): ");
  const confirmation = await prompt.question("");
  process.stdout.write("\n");
  if (password !== confirmation) throw new Error("The passwords did not match.");
} finally {
  prompt.close();
}

const salt = randomBytes(16);
const digest = await deriveStaffPassword(password, salt);
identities[email] = role;
passwords[email] = `scrypt:${salt.toString("hex")}:${digest.toString("hex")}`;
const sessionSecret = /^[a-f0-9]{64}$/.test(existing.STAFF_SESSION_SECRET ?? "")
  ? existing.STAFF_SESSION_SECRET : randomBytes(32).toString("hex");
for (const [name, value] of Object.entries({
  STAFF_IDENTITIES: JSON.stringify(identities), STAFF_PASSWORDS: JSON.stringify(passwords), STAFF_SESSION_SECRET: sessionSecret,
})) {
  const quote = ["'", "`"].find((candidate) => !value.includes(candidate));
  if (!quote) throw new Error("The staff configuration requires manual environment quoting.");
  const line = name + "=" + quote + value + quote;
  const entry = new RegExp(`^\\s*(?:export\\s+)?${name}\\s*=.*$`, "m");
  contents = entry.test(contents) ? contents.replace(entry, () => line) : `${contents.trimEnd()}\n${line}\n`;
}
const temporary = `${file}.${randomBytes(6).toString("hex")}.tmp`;
writeFileSync(temporary, contents, { mode: 0o600, flag: "wx" });
renameSync(temporary, file);
console.log(`Saved the ${role} sign-in in ${file}.`);
console.log(target === "--production"
  ? "Import this file under your Vercel project’s Environment Variables, select Production, and redeploy."
  : "Restart the local server to load it.");
