import { describe, expect, it } from 'vitest'
import { seededRandom } from './page-order'
import { planPublication, type PublishCandidate } from './publish'

const candidate = (
  id: string,
  owner: string,
  minute: number,
  isEmpty = false,
): PublishCandidate => ({
  id,
  owner_id: owner,
  owner_name: owner.toUpperCase(),
  title: '',
  created_at: new Date(Date.UTC(2026, 10, 1, 12, minute)).toISOString(),
  is_empty: isEmpty,
})

describe('planPublication', () => {
  it('refuses a completely empty issue', () => {
    expect(planPublication([candidate('a', 'x', 1, true)], { coverIsEmpty: true })).toEqual({
      ok: false,
      reason: 'empty',
    })
    expect(planPublication([], { coverIsEmpty: true }).ok).toBe(false)
  })

  it('publishes when only the cover has content', () => {
    expect(planPublication([], { coverIsEmpty: false }).ok).toBe(true)
  })

  it('publishes unfinished spreads as they are', () => {
    const plan = planPublication(
      [candidate('a1', 'anna', 1), candidate('b1', 'ben', 2, true), candidate('a2', 'anna', 3)],
      { coverIsEmpty: true, random: seededRandom(3) },
    )
    if (!plan.ok) throw new Error('expected a plan')
    expect(plan.spreadIds.sort()).toEqual(['a1', 'a2', 'b1'])
    expect(Array.isArray(plan.tableOfContents)).toBe(true)
  })

  it("keeps each member's pages in order", () => {
    const plan = planPublication(
      [candidate('a1', 'anna', 1), candidate('a2', 'anna', 2), candidate('b1', 'ben', 3)],
      { coverIsEmpty: true, random: seededRandom(11) },
    )
    if (!plan.ok) throw new Error('expected a plan')
    const anna = plan.spreadIds.filter((id) => id.startsWith('a'))
    expect(anna).toEqual(['a1', 'a2'])
  })
})
