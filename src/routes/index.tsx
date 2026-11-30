import { createFileRoute, redirect } from '@tanstack/react-router'
import { DemoMagazine } from '~/features/landing/demo-magazine'
import { LandingHeader } from '~/features/landing/landing-header'
import { isSignedIn } from '~/features/landing/signed-in'
import { LegalLinks } from '~/features/legal/legal-links'

/**
 * Public start page for visitors. Signed-in members skip it and land in the app.
 * Deliberately plain: the look is Philip's to design.
 */
export const Route = createFileRoute('/')({
  beforeLoad: async () => {
    if (await isSignedIn()) throw redirect({ to: '/magazines' })
  },
  component: Home,
})

function Home() {
  return (
    <div className="flex min-h-screen flex-col">
      <LandingHeader />
      {/* The magazine comes first; the intro sits beside it (below it on phones). */}
      <main className="flex flex-1 flex-col md:min-h-[calc(100svh-4rem)] md:flex-row md:items-center">
        <DemoMagazine className="h-[70svh] min-h-80 w-full md:h-[calc(100svh-4rem)] md:flex-1" />
        <section className="flex flex-col gap-4 px-6 py-10 md:w-[26rem] md:shrink-0 md:py-0 md:pr-12">
          <h1 className="font-serif text-5xl tracking-tight md:text-6xl">Issues</h1>
          <p className="text-muted-foreground text-lg">
            Make a magazine with your friends. Everyone designs their own double page, and each
            month the finished issue opens as a 3D magazine.
          </p>
        </section>
      </main>
      <footer className="border-border/50 flex items-center justify-between gap-4 border-t px-4 py-6 sm:px-6">
        <span className="text-muted-foreground text-xs">Issues</span>
        <LegalLinks />
      </footer>
    </div>
  )
}
