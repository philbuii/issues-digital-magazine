import { describe, expect, it } from 'vitest'
import { pathFromEmailRedirect, safeRedirectPath } from './auth'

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

describe('pathFromEmailRedirect', () => {
  const origin = 'https://issuesmag.app'

  it('unwraps our own callback URL', () => {
    expect(
      pathFromEmailRedirect('https://issuesmag.app/auth/callback?redirect=%2Fjoin%2Fabc', origin),
    ).toBe('/join/abc')
    expect(pathFromEmailRedirect('https://issuesmag.app', origin)).toBe('/magazines')
  })

  it('keeps other in-app paths', () => {
    expect(pathFromEmailRedirect('https://issuesmag.app/account?tab=1', origin)).toBe(
      '/account?tab=1',
    )
  })

  it('falls back for missing, broken or foreign URLs', () => {
    expect(pathFromEmailRedirect(undefined, origin)).toBe('/magazines')
    expect(pathFromEmailRedirect('', origin)).toBe('/magazines')
    expect(pathFromEmailRedirect('https://evil.example/join/abc', origin)).toBe('/magazines')
    expect(pathFromEmailRedirect('http://[::1', origin)).toBe('/magazines')
  })
})
