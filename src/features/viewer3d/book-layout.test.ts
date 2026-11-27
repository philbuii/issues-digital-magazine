import { describe, expect, it } from 'vitest'
import { EMPTY_DESIGN } from '~/lib/design'
import { buildLeaves, flippedForSpread, spreadForFlipped, type PageSource } from './book-layout'

const spread = (key: string) => ({ key, design: EMPTY_DESIGN })
const label = (page: PageSource) => (page.kind === 'blank' ? 'blank' : `${page.key}-${page.half}`)

describe('buildLeaves', () => {
  it('puts each spread across two leaves', () => {
    const leaves = buildLeaves(spread('c'), [spread('s1'), spread('s2')])
    expect(leaves.map((l) => [label(l.front), label(l.back)])).toEqual([
      ['c-right', 's1-left'],
      ['s1-right', 's2-left'],
      ['s2-right', 'c-left'],
    ])
  })

  it('puts front and back cover on one leaf when there are no spreads', () => {
    expect(buildLeaves(spread('c'), []).map((l) => [label(l.front), label(l.back)])).toEqual([
      ['c-right', 'c-left'],
    ])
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
