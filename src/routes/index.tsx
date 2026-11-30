import { Link, createFileRoute } from '@tanstack/react-router'
import { Button } from '~/components/ui/button'
import { DemoMagazine } from '~/features/demo/demo-magazine'
import { LegalLinks } from '~/features/legal/legal-links'

/** Public start page. Deliberately plain: the look is Philip's to design. */
export const Route = createFileRoute('/')({
  component: Home,
})

function Home() {
  return (
    <>
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 px-6">
        <h1 className="font-serif text-6xl tracking-tight">Issues</h1>
        <p className="text-muted-foreground text-lg">
          Make a magazine with your friends. Everyone designs their own double page, and each month
          the finished issue opens as a 3D magazine.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link to="/magazines">Open your magazines</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/login">Log in</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/request-invite">Request an invite</Link>
          </Button>
        </div>
        <LegalLinks className="mt-8" />
      </main>
      <DemoMagazine className="h-[80vh] min-h-96 w-full" />
    </>
  )
}
