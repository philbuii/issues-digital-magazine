import { describe, expect, it } from 'vitest'
import { hasPlaceholders } from './operator'

describe('operator details', () => {
  it('detects unfilled placeholders', () => {
    expect(hasPlaceholders({ name: '[VORNAME NACHNAME]', city: 'Berlin' })).toBe(true)
    expect(hasPlaceholders({ name: 'Erika Mustermann', city: '10115 Berlin' })).toBe(false)
  })
})
