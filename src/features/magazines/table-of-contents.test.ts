import { describe, expect, it } from 'vitest'
import {
  buildTableOfContents,
  parseTableOfContents,
  tableOfContentsToJson,
} from './table-of-contents'

describe('table of contents', () => {
  const toc = buildTableOfContents([
    { id: 's1', ownerId: 'b', ownerName: 'Ben' },
    { id: 's2', ownerId: 'a', ownerName: 'Anna' },
  ])

  it('numbers pages after the cover', () => {
    expect(toc.map((e) => [e.position, e.firstPage, e.lastPage, e.ownerName])).toEqual([
      [1, 2, 3, 'Ben'],
      [2, 4, 5, 'Anna'],
    ])
  })

  it('round-trips through JSON and ignores junk', () => {
    expect(parseTableOfContents(tableOfContentsToJson(toc))).toEqual(toc)
    expect(parseTableOfContents([{ position: 'x' }, null, 4])).toEqual([])
    expect(parseTableOfContents(null)).toEqual([])
  })
})
