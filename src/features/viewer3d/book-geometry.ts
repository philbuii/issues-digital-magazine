/**
 * Physical layout of the magazine in scene units (1 unit = 100 mm, so a page is
 * 2.1 × 2.97). Pure functions, so the shape can be tested without WebGL.
 */
export const PAGE_W = 2.1
export const PAGE_H = 2.97

/** Thickness of one leaf (sheet). Real paper is ~0.1 mm; this is exaggerated to read on screen. */
export const LEAF_THICKNESS = 0.003

/** Up to this many pages (covers included) the magazine is stapled, above it glued. */
export const SADDLE_STITCH_MAX_PAGES = 32

export type Binding = 'saddle' | 'perfect'

export function bindingFor(leafCount: number): Binding {
  return leafCount * 2 <= SADDLE_STITCH_MAX_PAGES ? 'saddle' : 'perfect'
}

/**
 * Height of a leaf above the table: unturned leaves stack on the right with the lowest
 * index on top, turned leaves on the left with the highest index on top. `turn` goes
 * from 0 (lying right) to 1 (lying left).
 */
export function leafHeight(index: number, leafCount: number, turn: number): number {
  const right = (leafCount - index) * LEAF_THICKNESS
  const left = (index + 1) * LEAF_THICKNESS
  return right + (left - right) * turn
}

/** Height of the paper block under the top leaf of each stack, for `flipped` leaves turned. */
export function stackBlockHeights(
  leafCount: number,
  flipped: number,
): { left: number; right: number } {
  const below = (leaves: number) => Math.max(0, leaves - 0.5) * LEAF_THICKNESS
  return { left: below(flipped), right: below(leafCount - flipped) }
}

/** Width of the curve where an open page bends down into the binding. */
export const GUTTER_WIDTH = 0.32

/**
 * How far a point `s` from the spine dips below its leaf's height `height` when the
 * magazine lies open: the paper curves down to the binding (z = 0) near the spine.
 */
export function gutterDip(s: number, height: number, openness: number): number {
  if (s >= GUTTER_WIDTH || openness <= 0) return 0
  const t = 1 - s / GUTTER_WIDTH
  return -height * openness * t * t
}
