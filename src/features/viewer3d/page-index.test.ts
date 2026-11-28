import { describe, expect, it } from 'vitest'
import { pageForView, sameView, viewForPage } from './page-index'

describe('page index', () => {
  it('maps spreads to the left page of each pair', () => {
    expect(pageForView({ flipped: 0, side: 'left' }, 4, false)).toBe(0)
    expect(pageForView({ flipped: 1, side: 'left' }, 4, false)).toBe(1)
    expect(pageForView({ flipped: 3, side: 'right' }, 4, false)).toBe(5)
    expect(pageForView({ flipped: 4, side: 'left' }, 4, false)).toBe(7)
  })

  it('maps single pages by side', () => {
    expect(pageForView({ flipped: 2, side: 'left' }, 4, true)).toBe(3)
    expect(pageForView({ flipped: 2, side: 'right' }, 4, true)).toBe(4)
  })

  it('round-trips every page', () => {
    for (const single of [false, true]) {
      for (let page = 0; page < 8; page++) {
        const view = viewForPage(page, 4, single)
        const expected = !single && page > 0 && page < 7 && page % 2 === 0 ? page - 1 : page
        expect(pageForView(view, 4, single)).toBe(expected)
      }
    }
  })

  it('treats the side as irrelevant for spreads', () => {
    expect(sameView({ flipped: 2, side: 'left' }, { flipped: 2, side: 'right' }, 4, false)).toBe(
      true,
    )
    expect(sameView({ flipped: 2, side: 'left' }, { flipped: 2, side: 'right' }, 4, true)).toBe(
      false,
    )
  })
})
