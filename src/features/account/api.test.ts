import { describe, expect, it } from 'vitest'
import { confirmsDeletion, exportFileName } from './api'

describe('account', () => {
  it('names the export file by date', () => {
    expect(exportFileName(new Date('2026-11-28T10:00:00Z'))).toBe('issues-data-2026-11-28.json')
  })

  it('only confirms deletion with the exact email address', () => {
    expect(confirmsDeletion(' Anna@Example.com ', 'anna@example.com')).toBe(true)
    expect(confirmsDeletion('anna@example.co', 'anna@example.com')).toBe(false)
    expect(confirmsDeletion('', 'anna@example.com')).toBe(false)
  })

  it('asks for DELETE when the account has no email', () => {
    expect(confirmsDeletion('delete', undefined)).toBe(true)
    expect(confirmsDeletion('', undefined)).toBe(false)
  })
})
