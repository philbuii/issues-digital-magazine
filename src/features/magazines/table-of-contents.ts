import type { Json } from '~/lib/supabase/database.types'

/**
 * The table of contents is generated once at publish time and stored on the issue.
 * Page numbers: the cover is page 1, so the spread at position p covers pages
 * 2p and 2p + 1.
 */
export interface TocEntry {
  position: number
  spreadId: string
  ownerId: string
  ownerName: string
  /** The spread's own title; empty when the member didn't set one. */
  title: string
  firstPage: number
  lastPage: number
}

export interface TocInput {
  id: string
  ownerId: string
  ownerName: string
  title: string
}

export function buildTableOfContents(ordered: readonly TocInput[]): TocEntry[] {
  return ordered.map((spread, index) => {
    const position = index + 1
    return {
      position,
      spreadId: spread.id,
      ownerId: spread.ownerId,
      ownerName: spread.ownerName,
      title: spread.title.trim(),
      firstPage: position * 2,
      lastPage: position * 2 + 1,
    }
  })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Reads a stored table of contents, skipping entries that don't have the right shape. */
export function parseTableOfContents(value: Json | null | undefined): TocEntry[] {
  if (!Array.isArray(value)) return []
  const entries: TocEntry[] = []
  for (const item of value) {
    if (!isRecord(item)) continue
    const { position, spreadId, ownerId, ownerName, title, firstPage, lastPage } = item
    if (
      typeof position === 'number' &&
      typeof spreadId === 'string' &&
      typeof ownerId === 'string' &&
      typeof ownerName === 'string' &&
      typeof firstPage === 'number' &&
      typeof lastPage === 'number'
    ) {
      entries.push({
        position,
        spreadId,
        ownerId,
        ownerName,
        title: typeof title === 'string' ? title : '',
        firstPage,
        lastPage,
      })
    }
  }
  return entries
}

export function tableOfContentsToJson(entries: readonly TocEntry[]): Json {
  return entries.map((entry) => ({ ...entry }))
}
