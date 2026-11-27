import type { Views } from '~/lib/supabase/database.types'

/**
 * The library shows every published issue of the user's magazines, one shelf per
 * magazine. Shelves are sorted by their newest issue, issues newest first.
 */
export interface LibraryIssue {
  id: string
  number: number
  title: string
  publishedAt: string
  spreadCount: number
}

export interface LibraryShelf {
  magazineId: string
  magazineTitle: string
  issues: LibraryIssue[]
}

export function buildLibrary(rows: readonly Views<'library_issues'>[]): LibraryShelf[] {
  const shelves = new Map<string, LibraryShelf>()
  for (const row of rows) {
    // View columns are nullable in the generated types; skip rows that aren't complete.
    if (!row.id || !row.magazine_id || row.number === null || !row.published_at) continue
    const shelf = shelves.get(row.magazine_id) ?? {
      magazineId: row.magazine_id,
      magazineTitle: row.magazine_title ?? '',
      issues: [],
    }
    shelf.issues.push({
      id: row.id,
      number: row.number,
      title: row.title ?? '',
      publishedAt: row.published_at,
      spreadCount: row.spread_count ?? 0,
    })
    shelves.set(row.magazine_id, shelf)
  }

  const time = (issue: LibraryIssue) => new Date(issue.publishedAt).getTime()
  const result = [...shelves.values()]
  for (const shelf of result) shelf.issues.sort((a, b) => time(b) - time(a))
  return result.sort((a, b) => {
    const newestA = a.issues[0]
    const newestB = b.issues[0]
    return (newestB ? time(newestB) : 0) - (newestA ? time(newestA) : 0)
  })
}
