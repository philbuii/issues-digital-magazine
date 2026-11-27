import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Design } from '~/lib/design'
import { useAutosave } from '../autosave'
import { EditorController, type DesignSize } from '../controller'
import { useEditorStore } from '../store'
import { EditorContext } from './editor-context'
import { PropertiesPanel } from './properties-panel'
import { Toolbar } from './toolbar'

const SAVE_LABELS = {
  saved: 'All changes saved',
  unsaved: 'Unsaved changes',
  saving: 'Saving…',
  error: 'Not saved',
} as const

export interface EditorProps {
  size: DesignSize
  initialDesign: Design
  onSave: (design: Design) => Promise<void>
  /** Show the fold between the two pages of a spread. */
  showFold: boolean
  /** Shown on the left of the top bar (back link, title). */
  header: ReactNode
  /** Extra panel content on the right, e.g. the 3D preview. */
  aside?: ReactNode
}

/**
 * The 2D page editor (Fabric.js). Used for spreads and for the cover. Saves itself:
 * a few seconds after each change and when it closes.
 */
export function Editor({ size, initialDesign, onSave, showFold, header, aside }: EditorProps) {
  const canvasElement = useRef<HTMLCanvasElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const [controller, setController] = useState<EditorController | null>(null)
  const [initial] = useState(initialDesign)
  const saveState = useEditorStore((s) => s.saveState)
  const saveError = useEditorStore((s) => s.saveError)

  useAutosave(onSave)

  // Create the Fabric canvas once.
  useEffect(() => {
    const element = canvasElement.current
    if (!element) return
    const instance = new EditorController(element, size, { showFold })
    let active = true
    void instance.load(initial).then(() => {
      if (active) setController(instance)
    })
    return () => {
      active = false
      setController(null)
      instance.dispose()
    }
  }, [initial, size, showFold])

  // Fit the page into the available space.
  useEffect(() => {
    const element = viewport.current
    if (!element || !controller) return
    const fit = () => {
      const padding = 48
      const zoom = Math.min(
        (element.clientWidth - padding) / size.width,
        (element.clientHeight - padding) / size.height,
      )
      controller.setZoom(Math.max(0.1, zoom))
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(element)
    return () => observer.disconnect()
  }, [controller, size])

  // Keyboard shortcuts.
  useEffect(() => {
    if (!controller) return
    const onKey = (event: KeyboardEvent) => {
      const target = event.target
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        return
      }
      const active = controller.canvas.getActiveObject()
      if (active && 'isEditing' in active && active.isEditing) return
      const mod = event.metaKey || event.ctrlKey
      const key = event.key.toLowerCase()
      if (mod && key === 'z') {
        event.preventDefault()
        void (event.shiftKey ? controller.redo() : controller.undo())
      } else if (mod && key === 'y') {
        event.preventDefault()
        void controller.redo()
      } else if (mod && key === 'd') {
        event.preventDefault()
        void controller.duplicateSelection()
      } else if (key === 'delete' || key === 'backspace') {
        event.preventDefault()
        controller.deleteSelection()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [controller])

  return (
    <EditorContext value={controller}>
      <div className="flex h-[calc(100vh-3rem)] min-h-0 flex-col">
        <div className="flex h-11 shrink-0 items-center justify-between gap-4 border-b px-3">
          <div className="flex min-w-0 items-center gap-3 text-sm">{header}</div>
          <span
            className={`text-xs ${saveState === 'error' ? 'text-destructive' : 'text-muted-foreground'}`}
            title={saveError ?? undefined}
            role="status"
          >
            {SAVE_LABELS[saveState]}
            {saveState === 'error' && saveError ? `: ${saveError}` : ''}
          </span>
        </div>
        <div className="flex min-h-0 flex-1">
          <Toolbar />
          <div
            ref={viewport}
            className="bg-muted flex min-w-0 flex-1 items-center justify-center overflow-hidden"
          >
            <div className="shadow-md">
              <canvas ref={canvasElement} />
            </div>
          </div>
          <aside className="flex w-72 shrink-0 flex-col overflow-y-auto border-l">
            <PropertiesPanel />
            {aside}
          </aside>
        </div>
      </div>
    </EditorContext>
  )
}
