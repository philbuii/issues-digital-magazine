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
      <main className="flex-1">
        <h1 className="sr-only">Issues</h1>
        <DemoMagazine className="h-[calc(100svh-4rem)] min-h-96 w-full" />
      </main>
      <footer className="border-border/50 flex items-center justify-between gap-4 border-t px-4 py-6 sm:px-6">
        <span className="text-muted-foreground text-xs">Issues</span>
        <LegalLinks />
      </footer>
    </div>
  )
}
