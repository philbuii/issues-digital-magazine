import { describe, expect, it } from 'vitest'
import { stepForTurn, viewForStep } from './scroll-steps'

describe('scroll steps', () => {
  it('goes to the spread the visitor turned to', () => {
    expect(stepForTurn(2, viewForStep(3), 6)).toBe(3)
    expect(stepForTurn(2, viewForStep(1), 6)).toBe(1)
    expect(stepForTurn(1, viewForStep(0), 6)).toBe(0)
    expect(stepForTurn(5, viewForStep(6), 6)).toBe(6)
  })

  it('opens a closed magazine instead of jumping to its other cover', () => {
    expect(stepForTurn(0, viewForStep(6), 6)).toBe(1)
    expect(stepForTurn(6, viewForStep(0), 6)).toBe(5)
  })
})
