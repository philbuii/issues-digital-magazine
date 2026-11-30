import type { Design, DesignObject } from '~/lib/design'

/**
 * The editor's font library: Philip's curated list (see docs/font-list.md). The font
 * files are served by this app from /fonts/<source>/, so visitors' browsers never contact
 * Google or anyone else (GDPR). `npm run fonts:fetch` downloads them: Google Fonts from
 * the Google Fonts CSS API, Geist from the `geist` npm package (Vercel). Custom font
 * uploads come in phase 2.
 *
 * `axes` is what the download script requests from Google. It must match what each
 * family offers, or the request fails. Geist fonts ship as static files per style.
 *
 * Fonts marked `retired` are no longer offered in the editor but stay downloadable, so
 * spreads that already use them keep their look. Never delete an entry: retire it.
 */
type Axes =
  /** 400, 700, italic 400 and 700 */
  | 'full'
  /** 400 and 700, no italic */
  | 'weights'
  /** 400 and italic 400, no bold */
  | 'italic'
  /** 400, 700 and italic 400, no bold italic */
  | 'no-bold-italic'
  /** 400 only */
  | 'regular'

export type FontCategory = 'sans' | 'serif' | 'display' | 'handwriting' | 'mono'

export interface FontFamily {
  family: string
  category: FontCategory
  source: 'google' | 'geist'
  axes: Axes
  /** Chinese, Japanese or Korean: keeps all of Google's character slices, not only latin. */
  cjk?: true
  /** No longer offered in the editor, still loadable for spreads that use it. */
  retired?: true
}

/** Fonts that need no download. Retired from the picker: they can't go into a print PDF. */
export const SYSTEM_FONTS = ['Arial', 'Georgia', 'Times New Roman', 'Courier New'] as const

export const DEFAULT_FONT = 'Inter'

const google = (family: string, category: FontCategory, axes: Axes): FontFamily => ({
  family,
  category,
  source: 'google',
  axes,
})
const cjk = (family: string, category: FontCategory): FontFamily => ({
  ...google(family, category, 'weights'),
  cjk: true,
})
const geist = (family: string, category: FontCategory, axes: Axes): FontFamily => ({
  family,
  category,
  source: 'geist',
  axes,
})
const retired = (font: FontFamily): FontFamily => ({ ...font, retired: true })

