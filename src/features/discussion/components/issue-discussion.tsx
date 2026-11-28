import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { Button } from '~/components/ui/button'
import { cn } from '~/lib/utils'
import {
  commentsQuery,
  deleteComment,
  discussionKeys,
  editComment,
  markDiscussionRead,
  postComment,
  setReaction,
} from '../api'
import {
  buildThread,
  countComments,
  MAX_INDENT,
  REACTIONS,
  splitLinks,
  type CommentNode,
  type Reaction,
} from '../thread'

const MAX_LENGTH = 4000

interface Viewer {
  issueId: string
  userId: string
  isOwner: boolean
}

/**
 * The discussion of one issue: members talk in nested reply bubbles. Opening it marks
 * everything as read for the unread badge.
 */
export function IssueDiscussion({ issueId, userId, isOwner }: Viewer) {
  const queryClient = useQueryClient()
  const comments = useQuery(commentsQuery(issueId))
  const thread = useMemo(
    () => (comments.data ? buildThread(comments.data, userId) : []),
    [comments.data, userId],
  )

  // Mark as read whenever new comments arrive while the discussion is open.
  const newest = comments.data?.at(-1)?.created_at
  useEffect(() => {
    if (!comments.isSuccess) return
    markDiscussionRead(issueId)
      .then(() => queryClient.invalidateQueries({ queryKey: discussionKeys.unreadAll() }))
      .catch(() => undefined)
  }, [issueId, newest, comments.isSuccess, queryClient])

  const viewer = { issueId, userId, isOwner }
  const count = countComments(thread)

  return (
    <section className="flex flex-col gap-4 rounded-md border p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">Discussion</h2>
        {count > 0 && (
          <span className="text-muted-foreground text-sm">
            {count} {count === 1 ? 'comment' : 'comments'}
          </span>
        )}
      </div>
      <p className="text-muted-foreground text-sm">
        Only members of this magazine can read and write here.
      </p>

      {comments.isPending && <p className="text-muted-foreground text-sm">Loading…</p>}
      {comments.error && <p className="text-destructive text-sm">{comments.error.message}</p>}
      {comments.isSuccess && thread.length === 0 && (
        <p className="text-muted-foreground text-sm">No comments yet. Start the conversation.</p>
      )}

      {thread.length > 0 && (
        <ul className="flex flex-col gap-3">
          {thread.map((node) => (
            <CommentItem key={node.id} node={node} depth={0} viewer={viewer} />
          ))}
        </ul>
      )}

      <Composer viewer={viewer} parentId={null} placeholder="Write a comment…" />
    </section>
  )
}

function useRefresh(issueId: string) {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: discussionKeys.comments(issueId) })
}

function Composer({
  viewer,
  parentId,
  placeholder,
  initial = '',
  submitLabel = 'Send',
  onDone,
  onCancel,
  editId,
}: {
  viewer: Viewer
  parentId: string | null
  placeholder: string
  initial?: string
  submitLabel?: string
  onDone?: () => void
  onCancel?: () => void
  editId?: string
}) {
  const [text, setText] = useState(initial)
  const refresh = useRefresh(viewer.issueId)
  const send = useMutation({
    mutationFn: () =>
      editId ? editComment(editId, text) : postComment(viewer.issueId, text, parentId),
    onSuccess: async () => {
      setText('')
      await refresh()
      onDone?.()
    },
  })
  const empty = text.trim().length === 0

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (!empty) send.mutate()
      }}
    >
      <textarea
        aria-label={placeholder}
        className="border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 min-h-16 w-full rounded-md border bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:ring-[3px]"
        placeholder={placeholder}
        value={text}
        maxLength={MAX_LENGTH}
        autoFocus={Boolean(onCancel)}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && !empty) {
            event.preventDefault()
            send.mutate()
          }
          if (event.key === 'Escape') onCancel?.()
        }}
      />
      <div className="flex items-center gap-2">
        <Button type="submit" size="sm" disabled={empty || send.isPending}>
          {submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
        {send.error && <span className="text-destructive text-sm">{send.error.message}</span>}
      </div>
    </form>
  )
}

