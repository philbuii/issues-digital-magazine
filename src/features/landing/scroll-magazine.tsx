import { Link } from '@tanstack/react-router'
import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { Button } from '~/components/ui/button'
import { buildLeaves } from '~/features/viewer3d/book-layout'
import type { BookView } from '~/features/viewer3d/book-view'
import { EXAMPLE_COVER } from '~/features/viewer3d/example-magazine'
import { FEATURES } from './feature-spreads'
import { stepForTurn, viewForStep } from './scroll-steps'

const Magazine3D = lazy(() => import('~/features/viewer3d/magazine-3d'))

const LAST_STEP = FEATURES.length + 1

/** Beside the magazine from this width on, below it on smaller screens (Tailwind `lg`). */
const WIDE_QUERY = '(min-width: 64rem)'

const noSubscription = () => () => undefined

/** False during server rendering: the 3D code only runs in a browser. */
function useInBrowser(): boolean {
  return useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  )
}

/**
 * The landing page's magazine: it stays in place while the page scrolls, and turns to the
 * spread that belongs to the text scrolling past. Turning a page by hand scrolls the text
 * along. The text is ordinary page content, so it is readable without 3D.
 */
export function ScrollMagazine() {
  const inBrowser = useInBrowser()
  const [step, setStep] = useState(0)
  // Paper sound only when the visitor turns the page themselves, not while scrolling.
  const [byHand, setByHand] = useState(false)
  const texts = useRef<HTMLDivElement>(null)
  // The step a turn by hand is scrolling to; the sections it passes don't count.
  const headedFor = useRef<number | null>(null)
  const leaves = useMemo(
    () =>
      buildLeaves(
        EXAMPLE_COVER,
        FEATURES.map((feature) => feature.spread),
      ),
    [],
  )

  useEffect(() => {
    const sections = [...(texts.current?.children ?? [])]
    const wide = window.matchMedia(WIDE_QUERY)
    let observer: IntersectionObserver | null = null
    function observe() {
      observer?.disconnect()
      // A thin line across the screen, where the next text comes into view. On small
      // screens it is lower, because the magazine covers the upper half.
      const line = wide.matches ? 60 : 80
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue
            const index = sections.indexOf(entry.target)
            if (index < 0) continue
            if (headedFor.current !== null) {
              if (index === headedFor.current) headedFor.current = null
              continue
            }
            setByHand(false)
            setStep(index)
          }
        },
        { rootMargin: `-${line}% 0px -${100 - line}% 0px` },
      )
      for (const section of sections) observer.observe(section)
    }
    // Scrolling by hand takes over from a scroll that is still on its way.
    function takeOver() {
      if (headedFor.current === null) return
      headedFor.current = null
      observe()
    }
    observe()
    wide.addEventListener('change', observe)
    window.addEventListener('wheel', takeOver, { passive: true })
    window.addEventListener('touchmove', takeOver, { passive: true })
    return () => {
      observer?.disconnect()
      wide.removeEventListener('change', observe)
      window.removeEventListener('wheel', takeOver)
      window.removeEventListener('touchmove', takeOver)
    }
  }, [])

  function onTurn(view: BookView) {
    const next = stepForTurn(step, view, LAST_STEP)
    if (next === step) return
    headedFor.current = next
    setByHand(true)
    setStep(next)
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const section = texts.current?.children[next]
    if (!section) return
    // Where the text stands in the middle beside the magazine, or right below it.
    const covered = window.matchMedia(WIDE_QUERY).matches ? 0 : window.innerHeight * 0.5
    const top = section.getBoundingClientRect().top + window.scrollY - covered - 64
    window.scrollTo({ top, behavior: reducedMotion ? 'auto' : 'smooth' })
  }

  return (
    <div className="lg:grid lg:grid-cols-[minmax(20rem,1fr)_2fr]">
      <div
        role="region"
        aria-label="Example magazine"
        data-step={step}
        className="bg-background sticky top-16 z-10 h-[50svh] lg:order-2 lg:h-[calc(100svh-4rem)]"
      >
        {inBrowser && (
          <Suspense fallback={null}>
            <Magazine3D
              leaves={leaves}
              view={viewForStep(step)}
              onViewChange={onTurn}
              quality="full"
              embedded
              guided
              spin
              sound={byHand}
            />
          </Suspense>
        )}
        {/* Text fades out as it scrolls under the magazine. */}
        <div
          aria-hidden
          className="from-background pointer-events-none absolute inset-x-0 top-full h-8 bg-linear-to-b lg:hidden"
        />
      </div>
      <div ref={texts} className="px-4 sm:px-6 lg:order-1 lg:pr-0 lg:pl-12 xl:pl-20">
        <Step>
          <h1 className={TITLE}>Issues is a magazine you make with friends</h1>
          <p className={BODY}>
            Everyone designs a few pages. Once a month they come out as one issue.
          </p>
          <p className="text-muted-foreground text-sm">Scroll to open it</p>
        </Step>
        {FEATURES.map((feature) => (
          <Step key={feature.spread.key}>
            <h2 className={TITLE}>{feature.title}</h2>
            <p className={BODY}>{feature.body}</p>
          </Step>
        ))}
        <Step>
          <h2 className={TITLE}>Start your own</h2>
          <p className={BODY}>Issues is invite-only for now. Tell us who you are to get in.</p>
          <Button asChild size="lg">
            <Link to="/request-invite">Request an invite</Link>
          </Button>
        </Step>
      </div>
    </div>
  )
}

const TITLE = 'text-3xl font-medium tracking-tight text-balance lg:text-4xl xl:text-5xl'
const BODY = 'text-muted-foreground max-w-prose text-base text-pretty lg:text-lg'

/** The text for one state of the magazine, about a screen tall so they pass one at a time. */
function Step({ children }: { children: ReactNode }) {
  return (
    <section className="flex min-h-[70svh] flex-col items-start gap-4 pt-10 lg:min-h-[calc(100svh-4rem)] lg:justify-center lg:pt-0">
      {children}
    </section>
  )
}
