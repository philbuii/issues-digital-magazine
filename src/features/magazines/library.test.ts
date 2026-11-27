import { describe, expect, it } from 'vitest'
import { buildLibrary } from './library'

const row = (
  magazine: string,
  number: number,
  publishedAt: string,
  extra: Partial<{ id: string | null; title: string | null }> = {},
) => ({
  id: `${magazine}-${number}`,
  magazine_id: magazine,
  magazine_title: magazine.toUpperCase(),
  number,
  title: null,
  published_at: publishedAt,
  spread_count: 3,
  ...extra,
})

describe('buildLibrary', () => {
  it('groups issues by magazine, newest shelf and newest issue first', () => {
    const shelves = buildLibrary([
      row('a', 1, '2026-01-01T00:00:00Z'),
      row('b', 1, '2026-02-01T00:00:00Z'),
      row('a', 2, '2026-03-01T00:00:00Z', { title: 'Spring' }),
    ])
    expect(shelves.map((s) => s.magazineId)).toEqual(['a', 'b'])
    expect(shelves[0]?.magazineTitle).toBe('A')
    expect(shelves[0]?.issues.map((i) => [i.number, i.title])).toEqual([
      [2, 'Spring'],
      [1, ''],
    ])
  })

  it('skips incomplete rows', () => {
    expect(buildLibrary([row('a', 1, '2026-01-01T00:00:00Z', { id: null })])).toEqual([])
  })

  it('returns no shelves for an empty library', () => {
    expect(buildLibrary([])).toEqual([])
  })
})
