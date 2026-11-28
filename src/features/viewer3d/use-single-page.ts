import { useSyncExternalStore } from 'react'

const QUERY = '(orientation: portrait) and (max-width: 767px)'

function subscribe(onChange: () => void) {
  const media = window.matchMedia(QUERY)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

/** True on phones held upright: the reader then shows one page at a time. */
export function useSinglePage(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  )
}
