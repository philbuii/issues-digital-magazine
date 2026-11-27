import type { Design, DesignObject } from '~/lib/design'

/**
 * The editor's font library: a curated set of Google Fonts. The font files are served
 * by this app from /fonts/google (downloaded once with scripts/fetch-fonts.mjs), so
 * visitors' browsers never contact Google. Custom font uploads come in phase 2.
 *
 * `axes` is what the download script requests from the Google Fonts CSS API. It must
 * match what each family offers, or the request fails.
 */
type Axes = 'full' | 'weights' | 'regular'

export interface FontFamily {
  family: string
  category: 'sans' | 'serif' | 'display' | 'handwriting' | 'mono'
  axes: Axes
}

/** Fonts that need no download. */
export const SYSTEM_FONTS = ['Arial', 'Georgia', 'Times New Roman', 'Courier New'] as const

export const DEFAULT_FONT = 'Inter'

export const GOOGLE_FONTS: readonly FontFamily[] = [
  // Sans
  { family: 'Inter', category: 'sans', axes: 'full' },
  { family: 'Roboto', category: 'sans', axes: 'full' },
  { family: 'Open Sans', category: 'sans', axes: 'full' },
  { family: 'Lato', category: 'sans', axes: 'full' },
  { family: 'Montserrat', category: 'sans', axes: 'full' },
  { family: 'Work Sans', category: 'sans', axes: 'full' },
  { family: 'DM Sans', category: 'sans', axes: 'full' },
  { family: 'IBM Plex Sans', category: 'sans', axes: 'full' },
  { family: 'Libre Franklin', category: 'sans', axes: 'full' },
  { family: 'Nunito', category: 'sans', axes: 'full' },
  { family: 'Raleway', category: 'sans', axes: 'full' },
  { family: 'Poppins', category: 'sans', axes: 'full' },
  { family: 'Archivo', category: 'sans', axes: 'full' },
  { family: 'Josefin Sans', category: 'sans', axes: 'full' },
  { family: 'Karla', category: 'sans', axes: 'full' },
  { family: 'Rubik', category: 'sans', axes: 'full' },
  { family: 'Noto Sans', category: 'sans', axes: 'full' },
  { family: 'PT Sans', category: 'sans', axes: 'full' },
  { family: 'Fira Sans', category: 'sans', axes: 'full' },
  { family: 'Cabin', category: 'sans', axes: 'full' },
  { family: 'Space Grotesk', category: 'sans', axes: 'weights' },
  { family: 'Manrope', category: 'sans', axes: 'weights' },
  { family: 'Oswald', category: 'sans', axes: 'weights' },
  { family: 'Syne', category: 'sans', axes: 'weights' },
  // Serif
  { family: 'Playfair Display', category: 'serif', axes: 'full' },
  { family: 'Merriweather', category: 'serif', axes: 'full' },
  { family: 'Lora', category: 'serif', axes: 'full' },
  { family: 'Source Serif 4', category: 'serif', axes: 'full' },
  { family: 'EB Garamond', category: 'serif', axes: 'full' },
  { family: 'Cormorant Garamond', category: 'serif', axes: 'full' },
  { family: 'IBM Plex Serif', category: 'serif', axes: 'full' },
  { family: 'Crimson Pro', category: 'serif', axes: 'full' },
  { family: 'Fraunces', category: 'serif', axes: 'full' },
  { family: 'Bitter', category: 'serif', axes: 'full' },
  { family: 'Noto Serif', category: 'serif', axes: 'full' },
  { family: 'PT Serif', category: 'serif', axes: 'full' },
  { family: 'Arvo', category: 'serif', axes: 'full' },
  { family: 'Literata', category: 'serif', axes: 'full' },
  { family: 'Newsreader', category: 'serif', axes: 'full' },
  { family: 'Spectral', category: 'serif', axes: 'full' },
  { family: 'DM Serif Display', category: 'serif', axes: 'regular' },
  { family: 'Instrument Serif', category: 'serif', axes: 'regular' },
  { family: 'Gloock', category: 'serif', axes: 'regular' },
  // Display
  { family: 'Bebas Neue', category: 'display', axes: 'regular' },
  { family: 'Abril Fatface', category: 'display', axes: 'regular' },
  { family: 'Anton', category: 'display', axes: 'regular' },
  { family: 'Alfa Slab One', category: 'display', axes: 'regular' },
  { family: 'Righteous', category: 'display', axes: 'regular' },
  { family: 'Monoton', category: 'display', axes: 'regular' },
  { family: 'Bungee', category: 'display', axes: 'regular' },
  { family: 'Rubik Mono One', category: 'display', axes: 'regular' },
  { family: 'Shrikhand', category: 'display', axes: 'regular' },
  { family: 'Black Ops One', category: 'display', axes: 'regular' },
  { family: 'Rye', category: 'display', axes: 'regular' },
  { family: 'UnifrakturMaguntia', category: 'display', axes: 'regular' },
  { family: 'Press Start 2P', category: 'display', axes: 'regular' },
  // Handwriting
  { family: 'Caveat', category: 'handwriting', axes: 'weights' },
  { family: 'Dancing Script', category: 'handwriting', axes: 'weights' },
  { family: 'Pacifico', category: 'handwriting', axes: 'regular' },
  { family: 'Lobster', category: 'handwriting', axes: 'regular' },
  { family: 'Permanent Marker', category: 'handwriting', axes: 'regular' },
  { family: 'Special Elite', category: 'handwriting', axes: 'regular' },
  // Mono
  { family: 'IBM Plex Mono', category: 'mono', axes: 'full' },
  { family: 'Space Mono', category: 'mono', axes: 'full' },
  { family: 'JetBrains Mono', category: 'mono', axes: 'full' },
]

