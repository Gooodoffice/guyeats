"use client";

import { useEffect, useState } from "react";
import { money, planFor } from "../../lib/partnerships";
import { CopyValue } from "../apply";
import { api, errorText, type Application } from "../client";

const issuedDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

export function Invoice() {
  const [invoice, setInvoice] = useState<Application | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const id = params.get("id");
    const access = params.get("access");
    if (!id || !access) {
      setError("Open the invoice link from your email.");
      return;
    }
    let active = true;
    api<{ application: Application }>("invoice-view", { id, access })
      .then(({ application }) => { if (active) setInvoice(application); })
      .catch((problem) => { if (active) setError(errorText(problem)); });
    return () => { active = false; };
  }, []);

  return <section className="section standalone">
    <div className="section-heading">
      <p className="overline"><span className="overline-line" /> Guy Fieri Eats</p>
      <h1>Invoice</h1>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {!error && !invoice && <p role="status">Loading invoice…</p>}
    {invoice && <div className="receipt">
      <h2>{planFor(invoice.plan)?.title ?? "Partnership application"}</h2>
      <p className="reference">{invoice.reference}</p>
      {invoice.invoiceIssuedAt != null && <p>Issued {issuedDate.format(invoice.invoiceIssuedAt)}</p>}
      {invoice.status === "reported" && <p>Your transfer has been reported.</p>}
      {invoice.status === "verified" && <p>Your transfer has been verified.</p>}
      <dl className="bank-details">
        {invoice.amount != null && <CopyValue label={invoice.status === "invoiced" ? "Amount due" : "Invoice amount"} value={money(invoice.amount)} />}
        {invoice.transferInvoiceAmount != null && invoice.transferInvoiceAmount !== invoice.amount &&
          <CopyValue label="Invoice amount when transfer was reported" value={money(invoice.transferInvoiceAmount)} />}
        {invoice.payment && <>
          <CopyValue label="Bank name" value={invoice.payment.bank} />
          <CopyValue label="Account holder" value={invoice.payment.holder} />
          <CopyValue label="ACH routing number" value={invoice.payment.routing} />
          <CopyValue label="Account number" value={invoice.payment.account} />
          <CopyValue label="Account type" value={invoice.payment.kind} />
          <CopyValue label="Payment reference" value={invoice.reference} />
        </>}
      </dl>
      {!invoice.payment && <p>Contact support for the payment instructions.</p>}
      <a className="text-button" href="mailto:info@guyfieryeats.com">Contact support</a>
    </div>}
  </section>;
}
