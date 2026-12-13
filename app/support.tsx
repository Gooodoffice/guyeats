"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, MessageCircle, Paperclip, Send, X } from "lucide-react";
import { chatMediaAccept, chatMediaLimit, chatMediaSizeError, chatMediaType, chatMediaTypeError } from "../lib/chat-media";
import { agents, money, planFor, plans, type Role } from "../lib/partnerships";
import { api, errorText, type Application, type Conversation, type Message, type Overview } from "./client";

const times = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const dates = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const invoiceSetup = "Set ACH_DETAILS in the server environment to enable invoice issuance.";

function MessageAttachment({ id, attachment }: { id: string; attachment: NonNullable<Message["attachment"]> }) {
  const src = "/api/attachment?id=" + encodeURIComponent(id);
  return <div className="message-attachment">
    {attachment.type.startsWith("image/") && <img src={src} alt={attachment.name} loading="lazy" />}
    {attachment.type.startsWith("video/") && <video src={src} controls playsInline preload="none" aria-label={attachment.name} />}
    {attachment.type.startsWith("audio/") && <audio src={src} controls preload="none" aria-label={attachment.name} />}
    <a href={src} download={attachment.name}><Paperclip size={14} aria-hidden="true" />{attachment.name}</a>
  </div>;
}

function Messages({ chat, staff = false }: { chat: Conversation; staff?: boolean }) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => { if (list.current) list.current.scrollTop = list.current.scrollHeight; }, [chat.messages.length]);
  return <div className="message-list" role="log" aria-label="Conversation messages" ref={list}>
    {!chat.messages.length && <p className="chat-empty">{staff ? "No messages yet." : "Your chat is open. Send a message"}</p>}
    {chat.messages.map((entry) => {
      const outgoing = staff ? entry.speaker !== "Visitor" && entry.speaker !== "System" : entry.speaker === "Visitor";
      return <article className={"message " + (outgoing ? "outgoing" : "")} key={entry.id}>
        <span>{entry.speaker === "Visitor" && !staff ? "You" : entry.speaker} · {times.format(entry.createdAt)}</span>
        {entry.body && <p>{entry.body}</p>}
        {entry.attachment && <MessageAttachment id={entry.id} attachment={entry.attachment} />}
      </article>;
    })}
  </div>;
}

function MessageForm({ send, staff, pending }: {
  send: (message: string, attachment?: File) => Promise<boolean>; staff?: boolean; pending: boolean;
}) {
  const [entry, setEntry] = useState("");
  const [attachment, setAttachment] = useState<File>();
  const [fileError, setFileError] = useState("");
  const picker = useRef<HTMLInputElement>(null);

  function selectAttachment(file?: File) {
    setFileError("");
    if (!file) return;
    if (!file.size) { setFileError("The attachment is empty."); return; }
    if (file.size > chatMediaLimit) { setFileError(chatMediaSizeError); return; }
    if (!chatMediaType(file)) { setFileError(chatMediaTypeError); return; }
    setAttachment(file);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if ((entry.trim() || attachment) && await send(entry, attachment)) {
      setEntry("");
      setAttachment(undefined);
      setFileError("");
    }
  }
  return <form className="message-form" onSubmit={submit}>
    <input ref={picker} type="file" accept={chatMediaAccept} hidden onChange={(event) => {
      selectAttachment(event.currentTarget.files?.[0]);
      event.currentTarget.value = "";
    }} />
    {attachment && <div className="selected-attachment"><Paperclip size={15} aria-hidden="true" />
      <span>{attachment.name}</span>
      <button type="button" className="icon-button" aria-label="Remove attachment" disabled={pending} onClick={() => {
        setAttachment(undefined);
        setFileError("");
      }}><X size={16} /></button>
    </div>}
    {fileError && <p className="form-error" role="alert">{fileError}</p>}
    <div className="message-composer">
      <button className="icon-button" type="button" aria-label="Attach a file" title="Attach a file up to 4 MB" disabled={pending}
        onClick={() => picker.current?.click()}><Paperclip size={20} /></button>
      <label className="sr-only" htmlFor="chat-message">{staff ? "Reply" : "Message"}</label>
      <textarea id="chat-message" rows={2} placeholder={staff ? "Write a reply…" : "Write a message…"} maxLength={3000}
        value={entry} onChange={(event) => setEntry(event.target.value)} disabled={pending} />
      <button className="button button-dark" aria-label="Send message" disabled={pending || (!entry.trim() && !attachment)}><Send size={18} /></button>
    </div>
  </form>;
}

