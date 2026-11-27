import type { Json } from '~/lib/supabase/database.types'
import { shufflePublishOrder } from './page-order'
import { buildTableOfContents, tableOfContentsToJson } from './table-of-contents'

export interface PublishCandidate {
  id: string
  owner_id: string
  owner_name: string
  title: string
  created_at: string
  is_empty: boolean
}

export type PublishPlan =
  { ok: true; spreadIds: string[]; tableOfContents: Json } | { ok: false; reason: 'empty' }

/**
 * Decides the final page order and table of contents. The database function
 * publish_issue() checks the result again (every spread once, member order kept)
 * and refuses an issue with no content.
 */
export function planPublication(
  candidates: readonly PublishCandidate[],
  options: { coverIsEmpty: boolean; random?: () => number },
): PublishPlan {
  if (candidates.every((c) => c.is_empty) && options.coverIsEmpty) {
    return { ok: false, reason: 'empty' }
  }
  const ordered = shufflePublishOrder(
    candidates.map((c) => ({
      id: c.id,
      ownerId: c.owner_id,
      ownerName: c.owner_name,
      title: c.title,
      createdAt: c.created_at,
    })),
    options.random,
  )
  return {
    ok: true,
    spreadIds: ordered.map((s) => s.id),
    tableOfContents: tableOfContentsToJson(buildTableOfContents(ordered)),
  }
}
