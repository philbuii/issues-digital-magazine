import type { EmailOtpType } from '@supabase/supabase-js'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { pathFromEmailRedirect } from '~/lib/auth'
import { getSupabaseBrowserClient } from '~/lib/supabase/client'

const EMAIL_LINK_TYPES = [
  'signup',
  'magiclink',
  'invite',
  'email',
  'email_change',
  'recovery',
] as const

function isEmailLinkType(value: unknown): value is EmailOtpType {
  return typeof value === 'string' && (EMAIL_LINK_TYPES as readonly string[]).includes(value)
}

/**
 * Where the links in our auth emails point (see supabase/templates). Keeping the link on
 * issuesmag.app instead of the Supabase project URL means the link domain matches the
 * sender domain, which spam filters like. We verify the token here and move on.
 */
export const Route = createFileRoute('/auth/confirm')({
  ssr: false,
  validateSearch: (
    search: Record<string, unknown>,
  ): { token_hash?: string; type?: string; next?: string } => ({
    ...(typeof search.token_hash === 'string' ? { token_hash: search.token_hash } : {}),
    ...(typeof search.type === 'string' ? { type: search.type } : {}),
    ...(typeof search.next === 'string' ? { next: search.next } : {}),
  }),
  beforeLoad: async ({ search }) => {
    const target = pathFromEmailRedirect(search.next, window.location.origin)
    const { token_hash, type } = search
    if (token_hash && isEmailLinkType(type)) {
      const { error } = await getSupabaseBrowserClient().auth.verifyOtp({ token_hash, type })
      if (!error) throw redirect({ href: target })
    }
    throw redirect({
      to: '/login',
      search: { redirect: target, expired: type === 'recovery' ? 'reset' : 'link' },
    })
  },
  component: () => <p className="text-muted-foreground p-6 text-sm">Logging you in…</p>,
})
