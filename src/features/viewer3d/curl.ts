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

/** Writes curled positions into a plane geometry's position array (x in [0, width]). */
export function curlPositions(
  positions: Float32Array,
  baseX: Float32Array,
  width: number,
  angle: number,
  curl: number,
): void {
  for (let i = 0; i < baseX.length; i++) {
    const { x, z } = curlPoint(baseX[i] ?? 0, width, angle, curl)
    positions[i * 3] = x
    positions[i * 3 + 2] = z
  }
}
