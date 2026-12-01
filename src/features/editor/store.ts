import { create } from 'zustand'
import { createHistory, pushHistory, redo, undo, type History } from './history'
import type { ImageLook } from './image-look'

export const BLEND_MODES = [
  'source-over',
  'multiply',
  'screen',
  'overlay',
  'darken',
  'lighten',
  'color-dodge',
  'color-burn',
  'hard-light',
  'soft-light',
  'difference',
  'exclusion',
  'hue',
  'saturation',
  'color',
  'luminosity',
] as const

export type BlendMode = (typeof BLEND_MODES)[number]

export interface ShadowSettings {
  /** Hex colour. */
  color: string
  /** 0 … 1. */
  strength: number
  blur: number
  offsetX: number
  offsetY: number
}

export type SaveState = 'saved' | 'unsaved' | 'saving' | 'error'

export type SelectionKind = 'text' | 'image' | 'shape' | 'line' | 'multiple'

/** What the properties panel shows for the current selection. */
export interface SelectionInfo {
  kind: SelectionKind
  opacity: number
  fill?: string
  stroke?: string
  strokeWidth?: number
  fontFamily?: string
  fontSize?: number
  bold?: boolean
  italic?: boolean
  underline?: boolean
  textAlign?: string
  lineHeight?: number
  charSpacing?: number
  /** How the object mixes with what is below it (canvas globalCompositeOperation). */
  blendMode: BlendMode
  shadow: ShadowSettings | null
  /** Image filters. */
  look?: ImageLook
  /** Image crop in percent of the source image, per side. */
  crop?: { left: number; top: number; right: number; bottom: number }
}

interface EditorState {
  history: History
  selection: SelectionInfo | null
  saveState: SaveState
  saveError: string | null
  background: string
  /** Bumped on every committed change; the 3D preview re-renders on it. */
  revision: number
  reset: (initial: string, background: string) => void
  commit: (snapshot: string) => void
  undo: () => string | null
  redo: () => string | null
  setSelection: (selection: SelectionInfo | null) => void
  setBackground: (color: string) => void
  setSaveState: (state: SaveState, error?: string | null) => void
}

/** UI state of the open editor. The Fabric canvas itself lives in EditorController. */
export const useEditorStore = create<EditorState>()((set, get) => ({
  history: createHistory(''),
  selection: null,
  saveState: 'saved',
  saveError: null,
  background: '#ffffff',
  revision: 0,
  reset: (initial, background) =>
    set({
      history: createHistory(initial),
      selection: null,
      saveState: 'saved',
      saveError: null,
      background,
      revision: 0,
    }),
  commit: (snapshot) => {
    const { history } = get()
    const next = pushHistory(history, snapshot)
    if (next === history) return
    set((state) => ({ history: next, saveState: 'unsaved', revision: state.revision + 1 }))
  },
  undo: () => {
    const { history } = get()
    const next = undo(history)
    if (next === history) return null
    set((state) => ({ history: next, saveState: 'unsaved', revision: state.revision + 1 }))
    return next.present
  },
  redo: () => {
    const { history } = get()
    const next = redo(history)
    if (next === history) return null
    set((state) => ({ history: next, saveState: 'unsaved', revision: state.revision + 1 }))
    return next.present
  },
  setSelection: (selection) => set({ selection }),
  setBackground: (background) => set({ background }),
  setSaveState: (saveState, saveError = null) => set({ saveState, saveError }),
}))
