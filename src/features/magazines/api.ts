import { queryOptions } from '@tanstack/react-query'
import { parseDesign, type Design } from '~/lib/design'
import { getSupabaseBrowserClient } from '~/lib/supabase/client'
import type { Enums, Json, Tables } from '~/lib/supabase/database.types'
import { check, unwrap } from '~/lib/supabase/unwrap'
import { buildLibrary } from './library'
import { planPublication } from './publish'

/**
 * Data access for magazines, members, issues and spreads. Runs in the browser with the
 * signed-in user's session; row-level security decides what each query returns.
 */
const db = () => getSupabaseBrowserClient()

export type Magazine = Tables<'magazines'>
export type Issue = Tables<'issues'>
export type Spread = Tables<'spreads'>

export interface SpreadWithDesign extends Spread {
  design: Design
}

export const magazineKeys = {
  all: ['magazines'] as const,
  list: () => [...magazineKeys.all, 'list'] as const,
  detail: (id: string) => [...magazineKeys.all, id] as const,
  members: (id: string) => [...magazineKeys.all, id, 'members'] as const,
  issues: (id: string) => [...magazineKeys.all, id, 'issues'] as const,
  issue: (id: string) => ['issues', id] as const,
  mySpreads: (issueId: string) => ['issues', issueId, 'my-spreads'] as const,
  progress: (issueId: string) => ['issues', issueId, 'progress'] as const,
  published: (issueId: string) => ['issues', issueId, 'published'] as const,
  invite: (code: string) => ['invite', code] as const,
  library: () => ['library'] as const,
}

export function myMagazinesQuery(userId: string) {
  return queryOptions({
    queryKey: magazineKeys.list(),
    queryFn: async () =>
      unwrap(
        await db()
          .from('magazines')
          .select('*, magazine_members!inner(user_id)')
          .eq('magazine_members.user_id', userId)
          .order('created_at', { ascending: false }),
      ),
  })
}

/** Published issues of all the user's magazines, grouped into shelves. */
export function libraryQuery() {
  return queryOptions({
    queryKey: magazineKeys.library(),
    queryFn: async () =>
      buildLibrary(
        unwrap(
          await db().from('library_issues').select('*').order('published_at', { ascending: false }),
        ),
      ),
  })
}

export function magazineQuery(id: string) {
  return queryOptions({
    queryKey: magazineKeys.detail(id),
    queryFn: async () => unwrap(await db().from('magazines').select('*').eq('id', id).single()),
  })
}

export function membersQuery(magazineId: string) {
  return queryOptions({
    queryKey: magazineKeys.members(magazineId),
    queryFn: async () =>
      unwrap(
        await db()
          .from('magazine_members')
          .select('user_id, joined_at, profiles(display_name, avatar_url)')
          .eq('magazine_id', magazineId)
          .order('joined_at'),
      ),
  })
}

export function issuesQuery(magazineId: string) {
  return queryOptions({
    queryKey: magazineKeys.issues(magazineId),
    queryFn: async () =>
      unwrap(
        await db()
          .from('issues')
          .select('*')
          .eq('magazine_id', magazineId)
          .order('number', { ascending: false }),
      ),
  })
}

export function issueQuery(issueId: string) {
  return queryOptions({
    queryKey: magazineKeys.issue(issueId),
    queryFn: async () =>
      unwrap(
        await db()
          .from('issues')
          .select('*, magazines(id, title, owner_id, type, reader_look)')
          .eq('id', issueId)
          .single(),
      ),
  })
}

/** Spreads with their newest saved design. */
async function spreadsWithDesigns(
  filter: { issueId: string; ownerId?: string },
  order: 'created_at' | 'position',
): Promise<SpreadWithDesign[]> {
  let query = db()
    .from('spreads')
    .select('*, spread_versions(design, created_at)')
    .eq('issue_id', filter.issueId)
  if (filter.ownerId) query = query.eq('owner_id', filter.ownerId)
  const rows = unwrap(
    await query
      .order(order)
      .order('created_at', { referencedTable: 'spread_versions', ascending: false })
      .limit(1, { referencedTable: 'spread_versions' }),
  )
  return rows.map(({ spread_versions, ...spread }) => ({
    ...spread,
    design: parseDesign(spread_versions[0]?.design),
  }))
}

