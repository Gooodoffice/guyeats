declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    ACH_DETAILS?: string;
    STAFF_IDENTITIES?: string;
    STAFF_PASSWORDS?: string;
    STAFF_ACCESS_KEYS?: string;
    STAFF_SESSION_SECRET?: string;
    PREVIEW_STAFF_KEY?: string;
    ZOHO_CLIENT_ID?: string;
    ZOHO_CLIENT_SECRET?: string;
    ZOHO_REFRESH_TOKEN?: string;
    ZOHO_MAIL_ACCOUNT_ID?: string;
    ZOHO_DATA_CENTER?: string;
    CRON_SECRET?: string;
  }
}
