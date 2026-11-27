import { createFileRoute } from '@tanstack/react-router'
import { getAssetsBucket } from '~/lib/r2/bucket'
import { imageKey } from '~/lib/r2/keys'
import { checkImageUpload } from '~/lib/r2/upload-rules'
import { getSupabaseServerClient } from '~/lib/supabase/server'

/**
 * POST /api/assets: upload an image (multipart form: `original`, `editor`, `width`,
 * `height`). The browser makes the WebP `editor` version; both go to R2 under the
 * user's folder, and a row in `assets` records it (inserted as the user, under RLS).
 */
export const Route = createFileRoute('/api/assets')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const supabase = getSupabaseServerClient()
        const { data: auth } = await supabase.auth.getUser()
        const user = auth.user
        if (!user) return Response.json({ error: 'Please sign in.' }, { status: 401 })

        const form = await request.formData().catch(() => null)
        const original = form?.get('original')
        const editor = form?.get('editor')
        if (!(original instanceof File) || !(editor instanceof File)) {
          return Response.json({ error: 'Missing file.' }, { status: 400 })
        }
        const width = Number(form?.get('width'))
        const height = Number(form?.get('height'))

        const { data: usedBytes, error: usageError } = await supabase.rpc('my_storage_bytes')
        if (usageError) return Response.json({ error: usageError.message }, { status: 500 })

        const verdict = checkImageUpload({
          originalType: original.type,
          originalBytes: original.size,
          editorType: editor.type,
          editorBytes: editor.size,
          usedBytes: usedBytes ?? 0,
        })
        if (!verdict.ok) return Response.json({ error: verdict.error }, { status: verdict.status })

        const id = crypto.randomUUID()
        const bucket = getAssetsBucket()
        const originalKey = imageKey(user.id, id, 'original', verdict.ext)
        const editorKey = imageKey(user.id, id, 'editor')
        await bucket.put(originalKey, original.stream(), {
          httpMetadata: { contentType: original.type },
        })
        await bucket.put(editorKey, editor.stream(), {
          httpMetadata: { contentType: 'image/webp' },
        })

        const { error } = await supabase.from('assets').insert({
          id,
          owner_id: user.id,
          type: 'image',
          ext: verdict.ext,
          mime_type: original.type,
          size_bytes: original.size + editor.size,
          width: Number.isFinite(width) && width > 0 ? Math.round(width) : null,
          height: Number.isFinite(height) && height > 0 ? Math.round(height) : null,
        })
        if (error) {
          await bucket.delete([originalKey, editorKey])
          return Response.json({ error: error.message }, { status: 500 })
        }
        return Response.json({ id }, { status: 201 })
      },
    },
  },
})
