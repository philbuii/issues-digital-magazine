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

test('legal pages render and are linked from the sign-in page', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))

  await page.goto('/login')
  await page.getByRole('link', { name: 'Legal notice' }).click()
  await expect(page.getByRole('heading', { name: 'Legal notice' })).toBeVisible()
  await page.getByRole('link', { name: 'Privacy' }).last().click()
  await expect(page.getByRole('heading', { name: 'Privacy policy' })).toBeVisible()
  await expect(page.getByText('Supabase', { exact: false }).first()).toBeVisible()
  expect(errors).toEqual([])
})

test('landing page demo lets visitors edit the example issue', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))

  await page.goto('/')
  const demo = page.getByRole('region', { name: 'Try the editor' })
  await demo.scrollIntoViewIfNeeded()
  await demo.getByLabel('Title', { exact: true }).fill('Hello')
  await demo.getByRole('button', { name: 'Anton' }).click()
  await expect(demo.getByRole('button', { name: 'Anton' })).toHaveAttribute('aria-pressed', 'true')
  await demo.getByRole('button', { name: 'Start over' }).click()
  await expect(demo.getByLabel('Title', { exact: true })).toHaveValue('!ssues')
  expect(errors).toEqual([])
})
