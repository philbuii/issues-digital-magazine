import { Link } from '@tanstack/react-router'
import { cn } from '~/lib/utils'

/** Links to the Impressum and the privacy policy. They must be reachable from every page. */
export function LegalLinks({ className }: { className?: string }) {
  return (
    <nav
      aria-label="Rechtliches"
      className={cn('text-muted-foreground flex gap-4 text-xs', className)}
    >
      <Link to="/impressum" className="hover:text-foreground hover:underline">
        Impressum
      </Link>
      <Link to="/datenschutz" className="hover:text-foreground hover:underline">
        Datenschutz
      </Link>
    </nav>
  )
}
