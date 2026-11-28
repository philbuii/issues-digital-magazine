/**
 * Physical layout of the magazine in scene units (1 unit = 100 mm, so a page is
 * 2.1 × 2.97). Pure functions, so the shape can be tested without WebGL.
 */
export const PAGE_W = 2.1
export const PAGE_H = 2.97

/** Up to this many pages (covers included) the magazine is stapled, above it glued. */
export const SADDLE_STITCH_MAX_PAGES = 32

export type Binding = 'saddle' | 'perfect'

export function bindingFor(leafCount: number): Binding {
  return leafCount * 2 <= SADDLE_STITCH_MAX_PAGES ? 'saddle' : 'perfect'
}

/** Paper thickness in page widths. Real magazine paper is about 0.0005; a little more reads better. */
export const SHEET_GAP = 0.001
