export { getDb } from "../db";

export function readSecret(name: Exclude<keyof Cloudflare.Env, "DB" | "BUCKET">) {
  return process.env[name];
}

export function requestOrigin(request: Request) {
  const url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host;
  return `${process.env.VERCEL === "1" ? "https:" : url.protocol}//${host}`;
}

