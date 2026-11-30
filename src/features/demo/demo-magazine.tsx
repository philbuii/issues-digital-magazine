import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { buildLeaves, flippedForSpread } from '~/features/viewer3d/book-layout'
import { CLOSED_VIEW, type BookView } from '~/features/viewer3d/book-view'
import { useSinglePage } from '~/features/viewer3d/use-single-page'
import { cn } from '~/lib/utils'
import {
  buildDemoIssue,
  DEFAULT_DEMO_EDITS,
  DEMO_FONTS,
  DEMO_HEADLINE_MAX,
  DEMO_PAGE_COLORS,
  DEMO_PAGE_INDEX,
  DEMO_PARTS,
  DEMO_PHOTOS,
  DEMO_TITLE_COLORS,
  DEMO_TITLE_MAX,
  type DemoEdits,
  type DemoPhoto,
} from './demo-issue'

const Magazine3D = lazy(() => import('~/features/viewer3d/magazine-3d'))

/** Wait this long after the last keystroke before re-rendering the page textures. */
const RENDER_DELAY_MS = 250

function useDebounced<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debounced
}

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

/** Reads a local image's size. The file never leaves the visitor's browser. */
function readLocalPhoto(file: File): Promise<DemoPhoto> {
  const src = URL.createObjectURL(file)
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () =>
      resolve({ src, label: file.name, pixels: [image.naturalWidth, image.naturalHeight] })
    image.onerror = () => {
      URL.revokeObjectURL(src)
      reject(new Error('This file is not an image the browser can show.'))
    }
    image.src = src
  })
}

/**
 * A try-it-yourself section for the public landing page: the example issue in the 3D
 * reader, with a tiny editor beside it (cover title, font, colors, cover photo, one
 * headline). Everything stays in the browser: no login, nothing saved or uploaded, a
 * reload starts over. Neutral styling, so it can be placed anywhere on the page.
 */
