import { queryOptions } from '@tanstack/react-query'
import { getSupabaseBrowserClient } from '~/lib/supabase/client'
import { check, unwrap } from '~/lib/supabase/unwrap'
import type { Reaction } from './thread'

/**
 * Data access for issue discussions. Runs in the browser with the signed-in user's
 * session; row-level security limits everything to members of the magazine.
 */
const db = () => getSupabaseBrowserClient()

/** New comments show up without reloading while the discussion is open. */
export const DISCUSSION_REFRESH_MS = 20_000

export const discussionKeys = {
  comments: (issueId: string) => ['discussion', issueId] as const,
  unread: (magazineId: string) => ['discussion', 'unread', magazineId] as const,
  unreadAll: () => ['discussion', 'unread'] as const,
}

export function commentsQuery(issueId: string) {
  return queryOptions({
    queryKey: discussionKeys.comments(issueId),
    queryFn: async () =>
      unwrap(
        await db()
          .from('issue_comments')
          .select(
            'id, parent_id, author_id, body, created_at, edited_at, deleted_at, profiles!issue_comments_author_id_fkey(display_name), issue_comment_reactions(emoji, user_id)',
          )
          .eq('issue_id', issueId)
          .order('created_at'),
      ),
    refetchInterval: DISCUSSION_REFRESH_MS,
  })
}

/** Unread comments per issue of a magazine, as a map from issue id to count. */
export function unreadCountsQuery(magazineId: string) {
  return queryOptions({
    queryKey: discussionKeys.unread(magazineId),
    queryFn: async () => {
      const rows = unwrap(await db().rpc('unread_comment_counts', { p_magazine_id: magazineId }))
      return new Map(rows.map((r) => [r.issue_id, r.unread]))
    },
  })
}

export async function postComment(issueId: string, body: string, parentId: string | null) {
  check(
    await db()
      .from('issue_comments')
      .insert({ issue_id: issueId, parent_id: parentId, body: body.trim() }),
  )
}

export async function editComment(commentId: string, body: string) {
  check(await db().from('issue_comments').update({ body: body.trim() }).eq('id', commentId))
}

export async function deleteComment(commentId: string) {
  check(await db().rpc('delete_issue_comment', { p_comment_id: commentId }))
}

export async function setReaction(commentId: string, emoji: Reaction, userId: string, on: boolean) {
  if (on) {
    check(await db().from('issue_comment_reactions').insert({ comment_id: commentId, emoji }))
  } else {
    check(
      await db()
        .from('issue_comment_reactions')
        .delete()
        .eq('comment_id', commentId)
        .eq('user_id', userId)
        .eq('emoji', emoji),
    )
  }
}

export async function markDiscussionRead(issueId: string) {
  check(await db().rpc('mark_issue_discussion_read', { p_issue_id: issueId }))
}
