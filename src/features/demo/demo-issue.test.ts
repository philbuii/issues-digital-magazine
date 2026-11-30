import { describe, expect, it } from 'vitest'
import { EXAMPLE_COVER, EXAMPLE_SPREADS } from '~/features/viewer3d/example-magazine'
import { GOOGLE_FONTS } from '~/lib/fonts'
import { PAGE_DESIGN_SIZE } from '~/lib/page-format'
import {
  buildDemoIssue,
  coverPhotoObject,
  DEFAULT_DEMO_EDITS,
  DEMO_FONTS,
  DEMO_PAGE_INDEX,
  DEMO_PHOTOS,
  DEMO_TITLE_MAX,
} from './demo-issue'

const texts = (objects: readonly { type: string; text?: unknown }[]) =>
  objects.filter((o) => o.type === 'Textbox').map((o) => o.text)

describe('buildDemoIssue', () => {
  it('leaves the example issue as it is without edits', () => {
    const issue = buildDemoIssue(DEFAULT_DEMO_EDITS)
    expect(issue.cover.design).toEqual(EXAMPLE_COVER.design)
    expect(issue.spreads.map((s) => s.design)).toEqual(EXAMPLE_SPREADS.map((s) => s.design))
  })

  it('changes the cover title, its font and color', () => {
    const issue = buildDemoIssue({
      ...DEFAULT_DEMO_EDITS,
      title: 'Hello',
      titleFont: 'Anton',
      titleColor: '#ffffff',
    })
    const title = issue.cover.design.objects.find((o) => o.text === 'Hello')
    expect(title).toMatchObject({ fontFamily: 'Anton', fill: '#ffffff' })
  })

  it('caps the title length', () => {
    const issue = buildDemoIssue({ ...DEFAULT_DEMO_EDITS, title: 'x'.repeat(50) })
    expect(texts(issue.cover.design.objects)).toContain('x'.repeat(DEMO_TITLE_MAX))
  })

  it('changes the headline and color of one double page only', () => {
    const issue = buildDemoIssue({ ...DEFAULT_DEMO_EDITS, headline: 'New', pageColor: '#0011ff' })
    const page = issue.spreads[DEMO_PAGE_INDEX]
    expect(page?.design.background).toBe('#0011ff')
    expect(texts(page?.design.objects ?? [])).toEqual(['New'])
    issue.spreads.forEach((spread, index) => {
      if (index !== DEMO_PAGE_INDEX) expect(spread).toBe(EXAMPLE_SPREADS[index])
    })
  })

  it('changes texture keys only for the part that changed', () => {
    const before = buildDemoIssue(DEFAULT_DEMO_EDITS)
    const title = buildDemoIssue({ ...DEFAULT_DEMO_EDITS, title: 'Other' })
    expect(title.cover.key).not.toBe(before.cover.key)
    expect(title.spreads[DEMO_PAGE_INDEX]?.key).toBe(before.spreads[DEMO_PAGE_INDEX]?.key)
    expect(buildDemoIssue(DEFAULT_DEMO_EDITS).cover.key).toBe(before.cover.key)
  })

  it('swaps the cover photo', () => {
    const neon = DEMO_PHOTOS[1]
    if (!neon) throw new Error('missing photo')
    const issue = buildDemoIssue({ ...DEFAULT_DEMO_EDITS, coverPhoto: neon })
    const sources = issue.cover.design.objects.map((o) => o.src)
    expect(sources).toContain(neon.src)
    expect(sources).not.toContain(DEFAULT_DEMO_EDITS.coverPhoto.src)
  })
})

describe('coverPhotoObject', () => {
  it('fills the front cover and stays inside it', () => {
    for (const pixels of [
      [684, 706],
      [1200, 816],
      [1000, 3000],
    ] as [number, number][]) {
      const o = coverPhotoObject({ src: '/x.jpg', label: 'x', pixels })
      const width = Number(o.width) * Number(o.scaleX)
      const height = Number(o.height) * Number(o.scaleY)
      expect(width).toBeCloseTo(PAGE_DESIGN_SIZE.width)
      expect(height).toBeCloseTo(PAGE_DESIGN_SIZE.height)
      expect(o.left).toBe(PAGE_DESIGN_SIZE.width)
      expect(Number(o.cropX)).toBeGreaterThanOrEqual(0)
      expect(Number(o.cropY)).toBeGreaterThanOrEqual(0)
      // Centered crop, trimmed on one axis only.
      expect(2 * Number(o.cropX) + Number(o.width)).toBeCloseTo(pixels[0])
      expect(2 * Number(o.cropY) + Number(o.height)).toBeCloseTo(pixels[1])
      expect(Math.min(Number(o.cropX), Number(o.cropY))).toBeCloseTo(0)
    }
  })
})

it('offers only fonts from the editor library', () => {
  const families = GOOGLE_FONTS.map((f) => f.family)
  for (const font of DEMO_FONTS) expect(families).toContain(font)
})
