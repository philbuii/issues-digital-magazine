import { describe, expect, it } from 'vitest'
import { seededRandom, shufflePublishOrder, type OrderableSpread } from './page-order'

const spread = (id: string, ownerId: string, minute: number): OrderableSpread => ({
  id,
  ownerId,
  createdAt: new Date(Date.UTC(2026, 10, 1, 12, minute)),
})

const spreads = [
  spread('a1', 'anna', 1),
  spread('b1', 'ben', 2),
  spread('a2', 'anna', 3),
  spread('c1', 'cleo', 4),
  spread('b2', 'ben', 5),
  spread('a3', 'anna', 6),
]

describe('shufflePublishOrder', () => {
  it('keeps every spread exactly once', () => {
    const result = shufflePublishOrder(spreads, seededRandom(1))
    expect(result.map((s) => s.id).sort()).toEqual(spreads.map((s) => s.id).sort())
  })

  it("keeps each member's spreads in the order they made them", () => {
    for (let seed = 0; seed < 50; seed++) {
      const ids = shufflePublishOrder(spreads, seededRandom(seed)).map((s) => s.id)
      expect(ids.filter((id) => id.startsWith('a'))).toEqual(['a1', 'a2', 'a3'])
      expect(ids.filter((id) => id.startsWith('b'))).toEqual(['b1', 'b2'])
    }
  })

  it('does not depend on the input order', () => {
    const reversed = [...spreads].reverse()
    expect(shufflePublishOrder(reversed, seededRandom(7))).toEqual(
      shufflePublishOrder(spreads, seededRandom(7)),
    )
  })

  it('actually mixes members', () => {
    const orders = new Set(
      Array.from({ length: 30 }, (_, seed) =>
        shufflePublishOrder(spreads, seededRandom(seed))
          .map((s) => s.ownerId)
          .join(','),
      ),
    )
    expect(orders.size).toBeGreaterThan(5)
  })

  it('handles an empty issue', () => {
    expect(shufflePublishOrder([])).toEqual([])
  })
})
