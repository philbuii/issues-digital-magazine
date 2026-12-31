import type { BookView } from '~/features/viewer3d/book-view'

/**
 * The landing page has one block of text per state of the magazine, in reading order:
 * front cover, one per spread, back cover. So step k is the magazine with k leaves turned.
 */
export function viewForStep(step: number): BookView {
  return { flipped: step, side: 'left' }
}

/**
 * The step to scroll to when a visitor turns a page by hand. A closed magazine always
 * opens, whichever half was clicked: the reader would go round to its other cover, which
 * here would mean racing through the whole page.
 */
export function stepForTurn(current: number, next: BookView, lastStep: number): number {
  if (current <= 0 && next.flipped >= lastStep) return Math.min(1, lastStep)
  if (current >= lastStep && next.flipped <= 0) return Math.max(0, lastStep - 1)
  return Math.min(lastStep, Math.max(0, next.flipped))
}
