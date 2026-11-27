import { expect, test } from '@playwright/test'

// Runs without a database in CI, so it covers what renders without one. The full flow
// from the plan (log in, edit, publish, flip) needs a Supabase project; see README.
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
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible()
  expect(errors).toEqual([])
})
