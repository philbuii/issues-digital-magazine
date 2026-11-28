import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { Button } from '~/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import {
  claimSpread,
  deleteSpread,
  issueProgressQuery,
  magazineKeys,
  mySpreadsQuery,
  publishIssue,
  updateIssue,
  type Issue,
  type Magazine,
} from '../api'

function toDateInput(iso: string) {
  return iso.slice(0, 10)
}

export function CurrentIssue({
  magazine,
  issue,
  userId,
}: {
  magazine: Magazine
  issue: Issue
  userId: string
}) {
  const isOwner = magazine.owner_id === userId
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const spreads = useQuery(mySpreadsQuery(issue.id, userId))
  const progress = useQuery(issueProgressQuery(issue.id))
  const [publishOpen, setPublishOpen] = useState(false)

  const claim = useMutation({
    mutationFn: () => claimSpread(issue.id, userId),
    onSuccess: async (spreadId) => {
      await queryClient.invalidateQueries({ queryKey: ['issues', issue.id] })
      await navigate({ to: '/editor/$spreadId', params: { spreadId } })
    },
  })
  const remove = useMutation({
    mutationFn: deleteSpread,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['issues', issue.id] }),
  })
  const save = useMutation({
    mutationFn: (changes: { title?: string; edit_deadline?: string }) =>
      updateIssue(issue.id, changes),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: magazineKeys.issues(magazine.id) }),
  })
  const publish = useMutation({
    mutationFn: () => publishIssue(issue),
    onSuccess: async () => {
      setPublishOpen(false)
      await queryClient.invalidateQueries({ queryKey: magazineKeys.issues(magazine.id) })
      await navigate({ to: '/read/$issueId', params: { issueId: issue.id } })
    },
  })

  const deadline = new Date(issue.edit_deadline)

  return (
    <section className="flex flex-col gap-4 rounded-md border p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">
          Issue {issue.number}
          {issue.title ? `: ${issue.title}` : ''}
        </h2>
        <span className="text-muted-foreground text-sm">
          Publishes automatically on {deadline.toLocaleDateString()}
        </span>
      </div>

      {progress.data && (
        <p className="text-muted-foreground text-sm">
          {progress.data.spread_count} double {progress.data.spread_count === 1 ? 'page' : 'pages'}{' '}
          from {progress.data.contributor_count}{' '}
          {progress.data.contributor_count === 1 ? 'member' : 'members'} so far. You only see your
          own pages until the issue is published.
        </p>
      )}

      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-medium">Your double pages</h3>
        {spreads.data?.length === 0 && (
          <p className="text-muted-foreground text-sm">You haven’t claimed a double page yet.</p>
        )}
        <ul className="flex flex-col divide-y rounded-md border">
          {spreads.data?.map((spread, index) => (
            <li key={spread.id} className="flex items-center justify-between px-3 py-2 text-sm">
              <span>
                {spread.title || `Double page ${index + 1}`}
                <span className="text-muted-foreground">
                  {' '}
                  ·{' '}
                  {spread.design.objects.length === 0
                    ? 'empty'
                    : `${spread.design.objects.length} elements`}
                </span>
              </span>
              <span className="flex gap-2">
                <Button asChild size="sm" variant="outline">
                  <Link to="/editor/$spreadId" params={{ spreadId: spread.id }}>
                    Edit
                  </Link>
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={remove.isPending}
                  onClick={() => {
                    if (window.confirm('Delete this double page? This cannot be undone.')) {
                      remove.mutate(spread.id)
                    }
                  }}
                >
                  Delete
                </Button>
              </span>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => claim.mutate()} disabled={claim.isPending}>
            Claim a double page
          </Button>
          <Button asChild variant="outline">
            <Link to="/cover/$issueId" params={{ issueId: issue.id }}>
              Edit the cover
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/look/$magazineId" params={{ magazineId: magazine.id }}>
              Reader look
            </Link>
          </Button>
        </div>
        {claim.error && <p className="text-destructive text-sm">{claim.error.message}</p>}
      </div>

      {isOwner && (
        <div className="flex flex-col gap-3 border-t pt-4">
          <h3 className="text-sm font-medium">Owner settings</h3>
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(event) => {
              event.preventDefault()
              const data = new FormData(event.currentTarget)
              const title = String(data.get('title') ?? '').trim()
              const date = String(data.get('deadline') ?? '')
              save.mutate({
                title,
                ...(date ? { edit_deadline: new Date(`${date}T23:59:59`).toISOString() } : {}),
              })
            }}
          >
            <div className="flex flex-col gap-1">
              <Label htmlFor="issue-title">Issue title</Label>
              <Input id="issue-title" name="title" defaultValue={issue.title} maxLength={120} />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="issue-deadline">Deadline (publishes automatically)</Label>
              <Input
                id="issue-deadline"
                name="deadline"
                type="date"
                defaultValue={toDateInput(issue.edit_deadline)}
              />
            </div>
            <Button type="submit" variant="outline" disabled={save.isPending}>
              Save
            </Button>
          </form>
          {save.error && <p className="text-destructive text-sm">{save.error.message}</p>}
          <div>
            <Button onClick={() => setPublishOpen(true)}>Publish issue</Button>
          </div>
        </div>
      )}

      <Dialog open={publishOpen} onOpenChange={setPublishOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Publish issue {issue.number}?</DialogTitle>
            <DialogDescription>
              Publishing locks the issue: nobody can change its pages afterwards. The page order is
              shuffled once (each member’s pages keep their order), the table of contents is
              created, and issue {issue.number + 1} opens right away. Unfinished pages are published
              as they are.
            </DialogDescription>
          </DialogHeader>
          {publish.error && <p className="text-destructive text-sm">{publish.error.message}</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPublishOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => publish.mutate()} disabled={publish.isPending}>
              Publish now
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
