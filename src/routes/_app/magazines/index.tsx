import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { createMagazine, magazineKeys, myMagazinesQuery } from '~/features/magazines/api'

export const Route = createFileRoute('/_app/magazines/')({
  head: () => ({ meta: [{ title: 'Your magazines · Issues' }] }),
  component: MagazinesPage,
})

function MagazinesPage() {
  const { user } = Route.useRouteContext()
  const magazines = useQuery(myMagazinesQuery(user.id))

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-10 px-6 py-10">
      <section className="flex flex-col gap-4">
        <h1 className="font-serif text-3xl tracking-tight">Your magazines</h1>
        {magazines.isPending && <p className="text-muted-foreground text-sm">Loading…</p>}
        {magazines.error && <p className="text-destructive text-sm">{magazines.error.message}</p>}
        {magazines.data?.length === 0 && (
          <p className="text-muted-foreground text-sm">
            No magazines yet. Start one below, or open an invite link from a friend.
          </p>
        )}
        <ul className="flex flex-col divide-y rounded-md border">
          {magazines.data?.map((magazine) => (
            <li key={magazine.id}>
              <Link
                to="/magazines/$magazineId"
                params={{ magazineId: magazine.id }}
                className="hover:bg-accent flex items-center justify-between px-4 py-3"
              >
                <span className="font-medium">{magazine.title}</span>
                <span className="text-muted-foreground text-sm">
                  {magazine.type === 'solo' ? 'Solo' : 'Group'}
                  {magazine.owner_id === user.id ? ' · Owner' : ''}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <NewMagazineForm />
    </main>
  )
}

function NewMagazineForm() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [title, setTitle] = useState('')
  const [type, setType] = useState<'group' | 'solo'>('group')
  const create = useMutation({
    mutationFn: () => createMagazine(title.trim(), type),
    onSuccess: async (magazineId) => {
      await queryClient.invalidateQueries({ queryKey: magazineKeys.all })
      await navigate({ to: '/magazines/$magazineId', params: { magazineId } })
    },
  })

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (title.trim()) create.mutate()
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">Start a magazine</h2>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="magazine-title">Title</Label>
          <Input
            id="magazine-title"
            required
            maxLength={80}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <fieldset className="flex flex-col gap-2 text-sm">
          <legend className="mb-2 font-medium">Who makes it?</legend>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="type"
              checked={type === 'group'}
              onChange={() => setType('group')}
            />
            A group: invite friends, everyone designs their own double pages
          </label>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="type"
              checked={type === 'solo'}
              onChange={() => setType('solo')}
            />
            Just me: a solo magazine
          </label>
        </fieldset>
        {create.error && <p className="text-destructive text-sm">{create.error.message}</p>}
        <div>
          <Button type="submit" disabled={create.isPending}>
            Create magazine
          </Button>
        </div>
      </form>
    </section>
  )
}
