import { env } from 'cloudflare:workers'
import type { Email } from './emails'

/**
 * Sends an email through Resend's API. Server-only (reads Worker secrets).
 * Returns false instead of throwing when Resend is not configured or refuses, so the
 * action that triggered the mail still succeeds; the admin page then shows the link.
 */
export async function sendEmail(to: string, email: Email): Promise<boolean> {
  const apiKey = env.RESEND_API_KEY
  if (!apiKey) return false
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: env.EMAIL_FROM ?? 'Issues <noreply@issuesmag.app>',
      to: [to],
      subject: email.subject,
      html: email.html,
      text: email.text,
    }),
  })
  if (!response.ok) {
    console.error('Resend refused an email', response.status, await response.text())
    return false
  }
  return true
}

/** Where new invite requests are announced. */
export function adminNotifyEmail(): string | undefined {
  return env.INVITE_NOTIFY_EMAIL
}
