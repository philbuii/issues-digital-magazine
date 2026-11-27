import { describe, expect, it } from 'vitest'
import { PAGE_DESIGN_SIZE, SPREAD_DESIGN_SIZE, SPREAD_MM, spreadPixels } from './page-format'

describe('page format', () => {
  it('is an A4 double page', () => {
    expect(SPREAD_MM).toEqual({ width: 420, height: 297 })
  })

  it('converts to pixels at 300 dpi', () => {
    expect(spreadPixels(300)).toEqual({ width: 4961, height: 3508 })
  })
})

describe('design size', () => {
  it('uses 4 units per millimetre', () => {
    expect(SPREAD_DESIGN_SIZE).toEqual({ width: 1680, height: 1188 })
    expect(PAGE_DESIGN_SIZE).toEqual({ width: 840, height: 1188 })
  })
})
