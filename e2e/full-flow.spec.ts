import { expect, test, type Browser } from '@playwright/test'

/**
 * The full flow from the plan: sign up, create and join a magazine, edit, publish, flip.
 * Needs a real Supabase (local is easiest), so it only runs when E2E_FULL_FLOW=1:
 *
 *   npx supabase start                  # local Supabase, applies supabase/migrations
 *   # put its API URL and publishable key in .env.local. Sign-up is invite-only, so create
 *   # an invite anyone can use (SQL editor of the local project):
 *   #   insert into public.signup_invites (code, max_uses) values ('e2e-invite', null);
 *   E2E_FULL_FLOW=1 E2E_INVITE_CODE=e2e-invite npm run test:e2e -- full-flow
 */
test.skip(!process.env.E2E_FULL_FLOW, 'Set E2E_FULL_FLOW=1 with a Supabase project to run')
const INVITE_CODE = process.env.E2E_INVITE_CODE ?? 'e2e-invite'
test.setTimeout(120_000)

// A 2 × 2 PNG, enough to exercise the upload path.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGM4YWMDRAwQCgAlPgUBdJmUYAAAAABJRU5ErkJggg==',
  'base64',
)

async function signUp(browser: Browser, name: string) {
  const context = await browser.newContext()
  const page = await context.newPage()
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  // Fonts are self-hosted: nothing may be loaded from Google (privacy).
  page.on('request', (request) => {
    if (/fonts\.(googleapis|gstatic)\.com/.test(request.url())) {
      errors.push(`request to Google: ${request.url()}`)
    }
  })
  await page.goto(`/invite/${INVITE_CODE}`)
  await page.getByLabel('Name').fill(name)
  await page.getByLabel('Email').fill(`${name.toLowerCase()}-${Date.now()}@example.com`)
  await page.getByLabel('Password').fill('password-123')
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.waitForURL('**/magazines')
  return { page, errors }
}

test('make, publish and read an issue together', async ({ browser }) => {
  const anna = await signUp(browser, 'Anna')
  await anna.page.getByLabel('Title').fill('Friends Monthly')
  await anna.page.getByRole('button', { name: 'Create magazine' }).click()
  await expect(anna.page.getByRole('heading', { name: 'Issue 1' })).toBeVisible()
  const inviteUrl = await anna.page.locator('code').innerText()

  const ben = await signUp(browser, 'Ben')
  await ben.page.goto(inviteUrl)
  await ben.page.getByRole('button', { name: 'Join magazine' }).click()
  await ben.page.getByRole('button', { name: 'Claim a double page' }).click()
  await ben.page.waitForURL('**/editor/*')
  await ben.page.getByPlaceholder('Untitled double page').fill('Summer')
  await ben.page.getByPlaceholder('Untitled double page').press('Enter')
  await ben.page.getByRole('button', { name: 'Text' }).click()
  const [chooser] = await Promise.all([
    ben.page.waitForEvent('filechooser'),
    ben.page.getByRole('button', { name: 'Image' }).click(),
  ])
  await chooser.setFiles({ name: 'photo.png', mimeType: 'image/png', buffer: PNG })
  await expect(ben.page.getByText('All changes saved')).toBeVisible({ timeout: 15_000 })

  // Anna only sees the count of Ben's pages, never the pages themselves.
  await anna.page.reload()
  await expect(anna.page.getByText('1 double page from 1 member')).toBeVisible()
  await anna.page.getByRole('button', { name: 'Claim a double page' }).click()
  await anna.page.waitForURL('**/editor/*')
  await anna.page.getByRole('button', { name: 'Rectangle' }).click()
  await expect(anna.page.getByText('All changes saved')).toBeVisible({ timeout: 15_000 })

  await anna.page.getByRole('link', { name: 'Friends Monthly' }).click()
  await anna.page.getByRole('button', { name: 'Publish issue' }).click()
  await anna.page.getByRole('button', { name: 'Publish now' }).click()
  await anna.page.waitForURL('**/read/*')
  await expect(anna.page.getByRole('button', { name: /Summer.*Ben/ })).toBeVisible()
  await anna.page.keyboard.press('ArrowRight')
  await expect(anna.page.getByText('Pages 2–3')).toBeVisible()

  // Ben finds the issue in the library.
  await ben.page.getByRole('link', { name: 'Library' }).click()
  await expect(ben.page.getByRole('link', { name: /Issue 1.*2 double pages/ })).toBeVisible()

  expect([...anna.errors, ...ben.errors]).toEqual([])
})
