import { useQuery } from '@tanstack/react-query'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { Button } from '~/components/ui/button'
import { inviteValidQuery } from '~/features/invites/api'
import { SignUpForm } from '~/features/invites/components/sign-up-form'
import { LegalLinks } from '~/features/legal/legal-links'
import { useSession } from '~/lib/auth'

/** Where personal invite links point: create an account with the code. */
export const Route = createFileRoute('/invite/$code')({
  ssr: false,
  head: () => ({ meta: [{ title: 'You’re invited · Issues' }] }),
  component: InvitePage,
})

function InvitePage() {
  const { code } = Route.useParams()
  const navigate = useNavigate()
  const { session, loading } = useSession()
  const valid = useQuery(inviteValidQuery(code))

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 px-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-serif text-4xl tracking-tight">Issues</h1>
        <p className="text-muted-foreground text-sm">
          You’re invited to make magazines with your friends.
        </p>
      </div>

      {(loading || valid.isPending) && <p className="text-muted-foreground text-sm">Loading…</p>}
      {valid.error && <p className="text-destructive text-sm">{valid.error.message}</p>}

      {!loading && session && (
        <div className="flex flex-col gap-3">
          <p className="text-sm">You already have an account and are logged in.</p>
          <Button asChild>
            <Link to="/magazines">Open your magazines</Link>
          </Button>
        </div>
      )}

      {!loading && !session && valid.data === false && (
        <div className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">This invite link doesn’t work</h2>
          <p className="text-muted-foreground text-sm">
            It may have been used already, expired or been withdrawn. Ask the person who sent it for
            a new one, or{' '}
            <Link to="/" hash="request-invite" className="hover:text-foreground underline">
              request an invite
            </Link>
            .
          </p>
        </div>
      )}

      {!loading && !session && valid.data === true && (
        <SignUpForm
          inviteCode={code}
          redirectTo="/magazines"
          onSignedIn={() => navigate({ to: '/magazines' })}
        />
      )}

      <p className="text-muted-foreground text-sm">
        Already have an account?{' '}
        <Link to="/login" className="hover:text-foreground underline">
          Log in
        </Link>
      </p>
      <LegalLinks />
    </main>
  )
}
