import { describe, expect, it } from 'vitest'
import { SPREAD_MM, spreadPixels } from './page-format'

describe('page format', () => {
  it('is an A4 double page', () => {
    expect(SPREAD_MM).toEqual({ width: 420, height: 297 })
  })

  it('converts to pixels at 300 dpi', () => {
    expect(spreadPixels(300)).toEqual({ width: 4961, height: 3508 })
  })
})
