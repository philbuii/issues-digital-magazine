import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { Button } from '~/components/ui/button'
import { inviteQuery, joinMagazine, magazineKeys } from '~/features/magazines/api'

export const Route = createFileRoute('/_app/join/$code')({
  head: () => ({ meta: [{ title: 'Join a magazine · Issues' }] }),
  component: JoinPage,
})

function JoinPage() {
  const { code } = Route.useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const invite = useQuery(inviteQuery(code))
  const join = useMutation({
    mutationFn: () => joinMagazine(code),
    onSuccess: async (magazineId) => {
      await queryClient.invalidateQueries({ queryKey: magazineKeys.all })
      await navigate({ to: '/magazines/$magazineId', params: { magazineId } })
    },
  })

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-6 py-16">
      {invite.isPending && <p className="text-muted-foreground text-sm">Loading…</p>}
      {invite.error && <p className="text-destructive text-sm">{invite.error.message}</p>}
      {invite.data === null && (
        <>
          <h1 className="text-2xl font-semibold">This invite link doesn’t work</h1>
          <p className="text-muted-foreground text-sm">
            It may have been replaced by a new one. Ask the magazine’s owner for a fresh link.
          </p>
        </>
      )}
      {invite.data && (
        <>
          <p className="text-muted-foreground text-sm">You’re invited to</p>
          <h1 className="font-serif text-4xl tracking-tight">{invite.data.title}</h1>
          {invite.data.is_member ? (
            <Button asChild>
              <Link to="/magazines/$magazineId" params={{ magazineId: invite.data.id }}>
                You’re already a member. Open it
              </Link>
            </Button>
          ) : (
            <Button onClick={() => join.mutate()} disabled={join.isPending}>
              Join magazine
            </Button>
          )}
          {join.error && <p className="text-destructive text-sm">{join.error.message}</p>}
        </>
      )}
    </main>
  )
}
