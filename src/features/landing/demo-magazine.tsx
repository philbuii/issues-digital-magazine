import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react'
import { buildLeaves } from '~/features/viewer3d/book-layout'
import { CLOSED_VIEW, isTurnover, stepView, type BookView } from '~/features/viewer3d/book-view'
import { EXAMPLE_COVER, EXAMPLE_SPREADS } from '~/features/viewer3d/example-magazine'
import { useSinglePage } from '~/features/viewer3d/use-single-page'
import { cn } from '~/lib/utils'
import { PageControls } from './page-controls'

const Magazine3D = lazy(() => import('~/features/viewer3d/magazine-3d'))

/** While flipping through: time from one page turn to the next, enough for the turn to finish. */
const FLIP_INTERVAL_MS = 1800

/** True once the element has come near the screen, so the 3D code loads only when needed. */
function useNearScreen<T extends Element>(): [RefObject<T | null>, boolean] {
  const ref = useRef<T>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    const element = ref.current
    if (!element || near) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setNear(true)
      },
      { rootMargin: '300px' },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [near])
  return [ref, near]
}

/**
 * The example issue floating freely in the 3D reader, for the public landing page:
 * no login, nothing loaded from the database. It turns slowly until opened. Visitors can turn the pages, with the
 * reader's paper sound, by hand or with the bar underneath, which can also flip through
 * the whole issue. It has no frame or background of its own, so it can be placed
 * anywhere; size it with `className` (magazine and bar fill its box).
 */
export function DemoMagazine({ className }: { className?: string }) {
  const [view, setView] = useState<BookView>(CLOSED_VIEW)
  const singlePage = useSinglePage()
  const [ref, nearScreen] = useNearScreen<HTMLDivElement>()
  const leaves = useMemo(() => buildLeaves(EXAMPLE_COVER, EXAMPLE_SPREADS), [])
  const [playing, setPlaying] = useState(false)

  /** Turns one page while flipping through, and stops on the back cover. */
  function flipOn(from: BookView) {
    const next = stepView(from, 1, singlePage, leaves.length)
    setView(next)
    setPlaying(next.flipped < leaves.length)
  }
  const flipOnRef = useRef(flipOn)
  useLayoutEffect(() => {
    flipOnRef.current = flipOn
  })
  useEffect(() => {
    if (!playing) return
    const timer = window.setTimeout(() => flipOnRef.current(view), FLIP_INTERVAL_MS)
    return () => window.clearTimeout(timer)
  }, [playing, view])

  // The paper engine reports each turn a little late, so a report can name a page the bar
  // has already moved on from. After a press on the bar, only believe reports once the
  // visitor has touched the magazine itself.
  const drivenByBar = useRef(false)

  function onMagazineChange(next: BookView) {
    // The idle spin swapping the covers always counts.
    if (drivenByBar.current && !isTurnover(view, next, leaves.length)) return
    setView(next)
  }

  function onMagazinePointerDown() {
    drivenByBar.current = false
    setPlaying(false)
  }

  function onStep(direction: 1 | -1) {
    drivenByBar.current = true
    setPlaying(false)
    setView(stepView(view, direction, singlePage, leaves.length))
  }

  function onTogglePlaying() {
    drivenByBar.current = true
    if (playing) setPlaying(false)
    else flipOn(view)
  }

  return (
    <div
      ref={ref}
      role="region"
      aria-label="Example magazine"
      className={cn('relative', className)}
    >
      <div className="absolute inset-x-0 top-0 bottom-16" onPointerDown={onMagazinePointerDown}>
        {nearScreen && (
          <Suspense fallback={null}>
            <Magazine3D
              leaves={leaves}
              view={view}
              onViewChange={onMagazineChange}
              singlePage={singlePage}
              quality="full"
              embedded
              // Not while flipping through: spinning swaps the covers.
              spin={!playing}
              sound
            />
          </Suspense>
        )}
      </div>
      <PageControls
        className="absolute bottom-5 left-1/2 -translate-x-1/2"
        playing={playing}
        onStep={onStep}
        onTogglePlaying={onTogglePlaying}
      />
    </div>
  )
}
