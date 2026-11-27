/** Every page is A4 portrait. A spread (double page) is two pages side by side. */
export const PAGE_MM = { width: 210, height: 297 } as const
export const SPREAD_MM = { width: PAGE_MM.width * 2, height: PAGE_MM.height } as const

/** Pixel size of a spread at a given resolution (e.g. 96 for screen, 300 for print). */
export function spreadPixels(dpi: number) {
  const mmToPx = (mm: number) => Math.round((mm / 25.4) * dpi)
  return { width: mmToPx(SPREAD_MM.width), height: mmToPx(SPREAD_MM.height) }
}

/**
 * Logical size of designs in canvas units: 4 units per millimetre. A spread is
 * 1680 × 1188, a single page 840 × 1188. The cover is a double page too. Saved Fabric.js JSON uses these
 * coordinates; the editor and 3D textures scale them for display.
 */
export const DESIGN_UNITS_PER_MM = 4
export const SPREAD_DESIGN_SIZE = {
  width: SPREAD_MM.width * DESIGN_UNITS_PER_MM,
  height: SPREAD_MM.height * DESIGN_UNITS_PER_MM,
} as const
export const PAGE_DESIGN_SIZE = {
  width: PAGE_MM.width * DESIGN_UNITS_PER_MM,
  height: PAGE_MM.height * DESIGN_UNITS_PER_MM,
} as const
