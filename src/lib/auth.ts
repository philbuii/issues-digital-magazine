import type { Session, User } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { getSupabaseBrowserClient } from '~/lib/supabase/client'

/**
 * Browser-side session helpers. Private pages render client-side only (`ssr: false`),
 * and every read and write still goes through row-level security, so these are for
 * routing and UI, not for protecting data.
 */
export async function getCurrentUser(): Promise<User | null> {
  const { data } = await getSupabaseBrowserClient().auth.getSession()
  return data.session?.user ?? null
}

export function useSession(): { session: Session | null; loading: boolean } {
  const [state, setState] = useState<{ session: Session | null; loading: boolean }>({
    session: null,
    loading: true,
  })
  useEffect(() => {
    const supabase = getSupabaseBrowserClient()
    let active = true
    void supabase.auth.getSession().then(({ data }) => {
      if (active) setState({ session: data.session, loading: false })
    })
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setState({ session, loading: false })
    })
    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [])
  return state
}

/** Only allow redirects to paths inside this app (no open redirects). */
export function safeRedirectPath(value: unknown): string {
  if (typeof value !== 'string') return '/magazines'
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) {
    return '/magazines'
  }
  return value
}

/**
 * Email templates pass Supabase's `{{ .RedirectTo }}` along as `next`. That is a full URL,
 * usually our own `/auth/callback?redirect=/somewhere`. Turn it into a safe in-app path.
 */
export function pathFromEmailRedirect(next: unknown, origin: string): string {
  if (typeof next !== 'string' || next === '') return safeRedirectPath(undefined)
  let url: URL
  try {
    url = new URL(next, origin)
  } catch {
    return safeRedirectPath(undefined)
  }
  if (url.origin !== origin) return safeRedirectPath(undefined)
  if (url.pathname === '/auth/callback' || url.pathname === '/') {
    return safeRedirectPath(url.searchParams.get('redirect') ?? undefined)
  }
  return safeRedirectPath(url.pathname + url.search)
}
