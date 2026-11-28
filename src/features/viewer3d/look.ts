/**
 * The adjustable look of the 3D magazine: paper, page turns and light. Every value has
 * a range, so it can be shown as a slider and checked when it comes from storage.
 */
export interface LookSetting {
  label: string
  min: number
  max: number
  step: number
  default: number
}

export const LOOK_SETTINGS = {
  // Paper
  grain: { label: 'Paper grain', min: 0, max: 0.5, step: 0.01, default: 0.17 },
  inkGloss: { label: 'Ink shine', min: 0, max: 1, step: 0.01, default: 0.33 },
  roughness: { label: 'Paper roughness', min: 0.1, max: 1, step: 0.01, default: 0.5 },
  showThrough: { label: 'Show-through', min: 0, max: 0.3, step: 0.01, default: 0.04 },
  bulge: { label: 'Bulge at the spine', min: 0, max: 2, step: 0.05, default: 1 },
  wrinkles: { label: 'Paper waves', min: 0, max: 2, step: 0.05, default: 1 },
  // Page turns
  curl: { label: 'Page bend', min: 0, max: 2, step: 0.05, default: 1 },
  tilt: { label: 'Tilt toward the hand', min: 0, max: 60, step: 1, default: 45 },
  speed: { label: 'Turn speed', min: 0.5, max: 2, step: 0.05, default: 1 },
  // Light
  sun: { label: 'Sunlight', min: 0, max: 3, step: 0.05, default: 1.8 },
  sky: { label: 'Room light', min: 0, max: 3, step: 0.05, default: 1.7 },
  shadow: { label: 'Shadow on the table', min: 0, max: 0.5, step: 0.01, default: 0.15 },
} as const satisfies Record<string, LookSetting>

export type LookKey = keyof typeof LOOK_SETTINGS
export type MagazineLook = Record<LookKey, number>

export const DEFAULT_LOOK: MagazineLook = {
  grain: LOOK_SETTINGS.grain.default,
  inkGloss: LOOK_SETTINGS.inkGloss.default,
  roughness: LOOK_SETTINGS.roughness.default,
  showThrough: LOOK_SETTINGS.showThrough.default,
  bulge: LOOK_SETTINGS.bulge.default,
  wrinkles: LOOK_SETTINGS.wrinkles.default,
  curl: LOOK_SETTINGS.curl.default,
  tilt: LOOK_SETTINGS.tilt.default,
  speed: LOOK_SETTINGS.speed.default,
  sun: LOOK_SETTINGS.sun.default,
  sky: LOOK_SETTINGS.sky.default,
  shadow: LOOK_SETTINGS.shadow.default,
}

function isLookKey(key: string): key is LookKey {
  return Object.hasOwn(LOOK_SETTINGS, key)
}

/**
 * Reads a stored look (any JSON): known numeric values are clamped to their range,
 * everything else falls back to the default.
 */
export function parseLook(input: unknown): MagazineLook {
  const look = { ...DEFAULT_LOOK }
  if (typeof input !== 'object' || input === null) return look
  for (const [key, value] of Object.entries(input)) {
    if (!isLookKey(key) || typeof value !== 'number' || !Number.isFinite(value)) continue
    const { min, max } = LOOK_SETTINGS[key]
    look[key] = Math.min(max, Math.max(min, value))
  }
  return look
}
