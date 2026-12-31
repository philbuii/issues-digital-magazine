/**
 * The staging Supabase project (sample data only, see docs/setup.md → "Staging"). Both values are
 * public: they end up in the browser bundle, and row-level security protects the data.
 */
export const STAGING_ENV = {
  VITE_SUPABASE_URL: 'https://lcbyfvfmfwbqyjfwvpfr.supabase.co',
  VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_mg2-N2I0_Xp4wX5drcgR5g_sPUH3PW5',
} as const

/**
 * Makes PR previews use staging, whatever the Cloudflare build variables say. Cloudflare
 * sets WORKERS_CI_BRANCH in its builds; `main` is production and stays untouched, and so
 * do local and GitHub Actions builds, where the variable is missing.
 */
export function applyPreviewEnv(env: Record<string, string | undefined>): void {
  if (env.WORKERS_CI_BRANCH && env.WORKERS_CI_BRANCH !== 'main') Object.assign(env, STAGING_ENV)
}
