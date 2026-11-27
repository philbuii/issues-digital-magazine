import { describe, expect, it } from 'vitest'
import { safeRedirectPath } from './auth'

describe('safeRedirectPath', () => {
  it('keeps paths inside the app', () => {
    expect(safeRedirectPath('/join/abc')).toBe('/join/abc')
  })

  it('falls back for anything else', () => {
    expect(safeRedirectPath(undefined)).toBe('/magazines')
    expect(safeRedirectPath('https://evil.example')).toBe('/magazines')
    expect(safeRedirectPath('//evil.example')).toBe('/magazines')
    expect(safeRedirectPath('/\\evil.example')).toBe('/magazines')
  })
})
