import { lazy, Suspense, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { buildLeaves } from '~/features/viewer3d/book-layout'
import { CLOSED_VIEW, type BookView } from '~/features/viewer3d/book-view'
import { EXAMPLE_COVER, EXAMPLE_SPREADS } from '~/features/viewer3d/example-magazine'
import { useSinglePage } from '~/features/viewer3d/use-single-page'
import { cn } from '~/lib/utils'

const Magazine3D = lazy(() => import('~/features/viewer3d/magazine-3d'))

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
 * reader's paper sound. It has no frame or background of its own, so it can be placed
 * anywhere; size it with `className` (it fills its box).
 */
export function DemoMagazine({ className }: { className?: string }) {
  const [view, setView] = useState<BookView>(CLOSED_VIEW)
  const singlePage = useSinglePage()
  const [ref, nearScreen] = useNearScreen<HTMLDivElement>()
  const leaves = useMemo(() => buildLeaves(EXAMPLE_COVER, EXAMPLE_SPREADS), [])

  return (
    <div
      ref={ref}
      role="region"
      aria-label="Example magazine"
      className={cn('relative', className)}
    >
      {nearScreen && (
        <Suspense fallback={null}>
          <Magazine3D
            leaves={leaves}
            view={view}
            onViewChange={setView}
            singlePage={singlePage}
            quality="full"
            embedded
            spin
            sound
          />
        </Suspense>
      )}
    </div>
  )
}
