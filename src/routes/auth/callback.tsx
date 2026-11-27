import { createFileRoute, redirect } from '@tanstack/react-router'
import { safeRedirectPath } from '~/lib/auth'
import { getSupabaseBrowserClient } from '~/lib/supabase/client'

/**
 * Where email links and Google/Apple sign-in come back to. The Supabase browser client
 * exchanges the `?code=` for a session on its own; we wait for that, then move on.
 */
export const Route = createFileRoute('/auth/callback')({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { redirect?: string } =>
    typeof search.redirect === 'string' ? { redirect: search.redirect } : {},
  beforeLoad: async ({ search }) => {
    const { data } = await getSupabaseBrowserClient().auth.getSession()
    if (!data.session) {
      throw redirect({ to: '/login', search: { redirect: search.redirect } })
    }
    throw redirect({ href: safeRedirectPath(search.redirect) })
  },
  component: () => <p className="text-muted-foreground p-6 text-sm">Logging you in…</p>,
})
