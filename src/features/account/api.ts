import type { Json } from '~/lib/supabase/database.types'
import { getSupabaseBrowserClient } from '~/lib/supabase/client'
import { unwrap } from '~/lib/supabase/unwrap'

/** Everything stored about the signed-in user (GDPR Art. 15/20), see export_my_data(). */
export async function exportMyData(): Promise<Json> {
  return unwrap(await getSupabaseBrowserClient().rpc('export_my_data'))
}

/** File name for the data download, e.g. "issues-data-2026-11-28.json". */
export function exportFileName(now: Date = new Date()): string {
  return `issues-data-${now.toISOString().slice(0, 10)}.json`
}

/** Saves the export as a JSON file in the browser. */
export function downloadJson(data: Json, fileName: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}

/** The user must type their email address to confirm deletion (case and spaces ignored). */
export function confirmsDeletion(typed: string, email: string | undefined): boolean {
  if (!email) return typed.trim().toUpperCase() === 'DELETE'
  return typed.trim().toLowerCase() === email.trim().toLowerCase()
}

/**
 * Deletes the account, its data and its files (see src/routes/api/account.ts). With
 * `keepPublished`, the user's pages in published issues stay, without their name.
 */
export async function deleteAccount({ keepPublished }: { keepPublished: boolean }): Promise<void> {
  const response = await fetch('/api/account', {
    method: 'DELETE',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ keepPublished }),
  })
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null)
    const message =
      typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'string'
        ? body.error
        : `Deleting failed (HTTP ${response.status}).`
    throw new Error(message)
  }
  // The server already signed out; this clears the session in this tab too.
  await getSupabaseBrowserClient().auth.signOut({ scope: 'local' })
}
