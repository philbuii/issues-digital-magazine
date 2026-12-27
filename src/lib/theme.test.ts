import { beforeEach, expect, test, vi } from 'vitest'
import { THEME_SCRIPT, toggleTheme } from './theme'

const root = document.documentElement

function system(dark: boolean) {
  vi.stubGlobal('matchMedia', () => ({ matches: dark }))
}

function loadPage() {
  root.classList.remove('dark')
  new Function(THEME_SCRIPT)()
  return root.classList.contains('dark')
}

beforeEach(() => {
  window.localStorage.clear()
})

test('follows the system until a theme is picked', () => {
  system(true)
  expect(loadPage()).toBe(true)
  system(false)
  expect(loadPage()).toBe(false)
})

test('a picked theme survives a reload', () => {
  system(false)
  loadPage()
  toggleTheme()
  expect(root.classList.contains('dark')).toBe(true)
  expect(loadPage()).toBe(true)
})

test('switching back to the system theme follows the system again', () => {
  system(false)
  loadPage()
  toggleTheme()
  toggleTheme()
  expect(loadPage()).toBe(false)
  system(true)
  expect(loadPage()).toBe(true)
})
