/**
 * Object keys in the R2 bucket. Everything a user uploads lives under their own prefix,
 * so storage quotas and deletes can work per user.
 *
 *   users/<userId>/images/<assetId>/original.<ext>
 *   users/<userId>/images/<assetId>/<variant>.webp
 *   users/<userId>/fonts/<assetId>.<ext>
 */
export type ImageVariant = 'original' | 'editor' | 'texture'

const SAFE_ID = /^[A-Za-z0-9-]+$/
const SAFE_EXT = /^[a-z0-9]+$/

function assertSafe(value: string, pattern: RegExp, label: string) {
  if (!pattern.test(value)) throw new Error(`Invalid ${label}: ${value}`)
}

/** Everything one user uploaded lives under this prefix (used to delete an account). */
export function userPrefix(userId: string) {
  assertSafe(userId, SAFE_ID, 'user id')
  return `users/${userId}/`
}

export function imageKey(userId: string, assetId: string, variant: ImageVariant, ext = 'webp') {
  assertSafe(userId, SAFE_ID, 'user id')
  assertSafe(assetId, SAFE_ID, 'asset id')
  const extension = variant === 'original' ? ext.toLowerCase() : 'webp'
  assertSafe(extension, SAFE_EXT, 'extension')
  return `users/${userId}/images/${assetId}/${variant}.${extension}`
}

export function fontKey(userId: string, assetId: string, ext: 'ttf' | 'otf' | 'woff2') {
  assertSafe(userId, SAFE_ID, 'user id')
  assertSafe(assetId, SAFE_ID, 'asset id')
  return `users/${userId}/fonts/${assetId}.${ext}`
}

/** The asset id an object key belongs to (images/<id>/... or fonts/<id>.<ext>), if any. */
export function assetIdFromKey(key: string): string | undefined {
  return /^users\/[A-Za-z0-9-]+\/(?:images\/([A-Za-z0-9-]+)\/|fonts\/([A-Za-z0-9-]+)\.)/
    .exec(key)
    ?.slice(1)
    .find((id) => id !== undefined)
}

export const UPLOAD_LIMITS = {
  imageBytes: 20 * 1024 * 1024,
  fontBytes: 5 * 1024 * 1024,
  freeTierBytesPerUser: 100 * 1024 * 1024,
} as const
