import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { issueQuery } from '~/features/magazines/api'
import { LookEditor } from '~/features/magazines/components/look-editor'

export const Route = createFileRoute('/_app/look/$issueId')({
  head: () => ({ meta: [{ title: 'Reader look · Issues' }] }),
  // The preview is 3D and browser-only.
  ssr: false,
  component: LookPage,
})

function LookPage() {
  const { issueId } = Route.useParams()
  const { user } = Route.useRouteContext()
  const issue = useQuery(issueQuery(issueId))

  if (issue.isPending) return <p className="text-muted-foreground p-6 text-sm">Loading…</p>
  if (issue.error) return <p className="text-destructive p-6 text-sm">{issue.error.message}</p>

  const magazine = issue.data.magazines
  return (
    <div className="flex h-[calc(100vh-3rem)] min-h-0 flex-col">
      {magazine && (
        <div className="border-b px-5 py-2 text-sm">
          <Link
            to="/magazines/$magazineId"
            params={{ magazineId: magazine.id }}
            className="text-muted-foreground hover:text-foreground"
          >
            ← {magazine.title}
          </Link>
        </div>
      )}
      {issue.data.status === 'published' ? (
        <p className="p-6 text-sm">
          This issue is published, so its look can’t be changed anymore.
        </p>
      ) : (
        <LookEditor
          key={issueId}
          issue={issue.data}
          solo={magazine?.type === 'solo'}
          userId={user.id}
        />
      )}
    </div>
  )
}
