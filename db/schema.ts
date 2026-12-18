import { sql } from "drizzle-orm";
import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const waitlist = sqliteTable("waitlist", {
  emailHash: text("email_hash").primaryKey(),
  email: text("email").notNull(),
  createdAt: integer("created_at").notNull(),
}, (table) => [index("waitlist_created").on(table.createdAt)]);

type EmailPayload = { recipient: string; kind: "waitlist" }
  | { recipient: string; kind: "invoice" | "reissue"; applicationId: string; reference: string };

export const emailOutbox = sqliteTable("email_outbox", {
  id: text("id").primaryKey(),
  payload: text("payload", { mode: "json" }).$type<EmailPayload>().notNull(),
  attempts: integer("attempts").notNull().default(0),
  nextAttemptAt: integer("next_attempt_at").notNull(),
  sentAt: integer("sent_at"),
}, (table) => [index("email_outbox_pending").on(table.nextAttemptAt).where(sql`${table.sentAt} is null`)]);

export const applications = sqliteTable("applications", {
  id: text("id").primaryKey(),
  visitor: text("visitor").notNull(),
  reference: text("reference").notNull().unique(),
  plan: text("plan").notNull(),
  details: text("details", { mode: "json" }).$type<Record<string, string>>().notNull(),
  status: text("status", { enum: ["submitted", "invoiced", "reported", "verified"] }).notNull(),
  amount: integer("amount"),
  invoice: text("invoice").unique(),
  invoiceIssuedAt: integer("invoice_issued_at"),
  transferInvoiceAmount: integer("transfer_invoice_amount"),
  createdAt: integer("created_at").notNull(),
}, (table) => [index("applications_visitor").on(table.visitor, table.createdAt)]);

export const chats = sqliteTable("chats", {
  id: text("id").primaryKey(),
  visitor: text("visitor").notNull(),
  reference: text("reference").notNull().unique(),
  agent: text("agent").notNull(),
  applicationId: text("application_id").references(() => applications.id),
  closedAt: integer("closed_at"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, (table) => [
  index("chats_visitor").on(table.visitor, table.updatedAt),
  index("chats_agent").on(table.agent, table.updatedAt),
  uniqueIndex("chats_active_general").on(table.visitor).where(sql`${table.closedAt} is null and ${table.applicationId} is null`),
  uniqueIndex("chats_active_application").on(table.visitor, table.applicationId)
    .where(sql`${table.closedAt} is null and ${table.applicationId} is not null`),
]);

export const messages = sqliteTable("messages", {
  id: text("id").primaryKey(),
  chatId: text("chat_id").notNull().references(() => chats.id),
  speaker: text("speaker").notNull(),
  body: text("body").notNull(),
  attachmentName: text("attachment_name"),
  attachmentType: text("attachment_type"),
  createdAt: integer("created_at").notNull(),
}, (table) => [index("messages_chat").on(table.chatId, table.createdAt)]);

export const messageAttachmentChunks = sqliteTable("message_attachment_chunks", {
  messageId: text("message_id").notNull().references(() => messages.id, { onDelete: "cascade" }),
  position: integer("position").notNull(),
  data: text("data").notNull(),
}, (table) => [primaryKey({ columns: [table.messageId, table.position] })]);
