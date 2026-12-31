import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { useMemo } from 'react'
import { issueQuery, publishedSpreadsQuery } from '~/features/magazines/api'
import { parseTableOfContents } from '~/features/magazines/table-of-contents'
import { PrintView } from '~/features/print/components/print-view'
import { parseDesign } from '~/lib/design'

export const Route = createFileRoute('/_app/print/$issueId')({
  head: () => ({ meta: [{ title: 'Print PDF · Issues' }] }),
  component: PrintPage,
})

function PrintPage() {
  const { issueId } = Route.useParams()
  const issue = useQuery(issueQuery(issueId))
  const published = issue.data?.status === 'published'
  const spreads = useQuery({ ...publishedSpreadsQuery(issueId), enabled: published })

  const data = useMemo(() => {
    if (!issue.data || !spreads.data) return null
    const toc = parseTableOfContents(issue.data.table_of_contents)
    const spreadTitles = new Map<string, string>([['cover', 'Cover']])
    for (const entry of toc) {
      const name = entry.title || entry.ownerName
      spreadTitles.set(entry.spreadId, `Pages ${entry.firstPage}–${entry.lastPage}: ${name}`)
    }
    const magazine = issue.data.magazines?.title ?? 'Issues'
    return {
      title: `${magazine} – Issue ${issue.data.number} – print`,
      cover: parseDesign(issue.data.cover_design),
      spreads: spreads.data.map((spread) => ({ key: spread.id, design: spread.design })),
      spreadTitles,
    }
  }, [issue.data, spreads.data])

  if (issue.isPending) return <p className="text-muted-foreground p-6 text-sm">Loading…</p>
  if (issue.error) return <p className="text-destructive p-6 text-sm">{issue.error.message}</p>
  if (!published) {
    return <p className="p-6 text-sm">The print PDF is available once the issue is published.</p>
  }
  if (spreads.error) return <p className="text-destructive p-6 text-sm">{spreads.error.message}</p>
  if (!data) return <p className="text-muted-foreground p-6 text-sm">Loading…</p>

  return (
    <PrintView
      title={data.title}
      backTo={{ issueId }}
      cover={data.cover}
      spreads={data.spreads}
      spreadTitles={data.spreadTitles}
    />
  )
}
