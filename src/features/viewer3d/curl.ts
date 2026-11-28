import { gutterDip } from './book-geometry'

/**
 * Simple page curl for phase 1: a leaf turns around the spine (x = 0) by `angle`
 * (0 = lying on the right, π = turned to the left). While turning, the paper bends so
 * the outer edge trails behind, like a real page. The bend keeps the paper's length.
 *
 * For a point at distance s from the spine the paper's direction is
 *   φ(s) = angle − k · s / width,  with k = curl · sin(angle),
 * and integrating gives its position in the x/z plane.
 */
export function curlPoint(
  s: number,
  width: number,
  angle: number,
  curl: number,
): { x: number; z: number } {
  const k = curl * Math.sin(angle)
  if (Math.abs(k) < 1e-4) {
    return { x: s * Math.cos(angle), z: s * Math.sin(angle) }
  }
  const end = angle - (k * s) / width
  return {
    x: (width / k) * (Math.sin(angle) - Math.sin(end)),
    z: (width / k) * (Math.cos(end) - Math.cos(angle)),
  }
}

export interface LeafShape {
  width: number
  height: number
  /** Turn angle: 0 = lying on the right, π = lying on the left. */
  angle: number
  /** How much the paper bends while turning (0 = stiff board). */
  curl: number
  /**
   * Extra bend toward the top edge, so the page lifts at a slight diagonal like a page
   * pulled by its corner. 0 = the same bend over the whole height.
   */
  tilt: number
  /** Height of the leaf above the table, and how open the magazine is (0–1), for the gutter dip. */
  restHeight: number
  openness: number
}

/**
 * Writes the shape of a leaf into a plane geometry's position array. `baseX` is each
 * vertex's distance from the spine (0 to width) and `baseY` its height (−h/2 to h/2).
 */
export function shapeLeaf(
  positions: Float32Array,
  baseX: Float32Array,
  baseY: Float32Array,
  shape: LeafShape,
): void {
  for (let i = 0; i < baseX.length; i++) {
    const s = baseX[i] ?? 0
    const y = baseY[i] ?? 0
    const rowCurl = shape.curl * (1 + shape.tilt * (y / shape.height + 0.5))
    const { x, z } = curlPoint(s, shape.width, shape.angle, rowCurl)
    positions[i * 3] = x
    positions[i * 3 + 2] = z + gutterDip(s, shape.restHeight, shape.openness)
  }
}
