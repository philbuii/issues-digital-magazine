import { Link } from '@tanstack/react-router'
import { ThemeToggle } from '~/components/theme-toggle'
import { Button } from '~/components/ui/button'

/**
 * The landing page's header: the logo on the left, light/dark, log in and invite
 * requests on the right. Sticky, with a frosted-glass background, so the page shows through it.
 */
export function LandingHeader() {
  return (
    <header className="bg-background/60 supports-[backdrop-filter]:bg-background/40 border-border/50 sticky top-0 z-50 border-b backdrop-blur-xl backdrop-saturate-150">
      <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/" aria-label="Issues, home" className="shrink-0">
          {/* Pixel logo from the design system: keep it crisp when scaled up. */}
          <img
            src="/logo.png"
            alt="Issues"
            width={32}
            height={32}
            className="size-9 [image-rendering:pixelated]"
          />
        </Link>
        <nav className="flex items-center gap-2">
          <ThemeToggle />
          <Button asChild variant="ghost" size="sm">
            <Link to="/login">Log in</Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/request-invite">Request an invite</Link>
          </Button>
        </nav>
      </div>
    </header>
  )
}
