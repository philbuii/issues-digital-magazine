import { useQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Button } from '~/components/ui/button'
import { issueQuery, publishedSpreadsQuery } from '~/features/magazines/api'
import { parseTableOfContents } from '~/features/magazines/table-of-contents'
import { buildLeaves, flippedForSpread, spreadForFlipped } from '~/features/viewer3d/book-layout'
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
  const [flipped, setFlipped] = useState(0)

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
      if (event.key === 'ArrowRight') setFlipped((f) => Math.min(leaves.length, f + 1))
      if (event.key === 'ArrowLeft') setFlipped((f) => Math.max(0, f - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [leaves.length])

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
  const openSpread = spreadForFlipped(flipped, leaves.length)
  const status =
    flipped === 0
      ? 'Cover'
      : flipped >= leaves.length
        ? 'Back cover'
        : `Pages ${(openSpread ?? 0) * 2 + 2}–${(openSpread ?? 0) * 2 + 3}`

  return (
    <div className="flex h-[calc(100vh-3rem)] min-h-0">
      <aside className="flex w-64 shrink-0 flex-col gap-4 overflow-y-auto border-r p-4">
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
              onClick={() => setFlipped(flippedForSpread(entry.position - 1))}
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
      </aside>
      <main className="bg-muted flex min-w-0 flex-1 flex-col">
        <div className="min-h-0 flex-1">
          {spreads.error && <p className="text-destructive p-6 text-sm">{spreads.error.message}</p>}
          {leaves.length > 0 && (
            <Suspense fallback={null}>
              <Magazine3D leaves={leaves} flipped={flipped} onFlip={setFlipped} quality="full" />
            </Suspense>
          )}
        </div>
        <div className="bg-background flex items-center justify-center gap-4 border-t p-2 text-sm">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setFlipped((f) => Math.max(0, f - 1))}
            disabled={flipped === 0}
          >
            ← Previous
          </Button>
          <span className="text-muted-foreground w-28 text-center">{status}</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setFlipped((f) => Math.min(leaves.length, f + 1))}
            disabled={flipped >= leaves.length}
          >
            Next →
          </Button>
        </div>
      </main>
    </div>
  )
}