function CommentItem({
  node,
  depth,
  viewer,
}: {
  node: CommentNode
  depth: number
  viewer: Viewer
}) {
  const [mode, setMode] = useState<'view' | 'reply' | 'edit'>('view')
  const refresh = useRefresh(viewer.issueId)
  const mine = node.authorId === viewer.userId
  const remove = useMutation({
    mutationFn: () => deleteComment(node.id),
    onSuccess: refresh,
  })

  return (
    <li className="flex flex-col gap-2">
      {node.body === null ? (
        <p className="text-muted-foreground px-3 text-sm italic">Comment deleted</p>
      ) : (
        <div className="flex flex-col gap-1">
          <div
            className={cn(
              'w-fit max-w-full rounded-2xl px-3 py-2 text-sm',
              mine ? 'bg-accent text-accent-foreground' : 'bg-muted',
            )}
          >
            <div className="text-muted-foreground mb-0.5 flex flex-wrap gap-x-2 text-xs">
              <span className="text-foreground font-medium">{mine ? 'You' : node.authorName}</span>
              <time dateTime={node.createdAt}>{new Date(node.createdAt).toLocaleString()}</time>
              {node.edited && <span>edited</span>}
            </div>
            {mode === 'edit' ? (
              <Composer
                viewer={viewer}
                parentId={null}
                editId={node.id}
                initial={node.body}
                placeholder="Edit your comment"
                submitLabel="Save"
                onDone={() => setMode('view')}
                onCancel={() => setMode('view')}
              />
            ) : (
              <CommentText text={node.body} />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1 px-1">
            <Reactions node={node} viewer={viewer} />
            <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => setMode('reply')}>
              Reply
            </Button>
            {mine && (
              <Button
                size="sm"
                variant="ghost"
                className="h-7 px-2"
                onClick={() => setMode('edit')}
              >
                Edit
              </Button>
            )}
            {(mine || viewer.isOwner) && (
              <Button
                size="sm"
                variant="ghost"
                className="h-7 px-2"
                disabled={remove.isPending}
                onClick={() => {
                  const question = mine
                    ? 'Delete your comment?'
                    : `Delete this comment by ${node.authorName}?`
                  if (window.confirm(question)) remove.mutate()
                }}
              >
                Delete
              </Button>
            )}
            {remove.error && (
              <span className="text-destructive text-sm">{remove.error.message}</span>
            )}
          </div>

          {mode === 'reply' && (
            <div className="pl-4">
              <Composer
                viewer={viewer}
                parentId={node.id}
                placeholder={`Reply to ${mine ? 'yourself' : node.authorName}…`}
                submitLabel="Reply"
                onDone={() => setMode('view')}
                onCancel={() => setMode('view')}
              />
            </div>
          )}
        </div>
      )}

      {node.replies.length > 0 && (
        <ul className={cn('flex flex-col gap-3', depth < MAX_INDENT && 'border-l pl-4 sm:ml-2')}>
          {node.replies.map((reply) => (
            <CommentItem key={reply.id} node={reply} depth={depth + 1} viewer={viewer} />
          ))}
        </ul>
      )}
    </li>
  )
}

function CommentText({ text }: { text: string }) {
  return (
    <p className="break-words whitespace-pre-wrap">
      {splitLinks(text).map((part, index) =>
        part.kind === 'link' ? (
          <a
            key={index}
            href={part.href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="underline underline-offset-2"
          >
            {part.text}
          </a>
        ) : (
          <span key={index}>{part.text}</span>
        ),
      )}
    </p>
  )
}

function Reactions({ node, viewer }: { node: CommentNode; viewer: Viewer }) {
  const [picking, setPicking] = useState(false)
  const refresh = useRefresh(viewer.issueId)
  const toggle = useMutation({
    mutationFn: ({ emoji, on }: { emoji: Reaction; on: boolean }) =>
      setReaction(node.id, emoji, viewer.userId, on),
    onSuccess: refresh,
  })
  const mineSet = new Set(node.reactions.filter((r) => r.mine).map((r) => r.emoji))

  return (
    <>
      {node.reactions.map((reaction) => (
        <button
          key={reaction.emoji}
          type="button"
          aria-pressed={reaction.mine}
          aria-label={`${reaction.emoji} ${reaction.count}`}
          disabled={toggle.isPending}
          onClick={() => toggle.mutate({ emoji: reaction.emoji, on: !reaction.mine })}
          className={cn(
            'flex h-7 items-center gap-1 rounded-full border px-2 text-xs',
            reaction.mine ? 'border-primary bg-accent' : 'hover:bg-accent',
          )}
        >
          <span>{reaction.emoji}</span>
          <span>{reaction.count}</span>
        </button>
      ))}
      {picking ? (
        <span className="flex items-center gap-0.5 rounded-full border px-1">
          {REACTIONS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              aria-label={`React with ${emoji}`}
              disabled={toggle.isPending}
              className="hover:bg-accent size-7 rounded-full text-sm"
              onClick={() => {
                toggle.mutate({ emoji, on: !mineSet.has(emoji) })
                setPicking(false)
              }}
            >
              {emoji}
            </button>
          ))}
        </span>
      ) : (
        <Button
          size="sm"
          variant="ghost"
          className="h-7 px-2"
          aria-label="Add a reaction"
          onClick={() => setPicking(true)}
        >
          React
        </Button>
      )}
    </>
  )
}
