import { Link, Outlet, createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '~/components/ui/button'
import { ThemeToggle } from '~/components/theme-toggle'
import { LegalLinks } from '~/features/legal/legal-links'
import { getCurrentUser } from '~/lib/auth'
import { getSupabaseBrowserClient } from '~/lib/supabase/client'

/**
 * Layout for everything behind sign-in. Rendered in the browser only (`ssr: false`):
 * the session lives in the Supabase browser client, and the editor and 3D viewer are
 * browser-only anyway. Data stays protected by row-level security either way.
 */
export const Route = createFileRoute('/_app')({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const user = await getCurrentUser()
    if (!user) {
      throw redirect({ to: '/login', search: { redirect: location.href } })
    }
    return { user }
  },
  component: AppLayout,
})

function AppLayout() {
  const { user } = Route.useRouteContext()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  async function signOut() {
    await getSupabaseBrowserClient().auth.signOut()
    queryClient.clear()
    await navigate({ to: '/' })
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex h-12 shrink-0 items-center justify-between border-b px-4 print:hidden">
        <nav className="flex items-center gap-5">
          <Link to="/magazines" className="font-serif text-xl tracking-tight">
            Issues
          </Link>
          <Link
            to="/magazines"
            activeOptions={{ exact: true }}
            className="text-muted-foreground hover:text-foreground data-[status=active]:text-foreground text-sm"
          >
            Magazines
          </Link>
          <Link
            to="/library"
            className="text-muted-foreground hover:text-foreground data-[status=active]:text-foreground text-sm"
          >
            Library
          </Link>
          <Link
            to="/invites"
            className="text-muted-foreground hover:text-foreground data-[status=active]:text-foreground text-sm"
          >
            Invite friends
          </Link>
        </nav>
        <div className="flex items-center gap-3 text-sm">
          <LegalLinks className="hidden sm:flex" />
          <Link
            to="/account"
            className="text-muted-foreground hover:text-foreground data-[status=active]:text-foreground"
          >
            {user.email ?? 'Account'}
          </Link>
          <ThemeToggle />
          <Button variant="ghost" size="sm" onClick={() => void signOut()}>
            Log out
          </Button>
        </div>
      </header>
      <Outlet />
    </div>
  )
}
