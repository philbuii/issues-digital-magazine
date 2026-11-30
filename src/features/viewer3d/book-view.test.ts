import { describe, expect, it } from 'vitest'
import { isAtEnd, stepView, viewLabel, type BookView } from './book-view'

const view = (flipped: number, side: BookView['side'] = 'left'): BookView => ({ flipped, side })

describe('stepView', () => {
  it('turns one leaf at a time with two pages visible', () => {
    expect(stepView(view(0), 1, false, 4)).toEqual(view(1))
    expect(stepView(view(4), 1, false, 4)).toEqual(view(4))
    expect(stepView(view(0), -1, false, 4)).toEqual(view(0))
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

  it('knows the ends', () => {
    expect(isAtEnd(view(0), -1, true, 4)).toBe(true)
    expect(isAtEnd(view(4), 1, false, 4)).toBe(true)
    expect(isAtEnd(view(1), -1, true, 4)).toBe(false)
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
