/** The part of the R2 bucket API that deleting by prefix needs (easy to fake in tests). */
export interface PrefixBucket {
  list(options: { prefix: string; cursor?: string; limit?: number }): Promise<{
    objects: { key: string }[]
    truncated: boolean
    cursor?: string
  }>
  delete(keys: string[]): Promise<void>
}

/**
 * Deletes every object whose key starts with `prefix` (except those `keep` returns true
 * for) and returns how many were deleted. Used when a user deletes their account
 * (prefix `users/<id>/`).
 */
export async function deletePrefix(
  bucket: PrefixBucket,
  prefix: string,
  keep: (key: string) => boolean = () => false,
): Promise<number> {
  if (!prefix.endsWith('/') || prefix.length < 3) {
    throw new Error(`Refusing to delete a prefix that is not a folder: "${prefix}"`)
  }
  let deleted = 0
  let cursor: string | undefined
  do {
    const page = await bucket.list({ prefix, cursor, limit: 1000 })
    const keys = page.objects.map((object) => object.key).filter((key) => !keep(key))
    if (keys.length > 0) {
      await bucket.delete(keys)
      deleted += keys.length
    }
    cursor = page.truncated ? page.cursor : undefined
  } while (cursor)
  return deleted
}
