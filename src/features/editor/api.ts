import { parseDesign, type Design } from '~/lib/design'
import { getSupabaseBrowserClient } from '~/lib/supabase/client'
import type { Json } from '~/lib/supabase/database.types'
import { check, unwrap } from '~/lib/supabase/unwrap'

const db = () => getSupabaseBrowserClient()

/** Designs are plain JSON already; this drops undefined values and checks the type. */
function toJson(design: Design): Json {
  const json: Json = JSON.parse(JSON.stringify(design))
  return json
}

/** A spread with its issue and magazine, and the newest saved design. */
export async function loadSpreadForEditor(spreadId: string) {
  const spread = unwrap(
    await db()
      .from('spreads')
      .select(
        'id, owner_id, issue_id, title, created_at, issues(id, number, title, status, magazine_id, magazines(id, title))',
      )
      .eq('id', spreadId)
      .single(),
  )
  const latest = unwrap(
    await db()
      .from('spread_versions')
      .select('design')
      .eq('spread_id', spreadId)
      .order('created_at', { ascending: false })
      .limit(1),
  )
  return { spread, design: parseDesign(latest[0]?.design) }
}

/** The spread's title, shown in the table of contents. */
export async function saveSpreadTitle(spreadId: string, title: string) {
  check(await db().from('spreads').update({ title: title.trim() }).eq('id', spreadId))
}

/** Autosave: every save adds a version; the database keeps the last 20. */
export async function saveSpreadDesign(spreadId: string, design: Design) {
  check(
    await db()
      .from('spread_versions')
      .insert({ spread_id: spreadId, design: toJson(design) }),
  )
}

export async function loadCoverForEditor(issueId: string) {
  const issue = unwrap(
    await db()
      .from('issues')
      .select('id, number, title, status, magazine_id, cover_design, magazines(id, title)')
      .eq('id', issueId)
      .single(),
  )
  return { issue, design: parseDesign(issue.cover_design) }
}

export interface CoverLock {
  lockedBy: string | null
  lockedByName: string | null
}

/** Takes (or refreshes) the cover lock. Returns who holds it afterwards. */
export async function acquireCoverLock(issueId: string): Promise<CoverLock> {
  const rows = unwrap(await db().rpc('acquire_cover_lock', { p_issue_id: issueId }))
  const row = rows[0]
  return { lockedBy: row?.locked_by ?? null, lockedByName: row?.locked_by_name ?? null }
}

export async function releaseCoverLock(issueId: string) {
  check(await db().rpc('release_cover_lock', { p_issue_id: issueId }))
}

export async function saveCoverDesign(issueId: string, design: Design) {
  check(await db().rpc('save_cover', { p_issue_id: issueId, p_design: toJson(design) }))
}
