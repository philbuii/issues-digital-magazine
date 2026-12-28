import { describe, expect, it } from 'vitest'
import {
  isSeenFromBehind,
  isTurnover,
  oppositeCover,
  stepView,
  viewLabel,
  type BookView,
} from './book-view'

const view = (flipped: number, side: BookView['side'] = 'left'): BookView => ({ flipped, side })

describe('stepView', () => {
  it('turns one leaf at a time with two pages visible', () => {
    expect(stepView(view(0), 1, false, 4)).toEqual(view(1))
    expect(stepView(view(3), 1, false, 4)).toEqual(view(4))
    expect(stepView(view(2, 'right'), -1, false, 4)).toEqual(view(1))
  })

  it('walks page by page with one page visible', () => {
    const pages: BookView[] = [view(0)]
    for (let i = 0; i < 7; i++) pages.push(stepView(pages[pages.length - 1] ?? view(0), 1, true, 4))
    expect(pages).toEqual([
      view(0),
      view(1, 'left'),
      view(1, 'right'),
      view(2, 'left'),
      view(2, 'right'),
      view(3, 'left'),
      view(3, 'right'),
      view(4, 'left'),
    ])
  })

  it('walks back page by page with one page visible', () => {
    expect(stepView(view(4), -1, true, 4)).toEqual(view(3, 'right'))
    expect(stepView(view(3, 'right'), -1, true, 4)).toEqual(view(3, 'left'))
    expect(stepView(view(3, 'left'), -1, true, 4)).toEqual(view(2, 'right'))
    expect(stepView(view(1, 'left'), -1, true, 4)).toEqual(view(0, 'right'))
  })

  it('goes round from the back cover to the front and the other way', () => {
    expect(stepView(view(4), 1, false, 4)).toEqual(view(0))
    expect(stepView(view(0), -1, false, 4)).toEqual(view(4))
    expect(stepView(view(4), 1, true, 4)).toEqual(view(0, 'right'))
    expect(stepView(view(0, 'right'), -1, true, 4)).toEqual(view(4))
  })

  it('stays put without pages', () => {
    expect(stepView(view(0), 1, false, 0)).toEqual(view(0))
    expect(stepView(view(0), -1, true, 0)).toEqual(view(0))
  })
})

describe('oppositeCover', () => {
  it('names the other cover of a closed magazine only', () => {
    expect(oppositeCover(view(0), 4)).toEqual(view(4))
    expect(oppositeCover(view(4), 4)).toEqual(view(0))
    expect(oppositeCover(view(2), 4)).toBeNull()
    expect(oppositeCover(view(0), 0)).toBeNull()
  })
})

describe('isTurnover', () => {
  it('is only the way from one cover straight to the other', () => {
    expect(isTurnover(view(0), view(4), 4)).toBe(true)
    expect(isTurnover(view(4), view(0, 'right'), 4)).toBe(true)
    expect(isTurnover(view(0), view(1), 4)).toBe(false)
    expect(isTurnover(view(3), view(0), 4)).toBe(false)
    expect(isTurnover(view(0), view(0), 0)).toBe(false)
  })
})

describe('viewLabel', () => {
  it('names covers and pages', () => {
    expect(viewLabel(view(0), false, 4)).toBe('Cover')
    expect(viewLabel(view(4), true, 4)).toBe('Back cover')
    expect(viewLabel(view(1), false, 4)).toBe('Pages 2–3')
    expect(viewLabel(view(2, 'right'), true, 4)).toBe('Page 5')
  })
})

describe('isSeenFromBehind', () => {
  it('is true once the reader has gone past the edge, on either side', () => {
    expect(isSeenFromBehind(0, 0)).toBe(false)
    expect(isSeenFromBehind(0, 1.5)).toBe(false)
    expect(isSeenFromBehind(0, 1.7)).toBe(true)
    expect(isSeenFromBehind(0, -1.7)).toBe(true)
  })

  it('counts how far the magazine itself has turned', () => {
    expect(isSeenFromBehind(1, 2)).toBe(false)
    expect(isSeenFromBehind(1, -1)).toBe(true)
  })

  it('is settled after moving to the opposite side, so it cannot flicker', () => {
    const azimuth = Math.PI / 2 + 0.02
    expect(isSeenFromBehind(0, azimuth)).toBe(true)
    expect(isSeenFromBehind(0, azimuth - Math.PI)).toBe(false)
  })
})
