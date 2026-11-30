/**
 * Worker secrets (not in wrangler.jsonc, so `wrangler types` doesn't know them).
 * Set them via Infisical's Cloudflare sync (prod) or `.dev.vars` locally. All optional:
 * without them the invite flow works, it just sends no emails.
 */
declare namespace Cloudflare {
  interface Env {
    /** Resend API key with "Sending access" for issuesmag.app. */
    RESEND_API_KEY?: string
    /** Who gets an email for each new invite request (the admin). */
    INVITE_NOTIFY_EMAIL?: string
    /** Sender, defaults to "Issues <noreply@issuesmag.app>". */
    EMAIL_FROM?: string
  }
}
