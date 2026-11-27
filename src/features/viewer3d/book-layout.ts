import type { Design } from '~/lib/design'

/**
 * How designs map onto the physical magazine. Each leaf (sheet) has a front and a
 * back page. The cover is the front of leaf 0; spread k is shown on the back of
 * leaf k (left page) and the front of leaf k + 1 (right page); the back cover is blank.
 */
export interface BookSpread {
  /** Changes whenever the design changes, so cached textures are refreshed. */
  key: string
  design: Design
}

export type PageSource =
  | { kind: 'cover'; key: string; design: Design }
  | { kind: 'spread'; key: string; design: Design; half: 'left' | 'right' }
  | { kind: 'blank' }

export interface Leaf {
  front: PageSource
  back: PageSource
}

export function buildLeaves(cover: BookSpread | null, spreads: readonly BookSpread[]): Leaf[] {
  const half = (spread: BookSpread, side: 'left' | 'right'): PageSource => ({
    kind: 'spread',
    key: spread.key,
    design: spread.design,
    half: side,
  })
  const pages: PageSource[] = [
    cover ? { kind: 'cover', key: cover.key, design: cover.design } : { kind: 'blank' },
  ]
  for (const spread of spreads) pages.push(half(spread, 'left'), half(spread, 'right'))
  pages.push({ kind: 'blank' })

  const leaves: Leaf[] = []
  for (let i = 0; i < pages.length; i += 2) {
    leaves.push({ front: pages[i] ?? { kind: 'blank' }, back: pages[i + 1] ?? { kind: 'blank' } })
  }
  return leaves
}

/** Number of flipped leaves that shows spread `index` (0-based) open. */
export function flippedForSpread(index: number): number {
  return index + 1
}

/** Which spread is open for a number of flipped leaves (null when closed). */
export function spreadForFlipped(flipped: number, leafCount: number): number | null {
  if (flipped <= 0 || flipped >= leafCount) return null
  return flipped - 1
}
