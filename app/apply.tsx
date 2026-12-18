"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Building2, Check, Clipboard, Copy, MessageCircle, RefreshCw } from "lucide-react";
import { budgets, money, planFor, plans } from "../lib/partnerships";
import { api, errorText, type Application, type Conversation, type Overview } from "./client";

type SupportHandoff = { chat?: Conversation; applicationId?: string };
const invoiceDates = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export function CopyValue({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState("");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setMessage("");
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1400);
    } catch {
      setMessage("Select the value to copy it.");
    }
  }
  return <div className="bank-row"><dt>{label}</dt><dd>{value}<button type="button" className="icon-button"
    aria-label={copied ? label + " copied" : "Copy " + label.toLowerCase()} onClick={copy}>
    {copied ? <Check size={17} /> : <Copy size={17} />}</button>{message && <small role="status">{message}</small>}</dd></div>;
}

function Receipt({ application, busy, showPayment, onPaymentView, markTransferred, onSupport, onRefresh }: {
  application: Application; busy: boolean; showPayment: boolean; onPaymentView: (show: boolean) => void;
  markTransferred: () => void; onSupport: () => void; onRefresh: () => void;
}) {
  const viewHeading = useRef<HTMLHeadingElement>(null);
  const reported = application.status === "reported";
  const verified = application.status === "verified";
  const hasInvoice = Boolean(application.invoice) && application.amount != null;
  const paymentView = application.status === "invoiced" || (hasInvoice && showPayment);
  const refreshInvoice = <button className="button button-outline" type="button" onClick={onRefresh} disabled={busy}>
    <RefreshCw size={16} /> {busy ? "Checking…" : "Check invoice status"}</button>;

  function togglePayment() {
    onPaymentView(!showPayment);
    window.requestAnimationFrame(() => viewHeading.current?.focus());
  }

  return <section className="receipt" aria-labelledby="receipt-heading">
    <div className="receipt-heading"><span className="receipt-icon"><Check size={23} /></span>
      <div><h2 id="receipt-heading">Application received.</h2><p>Your brief is with us, we will review and get back shortly</p></div></div>
    <p className="reference"><Clipboard size={17} /> {application.reference}</p>
    {paymentView && application.payment && application.amount != null && application.invoice ? <>
      <div className="invoice-heading"><Building2 size={22} /><div><h3 ref={viewHeading} tabIndex={-1}>U.S. ACH bank transfer</h3>
        <p>{planFor(application.plan)?.title}</p>
        {application.invoiceIssuedAt != null && <p>Invoice issued {invoiceDates.format(application.invoiceIssuedAt)}</p>}</div></div>
      <dl className="bank-details">
        <CopyValue label={reported || verified ? "Invoice amount" : "Amount due"} value={money(application.amount)} />
        {application.transferInvoiceAmount != null && application.transferInvoiceAmount !== application.amount &&
          <CopyValue label="Invoice amount when transfer was reported" value={money(application.transferInvoiceAmount)} />}
        <CopyValue label="Bank name" value={application.payment.bank} />
        <CopyValue label="Account holder" value={application.payment.holder} />
        <CopyValue label="ACH routing number" value={application.payment.routing} />
        <CopyValue label="Account number" value={application.payment.account} />
        <CopyValue label="Account type" value={application.payment.kind} />
        <CopyValue label="Payment reference" value={application.reference} />
      </dl>
      {reported || verified ? <>
        <p>{verified ? "Your transfer has been verified." : "Your transfer has already been reported."}</p>
        <div className="actions"><button className="button button-outline" type="button" onClick={togglePayment}>Back to confirmation</button>
          {refreshInvoice}</div>
      </> : <>
        <p>Include the payment reference with your transfer so our support can match it to your application.</p>
        <div className="actions"><button className="button button-dark" type="button" disabled={busy} onClick={markTransferred}>I’ve transferred the money</button>
          {refreshInvoice}</div>
      </>}
    </> : <>
      <h3 ref={viewHeading} tabIndex={-1}>{paymentView ? "Payment instructions unavailable" : reported ? "Transfer reported"
        : verified ? "Transfer verified" : "Invoice pending"}</h3>
      <p>{paymentView ? "Check again or contact support with your application reference."
        : reported ? "A member of the team will match your transfer to your application. Continue in support and share your operational details."
        : verified ? "Your transfer has been verified. Continue in support to coordinate next steps."
        : "Your amount due and bank transfer instructions will appear here when an invoice is ready."}</p>
      <div className="actions">
        <button className="button button-dark" type="button" onClick={onSupport}><MessageCircle size={17} /> Open support</button>
        {hasInvoice && (reported || verified) && <button className="button button-outline" type="button" onClick={togglePayment}>
          {showPayment ? "Go to confirmation" : "Back to payment"}</button>}
        {refreshInvoice}
      </div>
    </>}
  </section>;
}

