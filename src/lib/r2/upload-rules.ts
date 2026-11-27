import { UPLOAD_LIMITS } from './keys'

/** Image types accepted as originals, and the file extension each is stored with. */
export const IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
}

export type UploadCheck = { ok: true; ext: string } | { ok: false; status: number; error: string }

/**
 * Checks an image upload: the original (kept as is) plus the browser-made WebP
 * "editor" version used in the editor and 3D view.
 */
export function checkImageUpload(input: {
  originalType: string
  originalBytes: number
  editorType: string
  editorBytes: number
  usedBytes: number
}): UploadCheck {
  const ext = IMAGE_TYPES[input.originalType]
  if (!ext) {
    return { ok: false, status: 415, error: 'Please upload a JPEG, PNG, WebP, GIF or AVIF image.' }
  }
  if (input.editorType !== 'image/webp') {
    return { ok: false, status: 415, error: 'The editor version must be WebP.' }
  }
  if (input.originalBytes <= 0 || input.editorBytes <= 0) {
    return { ok: false, status: 400, error: 'The file is empty.' }
  }
  if (
    input.originalBytes > UPLOAD_LIMITS.imageBytes ||
    input.editorBytes > UPLOAD_LIMITS.imageBytes
  ) {
    return { ok: false, status: 413, error: 'Images can be at most 20 MB.' }
  }
  const total = input.usedBytes + input.originalBytes + input.editorBytes
  if (total > UPLOAD_LIMITS.freeTierBytesPerUser) {
    return { ok: false, status: 413, error: 'Your storage is full (100 MB on the free plan).' }
  }
  return { ok: true, ext }
}

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