export const FONTS: readonly FontFamily[] = [
  // Sans
  geist('Geist', 'sans', 'full'),
  google('Inter', 'sans', 'full'),
  google('Roboto', 'sans', 'full'),
  google('Google Sans Flex', 'sans', 'weights'),
  google('Roboto Flex', 'sans', 'weights'),
  google('Montserrat', 'sans', 'full'),
  google('Nunito', 'sans', 'full'),
  google('Rubik', 'sans', 'full'),
  google('Plus Jakarta Sans', 'sans', 'full'),
  google('Mulish', 'sans', 'full'),
  google('Be Vietnam Pro', 'sans', 'full'),
  google('Hanken Grotesk', 'sans', 'full'),
  google('Host Grotesk', 'sans', 'full'),
  google('Inter Tight', 'sans', 'full'),
  google('Instrument Sans', 'sans', 'full'),
  google('Outfit', 'sans', 'weights'),
  google('Bricolage Grotesque', 'sans', 'weights'),
  google('Onest', 'sans', 'weights'),
  google('Ubuntu', 'sans', 'full'),
  google('Oxygen', 'sans', 'weights'),
  google('Saira', 'sans', 'full'),
  google('Smooch Sans', 'sans', 'weights'),
  google('Noto Sans', 'sans', 'full'),
  google('Noto Sans Display', 'sans', 'full'),
  cjk('Noto Sans JP', 'sans'),
  cjk('Noto Sans KR', 'sans'),
  cjk('Noto Sans SC', 'sans'),
  cjk('Noto Sans TC', 'sans'),
  { ...google('M PLUS U', 'sans', 'weights'), cjk: true },
  // Serif
  geist('Geist Serif', 'serif', 'regular'),
  geist('Geist Serif Heart', 'serif', 'regular'),
  geist('Geist Serif Square', 'serif', 'regular'),
  geist('Geist Serif Triangle', 'serif', 'regular'),
  google('Instrument Serif', 'serif', 'italic'),
  google('Young Serif', 'serif', 'regular'),
  google('Bodoni Moda', 'serif', 'full'),
  google('Redaction', 'serif', 'no-bold-italic'),
  google('Old Standard TT', 'serif', 'no-bold-italic'),
  google('Noto Serif', 'serif', 'full'),
  google('Noto Serif Display', 'serif', 'full'),
  cjk('Noto Serif JP', 'serif'),
  cjk('Noto Serif KR', 'serif'),
  cjk('Noto Serif SC', 'serif'),
  cjk('Noto Serif TC', 'serif'),
  // Display
  google('Bebas Neue', 'display', 'regular'),
  google('Anton', 'display', 'regular'),
  google('Archivo Black', 'display', 'regular'),
  google('BBH Bogle', 'display', 'regular'),
  google('BBH Bartle', 'display', 'regular'),
  google('Unbounded', 'display', 'weights'),
  google('Big Shoulders', 'display', 'weights'),
  geist('Geist Pixel Square', 'display', 'regular'),
  geist('Geist Pixel Grid', 'display', 'regular'),
  geist('Geist Pixel Circle', 'display', 'regular'),
  geist('Geist Pixel Triangle', 'display', 'regular'),
  geist('Geist Pixel Line', 'display', 'regular'),
  google('Bitcount', 'display', 'weights'),
  google('Bitcount Single', 'display', 'weights'),
  google('Bitcount Grid Single', 'display', 'weights'),
  google('Bitcount Grid Double', 'display', 'weights'),
  google('Bitcount Prop Single', 'display', 'weights'),
  google('Bitcount Prop Double', 'display', 'weights'),
  // Mono
  geist('Geist Mono', 'mono', 'full'),
  google('Roboto Mono', 'mono', 'full'),
  google('DM Mono', 'mono', 'italic'),
  google('Space Mono', 'mono', 'full'),
  google('Source Code Pro', 'mono', 'full'),
  google('Martian Mono', 'mono', 'weights'),
  google('Noto Sans Mono', 'mono', 'weights'),

  // Retired: the editor's first font list. Kept loadable for spreads that use them.
  ...[
    google('Open Sans', 'sans', 'full'),
    google('Lato', 'sans', 'full'),
    google('Work Sans', 'sans', 'full'),
    google('DM Sans', 'sans', 'full'),
    google('IBM Plex Sans', 'sans', 'full'),
    google('Libre Franklin', 'sans', 'full'),
    google('Raleway', 'sans', 'full'),
    google('Poppins', 'sans', 'full'),
    google('Archivo', 'sans', 'full'),
    google('Josefin Sans', 'sans', 'full'),
    google('Karla', 'sans', 'full'),
    google('PT Sans', 'sans', 'full'),
    google('Fira Sans', 'sans', 'full'),
    google('Cabin', 'sans', 'full'),
    google('Space Grotesk', 'sans', 'weights'),
    google('Manrope', 'sans', 'weights'),
    google('Oswald', 'sans', 'weights'),
    google('Syne', 'sans', 'weights'),
    google('Playfair Display', 'serif', 'full'),
    google('Merriweather', 'serif', 'full'),
    google('Lora', 'serif', 'full'),
    google('Source Serif 4', 'serif', 'full'),
    google('EB Garamond', 'serif', 'full'),
    google('Cormorant Garamond', 'serif', 'full'),
    google('IBM Plex Serif', 'serif', 'full'),
    google('Crimson Pro', 'serif', 'full'),
    google('Fraunces', 'serif', 'full'),
    google('Bitter', 'serif', 'full'),
    google('PT Serif', 'serif', 'full'),
    google('Arvo', 'serif', 'full'),
    google('Literata', 'serif', 'full'),
    google('Newsreader', 'serif', 'full'),
    google('Spectral', 'serif', 'full'),
    google('DM Serif Display', 'serif', 'regular'),
    google('Gloock', 'serif', 'regular'),
    google('Abril Fatface', 'display', 'regular'),
    google('Alfa Slab One', 'display', 'regular'),
    google('Righteous', 'display', 'regular'),
    google('Monoton', 'display', 'regular'),
    google('Bungee', 'display', 'regular'),
    google('Rubik Mono One', 'display', 'regular'),
    google('Shrikhand', 'display', 'regular'),
    google('Black Ops One', 'display', 'regular'),
    google('Rye', 'display', 'regular'),
    google('UnifrakturMaguntia', 'display', 'regular'),
    google('Press Start 2P', 'display', 'regular'),
    google('Caveat', 'handwriting', 'weights'),
    google('Dancing Script', 'handwriting', 'weights'),
    google('Pacifico', 'handwriting', 'regular'),
    google('Lobster', 'handwriting', 'regular'),
    google('Permanent Marker', 'handwriting', 'regular'),
    google('Special Elite', 'handwriting', 'regular'),
    google('IBM Plex Mono', 'mono', 'full'),
    google('JetBrains Mono', 'mono', 'full'),
  ].map(retired),
]

