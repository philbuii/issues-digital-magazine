import { describe, expect, it } from 'vitest'
import { HISTORY_LIMIT, createHistory, pushHistory, redo, undo } from './history'

describe('editor history', () => {
  it('undoes and redoes', () => {
    let h = createHistory('a')
    h = pushHistory(h, 'b')
    h = pushHistory(h, 'c')
    h = undo(h)
    expect(h.present).toBe('b')
    h = undo(h)
    expect(h.present).toBe('a')
    h = undo(h)
    expect(h.present).toBe('a')
    h = redo(h)
    expect(h.present).toBe('b')
  })

  it('drops the redo stack on a new change', () => {
    let h = pushHistory(pushHistory(createHistory('a'), 'b'), 'c')
    h = pushHistory(undo(h), 'd')
    expect(h.future).toEqual([])
    expect(redo(h).present).toBe('d')
  })

  it('ignores unchanged states', () => {
    const h = createHistory('a')
    expect(pushHistory(h, 'a')).toBe(h)
  })

  it('keeps at most the limit', () => {
    let h = createHistory('0')
    for (let i = 1; i <= HISTORY_LIMIT + 20; i++) h = pushHistory(h, String(i))
    expect(h.past).toHaveLength(HISTORY_LIMIT)
  })
})