const AXES_QUERY: Record<Axes, string> = {
  full: ':ital,wght@0,400;0,700;1,400;1,700',
  weights: ':wght@400;700',
  regular: '',
}

/** File-name slug for a family, e.g. "Playfair Display" → "playfair-display". */
export function fontSlug(family: string): string {
  return family.toLowerCase().replace(/[^a-z0-9]+/g, '-')
}

/** The self-hosted stylesheet for one family. */
export function fontCssUrl(font: FontFamily): string {
  return `/fonts/google/${fontSlug(font.family)}.css`
}

/** Google Fonts CSS API URL for one family (used only by the download script). */
export function googleFontCssUrl(font: FontFamily): string {
  const family = font.family.replace(/ /g, '+')
  return `https://fonts.googleapis.com/css2?family=${family}${AXES_QUERY[font.axes]}&display=swap`
}

export function findGoogleFont(family: string): FontFamily | undefined {
  return GOOGLE_FONTS.find((f) => f.family === family)
}

const loading = new Map<string, Promise<void>>()

/**
 * Loads a font family so canvas text can use it. Resolves once the browser has the
 * regular and bold faces (or gives up after a few seconds, falling back to a system font).
 */
export function loadFont(family: string): Promise<void> {
  const font = findGoogleFont(family)
  if (!font || typeof document === 'undefined') return Promise.resolve()
  const existing = loading.get(family)
  if (existing) return existing

  const promise = new Promise<void>((resolve) => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = fontCssUrl(font)
    link.onload = () => {
      const faces = [`400 16px "${family}"`, `700 16px "${family}"`]
      if (font.axes === 'full') faces.push(`italic 400 16px "${family}"`)
      const timeout = new Promise<void>((r) => setTimeout(r, 5000))
      void Promise.race([
        Promise.all(faces.map((face) => document.fonts.load(face))).then(() => undefined),
        timeout,
      ]).then(() => resolve())
    }
    link.onerror = () => resolve()
    document.head.appendChild(link)
  })
  loading.set(family, promise)
  return promise
}

/** Every font family used by text in a design. */
export function designFontFamilies(design: Design): string[] {
  const families = new Set<string>()
  const visit = (objects: readonly DesignObject[]) => {
    for (const object of objects) {
      if (typeof object.fontFamily === 'string') families.add(object.fontFamily)
      if (Array.isArray(object.objects)) visit(object.objects)
    }
  }
  visit(design.objects)
  return [...families]
}

export async function loadDesignFonts(design: Design): Promise<void> {
  await Promise.all(designFontFamilies(design).map(loadFont))
}