export function DemoMagazine({ className }: { className?: string }) {
  const [edits, setEdits] = useState<DemoEdits>(DEFAULT_DEMO_EDITS)
  const [view, setView] = useState<BookView>(CLOSED_VIEW)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const singlePage = useSinglePage()
  const [stageRef, nearScreen] = useNearScreen<HTMLDivElement>()

  const shown = useDebounced(edits, RENDER_DELAY_MS)
  const leaves = useMemo(() => {
    const issue = buildDemoIssue(shown)
    return buildLeaves(issue.cover, issue.spreads)
  }, [shown])

  // Free the visitor's own photo when it is replaced or the section goes away.
  const ownPhoto = edits.coverPhoto.src.startsWith('blob:') ? edits.coverPhoto.src : null
  useEffect(() => {
    if (!ownPhoto) return
    return () => URL.revokeObjectURL(ownPhoto)
  }, [ownPhoto])

  /** Applies an edit and turns the magazine to where it shows. */
  const edit = <K extends keyof DemoEdits>(key: K, value: DemoEdits[K]) => {
    setEdits((current) => ({ ...current, [key]: value }))
    const target: BookView =
      DEMO_PARTS[key] === 'cover'
        ? CLOSED_VIEW
        : { flipped: flippedForSpread(DEMO_PAGE_INDEX), side: 'left' }
    setView((current) =>
      current.flipped === target.flipped && (!singlePage || current.side === target.side)
        ? current
        : target,
    )
  }

  const choosePhoto = async (file: File | undefined) => {
    if (!file) return
    setPhotoError(null)
    try {
      edit('coverPhoto', await readLocalPhoto(file))
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : String(error))
    }
  }

  const changed = edits !== DEFAULT_DEMO_EDITS

  return (
    <section
      aria-label="Try the editor"
      className={cn(
        'bg-card flex flex-col overflow-hidden rounded-xl border md:flex-row',
        className,
      )}
    >
      <div
        ref={stageRef}
        className="from-background to-muted relative h-[60vh] min-h-80 min-w-0 bg-radial-[at_50%_45%] md:h-auto md:min-h-[560px] md:flex-1"
      >
        {nearScreen && (
          <Suspense fallback={null}>
            <Magazine3D
              leaves={leaves}
              view={view}
              onViewChange={setView}
              singlePage={singlePage}
              quality="full"
            />
          </Suspense>
        )}
        <p className="text-muted-foreground pointer-events-none absolute bottom-3 left-3 text-xs">
          Drag a page corner or click to turn the page.
        </p>
      </div>

      <aside className="flex w-full shrink-0 flex-col gap-5 border-t p-5 md:w-80 md:border-t-0 md:border-l">
        <div className="flex flex-col gap-1">
          <h2 className="font-serif text-2xl tracking-tight">Try it</h2>
          <p className="text-muted-foreground text-sm">
            Change a few things and watch the magazine update. Nothing is saved; reload to start
            over.
          </p>
        </div>

        <Group title="Cover">
          <Field label="Title" htmlFor="demo-title">
            <Input
              id="demo-title"
              value={edits.title}
              maxLength={DEMO_TITLE_MAX}
              onChange={(event) => edit('title', event.target.value)}
            />
          </Field>
          <Field label="Font">
            <div className="flex flex-wrap gap-1.5">
              {DEMO_FONTS.map((font) => (
                <Button
                  key={font}
                  size="sm"
                  variant={edits.titleFont === font ? 'secondary' : 'outline'}
                  aria-pressed={edits.titleFont === font}
                  onClick={() => edit('titleFont', font)}
                >
                  {font}
                </Button>
              ))}
            </div>
          </Field>
          <Field label="Title color">
            <Swatches
              name="Title color"
              colors={DEMO_TITLE_COLORS}
              value={edits.titleColor}
              onChange={(color) => edit('titleColor', color)}
            />
          </Field>
          <Field label="Photo">
            <div className="flex flex-wrap gap-1.5">
              {DEMO_PHOTOS.map((photo) => (
                <button
                  key={photo.src}
                  type="button"
                  aria-label={photo.label}
                  aria-pressed={edits.coverPhoto.src === photo.src}
                  onClick={() => edit('coverPhoto', photo)}
                  className={cn(
                    'size-12 overflow-hidden rounded-md border-2',
                    edits.coverPhoto.src === photo.src ? 'border-primary' : 'border-transparent',
                  )}
                >
                  <img src={photo.src} alt="" className="size-full object-cover" />
                </button>
              ))}
              <label className="border-input hover:bg-accent flex size-12 cursor-pointer items-center justify-center rounded-md border border-dashed text-center text-[10px] leading-tight">
                Your photo
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(event) => {
                    void choosePhoto(event.target.files?.[0])
                    event.target.value = ''
                  }}
                />
              </label>
            </div>
            <p className="text-muted-foreground text-xs">
              {photoError ?? 'Your photo stays on your device; it is not uploaded.'}
            </p>
          </Field>
        </Group>

        <Group title="Pages 4–5">
          <Field label="Headline" htmlFor="demo-headline">
            <Input
              id="demo-headline"
              value={edits.headline}
              maxLength={DEMO_HEADLINE_MAX}
              onChange={(event) => edit('headline', event.target.value)}
            />
          </Field>
          <Field label="Page color">
            <Swatches
              name="Page color"
              colors={DEMO_PAGE_COLORS}
              value={edits.pageColor}
              onChange={(color) => edit('pageColor', color)}
            />
          </Field>
        </Group>

        <Button
          variant="ghost"
          className="self-start"
          disabled={!changed}
          onClick={() => {
            setEdits(DEFAULT_DEMO_EDITS)
            setPhotoError(null)
            setView(CLOSED_VIEW)
          }}
        >
          Start over
        </Button>
      </aside>
    </section>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-xs font-semibold tracking-wide uppercase">{title}</h3>
      {children}
    </section>
  )
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string
  htmlFor?: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5">
      {htmlFor ? (
        <label htmlFor={htmlFor} className="text-sm">
          {label}
        </label>
      ) : (
        <span className="text-sm">{label}</span>
      )}
      {children}
    </div>
  )
}

/**
 * A few color presets plus the browser's color picker. The swatches show the colors
 * pages are printed in, so their fill is the design color itself, not a UI token.
 */
function Swatches({
  name,
  colors,
  value,
  onChange,
}: {
  name: string
  colors: readonly string[]
  value: string
  onChange: (color: string) => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {colors.map((color) => (
        <button
          key={color}
          type="button"
          aria-label={`${name} ${color}`}
          aria-pressed={value === color}
          onClick={() => onChange(color)}
          className={cn(
            'size-7 rounded-full border',
            value === color && 'ring-ring ring-offset-background ring-2 ring-offset-2',
          )}
          style={{ backgroundColor: color }}
        />
      ))}
      <input
        type="color"
        aria-label={`${name}, any color`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="size-7 cursor-pointer rounded-full border-0 bg-transparent p-0"
      />
    </div>
  )
}
