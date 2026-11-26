import { env } from 'cloudflare:workers'

/**
 * The R2 bucket binding (see wrangler.jsonc). Server-only: import this from
 * server functions or server routes, never from components.
 */
export function getAssetsBucket(): R2Bucket {
  return env.ASSETS_BUCKET
}
