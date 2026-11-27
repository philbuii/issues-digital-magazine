import { useEffect, useEffectEvent, useRef } from 'react'
import { parseDesign, type Design } from '~/lib/design'
import { useEditorStore } from './store'

export const AUTOSAVE_DELAY_MS = 2000

/**
 * Saves a few seconds after the last change, and once more when the editor closes.
 * Warns before leaving the page with unsaved changes.
 */
export function useAutosave(save: (design: Design) => Promise<void>) {
  const revision = useEditorStore((s) => s.revision)
  const pending = useRef(false)

  const flush = useEffectEvent(async () => {
    // The newest history entry is exactly what should be stored.
    const snapshot = useEditorStore.getState().history.present
    if (!snapshot) return
    const design = parseDesign(JSON.parse(snapshot))
    pending.current = false
    const { setSaveState } = useEditorStore.getState()
    setSaveState('saving')
    try {
      await save(design)
      // Only mark saved if nothing changed while saving.
      setSaveState(pending.current ? 'unsaved' : 'saved')
    } catch (error) {
      pending.current = true
      setSaveState('error', error instanceof Error ? error.message : 'Could not save.')
    }
  })

  useEffect(() => {
    if (revision === 0) return
    pending.current = true
    const timer = setTimeout(() => void flush(), AUTOSAVE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [revision])

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (useEditorStore.getState().saveState !== 'saved') event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('beforeunload', warn)
      if (pending.current) void flush()
    }
  }, [])
}
