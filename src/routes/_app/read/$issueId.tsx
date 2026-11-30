import { useQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import { LampDesk, Printer, RectangleVertical, Volume2, VolumeX } from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Button } from '~/components/ui/button'
import { issueQuery, publishedSpreadsQuery } from '~/features/magazines/api'
import { parseTableOfContents } from '~/features/magazines/table-of-contents'
import { buildLeaves, flippedForSpread, spreadForFlipped } from '~/features/viewer3d/book-layout'
import {
  CLOSED_VIEW,
  isAtEnd,
  stepView,
  viewLabel,
  type BookView,
} from '~/features/viewer3d/book-view'
import type { Magazine3DStage } from '~/features/viewer3d/magazine-3d'
import { parseLook } from '~/features/viewer3d/look'
import { setSoundEnabled, useSoundEnabled } from '~/features/viewer3d/paper-sound'
import { useSinglePage } from '~/features/viewer3d/use-single-page'
import { parseDesign } from '~/lib/design'

const Magazine3D = lazy(() => import('~/features/viewer3d/magazine-3d'))

export const Route = createFileRoute('/_app/read/$issueId')({
  head: () => ({ meta: [{ title: 'Read · Issues' }] }),
  component: ReaderPage,
})

function ReaderPage() {
  const { issueId } = Route.useParams()
  const issue = useQuery(issueQuery(issueId))
  const published = issue.data?.status === 'published'
  const spreads = useQuery({ ...publishedSpreadsQuery(issueId), enabled: published })
  const [view, setView] = useState<BookView>(CLOSED_VIEW)
  const singlePage = useSinglePage()
  const sound = useSoundEnabled()
  const [stage, setStage] = useState<Magazine3DStage>('front')

  const look = useMemo(() => parseLook(issue.data?.magazines?.reader_look), [issue.data])

  const leaves = useMemo(() => {
    if (!issue.data || !spreads.data) return []
    const coverDesign = parseDesign(issue.data.cover_design)
    return buildLeaves(
      { key: `cover-${issue.data.id}`, design: coverDesign },
      spreads.data.map((spread) => ({ key: spread.id, design: spread.design })),
    )
  }, [issue.data, spreads.data])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const direction = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
      if (direction === 0) return
      setView((current) => stepView(current, direction, singlePage, leaves.length))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [leaves.length, singlePage])

  function toggleSound() {
    setSoundEnabled(!sound)
  }

  if (issue.isPending) return <p className="text-muted-foreground p-6 text-sm">Loading…</p>
  if (issue.error) return <p className="text-destructive p-6 text-sm">{issue.error.message}</p>

  const magazine = issue.data.magazines
  if (!published) {
    return (
      <div className="flex flex-col gap-2 p-6 text-sm">
        <p>This issue isn’t published yet. You can read it once the owner publishes it.</p>
        {magazine && (
          <Link
            to="/magazines/$magazineId"
            params={{ magazineId: magazine.id }}
            className="underline"
          >
            Back to {magazine.title}
          </Link>
        )}
      </div>
    )
  }

  const toc = parseTableOfContents(issue.data.table_of_contents)
  const openSpread = spreadForFlipped(view.flipped, leaves.length)
  const status = viewLabel(view, singlePage, leaves.length)
  const goTo = (position: number) =>
    setView({ flipped: flippedForSpread(position - 1), side: 'left' })

  return (
    <div className="flex h-[calc(100vh-3rem)] min-h-0">
      <aside className="hidden w-64 shrink-0 flex-col gap-4 overflow-y-auto border-r p-4 md:flex">
        {magazine && (
          <Link
            to="/magazines/$magazineId"
            params={{ magazineId: magazine.id }}
            className="text-muted-foreground hover:text-foreground text-sm"
          >
            ← {magazine.title}
          </Link>
        )}
        <div>
          <h1 className="font-serif text-2xl tracking-tight">Issue {issue.data.number}</h1>
          {issue.data.title && <p className="text-sm">{issue.data.title}</p>}
        </div>
        <nav className="flex flex-col gap-1 text-sm">
          <h2 className="text-xs font-semibold tracking-wide uppercase">Contents</h2>
          {toc.length === 0 && <p className="text-muted-foreground">No pages in this issue.</p>}
          {toc.map((entry) => (
            <button
              key={entry.spreadId}
              type="button"
              onClick={() => goTo(entry.position)}
              className="hover:bg-accent aria-[current=true]:bg-secondary flex justify-between rounded-sm px-2 py-1 text-left"
              aria-current={openSpread === entry.position - 1}
            >
              <span className="flex min-w-0 flex-col">
                <span className="truncate">{entry.title || entry.ownerName}</span>
                {entry.title && (
                  <span className="text-muted-foreground truncate text-xs">{entry.ownerName}</span>
                )}
              </span>
              <span className="text-muted-foreground">
                {entry.firstPage}–{entry.lastPage}
              </span>
            </button>
          ))}
        </nav>
        <Link
          to="/print/$issueId"
          params={{ issueId }}
          className="text-muted-foreground hover:text-foreground mt-auto flex items-center gap-2 text-sm"
        >
          <Printer className="size-4" /> Print PDF
        </Link>
      </aside>
      {/* Floating in space: a soft glow behind the magazine, in the app's colors. */}
      <main className="from-background to-muted flex min-w-0 flex-1 flex-col bg-radial-[at_50%_45%]">
        <div className="min-h-0 flex-1">
          {spreads.error && <p className="text-destructive p-6 text-sm">{spreads.error.message}</p>}
          {leaves.length > 0 && (
            <Suspense fallback={null}>
              <Magazine3D
                leaves={leaves}
                view={view}
                onViewChange={setView}
                singlePage={singlePage}
                quality="full"
                sound={sound}
                stage={stage}
                look={look}
              />
            </Suspense>
          )}
        </div>
        <div className="bg-background flex items-center justify-center gap-2 border-t p-2 text-sm md:gap-4">
          {toc.length > 0 && (
            <select
              aria-label="Contents"
              className="bg-background w-24 rounded-md border px-2 py-1 text-sm md:hidden"
              value={openSpread === null ? '' : String(openSpread + 1)}
              onChange={(event) => {
                const position = Number(event.target.value)
                if (position > 0) goTo(position)
              }}
            >
              <option value="">Contents</option>
              {toc.map((entry) => (
                <option key={entry.spreadId} value={entry.position}>
                  {entry.firstPage}–{entry.lastPage} {entry.title || entry.ownerName}
                </option>
              ))}
            </select>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setView((v) => stepView(v, -1, singlePage, leaves.length))}
            disabled={isAtEnd(view, -1, singlePage, leaves.length)}
          >
            ← <span className="hidden sm:inline">Previous</span>
          </Button>
          <span className="text-muted-foreground w-24 text-center">{status}</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setView((v) => stepView(v, 1, singlePage, leaves.length))}
            disabled={isAtEnd(view, 1, singlePage, leaves.length)}
          >
            <span className="hidden sm:inline">Next</span> →
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setStage((s) => (s === 'front' ? 'table' : 'front'))}
            aria-label={stage === 'front' ? 'Show on a table' : 'Show upright'}
            title={stage === 'front' ? 'Upright view' : 'Table view'}
          >
            {stage === 'front' ? <RectangleVertical /> : <LampDesk />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleSound}
            aria-pressed={sound}
            aria-label={sound ? 'Turn page sound off' : 'Turn page sound on'}
            title={sound ? 'Page sound on' : 'Page sound off'}
          >
            {sound ? <Volume2 /> : <VolumeX />}
          </Button>
        </div>
      </main>
    </div>
  )
}
