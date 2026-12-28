import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

const STORAGE_KEY = 'issues:theme'
const DARK_QUERY = '(prefers-color-scheme: dark)'
const listeners = new Set<() => void>()

/**
 * Runs in the page before the first paint, so a dark page never flashes white. Written as
 * text because it has to work before the app's code has loaded.
 */
export const THEME_SCRIPT = `(function(){var t=null;try{t=localStorage.getItem('${STORAGE_KEY}')}catch(e){}var d=t==='dark'||(t!=='light'&&matchMedia('${DARK_QUERY}').matches);document.documentElement.classList.toggle('dark',d)})()`

function systemTheme(): Theme {
  return window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light'
}

function currentTheme(): Theme {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
}

function savedTheme(): Theme | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return value === 'dark' || value === 'light' ? value : null
  } catch {
    return null
  }
}

function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark')
  for (const listener of listeners) listener()
}

/** Switches between light and dark. Picking what the system uses follows the system again. */
export function toggleTheme(): void {
  const next: Theme = currentTheme() === 'dark' ? 'light' : 'dark'
  try {
    if (next === systemTheme()) window.localStorage.removeItem(STORAGE_KEY)
    else window.localStorage.setItem(STORAGE_KEY, next)
  } catch {
    // Storage blocked (private mode): the choice lasts until the page reloads.
  }
  applyTheme(next)
}

/** Keeps up with the system setting and with other tabs. Returns a function to stop. */
export function watchTheme(): () => void {
  const update = () => applyTheme(savedTheme() ?? systemTheme())
  const media = window.matchMedia(DARK_QUERY)
  media.addEventListener('change', update)
  window.addEventListener('storage', update)
  return () => {
    media.removeEventListener('change', update)
    window.removeEventListener('storage', update)
  }
}

/** The theme on screen as React state (light during server rendering). */
export function useTheme(): Theme {
  return useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange)
      return () => listeners.delete(onChange)
    },
    currentTheme,
    () => 'light',
  )
}
