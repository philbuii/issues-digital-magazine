import { createServerFn } from '@tanstack/react-start'
import { getRequestUrl } from '@tanstack/react-start/server'
import { getSupabaseServerClient } from '~/lib/supabase/server'
import { inviteEmail, inviteRequestNotification } from './emails'
import { inviteLink, parseInviteRequest } from './rules'

/**
 * Invite request flow. These run on the server because they send email with a secret key.
 * Database rules (who may approve, rate limits) live in SQL; the Supabase client here
 * acts as the caller (anon on the landing page, the signed-in admin on /invites).
 */

/** Landing page form: stores the request and tells the admin. */
export const submitInviteRequest = createServerFn({ method: 'POST' })
  .validator(parseInviteRequest)
  .handler(async ({ data }) => {
    const supabase = getSupabaseServerClient()
    const { data: isNew, error } = await supabase.rpc('request_invite', {
      p_name: data.name,
      p_email: data.email,
      ...(data.message ? { p_message: data.message } : {}),
    })
    if (error) throw new Error(error.message)
    if (isNew) {
      const { sendEmail, adminNotifyEmail } = await import('./send-email.server')
      const to = adminNotifyEmail()
      if (to) {
        const origin = getRequestUrl().origin
        await sendEmail(to, inviteRequestNotification(data, `${origin}/invites`))
      }
    }
    return { ok: true }
  })

/** Admin approves a request: creates a single-use invite and emails the link. */
export const approveInviteRequest = createServerFn({ method: 'POST' })
  .validator((input: unknown) => {
    const id: unknown =
      typeof input === 'object' && input !== null ? Reflect.get(input, 'id') : null
    if (typeof id !== 'string') throw new Error('Invalid request.')
    return { id }
  })
  .handler(async ({ data }) => {
    const supabase = getSupabaseServerClient()
    const { data: auth } = await supabase.auth.getUser()
    if (!auth.user) throw new Error('Please log in.')
    // approve_invite_request checks that the caller is an admin.
    const { data: rows, error } = await supabase.rpc('approve_invite_request', {
      p_request_id: data.id,
    })
    if (error) throw new Error(error.message)
    const invite = rows[0]
    if (!invite) throw new Error('This request was already answered.')
    const link = inviteLink(getRequestUrl().origin, invite.code)
    const { sendEmail } = await import('./send-email.server')
    const emailed = await sendEmail(invite.email, inviteEmail(invite.name, link))
    return { link, email: invite.email, emailed }
  })
