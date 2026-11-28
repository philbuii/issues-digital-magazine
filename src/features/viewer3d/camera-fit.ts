import { PAGE_H, PAGE_W } from './book-geometry'

export const CAMERA_FOV = 32

/** Camera distance that fits the open magazine (or one page) into a viewport. */
export function fitDistance(aspect: number, singlePage: boolean): number {
  const tan = Math.tan(((CAMERA_FOV / 2) * Math.PI) / 180)
  const width = singlePage ? PAGE_W : PAGE_W * 2
  const byHeight = PAGE_H / 2 / tan
  const byWidth = width / 2 / (tan * Math.max(aspect, 0.1))
  return Math.max(byHeight, byWidth) * 1.16
}