function sendChatMessage(action: "message" | "staff-reply", id: string, message: string, attachment?: File) {
  if (!attachment) return api<{ chat: Conversation }>(action, { id, message });
  const form = new FormData();
  form.set("id", id);
  form.set("message", message);
  form.set("attachment", attachment);
  return api<{ chat: Conversation }>(action, form);
}

export function Support({ ready, initial, applicationId, autoOpen = false, onClose }: {
  ready: Promise<Overview> | null; initial?: Conversation; applicationId?: string; autoOpen?: boolean; onClose?: () => void;
}) {
  const [chat, setChat] = useState<Conversation | null>(initial ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const chatId = chat?.id;
  const linkedApplication = chat?.applicationId ?? applicationId;
  async function open() {
    setBusy(true);
    setError("");
    try {
      await ready;
      const result = await api<{ chat: Conversation }>("open-chat", { applicationId: linkedApplication });
      setChat(result.chat);
    } catch (problem) {
      setError(errorText(problem));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!ready || initial) return;
    if (autoOpen) { void open(); return; }
    let current = true;
    ready.then(() => api<{ chat: Conversation | null }>("chat")).then(({ chat: saved }) => {
      if (current) setChat(saved);
    }).catch((problem) => { if (current) setError(errorText(problem)); });
    return () => { current = false; };
  }, [ready, initial, autoOpen, applicationId]);

  useEffect(() => {
    if (!chatId || chat?.closedAt) return;
    let active = true;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      api<{ chat: Conversation | null }>("chat?id=" + encodeURIComponent(chatId)).then(({ chat: saved }) => {
        if (active && saved) setChat(saved);
      }).catch(() => {});
    }, 3000);
    return () => { active = false; window.clearInterval(timer); };
  }, [chatId, chat?.closedAt]);

  async function send(message: string, attachment?: File) {
    if (!chat) return false;
    setBusy(true);
    setError("");
    try {
      const response = await sendChatMessage("message", chat.id, message, attachment);
      setChat(response.chat);
      return true;
    } catch (problem) {
      setError(errorText(problem));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function end() {
    if (!chat) return;
    setBusy(true);
    setError("");
    try {
      await api("close-chat", { id: chat.id });
      setChat({ ...chat, closedAt: Date.now() });
    } catch (problem) {
      setError(errorText(problem));
    } finally {
      setBusy(false);
    }
  }

  return <section className="chat-panel" aria-label="Partnership support chat">
    <div className="chat-header"><span className="chat-icon"><MessageCircle size={21} /></span>
      <div><h2>support</h2><p>{chat ? `${chat.agent} · ${chat.applicationReference ? "Application " + chat.applicationReference : chat.reference}` : "Connect with the team"}</p>
      </div>
      {onClose && <button className="icon-button chat-close" type="button" aria-label="Minimize support chat" onClick={onClose}><X size={21} /></button>}</div>
    {chat ? <>
      {linkedApplication && <a className="text-button chat-payment-link" href={"/apply?application=" + encodeURIComponent(linkedApplication) + "&view=payment"}>Back to payment</a>}
      <Messages chat={chat} />
      {chat.closedAt ? <div className="chat-start"><p>This conversation has ended.</p><button type="button" className="button button-dark" onClick={open} disabled={busy}>Start a new chat</button></div>
        : <><MessageForm key={chat.id} send={send} pending={busy} /><button className="text-button end-chat" type="button" onClick={end} disabled={busy}>End conversation</button></>}
    </> : <div className="chat-start"><p>{busy ? "Finding your conversation…" : "Ask about an engagement or follow up on your application."}</p>
      <button className="button button-dark" type="button" disabled={busy || !ready} onClick={open}>Start support chat</button></div>}
    {error && <p className="form-error chat-error" role="alert">{error}</p>}
  </section>;
}

type StaffApplication = Omit<Application, "payment"> & { details: Record<string, string>; createdAt: number };
type Inbox = {
  role: Role | null; settings: { tourAt: string; amounts: Record<string, number>; staffEmails?: Record<string, string> } | null; paymentConfigured: boolean;
  chats: { id: string; agent: string; reference: string; applicationReference?: string; closedAt: number | null; updatedAt: number; applicationId: string | null }[];
  briefs: StaffApplication[]; subscribers: { email: string; createdAt: number }[];
};

function label(key: string) {
  return ({ name: "Contact", goals: "Goals", website: "Website", budget: "Budget range" } as Record<string, string>)[key]
    ?? key.charAt(0).toUpperCase() + key.slice(1);
}

function BriefDetails({ details }: { details: Record<string, string> }) {
  return <dl className="brief-fields">{Object.entries(details).filter(([, value]) => value).map(([key, value]) =>
    <div key={key}><dt>{label(key)}</dt><dd>{value}</dd></div>)}</dl>;
}

function localDate(iso: string) {
  if (!iso) return "";
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function Staff() {
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [tab, setTab] = useState("Chats");
  const [assigned, setAssigned] = useState("All");
  const [selected, setSelected] = useState("");
  const [chat, setChat] = useState<Conversation | null>(null);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const role = inbox?.role;
  async function reload() {
    const result = await api<Inbox>("staff");
    if (!result.role) {
      setInbox(null);
      window.location.replace("/admin");
      return;
    }
    setInbox(result);
  }
  useEffect(() => {
    reload().catch((problem) => setError(errorText(problem)));
  }, []);
  useEffect(() => {
    if (!role) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) reload().catch(() => {});
    }, 8500);
    return () => window.clearInterval(timer);
  }, [role]);
  useEffect(() => {
    if (!role || !selected) { setChat(null); return; }
    let active = true;
    setChat(null);
    function load() {
      api<Conversation>("staff-chat?id=" + encodeURIComponent(selected)).then((data) => {
        if (active) setChat(data);
      }).catch((problem) => { if (active) setError(errorText(problem)); });
    }
    load();
    const timer = window.setInterval(() => { if (!document.hidden) load(); }, 3300);
    return () => { active = false; window.clearInterval(timer); };
  }, [role, selected]);

  async function send(message: string, attachment?: File) {
    setPending(true);
    setError("");
    try {
      const { chat: updated } = await sendChatMessage("staff-reply", selected, message, attachment);
      setChat((current) => current?.id === updated.id ? { ...current, ...updated } : current);
      await reload();
      return true;
    } catch (problem) {
      setError(errorText(problem));
      return false;
    } finally {
      setPending(false);
    }
  }

  async function update(action: string, values: Record<string, unknown>, success: string) {
    setPending(true);
    setNotice("");
    setError("");
    try {
      await api(action, values);
      await reload();
      setNotice(success);
    } catch (problem) {
      setError(errorText(problem));
    } finally {
      setPending(false);
    }
  }

  function issueInvoice(event: FormEvent<HTMLFormElement>, brief: StaffApplication) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get("amount") ?? "").trim().replace(/^\$\s*/, "");
    const validFormat = /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(value);
    const amount = Math.round(Number(value.replaceAll(",", "")) * 100);
    if (!validFormat || amount < 100 || amount > 100_000_000) {
      setNotice("");
      setError("Enter an invoice amount from $1 to $1,000,000.");
      return;
    }
    void update("invoice", { id: brief.id, amount }, brief.invoice ? "Invoice reissued." : "Invoice issued.");
  }

  function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const date = String(values.get("tourAt") ?? "");
    const amounts = Object.fromEntries(plans.map((plan) => [plan.id, Math.round(Number(values.get(plan.id)) * 100)]));
    const staffEmails = Object.fromEntries(agents.map((agent) => [agent, values.get(agent)]));
    void update("settings", { tourAt: date ? new Date(date).toISOString() : "", amounts, staffEmails }, "Settings saved.");
  }

  async function signOut() {
    await api("staff-signout", {});
    window.location.replace("/admin");
  }

  return <section className="section standalone staff-page">
    <div className="section-heading"><p className="overline"><span className="overline-line" /> Staff portal</p>
      <h1>Partnership <em>desk.</em></h1></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {notice && <p className="success-text" role="status"><Check size={17} />{notice}</p>}
    {!inbox && !error && <p role="status">Loading staff desk…</p>}
    {inbox && role && <>
      <div className="staff-toolbar"><span>Signed in as <strong>{role}</strong></span>
        <button className="text-button" type="button" onClick={() => signOut().catch((problem) => setError(errorText(problem)))}>Sign out</button></div>
      <nav className="staff-tabs" aria-label="Staff workspace">
        {(role === "Administrator" ? ["Chats", "Applications", "Waitlist", "Settings"] : ["Chats", "Applications"]).map((item) =>
          <button type="button" className={tab === item ? "active" : ""} key={item} aria-current={tab === item ? "page" : undefined}
            onClick={() => { setTab(item); setNotice(""); }}>{item}</button>)}
      </nav>
      {tab === "Chats" && <div className="staff-chat-layout">
        <aside className="inbox-list">
          {role === "Administrator" && <label>Assigned to<select value={assigned} onChange={(event) => {
            setAssigned(event.target.value);
            setSelected("");
          }}>{["All", ...agents].map((agent) => <option key={agent}>{agent}</option>)}</select></label>}
          {inbox.chats.filter((item) => assigned === "All" || item.agent === assigned).map((item) =>
            <button className={selected === item.id ? "inbox-item active" : "inbox-item"} key={item.id} type="button"
              onClick={() => setSelected(item.id)}><strong>{item.applicationReference ?? item.reference}</strong><span>{item.agent} · {item.closedAt ? "Closed" : "Open"}</span></button>)}
          {!inbox.chats.some((item) => assigned === "All" || item.agent === assigned) && <p>No conversations in this queue.</p>}
        </aside>
        {chat ? <div className="chat-panel staff-chat"><div className="chat-header"><span className="chat-icon"><MessageCircle size={21} /></span>
          <div><h2>{chat.applicationReference ?? chat.reference}</h2><p>Assigned to {chat.agent}</p></div></div>
          {chat.application && <details className="chat-brief"><summary>Application details</summary>
            <BriefDetails details={chat.application.details} /></details>}
          <Messages chat={chat} staff />
          {chat.closedAt ? <p className="chat-error">This conversation is closed.</p> : <MessageForm key={chat.id} send={send} staff pending={pending} />}
        </div> : <p className="staff-empty">{selected ? "Loading conversation…" : "Select a conversation to see its messages."}</p>}
      </div>}
      {tab === "Applications" && <div className="staff-items">
        {!inbox.paymentConfigured && inbox.briefs.length > 0 && <p>{invoiceSetup}</p>}
        {inbox.briefs.map((brief) => <details key={brief.id} className="staff-item"><summary>
          <span><strong>{brief.details.organization}</strong><br />{brief.reference} · {planFor(brief.plan)?.title}</span>
          <span className="status-pill">{brief.status}</span></summary>
          <BriefDetails details={brief.details} />
          {brief.invoice && brief.amount != null && <p>Invoice amount {money(brief.amount)}</p>}
          {brief.transferInvoiceAmount != null && brief.transferInvoiceAmount !== brief.amount &&
            <p>Invoice amount when transfer was reported {money(brief.transferInvoiceAmount)}</p>}
          {(brief.invoice || role === "Administrator") && <form key={brief.invoiceIssuedAt ?? "initial"} className="staff-inline-form" onSubmit={(event) => issueInvoice(event, brief)}>
            <label>Invoice amount in USD<input name="amount" inputMode="decimal" placeholder="8,750.00"
              defaultValue={brief.amount == null ? "" : (brief.amount / 100).toFixed(2)} required /></label>
            <button className="button button-dark" disabled={pending || !inbox.paymentConfigured}>{brief.invoice ? "Reissue invoice" : "Issue invoice"}</button></form>}
          {role === "Administrator" && brief.status === "reported" && <button type="button" className="button button-outline staff-verify" disabled={pending}
            onClick={() => void update("verify", { id: brief.id }, "Transfer marked verified.")}>Mark transfer verified</button>}
        </details>)}
        {!inbox.briefs.length && <p>No applications received.</p>}
      </div>}
      {tab === "Waitlist" && <div className="staff-items">
        {inbox.subscribers.map((subscriber) => <div className="staff-item subscriber" key={subscriber.email}><strong>{subscriber.email}</strong>
          <span>{dates.format(subscriber.createdAt)}</span></div>)}
        {!inbox.subscribers.length && <p>No waitlist subscriptions.</p>}
      </div>}
      {tab === "Settings" && inbox.settings && <form className="form-panel" onSubmit={saveSettings}>
        <h2>Tour & invoices</h2><p>{inbox.paymentConfigured ? "ACH configuration is available." : invoiceSetup}</p>
        <div className="field-grid">
          <label className="field-wide">Next tour start (local time)<input type="datetime-local" name="tourAt" defaultValue={localDate(inbox.settings.tourAt)} /></label>
          {plans.map((plan) => <label key={plan.id}>{plan.title} (USD)<input type="number" name={plan.id} min="1" step=".01"
            defaultValue={inbox.settings?.amounts[plan.id] ? inbox.settings.amounts[plan.id] / 100 : ""} /></label>)}
        </div>
        <p>Leave an amount blank to review and price that engagement individually.</p>
        <h2>Support profiles</h2><p>Assign each profile to its staff sign-in email.</p>
        <div className="field-grid">
          {agents.map((agent) => <label key={agent}>{agent}<input type="email" name={agent}
            defaultValue={inbox.settings?.staffEmails?.[agent] ?? ""} placeholder="staff@example.com" /></label>)}
        </div>
        <button className="button button-dark" disabled={pending}>Save settings</button>
      </form>}
    </>}
  </section>;
}
