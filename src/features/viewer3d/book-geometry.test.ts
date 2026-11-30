import { describe, expect, it } from 'vitest'
import { bindingFor } from './book-geometry'

describe('bindingFor', () => {
  it('staples thin issues and glues thick ones', () => {
    expect(bindingFor(8)).toBe('saddle')
    expect(bindingFor(16)).toBe('saddle')
    expect(bindingFor(17)).toBe('perfect')
  })
})