/** The fonts offered in the editor's font picker. */
export const PICKER_FONTS: readonly FontFamily[] = FONTS.filter((font) => !font.retired)

const AXES_QUERY: Record<Axes, string> = {
  full: ':ital,wght@0,400;0,700;1,400;1,700',
  weights: ':wght@400;700',
  italic: ':ital@0;1',
  'no-bold-italic': ':ital,wght@0,400;0,700;1,400',
  regular: '',
}

/** The faces a family has, as CSS font shorthands (without size and family). */
export function fontFaces(font: FontFamily): string[] {
  const hasBold = font.axes === 'full' || font.axes === 'weights' || font.axes === 'no-bold-italic'
  const hasItalic = font.axes !== 'weights' && font.axes !== 'regular'
  return [
    '400',
    ...(hasBold ? ['700'] : []),
    ...(hasItalic ? ['italic 400'] : []),
    ...(font.axes === 'full' ? ['italic 700'] : []),
  ]
}

/** File-name slug for a family, e.g. "Playfair Display" → "playfair-display". */
export function fontSlug(family: string): string {
  return family.toLowerCase().replace(/[^a-z0-9]+/g, '-')
}

/** The self-hosted stylesheet for one family. */
export function fontCssUrl(font: FontFamily): string {
  return `/fonts/${font.source}/${fontSlug(font.family)}.css`
}

/** Google Fonts CSS API URL for one family (used only by the download script). */
export function googleFontCssUrl(font: FontFamily): string {
  const family = font.family.replace(/ /g, '+')
  return `https://fonts.googleapis.com/css2?family=${family}${AXES_QUERY[font.axes]}&display=swap`
}

export function findFont(family: string): FontFamily | undefined {
  return FONTS.find((f) => f.family === family)
}

const stylesheets = new Map<string, Promise<boolean>>()

function loadStylesheet(font: FontFamily): Promise<boolean> {
  const existing = stylesheets.get(font.family)
  if (existing) return existing
  const promise = new Promise<boolean>((resolve) => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = fontCssUrl(font)
    link.onload = () => resolve(true)
    link.onerror = () => resolve(false)
    document.head.appendChild(link)
  })
  stylesheets.set(font.family, promise)
  return promise
}

/**
 * Loads a font family so canvas text can use it. Resolves once the browser has all its
 * faces (or gives up after a few seconds, falling back to a system font). Pass the text
 * to be shown so that fonts split into character slices (Chinese, Japanese, Korean) load
 * the slices it needs, not only latin.
 */
export async function loadFont(family: string, text?: string): Promise<void> {
  const font = findFont(family)
  if (!font || typeof document === 'undefined') return
  if (!(await loadStylesheet(font))) return
  const sample = text?.trim() ? text : undefined
  const timeout = new Promise<void>((resolve) => setTimeout(resolve, 5000))
  await Promise.race([
    Promise.all(
      fontFaces(font).map((face) => document.fonts.load(`${face} 16px "${family}"`, sample)),
    ).then(() => undefined),
    timeout,
  ])
}

/** Every font family used by text in a design, with the text set in it. */
export function designFontTexts(design: Design): Map<string, string> {
  const texts = new Map<string, string>()
  const visit = (objects: readonly DesignObject[]) => {
    for (const object of objects) {
      if (typeof object.fontFamily === 'string') {
        const text = typeof object.text === 'string' ? object.text : ''
        texts.set(object.fontFamily, (texts.get(object.fontFamily) ?? '') + text)
      }
      if (Array.isArray(object.objects)) visit(object.objects)
    }
  }
  visit(design.objects)
  return texts
}

/** Every font family used by text in a design. */
export function designFontFamilies(design: Design): string[] {
  return [...designFontTexts(design).keys()]
}

export async function loadDesignFonts(design: Design): Promise<void> {
  await Promise.all([...designFontTexts(design)].map(([family, text]) => loadFont(family, text)))
}
