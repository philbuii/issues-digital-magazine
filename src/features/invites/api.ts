import { queryOptions } from '@tanstack/react-query'
import { getSupabaseBrowserClient } from '~/lib/supabase/client'
import type { Tables } from '~/lib/supabase/database.types'
import { check, unwrap } from '~/lib/supabase/unwrap'

/** Browser-side data access for invites. RLS and the SQL functions decide who may do what. */
const db = () => getSupabaseBrowserClient()

export type SignupInvite = Tables<'signup_invites'>
export type InviteRequest = Tables<'invite_requests'>

export const inviteKeys = {
  all: ['signup-invites'] as const,
  isAdmin: () => [...inviteKeys.all, 'is-admin'] as const,
  list: () => [...inviteKeys.all, 'list'] as const,
  requests: () => [...inviteKeys.all, 'requests'] as const,
  left: () => [...inviteKeys.all, 'left'] as const,
  valid: (code: string) => [...inviteKeys.all, 'valid', code] as const,
}

export function isAdminQuery() {
  return queryOptions({
    queryKey: inviteKeys.isAdmin(),
    queryFn: async () => unwrap(await db().rpc('is_app_admin')),
    staleTime: Infinity,
  })
}

/** How many invite links the user may still create; null = no limit (admins). */
export function invitesLeftQuery() {
  return queryOptions({
    queryKey: inviteKeys.left(),
    queryFn: async () => {
      const { data, error } = await db().rpc('my_invites_left')
      if (error) throw new Error(error.message)
      return data
    },
  })
}

/** The user's own invites (admins: everyone's). */
export function invitesQuery() {
  return queryOptions({
    queryKey: inviteKeys.list(),
    queryFn: async () =>
      unwrap(
        await db().from('signup_invites').select('*').order('created_at', { ascending: false }),
      ),
  })
}

export function inviteRequestsQuery() {
  return queryOptions({
    queryKey: inviteKeys.requests(),
    queryFn: async () =>
      unwrap(
        await db().from('invite_requests').select('*').order('created_at', { ascending: true }),
      ),
  })
}

/** Works signed out too: may this code create an account? */
export function inviteValidQuery(code: string) {
  return queryOptions({
    queryKey: inviteKeys.valid(code),
    queryFn: async () => unwrap(await db().rpc('signup_invite_is_valid', { p_code: code })),
  })
}

export async function createInvite(options: {
  note: string
  maxUses: number | null
  expiresInDays: number | null
}) {
  const expiresAt =
    options.expiresInDays === null
      ? undefined
      : new Date(Date.now() + options.expiresInDays * 86_400_000).toISOString()
  return unwrap(
    await db().rpc('create_signup_invite', {
      p_note: options.note,
      // null = any number of people (the SQL default is 1, so always pass it).
      p_max_uses: options.maxUses,
      ...(expiresAt ? { p_expires_at: expiresAt } : {}),
    }),
  )
}

export async function revokeInvite(inviteId: string) {
  check(await db().rpc('revoke_signup_invite', { p_invite_id: inviteId }))
}

export async function declineInviteRequest(requestId: string) {
  check(await db().rpc('decline_invite_request', { p_request_id: requestId }))
}
