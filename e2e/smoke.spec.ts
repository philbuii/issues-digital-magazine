import { expect, test } from '@playwright/test'

// Runs without a database in CI, so it covers what renders without one. The full flow
// from the plan (log in, edit, publish, flip) needs a Supabase project; see docs/setup.md.
test('home page renders on the server and hydrates', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Issues' })).toBeVisible()
  await expect(page).toHaveTitle('Issues')
  expect(errors).toEqual([])
})

test('sign-in page renders', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))

  await page.goto('/login')
  await expect(page.getByLabel('Email')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Forgot password?' })).toBeVisible()
  // Invite-only for now: no open sign-up and no Google/Apple buttons.
  await expect(page.getByRole('tab', { name: 'Sign up' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Continue with/ })).toHaveCount(0)
  expect(errors).toEqual([])
})

test('an expired reset link explains itself and offers a new one', async ({ page }) => {
  await page.goto('/login?redirect=%2Fset-password&expired=reset')
  await expect(page.getByRole('alert')).toContainText('expired or was already used')
  await expect(page.getByRole('button', { name: 'Send reset link' })).toBeVisible()
})

test('home page links to the invite request page', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Request an invite' }).click()
  await expect(page).toHaveURL(/\/request-invite$/)
  await expect(page.getByLabel('Name')).toBeVisible()
})

test('legal pages render and are linked from the sign-in page', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))

  await page.goto('/login')
  await page.getByRole('link', { name: 'Legal notice' }).click()
  await expect(page.getByRole('heading', { name: 'Legal notice' })).toBeVisible()
  const licenses = await page.request.get('/licenses.txt')
  expect(licenses.ok()).toBe(true)
  expect(await licenses.text()).toContain('Dmytro Barylo')
  await page.getByRole('link', { name: 'Privacy' }).last().click()
  await expect(page.getByRole('heading', { name: 'Privacy policy' })).toBeVisible()
  await expect(page.getByText('Supabase', { exact: false }).first()).toBeVisible()
  expect(errors).toEqual([])
})

test('landing page shows the example magazine', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))

  await page.goto('/')
  const demo = page.getByRole('region', { name: 'Example magazine' })
  await demo.scrollIntoViewIfNeeded()
  await expect(demo.locator('canvas')).toBeVisible()
  // What the buttons do is tested in demo-magazine.test.tsx: clicking them here would wait
  // on 3D animations, which CI draws without a graphics card.
  for (const name of ['Previous page', 'Flip through', 'Next page']) {
    await expect(demo.getByRole('button', { name })).toBeVisible()
  }
  expect(errors).toEqual([])
})
