import { createBrowserClient } from '@supabase/ssr'
import { requirePublicEnv } from '~/lib/env'

let browserClient: ReturnType<typeof createBrowserClient> | undefined

/** Supabase client for code that runs in the browser. Reuses one instance. */
export function getSupabaseBrowserClient() {
  browserClient ??= createBrowserClient(
    requirePublicEnv('supabaseUrl'),
    requirePublicEnv('supabasePublishableKey'),
  )
  return browserClient
}
