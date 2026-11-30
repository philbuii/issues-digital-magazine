import { describe, expect, it } from 'vitest'
import { inviteLink, inviteStatus, joinCodeFromRedirect, parseInviteRequest } from './rules'

describe('parseInviteRequest', () => {
  it('trims and lower-cases', () => {
    expect(parseInviteRequest({ name: ' Kim ', email: ' Kim@Example.com ', message: ' ' })).toEqual(
      { name: 'Kim', email: 'kim@example.com' },
    )
  })
  it('keeps a message', () => {
    expect(parseInviteRequest({ name: 'Kim', email: 'k@x.de', message: 'Hi' }).message).toBe('Hi')
  })
  it('rejects bad input', () => {
    expect(() => parseInviteRequest(null)).toThrow()
    expect(() => parseInviteRequest({ name: '', email: 'k@x.de' })).toThrow(/name/)
    expect(() => parseInviteRequest({ name: 'Kim', email: 'nope' })).toThrow(/email/)
    expect(() =>
      parseInviteRequest({ name: 'Kim', email: 'k@x.de', message: 'x'.repeat(501) }),
    ).toThrow(/message/)
  })
})

describe('joinCodeFromRedirect', () => {
  it('finds the code of a magazine invite', () => {
    expect(joinCodeFromRedirect('/join/abc123')).toBe('abc123')
    expect(joinCodeFromRedirect('/join/abc123?x=1')).toBe('abc123')
  })
  it('ignores other pages', () => {
    expect(joinCodeFromRedirect('/magazines')).toBeUndefined()
    expect(joinCodeFromRedirect('/join/')).toBeUndefined()
    expect(joinCodeFromRedirect('/join/a/b')).toBeUndefined()
  })
})

describe('inviteLink', () => {
  it('builds the sign-up link', () => {
    expect(inviteLink('https://issuesmag.app', 'abc')).toBe('https://issuesmag.app/invite/abc')
  })
})

describe('inviteStatus', () => {
  const base = { revoked_at: null, expires_at: null, max_uses: null, use_count: 0 }
  const now = new Date('2026-12-01T00:00:00Z')
  it('labels invites', () => {
    expect(inviteStatus(base, now)).toBe('active')
    expect(inviteStatus({ ...base, revoked_at: '2026-11-01T00:00:00Z' }, now)).toBe('revoked')
    expect(inviteStatus({ ...base, expires_at: '2026-11-30T00:00:00Z' }, now)).toBe('expired')
    expect(inviteStatus({ ...base, max_uses: 1, use_count: 1 }, now)).toBe('used')
  })
})
