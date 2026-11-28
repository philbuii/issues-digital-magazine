import { describe, expect, it } from 'vitest'
import {
  GUTTER_WIDTH,
  LEAF_THICKNESS,
  bindingFor,
  gutterDip,
  leafHeight,
  stackBlockHeights,
} from './book-geometry'

describe('bindingFor', () => {
  it('staples thin issues and glues thick ones', () => {
    expect(bindingFor(8)).toBe('saddle')
    expect(bindingFor(16)).toBe('saddle')
    expect(bindingFor(17)).toBe('perfect')
  })
})

describe('leafHeight', () => {
  it('stacks leaves without overlap on both sides', () => {
    const count = 6
    for (let i = 0; i < count - 1; i++) {
      expect(leafHeight(i, count, 0)).toBeGreaterThan(leafHeight(i + 1, count, 0))
      expect(leafHeight(i, count, 1)).toBeLessThan(leafHeight(i + 1, count, 1))
    }
    expect(leafHeight(count - 1, count, 0)).toBeCloseTo(LEAF_THICKNESS)
  })
})

describe('stackBlockHeights', () => {
  it('grows with the pages on each side and stays under the top leaf', () => {
    const { left, right } = stackBlockHeights(10, 3)
    expect(left).toBeLessThan(leafHeight(2, 10, 1))
    expect(right).toBeLessThan(leafHeight(3, 10, 0))
    expect(right).toBeGreaterThan(left)
    expect(stackBlockHeights(10, 0).left).toBe(0)
  })
})

describe('gutterDip', () => {
  it('bends the paper down to the binding and keeps the stack order', () => {
    expect(gutterDip(0, 0.05, 1)).toBeCloseTo(-0.05)
    expect(gutterDip(GUTTER_WIDTH, 0.05, 1)).toBe(0)
    expect(gutterDip(0.1, 0.05, 0)).toBe(0)
    const s = GUTTER_WIDTH / 3
    const high = 0.05 + gutterDip(s, 0.05, 1)
    const low = 0.04 + gutterDip(s, 0.04, 1)
    expect(high).toBeGreaterThan(low)
  })
})
