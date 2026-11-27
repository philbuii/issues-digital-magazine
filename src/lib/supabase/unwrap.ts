import type { PostgrestError } from '@supabase/supabase-js'

/** Turns a Supabase `{ data, error }` result into its data, or throws. */
export function unwrap<T>(result: { data: T; error: PostgrestError | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message)
  if (result.data === null || result.data === undefined) throw new Error('No data returned')
  return result.data
}

/** For writes and void functions: throws on error, returns nothing. */
export function check(result: { error: PostgrestError | null }): void {
  if (result.error) throw new Error(result.error.message)
}
