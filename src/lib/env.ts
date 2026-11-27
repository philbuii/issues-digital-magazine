/**
 * Public config, inlined into the client bundle at build time.
 * Only values that are safe for anyone to see belong here (VITE_ prefix).
 * Server secrets live in Infisical, synced to Cloudflare Worker secrets, and are read
 * on the server via `import { env } from 'cloudflare:workers'`.
 */
export const publicEnv = {
  supabaseUrl: normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL),
  supabasePublishableKey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim(),
}

/**
 * The Supabase client wants the bare project URL (https://<ref>.supabase.co). A copied
 * value often ends in "/" or "/rest/v1/", which makes every auth call fail with
 * "Invalid path specified in request URL", so strip those.
 */
export function normalizeSupabaseUrl(value: string | undefined): string | undefined {
  if (!value) return value
  return value
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/(rest|auth)\/v1$/, '')
}

export function requirePublicEnv(name: keyof typeof publicEnv): string {
  const value = publicEnv[name]
  if (!value) {
    throw new Error(
      `Missing public env var for "${name}". Run "npm run dev:secrets" (Infisical) or copy .env.example to .env.local.`,
    )
  }
  return value
}
