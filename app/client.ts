export type Overview = { tourAt: string };
export type Payment = { bank: string; holder: string; routing: string; account: string; kind: string };
export type Application = {
  id: string; reference: string; plan: string; status: "submitted" | "invoiced" | "reported" | "verified";
  amount: number | null; invoice: string | null; payment?: Payment;
  invoiceIssuedAt: number | null; transferInvoiceAmount: number | null;
};
export type Message = { id: string; speaker: string; body: string; createdAt: number; attachment?: { name: string; type: string } };
export type Conversation = {
  id: string; reference: string; agent: string; applicationId: string | null; closedAt: number | null;
  applicationReference?: string;
  messages: Message[];
  application?: { reference: string; status: string; details: Record<string, string> };
};

export async function api<T>(action: string, data?: Record<string, unknown> | FormData): Promise<T> {
  const response = await fetch("/api/" + action, data ? {
    method: "POST",
    ...(data instanceof FormData ? { body: data } : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }),
  } : { cache: "no-store" });
  const payload = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(payload.error ?? "We couldn’t complete that request.");
  return payload;
}

export function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Try again.";
}
