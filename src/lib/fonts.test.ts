import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseDesign } from './design'
import {
  GOOGLE_FONTS,
  designFontFamilies,
  findGoogleFont,
  fontCssUrl,
  fontSlug,
  googleFontCssUrl,
} from './fonts'

describe('fonts', () => {
  it('builds Google Fonts URLs per family', () => {
    const playfair = findGoogleFont('Playfair Display')!
    expect(googleFontCssUrl(playfair)).toBe(
      'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,700;1,400;1,700&display=swap',
    )
    expect(googleFontCssUrl(findGoogleFont('Bebas Neue')!)).toBe(
      'https://fonts.googleapis.com/css2?family=Bebas+Neue&display=swap',
    )
  })

  it('serves every family from this app, not from Google', () => {
    expect(fontSlug('Playfair Display')).toBe('playfair-display')
    expect(fontSlug('Source Serif 4')).toBe('source-serif-4')
    expect(fontCssUrl(findGoogleFont('Press Start 2P')!)).toBe('/fonts/google/press-start-2p.css')
  })

  it('has downloaded files for every family (npm run fonts:fetch)', () => {
    const missing = GOOGLE_FONTS.filter(
      (font) => !existsSync(`public/fonts/google/${fontSlug(font.family)}.css`),
    )
    expect(missing.map((f) => f.family)).toEqual([])
  })

  it('has no duplicate families', () => {
    const names = GOOGLE_FONTS.map((f) => f.family)
    expect(new Set(names).size).toBe(names.length)
  })

  it('finds fonts used in a design', () => {
    const design = parseDesign({
      objects: [
        { type: 'Textbox', fontFamily: 'Lora' },
        { type: 'Group', objects: [{ type: 'Textbox', fontFamily: 'Inter' }] },
        { type: 'Rect' },
      ],
    })
    expect(designFontFamilies(design).sort()).toEqual(['Inter', 'Lora'])
  })
})
