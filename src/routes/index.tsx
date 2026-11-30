import { Link, createFileRoute } from '@tanstack/react-router'
import { Button } from '~/components/ui/button'
import { RequestInviteForm } from '~/features/invites/components/request-invite-form'
import { LegalLinks } from '~/features/legal/legal-links'

/**
 * Public start page. Deliberately plain: the look is Philip's to design. The parts are
 * independent blocks (intro, actions, request form), so they can be restyled freely.
 */
export const Route = createFileRoute('/')({
  component: Home,
})

function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-10 px-6 py-16">
      <section className="flex flex-col gap-6">
        <h1 className="font-serif text-6xl tracking-tight">Issues</h1>
        <p className="text-muted-foreground text-lg">
          Make a magazine with your friends. Everyone designs their own double page, and each month
          the finished issue opens as a 3D magazine.
        </p>
        <div className="flex gap-3">
          <Button asChild>
            <Link to="/magazines">Open your magazines</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/login">Log in</Link>
          </Button>
        </div>
      </section>

      <section id="request-invite" className="flex scroll-mt-8 flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-semibold">Request an invite</h2>
          <p className="text-muted-foreground text-sm">
            Issues is invite-only for now. Got a link from a friend? Just open it. Otherwise, leave
            your name and email and we’ll get back to you.
          </p>
        </div>
        <RequestInviteForm />
      </section>

      <LegalLinks />
    </main>
  )
}
