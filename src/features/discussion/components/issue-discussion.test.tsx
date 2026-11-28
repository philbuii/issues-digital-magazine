import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type * as Api from '../api'
import type { CommentRow } from '../thread'
import { IssueDiscussion } from './issue-discussion'

const rows: CommentRow[] = [
  {
    id: 'c1',
    parent_id: null,
    author_id: 'pia',
    body: 'Matte or glossy? https://example.com/paper',
    created_at: '2026-11-28T10:00:00Z',
    edited_at: null,
    deleted_at: null,
    profiles: { display_name: 'Pia' },
    issue_comment_reactions: [{ emoji: '👍', user_id: 'me' }],
  },
  {
    id: 'c2',
    parent_id: 'c1',
    author_id: 'me',
    body: 'Matte!',
    created_at: '2026-11-28T10:05:00Z',
    edited_at: '2026-11-28T10:06:00Z',
    deleted_at: null,
    profiles: { display_name: 'Me' },
    issue_comment_reactions: [],
  },
]

vi.mock('../api', async (importOriginal) => {
  const actual = await importOriginal<typeof Api>()
  return {
    ...actual,
    commentsQuery: (issueId: string) => ({
      queryKey: actual.discussionKeys.comments(issueId),
      queryFn: () => Promise.resolve(rows),
    }),
    markDiscussionRead: vi.fn(() => Promise.resolve()),
  }
})

function renderDiscussion(isOwner: boolean) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <IssueDiscussion issueId="issue-1" userId="me" isOwner={isOwner} />
    </QueryClientProvider>,
  )
}

afterEach(cleanup)

describe('IssueDiscussion', () => {
  it('shows nested bubbles with names, links, edits and reactions', async () => {
    renderDiscussion(false)
    expect(await screen.findByText('Pia')).toBeInTheDocument()
    expect(screen.getByText('You')).toBeInTheDocument()
    expect(screen.getByText('edited')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'https://example.com/paper' })).toHaveAttribute(
      'rel',
      'noopener noreferrer nofollow',
    )
    expect(screen.getByRole('button', { name: '👍 1' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('2 comments')).toBeInTheDocument()
    // Members edit and delete only their own comment.
    expect(screen.getAllByRole('button', { name: 'Edit' })).toHaveLength(1)
    expect(screen.getAllByRole('button', { name: 'Delete' })).toHaveLength(1)
  })

  it('lets the owner delete any comment', async () => {
    renderDiscussion(true)
    await screen.findByText('Pia')
    expect(screen.getAllByRole('button', { name: 'Delete' })).toHaveLength(2)
  })
})
