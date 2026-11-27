import { describe, expect, it } from 'vitest'
import { deletePrefix, type PrefixBucket } from './delete-prefix'

function fakeBucket(keys: string[], pageSize = 2) {
  const stored = new Set(keys)
  const bucket: PrefixBucket = {
    list({ prefix, cursor }) {
      // The cursor is the last key returned, so deleting doesn't shift later pages (as in R2).
      const matching = [...stored]
        .filter((key) => key.startsWith(prefix) && (!cursor || key > cursor))
        .sort()
      const page = matching.slice(0, pageSize)
      const truncated = matching.length > pageSize
      return Promise.resolve({
        objects: page.map((key) => ({ key })),
        truncated,
        cursor: truncated ? page[page.length - 1] : undefined,
      })
    },
    delete(toDelete) {
      for (const key of toDelete) stored.delete(key)
      return Promise.resolve()
    },
  }
  return { bucket, stored }
}

describe('deletePrefix', () => {
  it('deletes every object under the prefix, across pages', async () => {
    const { bucket, stored } = fakeBucket(
      [
        'users/a/images/1/original.png',
        'users/a/images/1/editor.webp',
        'users/a/images/2/original.jpg',
        'users/a/fonts/3.woff2',
        'users/ab/images/9/original.png',
        'users/b/images/4/editor.webp',
      ],
      1,
    )
    expect(await deletePrefix(bucket, 'users/a/')).toBe(4)
    expect([...stored].filter((key) => key.startsWith('users/a/'))).toEqual([])
    expect(stored.has('users/ab/images/9/original.png')).toBe(true)
    expect(stored.has('users/b/images/4/editor.webp')).toBe(true)
  })

  it('keeps the objects the filter asks for', async () => {
    const { bucket, stored } = fakeBucket(
      ['users/a/images/1/original.png', 'users/a/images/1/editor.webp', 'users/a/images/2/x.png'],
      1,
    )
    expect(await deletePrefix(bucket, 'users/a/', (key) => key.includes('/images/1/'))).toBe(1)
    expect([...stored].sort()).toEqual([
      'users/a/images/1/editor.webp',
      'users/a/images/1/original.png',
    ])
  })

  it('does nothing when the folder is empty', async () => {
    const { bucket } = fakeBucket(['users/b/x'])
    expect(await deletePrefix(bucket, 'users/a/')).toBe(0)
  })

  it('refuses prefixes that are not a folder', async () => {
    const { bucket } = fakeBucket([])
    await expect(deletePrefix(bucket, 'users/a')).rejects.toThrow()
    await expect(deletePrefix(bucket, '/')).rejects.toThrow()
  })
})
