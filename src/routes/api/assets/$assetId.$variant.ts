import { createFileRoute } from '@tanstack/react-router'
import { getAssetsBucket } from '~/lib/r2/bucket'
import { imageKey } from '~/lib/r2/keys'
import { UUID_PATTERN } from '~/lib/r2/upload-rules'
import { getSupabaseServerClient } from '~/lib/supabase/server'

/**
 * GET /api/assets/:assetId/:variant: serves an uploaded image from R2. Access follows
 * row-level security on `assets`: your own uploads, plus images used in designs you
 * are allowed to see (so other members' images appear only after publishing).
 */
export const Route = createFileRoute('/api/assets/$assetId/$variant')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const { assetId, variant } = params
        if (!UUID_PATTERN.test(assetId) || (variant !== 'editor' && variant !== 'original')) {
          return new Response('Not found', { status: 404 })
        }

        const supabase = getSupabaseServerClient()
        const { data: auth } = await supabase.auth.getUser()
        if (!auth.user) return new Response('Please log in', { status: 401 })

        const { data: asset } = await supabase
          .from('assets')
          .select('id, folder_id, ext, type')
          .eq('id', assetId)
          .maybeSingle()
        if (!asset || asset.type !== 'image') return new Response('Not found', { status: 404 })

        const key =
          variant === 'original'
            ? imageKey(asset.folder_id, asset.id, 'original', asset.ext)
            : imageKey(asset.folder_id, asset.id, 'editor')
        const object = await getAssetsBucket().get(key)
        if (!object) return new Response('Not found', { status: 404 })

        const headers = new Headers()
        object.writeHttpMetadata(headers)
        headers.set('etag', object.httpEtag)
        // Asset files never change, but access can: cache only in the user's browser.
        headers.set('cache-control', 'private, max-age=31536000, immutable')
        return new Response(object.body, { headers })
      },
    },
  },
})
