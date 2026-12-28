import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { Button } from '~/components/ui/button'
import { cn } from '~/lib/utils'

/**
 * The bar under the example magazine: a page back, flip through all of it, a page on.
 * Frosted glass like the landing page's header.
 */
export function PageControls({
  playing,
  onStep,
  onTogglePlaying,
  className,
}: {
  /** Whether the magazine is flipping through by itself. */
  playing: boolean
  onStep: (direction: 1 | -1) => void
  onTogglePlaying: () => void
  className?: string
}) {
  return (
    <div
      role="group"
      aria-label="Turn pages"
      className={cn(
        'from-foreground/5 to-foreground/10 border-foreground/15 inset-shadow-background/60 flex items-center gap-1 rounded-full border bg-linear-to-b p-1 shadow-lg inset-shadow-2xs backdrop-blur-xl backdrop-saturate-150',
        className,
      )}
    >
      <Button
        variant="ghost"
        size="icon"
        className="hover:bg-foreground/10 size-10 rounded-full"
        aria-label="Previous page"
        title="Previous page"
        onClick={() => onStep(-1)}
      >
        <ChevronLeft />
      </Button>
      <Button
        variant="ghost"
        className="hover:bg-foreground/10 h-10 w-36 rounded-full"
        onClick={onTogglePlaying}
      >
        {playing ? <Pause /> : <Play />}
        {playing ? 'Pause' : 'Flip through'}
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="hover:bg-foreground/10 size-10 rounded-full"
        aria-label="Next page"
        title="Next page"
        onClick={() => onStep(1)}
      >
        <ChevronRight />
      </Button>
    </div>
  )
}
