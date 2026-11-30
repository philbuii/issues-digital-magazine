/**
 * What the reader is looking at. `flipped` counts the leaves turned to the left
 * (0 = closed on the front cover, leafCount = closed on the back cover). On a phone in
 * portrait the reader shows one page at a time; `side` says which page of the open
 * spread that is. With two pages visible `side` is ignored.
 */
export interface BookView {
  flipped: number
  side: 'left' | 'right'
}

export const CLOSED_VIEW: BookView = { flipped: 0, side: 'left' }

/** The next (direction 1) or previous (-1) view, one page or one spread at a time. */
export function stepView(
  view: BookView,
  direction: 1 | -1,
  singlePage: boolean,
  leafCount: number,
): BookView {
  const clamp = (flipped: number) => Math.min(leafCount, Math.max(0, flipped))
  if (!singlePage) return { flipped: clamp(view.flipped + direction), side: 'left' }

  const open = view.flipped > 0 && view.flipped < leafCount
  if (direction === 1) {
    if (open && view.side === 'left') return { flipped: view.flipped, side: 'right' }
    const flipped = clamp(view.flipped + 1)
    return flipped === view.flipped ? view : { flipped, side: 'left' }
  }
  if (open && view.side === 'right') return { flipped: view.flipped, side: 'left' }
  const flipped = clamp(view.flipped - 1)
  return flipped === view.flipped ? view : { flipped, side: 'right' }
}

/** True when `stepView` in that direction would change nothing. */
export function isAtEnd(
  view: BookView,
  direction: 1 | -1,
  singlePage: boolean,
  leafCount: number,
): boolean {
  const next = stepView(view, direction, singlePage, leafCount)
  return next.flipped === view.flipped && next.side === view.side
}

/**
 * Printed page number of the page(s) in view, counting the front cover as page 1.
 * Returns a label like "Cover", "Pages 2–3" or "Page 2".
 */
export function viewLabel(view: BookView, singlePage: boolean, leafCount: number): string {
  if (view.flipped <= 0) return 'Cover'
  if (view.flipped >= leafCount) return 'Back cover'
  const left = view.flipped * 2
  if (singlePage) return `Page ${view.side === 'left' ? left : left + 1}`
  return `Pages ${left}–${left + 1}`
}
