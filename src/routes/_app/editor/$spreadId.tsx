import { useQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useCallback } from 'react'
import { loadSpreadForEditor, saveSpreadDesign } from '~/features/editor/api'
import { Editor } from '~/features/editor/components/editor'
import { SpreadPreview } from '~/features/editor/components/spread-preview'
import { SpreadTitleField } from '~/features/editor/components/spread-title-field'
import type { Design } from '~/lib/design'
import { SPREAD_DESIGN_SIZE } from '~/lib/page-format'

export const Route = createFileRoute('/_app/editor/$spreadId')({
  head: () => ({ meta: [{ title: 'Editor · Issues' }] }),
  component: SpreadEditorPage,
})

function SpreadEditorPage() {
  const { spreadId } = Route.useParams()
  const { user } = Route.useRouteContext()
  const data = useQuery({
    queryKey: ['editor', 'spread', spreadId],
    queryFn: () => loadSpreadForEditor(spreadId),
    // Never reload under an open editor.
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
  const save = useCallback((design: Design) => saveSpreadDesign(spreadId, design), [spreadId])

  if (data.isPending) return <p className="text-muted-foreground p-6 text-sm">Loading…</p>
  if (data.error) return <p className="text-destructive p-6 text-sm">{data.error.message}</p>

  const { spread, design } = data.data
  const issue = spread.issues
  const magazineId = issue?.magazine_id

  if (spread.owner_id !== user.id || issue?.status !== 'draft') {
    return (
      <div className="flex flex-col gap-2 p-6 text-sm">
        <p>
          This double page can’t be edited: the issue is published, or it belongs to someone else.
        </p>
        {issue && (
          <Link to="/read/$issueId" params={{ issueId: issue.id }} className="underline">
            Read the issue
          </Link>
        )}
      </div>
    )
  }

  return (
    <Editor
      size={SPREAD_DESIGN_SIZE}
      initialDesign={design}
      onSave={save}
      showFold
      header={
        <>
          {magazineId && (
            <Link
              to="/magazines/$magazineId"
              params={{ magazineId }}
              className="text-muted-foreground hover:text-foreground"
            >
              ← {issue.magazines?.title ?? 'Magazine'}
            </Link>
          )}
          <span className="text-muted-foreground shrink-0">Issue {issue.number}</span>
          <SpreadTitleField spreadId={spread.id} initial={spread.title} />
        </>
      }
      aside={<SpreadPreview kind="spread" />}
    />
  )
}
