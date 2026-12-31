import { describe, expect, it } from 'vitest'
import { applyPreviewEnv, STAGING_ENV } from './staging-env'

const LIVE = { VITE_SUPABASE_URL: 'https://live.example', VITE_SUPABASE_PUBLISHABLE_KEY: 'live' }

describe('applyPreviewEnv', () => {
  it('points preview builds at staging, over the build variables', () => {
    const env = { ...LIVE, WORKERS_CI_BRANCH: 'claude/some-feature' }
    applyPreviewEnv(env)
    expect(env).toMatchObject(STAGING_ENV)
  })

  it.each([{ WORKERS_CI_BRANCH: 'main' }, {}])('leaves production and local builds alone', (ci) => {
    const env = { ...LIVE, ...ci }
    applyPreviewEnv(env)
    expect(env).toMatchObject(LIVE)
  })
})
