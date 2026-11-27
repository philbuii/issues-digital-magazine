import { createBrowserClient } from '@supabase/ssr'
import { requirePublicEnv } from '~/lib/env'
import type { Database } from './database.types'

let browserClient: ReturnType<typeof createBrowserClient<Database>> | undefined

/** Supabase client for code that runs in the browser. Reuses one instance. */
export function getSupabaseBrowserClient() {
  browserClient ??= createBrowserClient<Database>(
    requirePublicEnv('supabaseUrl'),
    requirePublicEnv('supabasePublishableKey'),
  )
  return browserClient
}
