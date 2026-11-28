import { Link } from '@tanstack/react-router'
import type { Issue } from '../api'

/**
 * The magazine's published issues. With `unread` (group magazines), each issue also links
 * to its discussion and shows how many comments are new.
 */
export function PublishedIssues({
  issues,
  unread,
}: {
  issues: Issue[]
  unread?: Map<string, number>
}) {
  if (issues.length === 0) return null
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">Published issues</h2>
      <ul className="flex flex-col divide-y rounded-md border">
        {issues.map((issue) => {
          const newComments = unread?.get(issue.id) ?? 0
          return (
            <li key={issue.id} className="flex items-center">
              <Link
                to="/read/$issueId"
                params={{ issueId: issue.id }}
                className="hover:bg-accent flex flex-1 items-center justify-between gap-2 px-4 py-3"
              >
                <span className="font-medium">
                  Issue {issue.number}
                  {issue.title ? `: ${issue.title}` : ''}
                </span>
                <span className="text-muted-foreground text-sm">
                  {issue.published_at ? new Date(issue.published_at).toLocaleDateString() : ''}
                </span>
              </Link>
              {unread && (
                <Link
                  to="/discussion/$issueId"
                  params={{ issueId: issue.id }}
                  className="hover:bg-accent flex items-center gap-2 self-stretch border-l px-4 text-sm"
                >
                  Discussion
                  {newComments > 0 && (
                    <span
                      className="bg-primary text-primary-foreground rounded-full px-1.5 text-xs"
                      aria-label={`${newComments} new`}
                    >
                      {newComments}
                    </span>
                  )}
                </Link>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
