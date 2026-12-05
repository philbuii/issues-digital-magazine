import { describe, expect, it } from 'vitest'
import { EMPTY_DESIGN } from '~/lib/design'
import {
  PRINT_PAGE_MM,
  blankPageCount,
  edgesMissingBleed,
  pageViewBox,
  printPages,
  type PrintPage,
} from './print-layout'

const spread = (key: string) => ({ key, design: EMPTY_DESIGN })
const describePage = (page: PrintPage) =>
  page.kind === 'blank' ? 'blank' : `${page.spreadKey}:${page.half}`

describe('printPages', () => {
  it('puts the front cover first, the spreads in order and the back cover last', () => {
    const pages = printPages(spread('cover'), [spread('a')])
    expect(pages.map(describePage)).toEqual(['cover:right', 'a:left', 'a:right', 'cover:left'])
  })

  it('adds two blank pages before the back cover to reach a multiple of four', () => {
    const pages = printPages(spread('cover'), [spread('a'), spread('b')])
    expect(pages.map(describePage)).toEqual([
      'cover:right',
      'a:left',
      'a:right',
      'b:left',
      'b:right',
      'blank',
      'blank',
      'cover:left',
    ])
    expect(blankPageCount(pages)).toBe(2)
  })

  it('always makes a multiple of four pages', () => {
    for (let count = 0; count < 12; count++) {
      const spreads = Array.from({ length: count }, (_, i) => spread(`s${i}`))
      expect(printPages(spread('cover'), spreads).length % 4).toBe(0)
    }
  })
})

describe('pageViewBox', () => {
  it('shows the left page with 3 mm (12 units) bleed on every side', () => {
    expect(pageViewBox('left')).toEqual({ x: -12, y: -12, width: 864, height: 1212 })
  })

  it('shows the right page with the facing page in its inner bleed', () => {
    expect(pageViewBox('right')).toEqual({ x: 828, y: -12, width: 864, height: 1212 })
  })

  it('matches the printed page size', () => {
    const box = pageViewBox('left')
    expect(box.width / box.height).toBeCloseTo(PRINT_PAGE_MM.width / PRINT_PAGE_MM.height)
  })
})

describe('edgesMissingBleed', () => {
  it('flags an image that ends exactly at the paper edge', () => {
    expect(edgesMissingBleed({ left: 0, top: 0, width: 840, height: 1188 })).toEqual([
      'left',
      'top',
      'bottom',
    ])
  })

  it('accepts objects that run 3 mm past the edge', () => {
    expect(edgesMissingBleed({ left: -12, top: -12, width: 1704, height: 1212 })).toEqual([])
  })

  it('ignores objects that keep a margin to the edge', () => {
    expect(edgesMissingBleed({ left: 40, top: 40, width: 200, height: 100 })).toEqual([])
  })

  it('ignores the fold between the two pages', () => {
    expect(edgesMissingBleed({ left: 840, top: 100, width: 200, height: 100 })).toEqual([])
  })

  it('ignores objects outside the spread', () => {
    expect(edgesMissingBleed({ left: -300, top: 100, width: 299, height: 100 })).toEqual([])
  })
})
