import { and, asc, eq, isNull, lt, lte, sql } from "drizzle-orm";
import type { getDb } from "#partnership-runtime";
import { emailOutbox } from "../db/schema";
import { invoiceLink } from "./invoice-link";
import template from "./zoho-email-template.html?raw";
import { sendZohoMail, zohoConfig } from "./zoho-mail";

type Database = ReturnType<typeof getDb>;
type Payload = typeof emailOutbox.$inferSelect["payload"];

function htmlText(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function emailContent(payload: Payload) {
  const waitlist = payload.kind === "waitlist";
  const subject = waitlist ? "Congratulations! You're on our waitlist"
    : (payload.kind === "reissue" ? "Your invoice is ready" : "Your invoice is ready");
  const message = waitlist
    ? "<p style=\"margin:0 0 24px;\">We're pleased to confirm that you've successfully joined our waitlist. We'll notify you by email as editorial review opportunities become available and keep you informed of upcoming tour announcements. We look forward to staying connected!</p>"
    : "<p style=\"margin:0 0 18px;\">" + (payload.kind === "reissue" ? "We’ve updated the invoice for your application." : "Your application invoice is ready.")
      + " Click Open invoice below to see details.</p>"
      + "<p style=\"margin:0 0 24px;\">Application reference <strong>" + htmlText(payload.reference) + "</strong></p>"
      + '<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto 28px;"><tr>'
      + '<td align="center" bgcolor="#211b1a" style="background:#211b1a;border-radius:999px;">'
      + '<a href="' + htmlText(invoiceLink(payload.applicationId)) + '" style="display:inline-block;padding:14px 32px;border-radius:999px;color:#fffaf0;font-family:Arial,Helvetica,sans-serif;font-size:16px;font-weight:bold;text-decoration:none;">Open invoice</a>'
      + "</td></tr></table>";
  const heading = '<h1 style="margin:0 0 20px;font-size:25px;line-height:32px;">' + subject + "</h1>";
  const html = template.replace("Hello [First name],", "Hello,")
    .replace('<p style="margin:0 0 18px;">Hello,</p>', value => heading + value)
    .replace('<p style="margin:0 0 24px;">[Write your message here.]</p>', () => message)
    .replace(/<strong>\[Your name\]<\/strong><br>\s*Media Manager/, "<strong>Guy Fieri Eats</strong>");
  return { subject, html };
}

const maxAttempts = 10;
const available = () => and(isNull(emailOutbox.sentAt),
  lte(emailOutbox.nextAttemptAt, Date.now()), lt(emailOutbox.attempts, maxAttempts));

export async function deliverEmail(db: Database, id: string) {
  const config = zohoConfig();
  if (!config) return false;
  try {
    // A short lease keeps simultaneous requests from sending the same queued message.
    const [job] = await db.update(emailOutbox).set({
      attempts: sql`${emailOutbox.attempts} + 1`, nextAttemptAt: Date.now() + 120_000,
    }).where(and(eq(emailOutbox.id, id), available())).returning();
    if (!job) return false;
    const claim = and(eq(emailOutbox.id, id), eq(emailOutbox.attempts, job.attempts));
    try {
      const { recipient } = job.payload;
      if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(recipient)) throw new Error("Invalid recipient.");
      const { subject, html } = emailContent(job.payload);
      await sendZohoMail(config, recipient, subject, html);
      await db.update(emailOutbox).set({ sentAt: Date.now() }).where(claim);
      return true;
    } catch {
      const retryDelay = Math.min(86_400_000, 60_000 * 2 ** job.attempts);
      await db.update(emailOutbox).set({ nextAttemptAt: Date.now() + retryDelay }).where(claim);
      console.warn("Zoho email delivery failed", job.payload.kind);
      return false;
    }
  } catch {
    console.error("Could not update email delivery status.");
    return false;
  }
}

export async function deliverPendingEmails(db: Database) {
  if (!zohoConfig()) return 0;
  const queue = await db.select({ id: emailOutbox.id }).from(emailOutbox)
    .where(available()).orderBy(asc(emailOutbox.nextAttemptAt)).limit(10);
  let sent = 0;
  for (const job of queue) {
    if (await deliverEmail(db, job.id)) sent++;
  }
  return sent;
}
