import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

function connect() {
  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;
  if (!url || (process.env.VERCEL && (!url.startsWith("libsql://") || !authToken))) {
    throw new Error("Configure the partnership database before using the API.");
  }
  return drizzle(createClient({ url, authToken }), { schema });
}

let database: ReturnType<typeof connect> | undefined;

export function getDb() {
  return database ??= connect();
}
