import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import {
  createInvite,
  declineInviteRequest,
  inviteKeys,
  inviteRequestsQuery,
  invitesLeftQuery,
  invitesQuery,
  isAdminQuery,
  revokeInvite,
  type InviteRequest,
  type SignupInvite,
} from '~/features/invites/api'
import { inviteLink, inviteStatus } from '~/features/invites/rules'
import { approveInviteRequest } from '~/features/invites/server'

export const Route = createFileRoute('/_app/invites')({
  head: () => ({ meta: [{ title: 'Invite friends · Issues' }] }),
  component: InvitesPage,
})

function InvitesPage() {
  const isAdmin = useQuery(isAdminQuery())
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-10 px-6 py-10">
      <div className="flex flex-col gap-2">
        <h1 className="font-serif text-3xl tracking-tight">Invite friends</h1>
        <p className="text-muted-foreground text-sm">
          Issues is invite-only for now. Create a link for a friend and send it to them; it works
          for one person.
        </p>
      </div>
      {isAdmin.data === true && <RequestsSection />}
      <CreateInviteSection isAdmin={isAdmin.data === true} />
      <InviteListSection isAdmin={isAdmin.data === true} />
    </main>
  )
}

function RequestsSection() {
  const queryClient = useQueryClient()
  const requests = useQuery(inviteRequestsQuery())
  const [sent, setSent] = useState<{ email: string; link: string; emailed: boolean } | null>(null)
  const refresh = () => queryClient.invalidateQueries({ queryKey: inviteKeys.all })
  const approve = useMutation({
    mutationFn: (request: InviteRequest) => approveInviteRequest({ data: { id: request.id } }),
    onSuccess: async (result) => {
      setSent(result)
      await refresh()
    },
  })
  const decline = useMutation({ mutationFn: declineInviteRequest, onSuccess: refresh })

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">Requests</h2>
      <p className="text-muted-foreground text-sm">
        People who asked for an invite on the start page. Accepting emails them a personal link;
        either way the request is then deleted.
      </p>
      {sent && (
        <p className="bg-secondary rounded-md p-3 text-sm" role="status">
          {sent.emailed ? (
            <>Invite emailed to {sent.email}.</>
          ) : (
            <>
              The email couldn’t be sent. Send this link to {sent.email} yourself:{' '}
              <CopyLink link={sent.link} />
            </>
          )}
        </p>
      )}
      {requests.isPending && <p className="text-muted-foreground text-sm">Loading…</p>}
      {requests.error && <p className="text-destructive text-sm">{requests.error.message}</p>}
      {requests.data?.length === 0 && (
        <p className="text-muted-foreground text-sm">No open requests.</p>
      )}
      <ul className="flex flex-col divide-y rounded-md border">
        {requests.data?.map((request) => (
          <li key={request.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-start">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <p className="text-sm font-medium">
                {request.name} <span className="text-muted-foreground">· {request.email}</span>
              </p>
              {request.message && (
                <p className="text-muted-foreground text-sm break-words">{request.message}</p>
              )}
              <p className="text-muted-foreground text-xs">
                {new Date(request.created_at).toLocaleDateString()}
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                disabled={approve.isPending || decline.isPending}
                onClick={() => approve.mutate(request)}
              >
                Accept
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={approve.isPending || decline.isPending}
                onClick={() => decline.mutate(request.id)}
              >
                Decline
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {(approve.error ?? decline.error) && (
        <p role="alert" className="text-destructive text-sm">
          {(approve.error ?? decline.error)?.message}
        </p>
      )}
    </section>
  )
}

function CreateInviteSection({ isAdmin }: { isAdmin: boolean }) {
  const queryClient = useQueryClient()
  const left = useQuery(invitesLeftQuery())
  const [note, setNote] = useState('')
  const [manyPeople, setManyPeople] = useState(false)
  const [created, setCreated] = useState<SignupInvite | null>(null)
  const create = useMutation({
    mutationFn: () =>
      createInvite({
        note,
        maxUses: isAdmin && manyPeople ? null : 1,
        expiresInDays: 30,
      }),
    onSuccess: async (invite) => {
      setCreated(invite)
      setNote('')
      await queryClient.invalidateQueries({ queryKey: inviteKeys.all })
    },
  })

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    create.mutate()
  }

  const noneLeft = left.data === 0

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">New invite link</h2>
      <p className="text-muted-foreground text-sm">
        {left.data === null || left.data === undefined
          ? 'Links work for 30 days.'
          : `You can invite ${left.data} more ${left.data === 1 ? 'person' : 'people'}. Links work for 30 days; withdrawing an unused one gives it back.`}
      </p>
      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor="invite-note">Who is it for? (only you see this)</Label>
          <Input
            id="invite-note"
            maxLength={80}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={noneLeft}
          />
        </div>
        {isAdmin && (
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={manyPeople}
              onChange={(e) => setManyPeople(e.target.checked)}
            />
            Several people can use this link (e.g. for a group chat)
          </label>
        )}
        <div>
          <Button type="submit" disabled={create.isPending || noneLeft}>
            Create link
          </Button>
        </div>
      </form>
      {create.error && (
        <p role="alert" className="text-destructive text-sm">
          {create.error.message}
        </p>
      )}
      {created && (
        <p className="bg-secondary rounded-md p-3 text-sm" role="status">
          Your new link: <CopyLink link={inviteLink(window.location.origin, created.code)} />
        </p>
      )}
    </section>
  )
}

function InviteListSection({ isAdmin }: { isAdmin: boolean }) {
  const queryClient = useQueryClient()
  const invites = useQuery(invitesQuery())
  const revoke = useMutation({
    mutationFn: revokeInvite,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: inviteKeys.all }),
  })
  if (!invites.data?.length) return null

  const label = {
    active: 'Open',
    used: 'Used',
    expired: 'Expired',
    revoked: 'Withdrawn',
  } as const

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">
        {isAdmin ? 'All invite links' : 'Your invite links'}
      </h2>
      <ul className="flex flex-col divide-y rounded-md border">
        {invites.data.map((invite) => {
          const status = inviteStatus(invite)
          return (
            <li key={invite.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="text-sm font-medium">{invite.note ?? 'Invite link'}</p>
                <p className="text-muted-foreground text-xs">
                  {label[status]}
                  {invite.max_uses === null
                    ? ` · used ${invite.use_count}×`
                    : invite.max_uses > 1
                      ? ` · ${invite.use_count} of ${invite.max_uses}`
                      : ''}
                  {invite.expires_at && status === 'active'
                    ? ` · until ${new Date(invite.expires_at).toLocaleDateString()}`
                    : ''}
                </p>
              </div>
              {status === 'active' && (
                <div className="flex items-center gap-2">
                  <CopyLink link={inviteLink(window.location.origin, invite.code)} />
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={revoke.isPending}
                    onClick={() => revoke.mutate(invite.id)}
                  >
                    Withdraw
                  </Button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {revoke.error && (
        <p role="alert" className="text-destructive text-sm">
          {revoke.error.message}
        </p>
      )}
    </section>
  )
}

function CopyLink({ link }: { link: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <code className="text-xs break-all">{link}</code>
      <Button
        size="sm"
        variant="outline"
        onClick={() =>
          void navigator.clipboard.writeText(link).then(() => {
            setCopied(true)
          })
        }
      >
        {copied ? 'Copied' : 'Copy'}
      </Button>
    </span>
  )
}
