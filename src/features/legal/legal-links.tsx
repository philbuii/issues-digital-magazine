import { Link } from '@tanstack/react-router'
import { cn } from '~/lib/utils'

/** Links to the legal notice and the privacy policy. They must be reachable from every page. */
export function LegalLinks({ className }: { className?: string }) {
  return (
    <nav aria-label="Legal" className={cn('text-muted-foreground flex gap-4 text-xs', className)}>
      <Link to="/legal-notice" className="hover:text-foreground hover:underline">
        Legal notice
      </Link>
      <Link to="/privacy" className="hover:text-foreground hover:underline">
        Privacy
      </Link>
    </nav>
  )
}
