import { describe, expect, it } from 'vitest'
import { assetIdFromKey, fontKey, imageKey, userPrefix } from './keys'

describe('R2 keys', () => {
  it('builds image keys under the user prefix', () => {
    expect(imageKey('u-1', 'img-9', 'original', 'JPG')).toBe('users/u-1/images/img-9/original.jpg')
    expect(imageKey('u-1', 'img-9', 'texture')).toBe('users/u-1/images/img-9/texture.webp')
  })

  it('builds font keys', () => {
    expect(fontKey('u-1', 'f-2', 'woff2')).toBe('users/u-1/fonts/f-2.woff2')
  })

  it('finds the asset id in a key', () => {
    expect(assetIdFromKey(imageKey('u-1', 'img-9', 'editor'))).toBe('img-9')
    expect(assetIdFromKey(fontKey('u-1', 'f-2', 'ttf'))).toBe('f-2')
    expect(assetIdFromKey('users/u-1/other.txt')).toBeUndefined()
  })

  it('builds the per-user prefix', () => {
    expect(userPrefix('u-1')).toBe('users/u-1/')
  })

  it('rejects ids that could escape the prefix', () => {
    expect(() => userPrefix('')).toThrow()
    expect(() => userPrefix('../u-1')).toThrow()
    expect(() => imageKey('../other', 'x', 'editor')).toThrow()
    expect(() => fontKey('u-1', 'a/b', 'ttf')).toThrow()
  })
})
