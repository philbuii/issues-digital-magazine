import { describe, expect, it } from 'vitest'
import { normalizeSupabaseUrl } from './env'

describe('normalizeSupabaseUrl', () => {
  it('keeps a bare project URL', () => {
    expect(normalizeSupabaseUrl('https://abc.supabase.co')).toBe('https://abc.supabase.co')
  })

  it.each([
    'https://abc.supabase.co/',
    ' https://abc.supabase.co ',
    'https://abc.supabase.co/rest/v1',
    'https://abc.supabase.co/rest/v1/',
    'https://abc.supabase.co/auth/v1/',
  ])('strips extra parts from %s', (value) => {
    expect(normalizeSupabaseUrl(value)).toBe('https://abc.supabase.co')
  })

  it('leaves a missing value missing', () => {
    expect(normalizeSupabaseUrl(undefined)).toBeUndefined()
    expect(normalizeSupabaseUrl('')).toBe('')
  })
})
