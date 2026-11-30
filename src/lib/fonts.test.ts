import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseDesign } from './design'
import {
  FONTS,
  PICKER_FONTS,
  designFontFamilies,
  designFontTexts,
  findFont,
  fontCssUrl,
  fontFaces,
  fontSlug,
  googleFontCssUrl,
} from './fonts'

const font = (family: string) => {
  const found = findFont(family)
  if (!found) throw new Error(`${family} missing`)
  return found
}

describe('fonts', () => {
  it('builds Google Fonts URLs per family', () => {
    expect(googleFontCssUrl(font('Inter'))).toBe(
      'https://fonts.googleapis.com/css2?family=Inter:ital,wght@0,400;0,700;1,400;1,700&display=swap',
    )
    expect(googleFontCssUrl(font('Bebas Neue'))).toBe(
      'https://fonts.googleapis.com/css2?family=Bebas+Neue&display=swap',
    )
    expect(googleFontCssUrl(font('Instrument Serif'))).toBe(
      'https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&display=swap',
    )
    expect(googleFontCssUrl(font('Redaction'))).toBe(
      'https://fonts.googleapis.com/css2?family=Redaction:ital,wght@0,400;0,700;1,400&display=swap',
    )
  })

  it('lists the faces each family has', () => {
    expect(fontFaces(font('Geist'))).toEqual(['400', '700', 'italic 400', 'italic 700'])
    expect(fontFaces(font('Onest'))).toEqual(['400', '700'])
    expect(fontFaces(font('Instrument Serif'))).toEqual(['400', 'italic 400'])
    expect(fontFaces(font('Old Standard TT'))).toEqual(['400', '700', 'italic 400'])
    expect(fontFaces(font('Geist Pixel Grid'))).toEqual(['400'])
  })

  it('serves every family from this app, not from Google', () => {
    expect(fontSlug('Playfair Display')).toBe('playfair-display')
    expect(fontSlug('Source Serif 4')).toBe('source-serif-4')
    expect(fontCssUrl(font('Noto Sans JP'))).toBe('/fonts/google/noto-sans-jp.css')
    expect(fontCssUrl(font('Geist Pixel Square'))).toBe('/fonts/geist/geist-pixel-square.css')
  })

  it('has downloaded files for every family (npm run fonts:fetch)', () => {
    const missing = FONTS.filter(
      (f) => !existsSync(`public/fonts/${f.source}/${fontSlug(f.family)}.css`),
    )
    expect(missing.map((f) => f.family)).toEqual([])
  })

  it('has no duplicate families', () => {
    const names = FONTS.map((f) => f.family)
    expect(new Set(names).size).toBe(names.length)
  })

  it('offers only fonts that are not retired', () => {
    expect(PICKER_FONTS.some((f) => f.family === 'Geist')).toBe(true)
    expect(PICKER_FONTS.some((f) => f.family === 'Lora')).toBe(false)
    // Retired fonts stay loadable for spreads that use them.
    expect(findFont('Lora')?.retired).toBe(true)
  })

  it('finds fonts used in a design, with their text', () => {
    const design = parseDesign({
      objects: [
        { type: 'Textbox', fontFamily: 'Lora', text: 'Hallo' },
        { type: 'Group', objects: [{ type: 'Textbox', fontFamily: 'Noto Sans JP', text: '日本' }] },
        { type: 'Textbox', fontFamily: 'Lora', text: ' Welt' },
        { type: 'Rect' },
      ],
    })
    expect(designFontFamilies(design).sort()).toEqual(['Lora', 'Noto Sans JP'])
    expect(designFontTexts(design).get('Lora')).toBe('Hallo Welt')
    expect(designFontTexts(design).get('Noto Sans JP')).toBe('日本')
  })
})
