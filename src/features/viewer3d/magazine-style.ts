/**
 * The look of the 3D magazine in one place, so it can follow the app's design system
 * later. Colors come from CSS design tokens in `src/styles/app.css`; the rest are
 * material and lighting values.
 */
export const MAGAZINE_STYLE = {
  /** CSS variable for the paper color (blank pages, page edges). */
  paperToken: '--magazine-paper',
  paperFallback: '#f7f5f0',
  /** Inner pages: silk matt. */
  innerRoughness: 0.62,
  /** Cover: light gloss with a clear coat that catches the light. */
  coverRoughness: 0.42,
  coverClearcoat: 0.3,
  coverClearcoatRoughness: 0.22,
  /** How much the cover resists bending compared to inner pages. */
  coverCurl: 0.45,
  pageCurl: 1.15,
  pageTilt: 0.35,
  /** Darkening toward the spine on each page (0 = none, 1 = black at the fold). */
  gutterShadow: 0.38,
  /** How far from the spine the fold shadow reaches, as a share of the page width. */
  gutterShadowWidth: 0.14,
  /** Darkening between the leaves on the page edges. */
  edgeLines: 0.16,
  keyLight: 0.8,
  environment: 0.45,
  /** Staples: brushed steel. */
  stapleColor: '#8f939b',
} as const

/**
 * Resolves a CSS color (any syntax the browser knows, including oklch) to a hex
 * string three.js understands, by painting one pixel.
 */
export function readCssColor(token: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback
  const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim()
  if (!value) return fallback
  const canvas = document.createElement('canvas')
  canvas.width = 1
  canvas.height = 1
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) return fallback
  context.fillStyle = fallback
  context.fillStyle = value
  context.fillRect(0, 0, 1, 1)
  const [r = 0, g = 0, b = 0] = context.getImageData(0, 0, 1, 1).data
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`
}

/** Average color of a narrow strip at the left edge of a canvas (the cover's spine side). */
export function edgeColor(canvas: HTMLCanvasElement, fallback: string): string {
  const context = canvas.getContext('2d', { willReadFrequently: true })
  const strip = Math.max(1, Math.round(canvas.width * 0.02))
  if (!context || canvas.height === 0) return fallback
  const data = context.getImageData(0, 0, strip, canvas.height).data
  let r = 0
  let g = 0
  let b = 0
  const pixels = data.length / 4
  for (let i = 0; i < data.length; i += 4) {
    r += data[i] ?? 0
    g += data[i + 1] ?? 0
    b += data[i + 2] ?? 0
  }
  const hex = (sum: number) =>
    Math.round(sum / pixels)
      .toString(16)
      .padStart(2, '0')
  return `#${hex(r)}${hex(g)}${hex(b)}`
}
