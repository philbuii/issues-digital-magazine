import { filters, type FabricImage } from 'fabric'

/**
 * The "look" of an image: colour adjustments, a colour preset and effects. It is saved
 * on the image as the custom property `look` (so the panel can show it again), and
 * turned into Fabric.js filters, which are saved too, so the 3D viewer renders the
 * same pixels without knowing about looks.
 */

export const LOOK_PRESETS = [
  'none',
  'blackWhite',
  'sepia',
  'vintage',
  'kodachrome',
  'polaroid',
  'technicolor',
  'duotone',
] as const

export type LookPreset = (typeof LOOK_PRESETS)[number]

export interface ImageLook {
  preset: LookPreset
  /** -1 … 1, 0 = unchanged. */
  brightness: number
  /** -1 … 1, 0 = unchanged. */
  contrast: number
  /** -1 … 1, 0 = unchanged, -1 = grey. */
  saturation: number
  /** 0 … 1. */
  blur: number
  /** Film grain, 0 … 1. */
  grain: number
  /** Duotone colours (hex): shadows become `dark`, highlights `light`. */
  dark: string
  light: string
}

export const NEUTRAL_LOOK: ImageLook = {
  preset: 'none',
  brightness: 0,
  contrast: 0,
  saturation: 0,
  blur: 0,
  grain: 0,
  dark: '#1e1b4b',
  light: '#fde68a',
}

const HEX = /^#[0-9a-f]{6}$/i

function clampNumber(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0
  return Math.min(max, Math.max(min, value))
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isPreset(value: unknown): value is LookPreset {
  return LOOK_PRESETS.some((preset) => preset === value)
}

/** Reads a stored look, falling back to neutral values for anything missing or bad. */
export function parseLook(value: unknown): ImageLook {
  if (!isRecord(value)) return { ...NEUTRAL_LOOK }
  const v = value
  return {
    preset: isPreset(v.preset) ? v.preset : 'none',
    brightness: clampNumber(v.brightness, -1, 1),
    contrast: clampNumber(v.contrast, -1, 1),
    saturation: clampNumber(v.saturation, -1, 1),
    blur: clampNumber(v.blur, 0, 1),
    grain: clampNumber(v.grain, 0, 1),
    dark: typeof v.dark === 'string' && HEX.test(v.dark) ? v.dark : NEUTRAL_LOOK.dark,
    light: typeof v.light === 'string' && HEX.test(v.light) ? v.light : NEUTRAL_LOOK.light,
  }
}

export function isNeutralLook(look: ImageLook): boolean {
  return (
    look.preset === 'none' &&
    look.brightness === 0 &&
    look.contrast === 0 &&
    look.saturation === 0 &&
    look.blur === 0 &&
    look.grain === 0
  )
}

function rgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

/**
 * Colour matrix for duotone, applied after greyscale (so r = g = b = luminance L):
 * each channel becomes dark + (light - dark) × L.
 */
export function duotoneMatrix(dark: string, light: string): number[] {
  const d = rgb(dark)
  const l = rgb(light)
  const row = (i: 0 | 1 | 2) => [(l[i] - d[i]) / 3, (l[i] - d[i]) / 3, (l[i] - d[i]) / 3, 0, d[i]]
  return [...row(0), ...row(1), ...row(2), 0, 0, 0, 1, 0]
}

/** Strongest blur we offer, as Fabric's blur value (a share of the image size). */
const MAX_BLUR = 0.6
/** Strongest grain, as Fabric's noise value (± per channel, 0 … 255 scale). */
const MAX_GRAIN = 160

/** The Fabric.js filters for a look, in the order they are applied. */
export function filtersForLook(look: ImageLook): FabricImage['filters'] {
  const list: FabricImage['filters'] = []
  if (look.brightness !== 0) list.push(new filters.Brightness({ brightness: look.brightness }))
  if (look.contrast !== 0) list.push(new filters.Contrast({ contrast: look.contrast }))
  if (look.saturation !== 0) list.push(new filters.Saturation({ saturation: look.saturation }))
  switch (look.preset) {
    case 'none':
      break
    case 'blackWhite':
      list.push(new filters.Grayscale())
      break
    case 'sepia':
      list.push(new filters.Sepia())
      break
    case 'vintage':
      list.push(new filters.Vintage())
      break
    case 'kodachrome':
      list.push(new filters.Kodachrome())
      break
    case 'polaroid':
      list.push(new filters.Polaroid())
      break
    case 'technicolor':
      list.push(new filters.Technicolor())
      break
    case 'duotone':
      list.push(new filters.Grayscale())
      list.push(new filters.ColorMatrix({ matrix: duotoneMatrix(look.dark, look.light) }))
      break
  }
  if (look.blur > 0) list.push(new filters.Blur({ blur: look.blur * MAX_BLUR }))
  if (look.grain > 0) list.push(new filters.Noise({ noise: Math.round(look.grain * MAX_GRAIN) }))
  return list
}

export function lookOf(image: FabricImage): ImageLook {
  return parseLook(image.get('look'))
}

export function applyLook(image: FabricImage, look: ImageLook) {
  image.set({ look: isNeutralLook(look) ? undefined : look })
  image.filters = filtersForLook(look)
  image.applyFilters()
}
