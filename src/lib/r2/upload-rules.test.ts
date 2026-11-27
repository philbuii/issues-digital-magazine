import { describe, expect, it } from 'vitest'
import { checkImageUpload } from './upload-rules'

const MB = 1024 * 1024
const base = {
  originalType: 'image/jpeg',
  originalBytes: 5 * MB,
  editorType: 'image/webp',
  editorBytes: 1 * MB,
  usedBytes: 0,
}

describe('checkImageUpload', () => {
  it('accepts a normal photo', () => {
    expect(checkImageUpload(base)).toEqual({ ok: true, ext: 'jpg' })
  })

  it('rejects other file types', () => {
    expect(checkImageUpload({ ...base, originalType: 'image/svg+xml' })).toMatchObject({
      status: 415,
    })
    expect(checkImageUpload({ ...base, editorType: 'image/png' })).toMatchObject({ status: 415 })
  })

  it('rejects images over 20 MB', () => {
    expect(checkImageUpload({ ...base, originalBytes: 21 * MB })).toMatchObject({ status: 413 })
  })

  it('enforces the 100 MB storage quota', () => {
    expect(checkImageUpload({ ...base, usedBytes: 95 * MB })).toMatchObject({ status: 413 })
    expect(checkImageUpload({ ...base, usedBytes: 90 * MB })).toMatchObject({ ok: true })
  })
})
