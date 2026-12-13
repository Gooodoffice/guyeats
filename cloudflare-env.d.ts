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
  }
}
