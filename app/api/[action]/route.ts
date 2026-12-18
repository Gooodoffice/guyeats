import { Buffer } from "node:buffer";
import { and, desc, eq, exists, isNotNull, isNull, sql } from "drizzle-orm";
import { getDb, readSecret, requestOrigin } from "#partnership-runtime";
import { chatFileResponse, readChatUpload, UploadError, validateChatUpload, type ChatUpload } from "../../../lib/chat-uploads";
import { dailyActivity } from "../../../lib/daily-activity";
import { deliverEmail, deliverPendingEmails } from "../../../lib/email-delivery";
import { validInvoiceLink } from "../../../lib/invoice-link";
import { config, reserveStaffAttempt, signedInStaff, staffRole } from "../../../lib/staff-access";
import { closeStaffSession, openStaffSession, staffCredential } from "../../../lib/staff-auth";
import { applications, chats, emailOutbox, messageAttachmentChunks, messages, settings, waitlist } from "../../../db/schema";
import { agents, budgets, planFor, plans } from "../../../lib/partnerships";

export const dynamic = "force-dynamic";

type Input = Record<string, unknown>;
type Application = typeof applications.$inferSelect;
type Chat = typeof chats.$inferSelect;
type Database = ReturnType<typeof getDb>;
type Context = { params: Promise<{ action: string }> };

const visitorCookie = "gfp_visitor";
const day = 86_400_000;
const fields = {
  organization: 140, name: 120, role: 100, email: 254, location: 140, website: 250,
  goals: 1800, timing: 150, budget: 100,
};
const emailFormat = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;
const uuidFormat = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const feedback = "Attach your payment receipt and share your restaurant’s address, hours, signature menu items, website or social links, and the best contact for coordinating.";

class RequestError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

