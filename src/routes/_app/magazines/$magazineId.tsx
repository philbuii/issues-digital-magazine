import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Button } from '~/components/ui/button'
import { unreadCountsQuery } from '~/features/discussion/api'
import { IssueDiscussion } from '~/features/discussion/components/issue-discussion'
import { createIssue, issuesQuery, magazineKeys, magazineQuery } from '~/features/magazines/api'
import { CurrentIssue } from '~/features/magazines/components/current-issue'
import { MembersPanel } from '~/features/magazines/components/members-panel'
import { PublishedIssues } from '~/features/magazines/components/published-issues'

export const Route = createFileRoute('/_app/magazines/$magazineId')({
  component: MagazinePage,
})

function MagazinePage() {
  const { magazineId } = Route.useParams()
  const { user } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const magazine = useQuery(magazineQuery(magazineId))
  const issues = useQuery(issuesQuery(magazineId))
  const isGroup = magazine.data?.type === 'group'
  const unread = useQuery({ ...unreadCountsQuery(magazineId), enabled: isGroup })
  const open = useMutation({
    mutationFn: () => createIssue(magazineId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: magazineKeys.issues(magazineId) }),
  })

  if (magazine.isPending || issues.isPending) {
    return <p className="text-muted-foreground p-6 text-sm">Loading…</p>
  }
  if (magazine.error || issues.error) {
    return (
      <p className="text-destructive p-6 text-sm">
        {(magazine.error ?? issues.error)?.message ?? 'Could not load this magazine.'}
      </p>
    )
  }

  const draft = issues.data.find((issue) => issue.status === 'draft')
  const published = issues.data.filter((issue) => issue.status === 'published')
  const isOwner = magazine.data.owner_id === user.id

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-10 px-6 py-10">
      <header className="flex flex-col gap-1">
        <h1 className="font-serif text-4xl tracking-tight">{magazine.data.title}</h1>
        <p className="text-muted-foreground text-sm">
          {magazine.data.type === 'solo' ? 'Solo magazine' : 'Group magazine'}
        </p>
      </header>

      {draft ? (
        <CurrentIssue magazine={magazine.data} issue={draft} userId={user.id} />
      ) : (
        <div className="flex flex-wrap gap-2">
          {isOwner && (
            <Button onClick={() => open.mutate()} disabled={open.isPending}>
              Open a new issue
            </Button>
          )}
          <Button asChild variant="outline">
            <Link to="/look/$magazineId" params={{ magazineId }}>
              Reader look
            </Link>
          </Button>
        </div>
      )}

      {draft && isGroup && (
        <IssueDiscussion issueId={draft.id} userId={user.id} isOwner={isOwner} />
      )}

      <PublishedIssues issues={published} unread={isGroup ? unread.data : undefined} />
      {magazine.data.type === 'group' && <MembersPanel magazine={magazine.data} userId={user.id} />}
    </main>
  )
}
