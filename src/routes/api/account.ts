import { createFileRoute } from '@tanstack/react-router'
import { getAssetsBucket } from '~/lib/r2/bucket'
import { deletePrefix } from '~/lib/r2/delete-prefix'
import { assetIdFromKey, userPrefix } from '~/lib/r2/keys'
import { getSupabaseServerClient } from '~/lib/supabase/server'

/**
 * DELETE /api/account: deletes the signed-in user's account (GDPR Art. 17).
 * Body (JSON, optional): `{ "keepPublished": true }` keeps the user's pages in published
 * issues anonymously, with the images they use (see delete_my_account() in the migration).
 *
 * Default: deletes the user's R2 folder (`users/<id>/`), calls `delete_my_account()`, then
 * deletes the folder once more in case an upload finished in between. Files go first: if
 * the database step fails, the user can simply try again.
 *
 * keepPublished: the database decides which uploads stay, so it goes first; then every
 * other file in the folder is deleted.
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

        const body: unknown = await request.json().catch(() => null)
        const keepPublished =
          typeof body === 'object' &&
          body !== null &&
          'keepPublished' in body &&
          body.keepPublished === true

        const bucket = getAssetsBucket()
        const prefix = userPrefix(user.id)
        if (!keepPublished) await deletePrefix(bucket, prefix)

        const { data: keptIds, error } = await supabase.rpc('delete_my_account', {
          p_keep_published: keepPublished,
        })
        if (error) return Response.json({ error: error.message }, { status: 500 })

        const kept = new Set(keptIds)
        await deletePrefix(bucket, prefix, (key) => {
          const assetId = assetIdFromKey(key)
          return assetId !== undefined && kept.has(assetId)
        })
        await supabase.auth.signOut()
        return new Response(null, { status: 204 })
      },
    },
  },
})