function line(value: unknown, limit = 200) {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

function reply(body: unknown, status = 200, cookie?: string) {
  const response = Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
  if (cookie) response.headers.set("Set-Cookie", cookie);
  return response;
}

function cookieValue(request: Request) {
  const match = request.headers.get("cookie")?.match(/(?:^|;\s*)gfp_visitor=([0-9a-f]{64})(?:;|$)/);
  return match?.[1];
}

async function hash(value: string) {
  const data = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(data), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function newToken() {
  return (crypto.randomUUID() + crypto.randomUUID()).replaceAll("-", "");
}

function newReference(kind: "application" | "chat") {
  const suffix = newToken().slice(0, 12).toUpperCase();
  if (kind === "application") return `GFP-${suffix}`;
  const year = String(new Date().getUTCFullYear()).slice(-2);
  return `CH-${year}-${suffix}`;
}

function applicationReference(reference: string) {
  return reference.replace(/^APP-\d{4}-([0-9A-F]{12})$/, "GFP-$1");
}

function chatReference(reference: string) {
  return reference.replace(/^CHAT-\d{2}(\d{2})-([0-9A-F]{12})$/, "CH-$1-$2");
}

function paymentDetails() {
  try {
    const data = JSON.parse(readSecret("ACH_DETAILS") ?? "{}") as Record<string, unknown>;
    const bank = line(data.bank_name, 140);
    const holder = line(data.account_holder_name, 140);
    const routing = line(data.ach_routing_number, 18);
    const account = line(data.account_number, 30);
    const kind = line(data.account_type, 40);
    if (!bank || !holder || !/^\d{9}$/.test(routing) || !/^\d{4,24}$/.test(account) || !kind) return;
    return { bank, holder, routing, account, kind };
  } catch {
    return undefined;
  }
}

function applicationView(application: Application) {
  const reference = applicationReference(application.reference);
  return {
    id: application.id, reference, plan: application.plan, status: application.status,
    amount: application.amount, invoice: application.invoice ? reference : null,
    invoiceIssuedAt: application.invoiceIssuedAt, transferInvoiceAmount: application.transferInvoiceAmount,
    payment: application.invoice ? paymentDetails() : undefined,
  };
}

async function issue(db: Database, application: Application, amount: number, initialOnly = true) {
  if (!amount || !paymentDetails() || (initialOnly && application.status !== "submitted")) return application;
  const id = crypto.randomUUID();
  const now = Date.now();
  const reference = applicationReference(application.reference);
  const match = and(eq(applications.id, application.id), initialOnly ? eq(applications.status, "submitted") : undefined);
  const [, [updated]] = await db.batch([
    db.insert(emailOutbox).select(sql`
      select ${id}, json_object(
        'kind', case when invoice is null then 'invoice' else 'reissue' end,
        'recipient', json_extract(details, '$.email'), 'applicationId', applications.id, 'reference', ${reference}
      ), 0, ${now}, null from applications where ${match}
    `),
    db.update(applications).set({
      amount, invoice: reference, invoiceIssuedAt: now,
      status: sql`case when ${applications.status} = 'submitted' then 'invoiced' else ${applications.status} end`,
    }).where(match).returning(),
  ]);
  if (updated) {
    await deliverEmail(db, id);
    return updated;
  }
  const [saved] = await db.select().from(applications).where(eq(applications.id, application.id));
  return saved;
}

function assignedInvoice(db: Database, role: string) {
  return and(isNotNull(applications.invoice), exists(db.select({ id: chats.id }).from(chats)
    .where(and(eq(chats.applicationId, applications.id), eq(chats.agent, role)))));
}

async function ownApplication(db: Database, visitor: string, id: string) {
  const [application] = await db.select().from(applications)
    .where(and(eq(applications.visitor, visitor), eq(applications.id, id)));
  if (!application) throw new RequestError("Application could not be found in this browser.", 404);
  return application;
}

async function addMessage(db: Database, chatId: string, speaker: string, body: string, {
  id = crypto.randomUUID(), attachment,
}: { id?: string; attachment?: ChatUpload } = {}) {
  const createdAt = Date.now();
  const insert = db.insert(messages).values({
    id, chatId, speaker, body, createdAt, attachmentName: attachment?.name, attachmentType: attachment?.type,
  }).onConflictDoNothing();
  const update = db.update(chats).set({ updatedAt: createdAt }).where(eq(chats.id, chatId));
  if (!attachment) {
    await db.batch([insert, update]);
    return;
  }

  // Keep each encoded chunk below D1's per-row limit and store it with its message in one batch.
  const chunkSize = 512 * 1024;
  const chunks = Array.from({ length: Math.ceil(attachment.bytes.length / chunkSize) }, (_, position) => ({
    messageId: id, position, data: attachment.bytes.subarray(position * chunkSize, (position + 1) * chunkSize).toString("base64"),
  }));
  await db.batch([insert, db.insert(messageAttachmentChunks).values(chunks), update]);
}

async function activeChat(db: Database, visitor: string, applicationId?: string) {
  const [chat] = await db.select().from(chats).where(and(
    eq(chats.visitor, visitor), isNull(chats.closedAt),
    applicationId ? eq(chats.applicationId, applicationId) : undefined,
  )).orderBy(desc(chats.updatedAt)).limit(1);
  return chat;
}

async function openChat(db: Database, visitor: string, applicationId?: string) {
  const existing = await activeChat(db, visitor, applicationId);
  if (existing) return existing;
  const number = crypto.getRandomValues(new Uint32Array(1))[0];
  const now = Date.now();
  const chat: Chat = {
    id: crypto.randomUUID(), visitor, reference: newReference("chat"),
    agent: agents[number % agents.length], applicationId: applicationId ?? null,
    closedAt: null, createdAt: now, updatedAt: now,
  };
  const [inserted] = await db.insert(chats).values(chat).onConflictDoNothing().returning();
  const resolved = inserted ?? await activeChat(db, visitor, applicationId);
  if (!resolved) throw new RequestError("Could not open the conversation. Try again.", 409);
  return resolved;
}

async function conversation(db: Database, chat: Chat, knownApplicationReference?: string | null) {
  const [entries, [linked]] = await Promise.all([
    db.select().from(messages).where(eq(messages.chatId, chat.id))
      .orderBy(desc(messages.createdAt), desc(messages.id)).limit(200),
    knownApplicationReference === undefined && chat.applicationId
      ? db.select({ reference: applications.reference }).from(applications).where(eq(applications.id, chat.applicationId))
      : [],
  ]);
  const linkedReference = knownApplicationReference ?? linked?.reference;
  return {
    id: chat.id, reference: chatReference(chat.reference), agent: chat.agent, applicationId: chat.applicationId,
    applicationReference: linkedReference ? applicationReference(linkedReference) : undefined,
    closedAt: chat.closedAt,
    messages: entries.reverse().map(({ attachmentName, attachmentType, ...entry }) => ({
      ...entry, attachment: attachmentName && attachmentType ? { name: attachmentName, type: attachmentType } : undefined,
    })),
  };
}

async function downloadAttachment(request: Request, db: Database, id: string) {
  const [entry] = await db.select({
    name: messages.attachmentName, type: messages.attachmentType, visitor: chats.visitor, agent: chats.agent,
  }).from(messages).innerJoin(chats, eq(messages.chatId, chats.id)).where(eq(messages.id, id));
  if (!entry?.name || !entry.type) throw new RequestError("Attachment unavailable.", 404);
  const token = cookieValue(request);
  const owner = token && await hash(token) === entry.visitor;
  if (!owner) {
    const role = await signedInStaff(request.headers, db);
    if (role !== "Administrator" && role !== entry.agent) throw new RequestError("Attachment unavailable.", 404);
  }
  const chunks = await db.select({ data: messageAttachmentChunks.data }).from(messageAttachmentChunks)
    .where(eq(messageAttachmentChunks.messageId, id)).orderBy(messageAttachmentChunks.position);
  if (!chunks.length) throw new RequestError("Attachment unavailable.", 404);
  return chatFileResponse(request, entry.name, entry.type, Buffer.concat(chunks.map(({ data }) => Buffer.from(data, "base64"))));
}

async function get(request: Request, action: string, db: Database) {
  const url = new URL(request.url);
  const token = cookieValue(request);
  if (action === "attachment") return downloadAttachment(request, db, url.searchParams.get("id") ?? "");
  if (action === "overview") {
    const activeToken = token ?? newToken();
    const saved = await config(db);
    const flag = requestOrigin(request).startsWith("https://") ? "; Secure" : "";
    return reply({ tourAt: saved.tourAt }, 200,
      token ? undefined : visitorCookie + "=" + activeToken + "; Path=/; Max-Age=" + (day / 1000 * 90) + "; HttpOnly; SameSite=Lax" + flag);
  }

  if (action === "staff") {
    const role = await signedInStaff(request.headers, db);
    if (!role) return reply({ role: null });
    const [inbox, briefs, saved] = await Promise.all([
      db.select({ chat: chats, linkedReference: applications.reference }).from(chats)
        .leftJoin(applications, eq(chats.applicationId, applications.id))
        .where(role === "Administrator" ? undefined : eq(chats.agent, role))
        .orderBy(desc(chats.updatedAt)).limit(100),
      db.select().from(applications).where(role === "Administrator" ? undefined : assignedInvoice(db, role))
        .orderBy(desc(applications.createdAt)).limit(100),
      role === "Administrator" ? config(db) : null,
    ]);
    const subscribers = role === "Administrator"
      ? await db.select({ email: waitlist.email, createdAt: waitlist.createdAt }).from(waitlist)
        .orderBy(desc(waitlist.createdAt)).limit(200)
      : [];
    return reply({
      role, settings: saved, paymentConfigured: Boolean(paymentDetails()),
      chats: inbox.map(({ chat: { id, reference, agent, applicationId, closedAt, updatedAt }, linkedReference }) => ({
        id, reference: chatReference(reference), agent, applicationId, closedAt, updatedAt,
        applicationReference: linkedReference ? applicationReference(linkedReference) : undefined,
      })),
      briefs: briefs.map(({ visitor: _visitor, reference: stored, invoice, ...brief }) => {
        const reference = applicationReference(stored);
        return { ...brief, reference, invoice: invoice ? reference : null };
      }), subscribers,
    });
  }

  if (action === "staff-chat") {
    const role = await signedInStaff(request.headers, db);
    if (!role) throw new RequestError("Sign in to a staff account.", 401);
    const [chat] = await db.select().from(chats).where(eq(chats.id, url.searchParams.get("id") ?? ""));
    if (!chat || (role !== "Administrator" && chat.agent !== role)) throw new RequestError("Conversation unavailable.", 404);
    const [brief] = chat.applicationId
      ? await db.select().from(applications).where(eq(applications.id, chat.applicationId))
      : [];
    return reply({ ...await conversation(db, chat, brief?.reference ?? null), application: brief && {
      reference: applicationReference(brief.reference), status: brief.status, details: brief.details,
    } });
  }

  const visitor = token && await hash(token);
  if (!visitor) throw new RequestError("Refresh to start your browser session.", 401);
  if (action === "application") {
    const id = url.searchParams.get("id");
    const [latest] = id ? [await ownApplication(db, visitor, id)] : await db.select().from(applications)
      .where(eq(applications.visitor, visitor)).orderBy(desc(applications.createdAt)).limit(1);
    if (!latest) return reply({ application: null });
    const saved = await config(db);
    return reply({ application: applicationView(await issue(db, latest, saved.amounts[latest.plan] ?? 0)) });
  }
  if (action === "chat") {
    const id = url.searchParams.get("id");
    const [selected] = id ? await db.select().from(chats).where(and(eq(chats.id, id), eq(chats.visitor, visitor))) : [];
    const chat = selected ?? (id ? null : await activeChat(db, visitor));
    return reply({ chat: chat ? await conversation(db, chat) : null });
  }
  throw new RequestError("Page unavailable.", 404);
}

async function post(request: Request, action: string, db: Database, data: Input, file?: File) {
  if (action === "staff-reply" || action === "settings" || action === "invoice" || action === "verify") {
    const role = await signedInStaff(request.headers, db);
    if (!role) throw new RequestError("Sign in to a staff account.", 401);
    if (action === "staff-reply") {
      const [chat] = await db.select().from(chats).where(eq(chats.id, line(data.id)));
      if (!chat || (role !== "Administrator" && chat.agent !== role)) throw new RequestError("Conversation unavailable.", 404);
      if (chat.closedAt) throw new RequestError("This conversation has ended.", 409);
      const message = line(data.message, 3000);
      if (!message && !file) throw new RequestError("Enter a reply or attach a file.");
      await addMessage(db, chat.id, role, message, { attachment: await validateChatUpload(file) });
      return reply({ chat: await conversation(db, chat) });
    }
    if (role !== "Administrator" && action !== "invoice") throw new RequestError("Administrator access is required.", 403);
    if (action === "settings") {
      const tourAt = line(data.tourAt);
      if (tourAt && !Number.isFinite(Date.parse(tourAt))) throw new RequestError("Enter a valid date and time.");
      const input = (data.amounts && typeof data.amounts === "object" ? data.amounts : {}) as Input;
      const amounts: Record<string, number> = {};
      for (const plan of plans) {
        const amount = input[plan.id];
        if (amount == null || amount === 0) continue;
        if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount < 100 || amount > 100_000_000)
          throw new RequestError("Enter an invoice amount from $1 to $1,000,000.");
        amounts[plan.id] = amount;
      }
      const accounts = (data.staffEmails && typeof data.staffEmails === "object" ? data.staffEmails : {}) as Input;
      const staffEmails: Record<string, string> = {};
      for (const agent of agents) {
        const email = line(accounts[agent], 254).toLowerCase();
        if (!email) continue;
        if (!emailFormat.test(email) || Object.values(staffEmails).includes(email))
          throw new RequestError("Enter a different valid account email for each support profile.");
        staffEmails[agent] = email;
      }
      const updated = { tourAt: tourAt ? new Date(tourAt).toISOString() : "", amounts, staffEmails };
      const value = JSON.stringify(updated);
      await db.insert(settings).values({ key: "partnership", value })
        .onConflictDoUpdate({ target: settings.key, set: { value } });
      return reply({ settings: updated });
    }
    const [application] = await db.select().from(applications).where(and(eq(applications.id, line(data.id)),
      role === "Administrator" ? undefined : assignedInvoice(db, role)));
    if (!application) throw new RequestError("Application unavailable.", 404);
    if (action === "invoice") {
      if (!paymentDetails()) throw new RequestError("Configure ACH details before issuing an invoice.", 409);
      const amount = data.amount;
      if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount < 100 || amount > 100_000_000)
        throw new RequestError("Enter an invoice amount from $1 to $1,000,000.");
      const invoiced = await issue(db, application, amount, false);
      return reply({ status: invoiced.status, reference: applicationReference(invoiced.reference) });
    }
    if (application.status !== "reported") throw new RequestError("The applicant has not reported a transfer.", 409);
    await db.update(applications).set({ status: "verified" })
      .where(and(eq(applications.id, application.id), eq(applications.status, "reported")));
    return reply({ status: "verified" });
  }

  const token = cookieValue(request);
  if (!token) throw new RequestError("Refresh to start your browser session.", 401);
  const visitor = await hash(token);

  if (action === "waitlist") {
    const email = line(data.email, 254).toLowerCase();
    if (!emailFormat.test(email)) throw new RequestError("Enter a valid email address.");
    const emailHash = await hash(email);
    const id = "waitlist-" + emailHash;
    const now = Date.now();
    await db.batch([
      db.insert(emailOutbox).select(sql`
        select ${id}, ${JSON.stringify({ kind: "waitlist", recipient: email })}, 0, ${now}, null
        where not exists (select 1 from waitlist where email_hash = ${emailHash})
      `).onConflictDoNothing(),
      db.insert(waitlist).values({ emailHash, email, createdAt: now }).onConflictDoNothing(),
    ]);
    await deliverEmail(db, id);
    return reply({ joined: true });
  }

  if (action === "apply") {
    const id = line(data.id);
    const plan = planFor(line(data.plan));
    if (!plan || !uuidFormat.test(id)) throw new RequestError("Choose a partnership and try again.");
    const details = Object.fromEntries(Object.entries(fields).map(([key, max]) => [key, line(data[key], max)]));
    if (Object.keys(fields).some((key) => key !== "website" && !details[key])
      || !emailFormat.test(details.email) || !budgets.some((budget) => budget === details.budget)) {
      throw new RequestError("Complete the required fields with a valid contact email.");
    }
    await db.insert(applications).values({ id, visitor, details, plan: plan.id, status: "submitted",
      reference: newReference("application"), createdAt: Date.now() }).onConflictDoNothing({ target: applications.id });
    const application = await ownApplication(db, visitor, id);
    const saved = await config(db);
    return reply({ application: applicationView(await issue(db, application, saved.amounts[application.plan] ?? 0)) }, 201);
  }

  if (action === "transfer") {
    const application = await ownApplication(db, visitor, line(data.id));
    if (application.status === "submitted" || !application.invoice || application.amount == null)
      throw new RequestError("Your invoice is still being prepared.", 409);
    if (application.status === "invoiced") {
      const invoiceChanged = () => new RequestError("Your invoice amount changed. Check the current invoice before reporting your transfer.", 409);
      if (data.invoiceAmount !== undefined && data.invoiceAmount !== application.amount) throw invoiceChanged();
      const [reported] = await db.update(applications).set({ status: "reported", transferInvoiceAmount: application.amount })
        .where(and(eq(applications.id, application.id), eq(applications.status, "invoiced"), eq(applications.amount, application.amount)))
        .returning({ status: applications.status });
      if (!reported && (await ownApplication(db, visitor, application.id)).status === "invoiced") throw invoiceChanged();
    }
    const chat = await openChat(db, visitor, application.id);
    await addMessage(db, chat.id, "System", feedback, { id: "transfer-" + chat.id });
    return reply({ chat: await conversation(db, chat), application: applicationView(await ownApplication(db, visitor, application.id)) });
  }

  if (action === "open-chat") {
    const id = line(data.applicationId);
    if (id) await ownApplication(db, visitor, id);
    return reply({ chat: await conversation(db, await openChat(db, visitor, id || undefined)) });
  }

  if (action === "message" || action === "close-chat") {
    const [chat] = await db.select().from(chats).where(and(eq(chats.id, line(data.id)), eq(chats.visitor, visitor)));
    if (!chat) throw new RequestError("Conversation unavailable.", 404);
    if (action === "close-chat") {
      await db.update(chats).set({ closedAt: Date.now() }).where(eq(chats.id, chat.id));
      return reply({ closed: true });
    }
    if (chat.closedAt) throw new RequestError("Start a new chat to continue.", 409);
    const message = line(data.message, 3000);
    if (!message && !file) throw new RequestError("Enter a message or attach a file.");
    await addMessage(db, chat.id, "Visitor", message, { attachment: await validateChatUpload(file) });
    return reply({ chat: await conversation(db, chat) });
  }

  throw new RequestError("Page unavailable.", 404);
}

