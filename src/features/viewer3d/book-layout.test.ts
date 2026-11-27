import { describe, expect, it } from 'vitest'
import { EMPTY_DESIGN } from '~/lib/design'
import { buildLeaves, flippedForSpread, spreadForFlipped, type PageSource } from './book-layout'

const spread = (key: string) => ({ key, design: EMPTY_DESIGN })
const label = (page: PageSource) =>
  page.kind === 'blank' ? 'blank' : page.kind === 'cover' ? 'cover' : `${page.key}-${page.half}`

describe('buildLeaves', () => {
  it('puts each spread across two leaves', () => {
    const leaves = buildLeaves(spread('c'), [spread('s1'), spread('s2')])
    expect(leaves.map((l) => [label(l.front), label(l.back)])).toEqual([
      ['cover', 's1-left'],
      ['s1-right', 's2-left'],
      ['s2-right', 'blank'],
    ])
  })

  it('handles a cover without spreads', () => {
    expect(buildLeaves(null, []).map((l) => [label(l.front), label(l.back)])).toEqual([
      ['blank', 'blank'],
    ])
  })

  it('maps flipped leaves to open spreads', () => {
    expect(flippedForSpread(0)).toBe(1)
    expect(spreadForFlipped(0, 3)).toBeNull()
    expect(spreadForFlipped(2, 3)).toBe(1)
    expect(spreadForFlipped(3, 3)).toBeNull()
  })
})
