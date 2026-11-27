import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { Button } from '~/components/ui/button'
import { leaveMagazine, magazineKeys, membersQuery, rotateInviteCode, type Magazine } from '../api'

export function MembersPanel({ magazine, userId }: { magazine: Magazine; userId: string }) {
  const members = useQuery(membersQuery(magazine.id))
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const isOwner = magazine.owner_id === userId
  const [copied, setCopied] = useState(false)

  const inviteUrl =
    magazine.invite_code && typeof window !== 'undefined'
      ? `${window.location.origin}/join/${magazine.invite_code}`
      : null

  const rotate = useMutation({
    mutationFn: () => rotateInviteCode(magazine.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: magazineKeys.detail(magazine.id) }),
  })
  const leave = useMutation({
    mutationFn: () => leaveMagazine(magazine.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: magazineKeys.all })
      await navigate({ to: '/magazines' })
    },
  })

  async function copy() {
    if (!inviteUrl) return
    await navigator.clipboard.writeText(inviteUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">Members</h2>
      <ul className="flex flex-wrap gap-2 text-sm">
        {members.data?.map((member) => (
          <li key={member.user_id} className="rounded-md border px-2 py-1">
            {member.profiles?.display_name ?? 'Member'}
            {member.user_id === magazine.owner_id && (
              <span className="text-muted-foreground"> · owner</span>
            )}
          </li>
        ))}
      </ul>

      {inviteUrl && (
        <div className="flex flex-col gap-2">
          <p className="text-muted-foreground text-sm">
            Invite friends with this link. Anyone who has it can join.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="bg-muted rounded-md border px-2 py-1 text-xs">{inviteUrl}</code>
            <Button size="sm" variant="outline" onClick={() => void copy()}>
              {copied ? 'Copied' : 'Copy link'}
            </Button>
            {isOwner && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => rotate.mutate()}
                disabled={rotate.isPending}
              >
                Make a new link
              </Button>
            )}
          </div>
        </div>
      )}

      {!isOwner && (
        <div>
          <Button
            size="sm"
            variant="ghost"
            disabled={leave.isPending}
            onClick={() => {
              if (
                window.confirm(
                  'Leave this magazine? Your pages in the open issue will be deleted. Pages in published issues stay.',
                )
              ) {
                leave.mutate()
              }
            }}
          >
            Leave magazine
          </Button>
          {leave.error && <p className="text-destructive text-sm">{leave.error.message}</p>}
        </div>
      )}
    </section>
  )
}
