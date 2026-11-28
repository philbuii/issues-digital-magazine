import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { magazineQuery } from '~/features/magazines/api'
import { LookEditor } from '~/features/magazines/components/look-editor'

export const Route = createFileRoute('/_app/look/$magazineId')({
  head: () => ({ meta: [{ title: 'Reader look · Issues' }] }),
  // The preview is 3D and browser-only.
  ssr: false,
  component: LookPage,
})

function LookPage() {
  const { magazineId } = Route.useParams()
  const { user } = Route.useRouteContext()
  const magazine = useQuery(magazineQuery(magazineId))

  if (magazine.isPending) return <p className="text-muted-foreground p-6 text-sm">Loading…</p>
  if (magazine.error)
    return <p className="text-destructive p-6 text-sm">{magazine.error.message}</p>

  return (
    <div className="flex h-[calc(100vh-3rem)] min-h-0 flex-col">
      <div className="border-b px-5 py-2 text-sm">
        <Link
          to="/magazines/$magazineId"
          params={{ magazineId }}
          className="text-muted-foreground hover:text-foreground"
        >
          ← {magazine.data.title}
        </Link>
      </div>
      <LookEditor magazine={magazine.data} userId={user.id} />
    </div>
  )
}
