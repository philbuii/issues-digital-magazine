import { Link } from '@tanstack/react-router'
import type { Issue } from '../api'

export function PublishedIssues({ issues }: { issues: Issue[] }) {
  if (issues.length === 0) return null
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">Published issues</h2>
      <ul className="flex flex-col divide-y rounded-md border">
        {issues.map((issue) => (
          <li key={issue.id}>
            <Link
              to="/read/$issueId"
              params={{ issueId: issue.id }}
              className="hover:bg-accent flex items-center justify-between px-4 py-3"
            >
              <span className="font-medium">
                Issue {issue.number}
                {issue.title ? `: ${issue.title}` : ''}
              </span>
              <span className="text-muted-foreground text-sm">
                {issue.published_at ? new Date(issue.published_at).toLocaleDateString() : ''}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
