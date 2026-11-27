/**
 * Page order at publish time: spreads from all members are shuffled once, but each
 * member's own spreads keep the order they were made in.
 *
 * We shuffle the "slots" (one per spread, labelled with its owner) and then fill each
 * owner's slots with their spreads in creation order. Every valid interleaving is
 * equally likely. The result is stored on publish, so this never runs twice for an issue.
 * Keep in step with auto_publish_issue() in supabase/migrations/20261127140000_auto_publish.sql,
 * which does the same in SQL when an issue publishes itself at its deadline.
 */
export interface OrderableSpread {
  id: string
  ownerId: string
  createdAt: string | Date
}

export function shufflePublishOrder<T extends OrderableSpread>(
  spreads: readonly T[],
  random: () => number = Math.random,
): T[] {
  const byOwner = new Map<string, T[]>()
  const sorted = [...spreads].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  )
  for (const spread of sorted) {
    const list = byOwner.get(spread.ownerId) ?? []
    list.push(spread)
    byOwner.set(spread.ownerId, list)
  }

  const slots = sorted.map((s) => s.ownerId)
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const current = slots[i]
    const other = slots[j]
    if (current === undefined || other === undefined) continue
    slots[i] = other
    slots[j] = current
  }

  const result: T[] = []
  for (const ownerId of slots) {
    const next = byOwner.get(ownerId)?.shift()
    if (next) result.push(next)
  }
  return result
}

/** Small seeded random generator (mulberry32), for repeatable shuffles in tests. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
