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

/**
 * The next (direction 1) or previous (-1) view, one page or one spread at a time. It goes
 * round: after the back cover comes the front cover again, and before the front the back.
 */
export function stepView(
  view: BookView,
  direction: 1 | -1,
  singlePage: boolean,
  leafCount: number,
): BookView {
  if (leafCount <= 0) return view
  if (direction === 1 && view.flipped >= leafCount) {
    return { flipped: 0, side: singlePage ? 'right' : 'left' }
  }
  if (direction === -1 && view.flipped <= 0) return { flipped: leafCount, side: 'left' }
  if (!singlePage) return { flipped: view.flipped + direction, side: 'left' }

  const open = view.flipped > 0
  if (direction === 1) {
    if (open && view.side === 'left') return { flipped: view.flipped, side: 'right' }
    return { flipped: view.flipped + 1, side: 'left' }
  }
  if (view.flipped < leafCount && view.side === 'right')
    return { flipped: view.flipped, side: 'left' }
  return { flipped: view.flipped - 1, side: 'right' }
}

/** The other cover of a closed magazine, or null when it is open. */
export function oppositeCover(view: BookView, leafCount: number): BookView | null {
  if (leafCount <= 0) return null
  if (view.flipped <= 0) return { flipped: leafCount, side: 'left' }
  return view.flipped >= leafCount ? CLOSED_VIEW : null
}

/**
 * Whether the reader sees the far side of the magazine: it is turned by `spin` and the
 * reader has gone `azimuth` round it (radians). Exactly edge-on doesn't count yet, so the
 * answer can't flicker there.
 */
export function isSeenFromBehind(spin: number, azimuth: number): boolean {
  return Math.cos(spin - azimuth) < -0.01
}

/** Whether going from one view to the other means turning the closed magazine over. */
export function isTurnover(from: BookView, to: BookView, leafCount: number): boolean {
  if (leafCount <= 0) return false
  return (
    (from.flipped <= 0 && to.flipped >= leafCount) || (from.flipped >= leafCount && to.flipped <= 0)
  )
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
