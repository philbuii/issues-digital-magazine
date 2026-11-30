import { Link, createFileRoute } from '@tanstack/react-router'
import { RequestInviteForm } from '~/features/invites/components/request-invite-form'
import { LegalLinks } from '~/features/legal/legal-links'

/** Ask for an invite. Linked from the start page and the login page. */
export const Route = createFileRoute('/request-invite')({
  head: () => ({ meta: [{ title: 'Request an invite · Issues' }] }),
  component: RequestInvitePage,
})

function RequestInvitePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-6 py-16">
      <div className="flex flex-col gap-1">
        <Link to="/" className="font-serif text-4xl tracking-tight">
          Issues
        </Link>
        <p className="text-muted-foreground text-sm">
          Issues is invite-only for now. Got a link from a friend? Just open it. Otherwise, leave
          your name and email and we’ll get back to you.
        </p>
      </div>
      <RequestInviteForm />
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
