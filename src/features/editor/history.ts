/**
 * Undo/redo history of design snapshots (JSON strings) for one editor session.
 * `present` is the current state; pushing a new state clears the redo stack.
 */
export interface History {
  past: string[]
  present: string
  future: string[]
}

export const HISTORY_LIMIT = 100

export function createHistory(initial: string): History {
  return { past: [], present: initial, future: [] }
}

export function pushHistory(history: History, next: string): History {
  if (next === history.present) return history
  const past = [...history.past, history.present]
  return {
    past: past.length > HISTORY_LIMIT ? past.slice(past.length - HISTORY_LIMIT) : past,
    present: next,
    future: [],
  }
}

export function undo(history: History): History {
  const previous = history.past.at(-1)
  if (previous === undefined) return history
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
  }
}

export function redo(history: History): History {
  const [next, ...rest] = history.future
  if (next === undefined) return history
  return {
    past: [...history.past, history.present],
    present: next,
    future: rest,
  }
}
