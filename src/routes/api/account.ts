import { createFileRoute } from '@tanstack/react-router'
import { getAssetsBucket } from '~/lib/r2/bucket'
import { deletePrefix } from '~/lib/r2/delete-prefix'
import { userPrefix } from '~/lib/r2/keys'
import { getSupabaseServerClient } from '~/lib/supabase/server'

/**
 * DELETE /api/account: deletes the signed-in user's account (GDPR Art. 17).
 *
 * 1. Deletes the user's uploaded files in R2 (everything under `users/<id>/`).
 * 2. Calls `delete_my_account()` as the user; it hands over or deletes their magazines,
 *    deletes their spreads and finally the auth user (see the migration).
 * 3. Deletes the R2 folder once more, in case an upload finished in between.
 *
 * Files go first: if the database step then fails, the user can simply try again. The
 * other way round, files could be left behind with no account to delete them from.
 */
export const Route = createFileRoute('/api/account')({
  server: {
    handlers: {
      DELETE: async ({ request }) => {
        // Only from this app's own pages (cookies would also ride along cross-site).
        const origin = request.headers.get('origin')
        if (origin && origin !== new URL(request.url).origin) {
          return Response.json({ error: 'Forbidden.' }, { status: 403 })
        }

        const supabase = getSupabaseServerClient()
        const { data: auth } = await supabase.auth.getUser()
        const user = auth.user
        if (!user) return Response.json({ error: 'Please log in.' }, { status: 401 })

        const bucket = getAssetsBucket()
        const prefix = userPrefix(user.id)
        await deletePrefix(bucket, prefix)

        const { error } = await supabase.rpc('delete_my_account')
        if (error) return Response.json({ error: error.message }, { status: 500 })

        await deletePrefix(bucket, prefix)
        await supabase.auth.signOut()
        return new Response(null, { status: 204 })
      },
    },
  },
})
