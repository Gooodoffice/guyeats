import { readSecret } from "#partnership-runtime";

const dataCenters = {
  US: "zoho.com", EU: "zoho.eu", IN: "zoho.in", AU: "zoho.com.au",
  JP: "zoho.jp", CA: "zohocloud.ca", CN: "zoho.com.cn", AE: "zoho.ae", SA: "zoho.sa",
} as const;

export function zohoConfig() {
  const region = readSecret("ZOHO_DATA_CENTER")?.trim().toUpperCase() || "US";
  const domain = dataCenters[region as keyof typeof dataCenters];
  const clientId = readSecret("ZOHO_CLIENT_ID")?.trim();
  const clientSecret = readSecret("ZOHO_CLIENT_SECRET")?.trim();
  const refreshToken = readSecret("ZOHO_REFRESH_TOKEN")?.trim();
  const accountId = readSecret("ZOHO_MAIL_ACCOUNT_ID")?.trim();
  if (!Object.hasOwn(dataCenters, region) || !clientId || !clientSecret || !refreshToken || !accountId || !/^\d+$/.test(accountId)) return;
  return { domain, clientId, clientSecret, refreshToken, accountId };
}

type ZohoConfig = NonNullable<ReturnType<typeof zohoConfig>>;
let cachedToken: { credentials: string; value: string; expiresAt: number } | undefined;

async function accessToken(config: ZohoConfig) {
  if (cachedToken?.credentials === config.refreshToken && cachedToken.expiresAt > Date.now()) return cachedToken.value;
  const response = await fetch("https://accounts." + config.domain + "/oauth/v2/token", {
    method: "POST", signal: AbortSignal.timeout(5000), redirect: "error",
    body: new URLSearchParams({
      grant_type: "refresh_token", client_id: config.clientId,
      client_secret: config.clientSecret, refresh_token: config.refreshToken,
    }),
  });
  const data = await response.json() as { access_token?: string; expires_in?: number };
  if (!response.ok || !data.access_token) throw new Error("Zoho token refresh failed.");
  cachedToken = {
    credentials: config.refreshToken, value: data.access_token,
    expiresAt: Date.now() + Math.max(0, (data.expires_in ?? 3600) - 60) * 1000,
  };
  return data.access_token;
}

export async function sendZohoMail(config: ZohoConfig, recipient: string, subject: string, html: string) {
  const token = await accessToken(config);
  const response = await fetch("https://mail." + config.domain + "/api/accounts/" + config.accountId + "/messages", {
    method: "POST", signal: AbortSignal.timeout(5000), redirect: "error",
    headers: { Authorization: "Zoho-oauthtoken " + token, "Content-Type": "application/json" },
    body: JSON.stringify({
      fromAddress: "info@guyfieryeats.com", toAddress: recipient, subject,
      content: html, mailFormat: "html", encoding: "UTF-8",
    }),
  });
  if (response.status === 401) cachedToken = undefined;
  const result = await response.json() as { status?: { code?: number } };
  if (!response.ok || result.status?.code !== 200) throw new Error("Zoho did not accept the email.");
}
