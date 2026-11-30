import { Link, createFileRoute } from '@tanstack/react-router'
import { Button } from '~/components/ui/button'
import { DemoMagazine } from '~/features/demo/demo-magazine'
import { LegalLinks } from '~/features/legal/legal-links'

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
        <div className="flex gap-3">
          <Button asChild>
            <Link to="/magazines">Open your magazines</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/login">Log in or sign up</Link>
          </Button>
        </div>
        <LegalLinks className="mt-8" />
      </main>
      <div className="px-6 pb-16">
        <DemoMagazine className="mx-auto max-w-6xl" />
      </div>
    </>
  )
}
