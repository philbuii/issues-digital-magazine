import { createContext, useContext } from 'react'
import type { EditorController } from '../controller'

export const EditorContext = createContext<EditorController | null>(null)

/** The open editor's controller, or null while the canvas is starting. */
export function useEditorController() {
  return useContext(EditorContext)
}
