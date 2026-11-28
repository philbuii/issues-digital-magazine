import { useQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import { IssueDiscussion } from '~/features/discussion/components/issue-discussion'
import { issueQuery } from '~/features/magazines/api'

export const Route = createFileRoute('/_app/discussion/$issueId')({
  head: () => ({ meta: [{ title: 'Discussion · Issues' }] }),
  component: DiscussionPage,
})

function DiscussionPage() {
  const { issueId } = Route.useParams()
  const { user } = Route.useRouteContext()
  const issue = useQuery(issueQuery(issueId))

  if (issue.isPending) return <p className="text-muted-foreground p-6 text-sm">Loading…</p>
  if (issue.error) return <p className="text-destructive p-6 text-sm">{issue.error.message}</p>

  const magazine = issue.data.magazines
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-10">
      <header className="flex flex-col gap-1">
        {magazine && (
          <Link
            to="/magazines/$magazineId"
            params={{ magazineId: magazine.id }}
            className="text-muted-foreground text-sm underline-offset-4 hover:underline"
          >
            ← {magazine.title}
          </Link>
        )}
        <h1 className="font-serif text-3xl tracking-tight">
          Issue {issue.data.number}
          {issue.data.title ? `: ${issue.data.title}` : ''}
        </h1>
        {issue.data.status === 'published' && (
          <Link
            to="/read/$issueId"
            params={{ issueId }}
            className="text-sm underline-offset-4 hover:underline"
          >
            Read this issue
          </Link>
        )}
      </header>
      <IssueDiscussion
        issueId={issueId}
        userId={user.id}
        isOwner={magazine?.owner_id === user.id}
      />
    </main>
  )
}
