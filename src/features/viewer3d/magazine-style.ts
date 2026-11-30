/**
 * The look of the 3D magazine in one place, so it can follow the app's design system
 * later. Colors come from CSS design tokens in `src/styles/app.css`; the rest are
 * material and lighting values.
 */
export const MAGAZINE_STYLE = {
  /** CSS variable for the paper color (blank pages, page edges). */
  paperToken: '--magazine-paper',
  paperFallback: '#f7f5f0',
  /** The table under the magazine in the table view. */
  tableToken: '--magazine-table',
  tableFallback: '#d6d0c6',
  /** Cover and glued spine: light gloss. */
  coverRoughness: 0.42,
  environment: 0.45,
  /** Staples: polished steel. */
  stapleColor: '#d4d8de',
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

/** Where the key light sits, in the magazine's own frame (only the direction counts). */
export const SUN_DIRECTION: [number, number, number] = [-3.5, 2.8, 6]

/** How long the cover waits for the magazine to glide to the middle before it turns. */
export const OPEN_DELAY_MS = 300
