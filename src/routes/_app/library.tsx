import { useQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import { libraryQuery } from '~/features/magazines/api'

export const Route = createFileRoute('/_app/library')({
  head: () => ({ meta: [{ title: 'Library · Issues' }] }),
  component: LibraryPage,
})

function LibraryPage() {
  const library = useQuery(libraryQuery())

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-10 px-6 py-10">
      <div className="flex flex-col gap-2">
        <h1 className="font-serif text-3xl tracking-tight">Library</h1>
        <p className="text-muted-foreground text-sm">
          Every published issue of your magazines. Issues publish themselves when their deadline
          passes.
        </p>
      </div>
      {library.isPending && <p className="text-muted-foreground text-sm">Loading…</p>}
      {library.error && <p className="text-destructive text-sm">{library.error.message}</p>}
      {library.data?.length === 0 && (
        <p className="text-muted-foreground text-sm">Nothing published yet.</p>
      )}
      {library.data?.map((shelf) => (
        <section key={shelf.magazineId} className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">
            <Link
              to="/magazines/$magazineId"
              params={{ magazineId: shelf.magazineId }}
              className="hover:underline"
            >
              {shelf.magazineTitle}
            </Link>
          </h2>
          <ul className="flex flex-col divide-y rounded-md border">
            {shelf.issues.map((issue) => (
              <li key={issue.id}>
                <Link
                  to="/read/$issueId"
                  params={{ issueId: issue.id }}
                  className="hover:bg-accent flex items-center justify-between gap-4 px-4 py-3"
                >
                  <span className="font-medium">
                    Issue {issue.number}
                    {issue.title ? `: ${issue.title}` : ''}
                  </span>
                  <span className="text-muted-foreground text-sm">
                    {issue.spreadCount} double {issue.spreadCount === 1 ? 'page' : 'pages'} ·{' '}
                    {new Date(issue.publishedAt).toLocaleDateString()}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  )
}
