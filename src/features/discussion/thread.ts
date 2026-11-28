/**
 * Turns the flat list of an issue's comments into nested reply bubbles.
 * Pure, so it is easy to test; the database decides who may see which rows.
 */

export const REACTIONS = ['👍', '❤️', '😂', '🎉', '👀'] as const
export type Reaction = (typeof REACTIONS)[number]

/** Replies deeper than this are shown at this indent, so threads stay readable. */
export const MAX_INDENT = 3

export interface CommentRow {
  id: string
  parent_id: string | null
  author_id: string | null
  body: string | null
  created_at: string
  edited_at: string | null
  deleted_at: string | null
  profiles: { display_name: string } | null
  issue_comment_reactions: { emoji: string; user_id: string }[]
}

export interface ReactionSummary {
  emoji: Reaction
  count: number
  mine: boolean
}

export interface CommentNode {
  id: string
  authorId: string | null
  /** "Former member" when the author deleted their account. */
  authorName: string
  /** null when the comment was deleted (shown as a placeholder). */
  body: string | null
  createdAt: string
  edited: boolean
  reactions: ReactionSummary[]
  replies: CommentNode[]
}

function isReaction(value: string): value is Reaction {
  return (REACTIONS as readonly string[]).includes(value)
}

export function summarizeReactions(
  rows: { emoji: string; user_id: string }[],
  userId: string,
): ReactionSummary[] {
  return REACTIONS.flatMap((emoji) => {
    const matching = rows.filter((row) => isReaction(row.emoji) && row.emoji === emoji)
    if (matching.length === 0) return []
    return [{ emoji, count: matching.length, mine: matching.some((r) => r.user_id === userId) }]
  })
}

/**
 * Nests comments under the comment they answer, oldest first at every level. Deleted
 * comments stay as placeholders only while they still have visible replies. A reply
 * whose parent is missing is shown at the top level.
 */
export function buildThread(rows: CommentRow[], userId: string): CommentNode[] {
  const sorted = [...rows].sort(
    (a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id),
  )
  const nodes = new Map<string, CommentNode>()
  for (const row of sorted) {
    nodes.set(row.id, {
      id: row.id,
      authorId: row.author_id,
      authorName: row.author_id ? (row.profiles?.display_name ?? 'Member') : 'Former member',
      body: row.deleted_at ? null : row.body,
      createdAt: row.created_at,
      edited: row.edited_at !== null && row.deleted_at === null,
      reactions: row.deleted_at ? [] : summarizeReactions(row.issue_comment_reactions, userId),
      replies: [],
    })
  }

  const roots: CommentNode[] = []
  for (const row of sorted) {
    const node = nodes.get(row.id)
    if (!node) continue
    const parent = row.parent_id ? nodes.get(row.parent_id) : undefined
    if (parent) parent.replies.push(node)
    else roots.push(node)
  }
  return prune(roots)
}

function prune(nodes: CommentNode[]): CommentNode[] {
  return nodes.flatMap((node) => {
    const replies = prune(node.replies)
    if (node.body === null && replies.length === 0) return []
    return [{ ...node, replies }]
  })
}

/** Number of visible (not deleted) comments in a thread. */
export function countComments(nodes: CommentNode[]): number {
  return nodes.reduce(
    (sum, node) => sum + (node.body === null ? 0 : 1) + countComments(node.replies),
    0,
  )
}

export type TextPart = { kind: 'text'; text: string } | { kind: 'link'; text: string; href: string }

const URL_PATTERN = /\bhttps?:\/\/[^\s<>"]+/gi
const TRAILING_PUNCTUATION = /[.,!?;:)\]}'"]+$/

/** Splits comment text into plain text and http(s) links, so links can be clickable. */
export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = []
  let last = 0
  for (const match of text.matchAll(URL_PATTERN)) {
    const start = match.index
    const raw = match[0]
    const href = raw.replace(TRAILING_PUNCTUATION, '')
    if (start > last) parts.push({ kind: 'text', text: text.slice(last, start) })
    parts.push({ kind: 'link', text: href, href })
    last = start + href.length
  }
  if (last < text.length) parts.push({ kind: 'text', text: text.slice(last) })
  return parts
}
