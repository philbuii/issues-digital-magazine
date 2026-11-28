import { describe, expect, it } from 'vitest'
import { fitDistance } from './camera-fit'

describe('fitDistance', () => {
  it('backs off further for a narrow screen than for a wide one', () => {
    expect(fitDistance(0.5, false)).toBeGreaterThan(fitDistance(1.8, false))
  })

  it('comes closer when only one page has to fit', () => {
    expect(fitDistance(0.5, true)).toBeLessThan(fitDistance(0.5, false))
  })

  it('is limited by the page height on very wide screens', () => {
    expect(fitDistance(4, false)).toBeCloseTo(fitDistance(8, false))
  })
})
