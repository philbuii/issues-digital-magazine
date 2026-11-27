import { UPLOAD_LIMITS } from '~/lib/r2/keys'
import { IMAGE_TYPES } from '~/lib/r2/upload-rules'
import { makeEditorVariant } from './image-processing'

/** Uploads an image (original + WebP editor version) and returns its asset id. */
export async function uploadImage(file: File): Promise<string> {
  if (!IMAGE_TYPES[file.type]) {
    throw new Error('Please choose a JPEG, PNG, WebP, GIF or AVIF image.')
  }
  if (file.size > UPLOAD_LIMITS.imageBytes) {
    throw new Error('Images can be at most 20 MB.')
  }
  const { blob, natural } = await makeEditorVariant(file)
  const form = new FormData()
  form.append('original', file)
  form.append('editor', new File([blob], 'editor.webp', { type: 'image/webp' }))
  form.append('width', String(natural.width))
  form.append('height', String(natural.height))

  const response = await fetch('/api/assets', { method: 'POST', body: form })
  const body: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const message = readString(body, 'error')
    throw new Error(message ?? 'Upload failed.')
  }
  const id = readString(body, 'id')
  if (!id) throw new Error('Upload failed.')
  return id
}

function readString(body: unknown, key: string): string | undefined {
  if (typeof body !== 'object' || body === null || !(key in body)) return undefined
  const value: unknown = Reflect.get(body, key)
  return typeof value === 'string' ? value : undefined
}
