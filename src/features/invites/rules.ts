/**
 * Pure rules for invite requests and invite links, shared by the browser and the server.
 * The database checks the same limits (see 20261130120000_invite_only_signup.sql).
 */
export interface InviteRequestInput {
  name: string
  email: string
  message?: string
}

export const INVITE_REQUEST_LIMITS = { name: 60, email: 254, message: 500 } as const

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Validates the landing page form (server functions get untrusted input). */
export function parseInviteRequest(input: unknown): InviteRequestInput {
  if (typeof input !== 'object' || input === null) throw new Error('Invalid request.')
  const field = (key: string) => {
    const value: unknown = Reflect.get(input, key)
    return typeof value === 'string' ? value.trim() : ''
  }
  const name = field('name')
  const email = field('email').toLowerCase()
  const message = field('message')
  if (name === '' || name.length > INVITE_REQUEST_LIMITS.name) {
    throw new Error(`Please enter your name (up to ${INVITE_REQUEST_LIMITS.name} characters).`)
  }
  if (email.length > INVITE_REQUEST_LIMITS.email || !EMAIL_PATTERN.test(email)) {
    throw new Error('Please enter a valid email address.')
  }
  if (message.length > INVITE_REQUEST_LIMITS.message) {
    throw new Error(`Please keep the message under ${INVITE_REQUEST_LIMITS.message} characters.`)
  }
  return message === '' ? { name, email } : { name, email, message }
}

export function inviteLink(origin: string, code: string): string {
  return `${origin}/invite/${encodeURIComponent(code)}`
}

/**
 * A magazine invite (`/join/<code>`) from an admin also lets a new person sign up. When the
 * login page was opened on the way to such a link, this returns its code.
 */
export function joinCodeFromRedirect(redirect: string): string | undefined {
  const match = /^\/join\/([A-Za-z0-9_-]+)\/?(?:[?#].*)?$/.exec(redirect)
  return match?.[1]
}

/** Labels for the admin's invite list. */
export function inviteStatus(
  invite: {
    revoked_at: string | null
    expires_at: string | null
    max_uses: number | null
    use_count: number
  },
  now: Date = new Date(),
): 'active' | 'revoked' | 'expired' | 'used' {
  if (invite.revoked_at) return 'revoked'
  if (invite.expires_at && new Date(invite.expires_at) <= now) return 'expired'
  if (invite.max_uses !== null && invite.use_count >= invite.max_uses) return 'used'
  return 'active'
}
