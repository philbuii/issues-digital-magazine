import { PAGE_H, PAGE_W } from './book-geometry'

export const CAMERA_FOV = 32

/**
 * Camera distance that fits the open magazine (or one page) into a viewport. A magazine
 * tilted away from the camera looks shorter (`heightScale`), and its near edge wider
 * (`widthScale`).
 */
export function fitDistance(
  aspect: number,
  singlePage: boolean,
  heightScale = 1,
  widthScale = 1,
): number {
  const tan = Math.tan(((CAMERA_FOV / 2) * Math.PI) / 180)
  const width = (singlePage ? PAGE_W : PAGE_W * 2) * widthScale
  const byHeight = (PAGE_H * heightScale) / 2 / tan
  const byWidth = width / 2 / (tan * Math.max(aspect, 0.1))
  return Math.max(byHeight, byWidth) * 1.16
}
