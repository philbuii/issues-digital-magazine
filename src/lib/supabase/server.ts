import { createServerClient } from '@supabase/ssr'
import { getCookies, setCookie } from '@tanstack/react-start/server'
import { requirePublicEnv } from '~/lib/env'
import type { Database } from './database.types'

/**
 * Supabase client for server functions and server routes. Reads and refreshes the
 * user's session from cookies, so row-level security applies as that user.
 * Call it inside a request (createServerFn handler or server route), never at module scope.
 */
export function getSupabaseServerClient() {
  return createServerClient<Database>(
    requirePublicEnv('supabaseUrl'),
    requirePublicEnv('supabasePublishableKey'),
    {
      cookies: {
        getAll() {
          return Object.entries(getCookies()).map(([name, value]) => ({ name, value }))
        },
        setAll(cookies) {
          for (const { name, value, options } of cookies) {
            setCookie(name, value, options)
          }
        },
      },
    },
  )
}
