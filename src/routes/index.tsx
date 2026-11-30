import { createFileRoute } from '@tanstack/react-router'
import { DemoMagazine } from '~/features/landing/demo-magazine'
import { LandingHeader } from '~/features/landing/landing-header'
import { LegalLinks } from '~/features/legal/legal-links'

/** Public start page. Deliberately plain: the look is Philip's to design. */
export const Route = createFileRoute('/')({
  component: Home,
})

function Home() {
  return (
    <>
      <LandingHeader />
      <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-2xl flex-col justify-center gap-6 px-6">
        <h1 className="font-serif text-6xl tracking-tight">Issues</h1>
        <p className="text-muted-foreground text-lg">
          Make a magazine with your friends. Everyone designs their own double page, and each month
          the finished issue opens as a 3D magazine.
        </p>
        <LegalLinks className="mt-8" />
      </main>
      <DemoMagazine className="h-[80vh] min-h-96 w-full" />
    </>
  )
}
