import type { BookView } from './book-view'

/**
 * Converts between our view (leaves turned, plus the side on a phone) and the 0-based
 * page numbers of the paper engine, where page 0 is the front cover and pages 2k-1 and
 * 2k face each other once k leaves are turned.
 */
export function pageForView(view: BookView, leafCount: number, singlePage: boolean): number {
  const lastPage = leafCount * 2 - 1
  if (view.flipped <= 0) return 0
  if (view.flipped >= leafCount) return lastPage
  const left = view.flipped * 2 - 1
  return singlePage && view.side === 'right' ? left + 1 : left
}

export function viewForPage(page: number, leafCount: number, singlePage: boolean): BookView {
  const lastPage = leafCount * 2 - 1
  if (page <= 0) return { flipped: 0, side: singlePage ? 'right' : 'left' }
  if (page >= lastPage) return { flipped: leafCount, side: 'left' }
  if (page % 2 === 1) return { flipped: (page + 1) / 2, side: 'left' }
  return { flipped: page / 2, side: singlePage ? 'right' : 'left' }
}

/** Whether two views show the same pages. */
export function sameView(a: BookView, b: BookView, leafCount: number, singlePage: boolean) {
  return pageForView(a, leafCount, singlePage) === pageForView(b, leafCount, singlePage)
}
