import { useQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useCallback, useEffect, useState } from 'react'
import { Button } from '~/components/ui/button'
import {
  acquireCoverLock,
  loadCoverForEditor,
  releaseCoverLock,
  saveCoverDesign,
  type CoverLock,
} from '~/features/editor/api'
import { Editor } from '~/features/editor/components/editor'
import { SpreadPreview } from '~/features/editor/components/spread-preview'
import type { Design } from '~/lib/design'
import { SPREAD_DESIGN_SIZE } from '~/lib/page-format'

/** How often an open cover editor refreshes its lock (the lock expires after 5 min). */
const LOCK_REFRESH_MS = 60_000

export const Route = createFileRoute('/_app/cover/$issueId')({
  head: () => ({ meta: [{ title: 'Cover · Issues' }] }),
  component: CoverEditorPage,
})

function CoverEditorPage() {
  const { issueId } = Route.useParams()
  const { user } = Route.useRouteContext()
  const [attempt, setAttempt] = useState(0)

  // Take the lock first, then load the newest cover (someone may just have saved it).
  const data = useQuery({
    queryKey: ['editor', 'cover', issueId, attempt],
    queryFn: async () => {
      const lock = await acquireCoverLock(issueId)
      const cover = await loadCoverForEditor(issueId)
      return { lock, ...cover }
    },
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
  const holdsLock = data.data?.lock.lockedBy === user.id

  useEffect(() => {
    if (!holdsLock) return
    const timer = setInterval(() => void acquireCoverLock(issueId), LOCK_REFRESH_MS)
    return () => {
      clearInterval(timer)
      void releaseCoverLock(issueId)
    }
  }, [holdsLock, issueId])

  const save = useCallback((design: Design) => saveCoverDesign(issueId, design), [issueId])

  if (data.isPending) return <p className="text-muted-foreground p-6 text-sm">Loading…</p>
  if (data.error) return <p className="text-destructive p-6 text-sm">{data.error.message}</p>

  const { issue, design, lock } = data.data
  if (!holdsLock) return <LockedNotice lock={lock} onRetry={() => setAttempt((n) => n + 1)} />

  return (
    <Editor
      size={SPREAD_DESIGN_SIZE}
      initialDesign={design}
      onSave={save}
      showFold
      header={
        <>
          <Link
            to="/magazines/$magazineId"
            params={{ magazineId: issue.magazine_id }}
            className="text-muted-foreground hover:text-foreground"
          >
            ← {issue.magazines?.title ?? 'Magazine'}
          </Link>
          <span className="truncate font-medium">Issue {issue.number} · Cover</span>
          <span className="text-muted-foreground text-xs">
            Left: back cover · Right: front cover. Others can’t edit it while you have it open.
          </span>
        </>
      }
      aside={<SpreadPreview kind="cover" />}
    />
  )
}

function LockedNotice({ lock, onRetry }: { lock: CoverLock; onRetry: () => void }) {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-3 px-6 py-16 text-sm">
      <h1 className="text-xl font-semibold">The cover is open somewhere else</h1>
      <p className="text-muted-foreground">
        {lock.lockedByName ?? 'Another member'} is editing the cover right now. Only one person can
        work on it at a time. It frees up a few minutes after they stop.
      </p>
      <div>
        <Button variant="outline" onClick={onRetry}>
          Try again
        </Button>
      </div>
    </div>
  )
}