function failure(error: unknown) {
  if (error instanceof RequestError || error instanceof UploadError) return reply({ error: error.message }, error.status);
  console.error("Partnership request failed", error instanceof Error ? error.name : "UnknownError");
  return reply({ error: "The service is temporarily unavailable. Try again shortly." }, 503);
}

export async function GET(request: Request, { params }: Context) {
  try {
    const { action } = await params;
    if (action === "daily-activity") return reply(dailyActivity(request));
    if (action === "email-delivery") {
      const secret = readSecret("CRON_SECRET");
      if (!secret || request.headers.get("authorization") !== "Bearer " + secret)
        throw new RequestError("Unauthorized.", 401);
      return reply({ sent: await deliverPendingEmails(getDb()) });
    }
    return await get(request, action, getDb());
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request, { params }: Context) {
  try {
    const origin = request.headers.get("origin");
    if (origin !== requestOrigin(request)) throw new RequestError("Open the site to continue.", 403);
    const { action } = await params;
    const contentType = request.headers.get("content-type") ?? "";
    if ((action === "message" || action === "staff-reply") && contentType.startsWith("multipart/form-data")) {
      const { data, file } = await readChatUpload(request, contentType);
      return await post(request, action, getDb(), data, file);
    }
    if (!contentType.startsWith("application/json")) throw new RequestError("Send a JSON request.");
    const payload = await request.text();
    if (payload.length > 20_000) throw new RequestError("This request is too large.", 413);
    let data: Input;
    try {
      data = JSON.parse(payload);
      if (!data || Array.isArray(data) || typeof data !== "object") throw new Error();
    } catch {
      throw new RequestError("Enter valid request details.");
    }
    if (action === "invoice-view") {
      const id = line(data.id);
      const token = line(data.access);
      const unavailable = () => new RequestError("This invoice link is invalid or has expired. Open your original application or contact support for a fresh link.", 404);
      if (!uuidFormat.test(id) || !validInvoiceLink(id, token)) throw unavailable();
      const [invoice] = await getDb().select().from(applications).where(eq(applications.id, id));
      if (!invoice?.invoice || invoice.amount == null) throw unavailable();
      return reply({ application: applicationView(invoice) });
    }
    if (action === "staff-signout") return reply({ signedOut: true }, 200, closeStaffSession(request));
    if (action === "staff-signin") {
      const email = line(data.email, 254).toLowerCase();
      const password = typeof data.password === "string" ? data.password : line(data.key, 256);
      const credential = staffCredential(email);
      const invalid = () => new RequestError("Incorrect staff email or password.", 401);
      if (!emailFormat.test(email) || !password || password.length > 256 || !credential) throw invalid();
      const db = getDb();
      if (!await staffRole(db, email)) throw invalid();
      if (!await reserveStaffAttempt(db, email)) {
        throw new RequestError("Too many sign-in attempts. Try again shortly.", 429);
      }
      const cookie = await openStaffSession(request, email, password, credential);
      if (!cookie) throw invalid();
      return reply({ signedIn: true }, 200, cookie);
    }
    return await post(request, action, getDb(), data);
  } catch (error) {
    return failure(error);
  }
}