export function Apply({ ready, onSupport }: { ready: Promise<Overview> | null; onSupport: (options: SupportHandoff) => void }) {
  const [selected, setSelected] = useState<string>(plans[0].id);
  const [step, setStep] = useState(1);
  const [requestId, setRequestId] = useState("");
  const [application, setApplication] = useState<Application | null>(null);
  const [showPayment, setShowPayment] = useState(false);
  const [form, setForm] = useState<Record<string, FormDataEntryValue>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const plan = planFor(selected) ?? plans[0];
  const applicationId = application?.id;

  useEffect(() => {
    const parameters = new URLSearchParams(window.location.search);
    setShowPayment(parameters.get("view") === "payment");
    const requestedPlan = planFor(parameters.get("plan") ?? "");
    if (requestedPlan) setSelected(requestedPlan.id);
    setRequestId(crypto.randomUUID());
    if (!ready) return;
    const id = parameters.get("application");
    if (id) {
      setBusy(true);
      ready.then(() => api<{ application: Application }>("application?id=" + encodeURIComponent(id)))
        .then(({ application: record }) => { setApplication(record); setStep(3); })
        .catch((problem) => setError(errorText(problem))).finally(() => setBusy(false));
    }
  }, [ready]);

  useEffect(() => {
    if (!applicationId || busy) return;
    const endpoint = "application?id=" + encodeURIComponent(applicationId);
    let active = true;
    let loading = false;

    async function updateInvoice() {
      if (loading || document.hidden) return;
      loading = true;
      try {
        const { application: record } = await api<{ application: Application }>(endpoint);
        if (active) setApplication(record);
      } catch {
        // Keep the last invoice visible and retry on the next scheduled check.
      } finally {
        loading = false;
      }
    }

    const timer = window.setInterval(updateInvoice, 5000);
    document.addEventListener("visibilitychange", updateInvoice);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", updateInvoice);
    };
  }, [applicationId, busy]);

  function changePaymentView(show: boolean) {
    const url = new URL(window.location.href);
    if (show) url.searchParams.set("view", "payment");
    else url.searchParams.delete("view");
    window.history.replaceState(null, "", url);
    setShowPayment(show);
  }

  function changeStep(value: number) {
    setStep(value);
    window.requestAnimationFrame(() => heading.current?.focus());
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    setForm(values);
    setError("");
    setBusy(true);
    try {
      await ready;
      const { application: record } = await api<{ application: Application }>("apply", {
        ...values, id: requestId || crypto.randomUUID(), plan: plan.id,
      });
      setApplication(record);
      window.history.replaceState(null, "", "/apply?application=" + encodeURIComponent(record.id));
      changeStep(3);
    } catch (problem) {
      setError(errorText(problem));
    } finally {
      setBusy(false);
    }
  }

  async function refresh() {
    setBusy(true);
    setError("");
    try {
      await ready;
      const query = application ? "?id=" + encodeURIComponent(application.id) : "";
      const { application: record } = await api<{ application: Application | null }>("application" + query);
      if (!record) { setError("You currently have no application, click Apply now above to start a new application or contact support with your reference."); return; }
      setApplication(record);
      if (!application) {
        window.history.replaceState(null, "", "/apply?application=" + encodeURIComponent(record.id));
        changeStep(3);
      }
    } catch (problem) {
      setError(errorText(problem));
    } finally {
      setBusy(false);
    }
  }

  async function markTransferred() {
    if (!application) return;
    setBusy(true);
    setError("");
    try {
      const result = await api<{ application: Application; chat: Conversation }>("transfer", { id: application.id, invoiceAmount: application.amount });
      setApplication(result.application);
      changePaymentView(false);
      onSupport({ chat: result.chat, applicationId: result.application.id });
    } catch (problem) {
      setError(errorText(problem));
    } finally {
      setBusy(false);
    }
  }

  return <section className="section standalone apply-page">
    <div className="section-heading"><p className="overline"><span className="overline-line" /> Inquiry</p>
      <h1 ref={heading} tabIndex={-1}>{step === 3 ? <>Your application.</> : <>Tell us about <em>your business.</em></>}</h1></div>
    <ol className="progress-steps" aria-label="Application steps">
      {["Review engagement", "Share your brief", "Confirmation"].map((name, i) => <li key={name} aria-current={step === i + 1 ? "step" : undefined}>
        <span>{step > i + 1 ? <Check size={15} /> : i + 1}</span>{name}</li>)}
    </ol>
    {step === 1 && <div className="application-layout">
      <div className="form-panel">
        <label htmlFor="apply-plan">Select your engagement</label>
        <select id="apply-plan" value={selected} onChange={(event) => setSelected(event.target.value)}>
          {plans.map((option) => <option value={option.id} key={option.id}>{option.title}</option>)}
        </select>
        <h2>{plan.title}</h2><p>{plan.description}</p>
        <ul className="checklist">{plan.deliverables.map((item) => <li key={item}><Check size={17} /> {item}</li>)}</ul>
        <div className="actions"><button className="button button-dark" type="button" onClick={() => changeStep(2)}>Apply now</button>
          <button type="button" className="text-button" onClick={refresh} disabled={busy}>{busy ? "Checking…" : "Resume my application"}</button></div>
      </div>
      <aside className={"form-side " + plan.color}><h3>What happens next</h3>
        <p>Share your goals and timing. We receive your brief and give you a reference to use in your bookings.</p></aside>
    </div>}
    {step === 2 && <form className="form-panel apply-form" onSubmit={submit}>
      <button className="text-button" type="button" onClick={() => changeStep(1)}>Review engagement</button>
      <h2>Your brief</h2><p className="muted">{plan.title}</p>
      <div className="field-grid">
        {[
          ["organization", "Organization", "text", 140, "organization", true],
          ["name", "Contact name", "text", 120, "name", true],
          ["role", "Contact role", "text", 100, "organization-title", true],
          ["email", "Work email", "email", 254, "email", true],
          ["location", "City and region", "text", 140, "address-level2", true],
          ["website", "Website or social link (optional)", "text", 250, "url", false],
          ["timing", "Target timing", "text", 150, "off", true],
        ].map(([name, label, type, maxLength, autoComplete, required]) =>
          <label key={String(name)}>{label}<input name={String(name)} type={String(type)} required={Boolean(required)}
            maxLength={Number(maxLength)} autoComplete={String(autoComplete)} defaultValue={String(form[String(name)] ?? "")}
            onChange={(event) => setForm((old) => ({ ...old, [String(name)]: event.target.value }))} /></label>)}
        <label>Budget range<select name="budget" defaultValue={String(form.budget ?? "")} required
          onChange={(event) => setForm((old) => ({ ...old, budget: event.target.value }))}>
          <option value="" disabled>Select a range</option>{budgets.map((budget) => <option value={budget} key={budget}>{budget}</option>)}
        </select></label>
        <label className="field-wide">Goals and restaurant context<textarea name="goals" maxLength={1800} rows={4}
          placeholder="What would you like to achieve?" defaultValue={String(form.goals ?? "")} required
          onChange={(event) => setForm((old) => ({ ...old, goals: event.target.value }))} /></label>
      </div>
      <button className="button button-dark" disabled={busy}>{busy ? "Submitting…" : "Submit application"}</button>
    </form>}
    {step === 3 && application && <Receipt key={application.id} application={application} busy={busy} showPayment={showPayment}
      onPaymentView={changePaymentView} markTransferred={markTransferred}
      onRefresh={refresh} onSupport={() => onSupport({ applicationId: application.id })} />}
    {error && <p className="form-error" role="alert">{error}</p>}
  </section>;
}
