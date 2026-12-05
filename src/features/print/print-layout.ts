import type { Design } from '~/lib/design'
import {
  DESIGN_UNITS_PER_MM,
  PAGE_DESIGN_SIZE,
  PAGE_MM,
  SPREAD_DESIGN_SIZE,
} from '~/lib/page-format'

/**
 * Layout of the print PDF: single A4 pages in reading order, each with bleed on all
 * sides, the format print shops (WIRmachenDRUCK, Flyeralarm, …) ask for.
 */

/** Bleed around every page, in millimetres. */
export const BLEED_MM = 3
const BLEED = BLEED_MM * DESIGN_UNITS_PER_MM

/** Size of one PDF page: the trimmed A4 page plus bleed on every side. */
export const PRINT_PAGE_MM = {
  width: PAGE_MM.width + 2 * BLEED_MM,
  height: PAGE_MM.height + 2 * BLEED_MM,
} as const

export interface PrintSpread {
  key: string
  design: Design
}

export type PrintPage =
  { kind: 'design'; spreadKey: string; design: Design; half: 'left' | 'right' } | { kind: 'blank' }

/**
 * The pages of the printed magazine in reading order: front cover (right half of the
 * cover), every spread as a left and a right page, back cover (left half of the cover).
 * A stapled magazine needs a multiple of four pages, so blank pages are added before
 * the back cover when needed.
 */
export function printPages(cover: PrintSpread, spreads: readonly PrintSpread[]): PrintPage[] {
  const half = (spread: PrintSpread, side: 'left' | 'right'): PrintPage => ({
    kind: 'design',
    spreadKey: spread.key,
    design: spread.design,
    half: side,
  })
  const pages: PrintPage[] = [half(cover, 'right')]
  for (const spread of spreads) pages.push(half(spread, 'left'), half(spread, 'right'))
  while ((pages.length + 1) % 4 !== 0) pages.push({ kind: 'blank' })
  pages.push(half(cover, 'left'))
  return pages
}

export function blankPageCount(pages: readonly PrintPage[]): number {
  return pages.filter((page) => page.kind === 'blank').length
}

export interface ViewBox {
  x: number
  y: number
  width: number
  height: number
}

/**
 * The part of a spread design (in design units) that one printed page shows: the page
 * plus bleed. On the inner side the bleed shows the start of the facing page, so
 * pictures that run across the fold continue seamlessly.
 */
export function pageViewBox(half: 'left' | 'right'): ViewBox {
  return {
    x: (half === 'left' ? 0 : PAGE_DESIGN_SIZE.width) - BLEED,
    y: -BLEED,
    width: PAGE_DESIGN_SIZE.width + 2 * BLEED,
    height: PAGE_DESIGN_SIZE.height + 2 * BLEED,
  }
}

export interface Bounds {
  left: number
  top: number
  width: number
  height: number
}

export type Edge = 'left' | 'right' | 'top' | 'bottom'

/** How close to the trim an object may end before it counts as "meant to touch it". */
const EDGE_TOLERANCE = 1 * DESIGN_UNITS_PER_MM

/**
 * The outer edges of a spread that an object reaches without running into the bleed.
 * After trimming, such an object can leave a thin white line at the paper edge.
 */
export function edgesMissingBleed(bounds: Bounds): Edge[] {
  const right = bounds.left + bounds.width
  const bottom = bounds.top + bounds.height
  const { width, height } = SPREAD_DESIGN_SIZE
  if (right <= 0 || bounds.left >= width || bottom <= 0 || bounds.top >= height) return []
  const short = (distanceInside: number) =>
    distanceInside < EDGE_TOLERANCE && distanceInside > -BLEED + 0.5
  const edges: Edge[] = []
  if (short(bounds.left)) edges.push('left')
  if (short(width - right)) edges.push('right')
  if (short(bounds.top)) edges.push('top')
  if (short(height - bottom)) edges.push('bottom')
  return edges
}
