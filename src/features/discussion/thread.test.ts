import { describe, expect, it } from 'vitest'
import {
  buildThread,
  countComments,
  splitLinks,
  summarizeReactions,
  type CommentRow,
} from './thread'

function row(overrides: Partial<CommentRow> & { id: string }): CommentRow {
  return {
    parent_id: null,
    author_id: 'u1',
    body: `text ${overrides.id}`,
    created_at: '2026-11-28T10:00:00Z',
    edited_at: null,
    deleted_at: null,
    profiles: { display_name: 'Ana' },
    issue_comment_reactions: [],
    ...overrides,
  }
}

describe('buildThread', () => {
  it('nests replies under their parent, oldest first', () => {
    const thread = buildThread(
      [
        row({ id: 'b', created_at: '2026-11-28T10:02:00Z' }),
        row({ id: 'a', created_at: '2026-11-28T10:01:00Z' }),
        row({ id: 'a2', parent_id: 'a', created_at: '2026-11-28T10:04:00Z' }),
        row({ id: 'a1', parent_id: 'a', created_at: '2026-11-28T10:03:00Z' }),
        row({ id: 'a1x', parent_id: 'a1', created_at: '2026-11-28T10:05:00Z' }),
      ],
      'u1',
    )
    expect(thread.map((n) => n.id)).toEqual(['a', 'b'])
    expect(thread[0]?.replies.map((n) => n.id)).toEqual(['a1', 'a2'])
    expect(thread[0]?.replies[0]?.replies.map((n) => n.id)).toEqual(['a1x'])
    expect(countComments(thread)).toBe(5)
  })

  it('keeps a deleted comment as a placeholder only while it has replies', () => {
    const deleted = { body: null, deleted_at: '2026-11-28T11:00:00Z' }
    const thread = buildThread(
      [
        row({ id: 'a', ...deleted }),
        row({ id: 'a1', parent_id: 'a', created_at: '2026-11-28T10:01:00Z' }),
        row({ id: 'b', ...deleted, created_at: '2026-11-28T10:02:00Z' }),
        row({ id: 'b1', parent_id: 'b', ...deleted, created_at: '2026-11-28T10:03:00Z' }),
      ],
      'u1',
    )
    expect(thread.map((n) => n.id)).toEqual(['a'])
    expect(thread[0]?.body).toBeNull()
    expect(countComments(thread)).toBe(1)
  })

  it('shows replies with a missing parent at the top level', () => {
    const thread = buildThread([row({ id: 'x', parent_id: 'gone' })], 'u1')
    expect(thread.map((n) => n.id)).toEqual(['x'])
  })

  it('names former members and marks edits', () => {
    const [node] = buildThread(
      [row({ id: 'a', author_id: null, profiles: null, edited_at: '2026-11-28T10:30:00Z' })],
      'u1',
    )
    expect(node?.authorName).toBe('Former member')
    expect(node?.edited).toBe(true)
  })
})

describe('summarizeReactions', () => {
  it('counts each emoji in the fixed order and marks your own', () => {
    expect(
      summarizeReactions(
        [
          { emoji: '🎉', user_id: 'u2' },
          { emoji: '👍', user_id: 'u2' },
          { emoji: '👍', user_id: 'u1' },
          { emoji: '💩', user_id: 'u3' },
        ],
        'u1',
      ),
    ).toEqual([
      { emoji: '👍', count: 2, mine: true },
      { emoji: '🎉', count: 1, mine: false },
    ])
  })
})

describe('splitLinks', () => {
  it('finds http(s) links and leaves trailing punctuation outside', () => {
    expect(splitLinks('See https://example.com/a?b=1. Nice')).toEqual([
      { kind: 'text', text: 'See ' },
      { kind: 'link', text: 'https://example.com/a?b=1', href: 'https://example.com/a?b=1' },
      { kind: 'text', text: '. Nice' },
    ])
  })

  it('does not turn other schemes into links', () => {
    expect(splitLinks('javascript:alert(1)')).toEqual([
      { kind: 'text', text: 'javascript:alert(1)' },
    ])
  })
})
