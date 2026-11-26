/**
 * Public config, inlined into the client bundle at build time.
 * Only values that are safe for anyone to see belong here (VITE_ prefix).
 * Server secrets live in Cloudflare (wrangler secret put / .dev.vars) and are read
 * on the server via `import { env } from 'cloudflare:workers'`.
 */
export const publicEnv = {
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL,
  supabasePublishableKey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
}

export function requirePublicEnv(name: keyof typeof publicEnv): string {
  const value = publicEnv[name]
  if (!value) {
    throw new Error(`Missing public env var for "${name}". Copy .env.example to .env.local.`)
  }
  return value
}
