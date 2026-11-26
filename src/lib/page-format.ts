/** Every page is A4 portrait. A spread (double page) is two pages side by side. */
export const PAGE_MM = { width: 210, height: 297 } as const
export const SPREAD_MM = { width: PAGE_MM.width * 2, height: PAGE_MM.height } as const

/** Pixel size of a spread at a given resolution (e.g. 96 for screen, 300 for print). */
export function spreadPixels(dpi: number) {
  const mmToPx = (mm: number) => Math.round((mm / 25.4) * dpi)
  return { width: mmToPx(SPREAD_MM.width), height: mmToPx(SPREAD_MM.height) }
}
