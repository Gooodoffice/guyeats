import { eq, sql } from "drizzle-orm";
import { getDb, readSecret } from "#partnership-runtime";
import { settings } from "../db/schema";
import { agents, type Role } from "./partnerships";
import { staffSessionEmail } from "./staff-auth";

type Database = ReturnType<typeof getDb>;
type Settings = { tourAt: string; amounts: Record<string, number>; staffEmails?: Record<string, string> };

export async function config(db: Database): Promise<Settings> {
  const [saved] = await db.select().from(settings).where(eq(settings.key, "partnership"));
  return saved ? JSON.parse(saved.value) : { tourAt: "", amounts: {} };
}

export async function staffRole(db: Database, email: string): Promise<Role | undefined> {
  try {
    const roles = JSON.parse(readSecret("STAFF_IDENTITIES") ?? "{}") as Record<string, string>;
    const role = Object.hasOwn(roles, email) ? roles[email] : undefined;
    if (role === "Administrator") return role;
    const assigned = agents.find((agent) => agent === role);
    if (assigned) return assigned;
  } catch {
    return undefined;
  }
  const saved = await config(db);
  return agents.find((agent) => saved.staffEmails?.[agent] === email);
}

export async function signedInStaff(headers: Pick<Headers, "get">, db?: Database) {
  const email = staffSessionEmail(headers);
  if (email) return staffRole(db ?? getDb(), email);
}

export async function reserveStaffAttempt(db: Database, email: string) {
  const window = Math.floor(Date.now() / (15 * 60 * 1000));
  const savedWindow = sql<number>`json_extract(${settings.value}, '$.window')`;
  const attempts = sql<number>`json_extract(${settings.value}, '$.attempts')`;
  const [reserved] = await db.insert(settings).values({
    key: `staff-signin:${email}`, value: JSON.stringify({ window, attempts: 1 }),
  }).onConflictDoUpdate({
    target: settings.key,
    set: { value: sql`json_object('window', ${window}, 'attempts', case when ${savedWindow} = ${window} then ${attempts} + 1 else 1 end)` },
    setWhere: sql`${savedWindow} <> ${window} or ${attempts} < 12`,
  }).returning({ key: settings.key });
  return Boolean(reserved);
}