export function mySpreadsQuery(issueId: string, userId: string) {
  return queryOptions({
    queryKey: magazineKeys.mySpreads(issueId),
    queryFn: () => spreadsWithDesigns({ issueId, ownerId: userId }, 'created_at'),
  })
}

export function publishedSpreadsQuery(issueId: string) {
  return queryOptions({
    queryKey: magazineKeys.published(issueId),
    queryFn: () => spreadsWithDesigns({ issueId }, 'position'),
  })
}

export function issueProgressQuery(issueId: string) {
  return queryOptions({
    queryKey: magazineKeys.progress(issueId),
    queryFn: async () => {
      const rows = unwrap(await db().rpc('issue_progress', { p_issue_id: issueId }))
      return rows[0] ?? { spread_count: 0, contributor_count: 0 }
    },
  })
}

export function inviteQuery(code: string) {
  return queryOptions({
    queryKey: magazineKeys.invite(code),
    queryFn: async () => {
      const rows = unwrap(await db().rpc('magazine_by_invite', { p_code: code }))
      return rows[0] ?? null
    },
  })
}

export async function createMagazine(title: string, type: Enums<'magazine_type'>) {
  return unwrap(await db().rpc('create_magazine', { p_title: title, p_type: type }))
}

export async function joinMagazine(code: string) {
  return unwrap(await db().rpc('join_magazine', { p_code: code }))
}

export async function leaveMagazine(magazineId: string) {
  check(await db().rpc('leave_magazine', { p_magazine_id: magazineId }))
}

export async function rotateInviteCode(magazineId: string) {
  return unwrap(await db().rpc('rotate_invite_code', { p_magazine_id: magazineId }))
}

export async function renameMagazine(magazineId: string, title: string) {
  check(await db().from('magazines').update({ title }).eq('id', magazineId))
}

/** Saves the reader look every member and reader of the magazine sees. */
export async function setMagazineLook(magazineId: string, look: Json) {
  check(await db().rpc('set_magazine_look', { p_magazine_id: magazineId, p_look: look }))
}

export async function createIssue(magazineId: string) {
  return unwrap(await db().rpc('create_issue', { p_magazine_id: magazineId }))
}

export async function updateIssue(
  issueId: string,
  changes: { title?: string; edit_deadline?: string },
) {
  check(await db().from('issues').update(changes).eq('id', issueId))
}

export async function claimSpread(issueId: string, userId: string) {
  return unwrap(
    await db()
      .from('spreads')
      .insert({ issue_id: issueId, owner_id: userId })
      .select('id')
      .single(),
  ).id
}

export async function deleteSpread(spreadId: string) {
  check(await db().from('spreads').delete().eq('id', spreadId))
}

export class EmptyIssueError extends Error {
  constructor() {
    super('This issue is still completely empty. Add something to a page before publishing.')
  }
}

/**
 * Publishes an issue (owner only): shuffles the page order once, builds the table of
 * contents and locks the issue. Returns the id of the next issue, which opens right away.
 */
export async function publishIssue(issue: Pick<Issue, 'id' | 'cover_design'>) {
  const candidates = unwrap(await db().rpc('publish_candidates', { p_issue_id: issue.id }))
  const plan = planPublication(candidates, {
    coverIsEmpty: parseDesign(issue.cover_design).objects.length === 0,
  })
  if (!plan.ok) throw new EmptyIssueError()
  return unwrap(
    await db().rpc('publish_issue', {
      p_issue_id: issue.id,
      p_spread_ids: plan.spreadIds,
      p_table_of_contents: plan.tableOfContents,
    }),
  )
}
