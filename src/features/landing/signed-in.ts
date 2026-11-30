import { createServerFn } from '@tanstack/react-start'
import { getCurrentUser } from '~/lib/auth'
import { getSupabaseServerClient } from '~/lib/supabase/server'

/**
 * Whether the visitor has a session cookie. Used only to send signed-in members past the
 * landing page into the app, so reading the cookie (without asking Supabase to verify
 * it) is enough: every private page and server function checks the user again.
 */
const hasSessionCookie = createServerFn({ method: 'GET' }).handler(async () => {
  try {
    const { data } = await getSupabaseServerClient().auth.getSession()
    return data.session !== null
  } catch {
    // No Supabase configured (e.g. the smoke test in CI): treat as signed out.
    return false
  }
})

export async function isSignedIn(): Promise<boolean> {
  if (typeof window === 'undefined') return hasSessionCookie()
  try {
    return (await getCurrentUser()) !== null
  } catch {
    return false
  }
}
