import { describe, expect, it } from 'vitest'
import { DEFAULT_LOOK, LOOK_SETTINGS, parseLook } from './look'

describe('parseLook', () => {
  it('falls back to the defaults', () => {
    expect(parseLook(null)).toEqual(DEFAULT_LOOK)
    expect(parseLook('glossy')).toEqual(DEFAULT_LOOK)
  })

  it('keeps known values, clamps them and ignores the rest', () => {
    const look = parseLook({ curl: 1.5, sun: 99, grain: 'x', unknown: 3 })
    expect(look.curl).toBe(1.5)
    expect(look.sun).toBe(LOOK_SETTINGS.sun.max)
    expect(look.grain).toBe(DEFAULT_LOOK.grain)
    expect(look).not.toHaveProperty('unknown')
  })

  it('has every default inside its range', () => {
    for (const setting of Object.values(LOOK_SETTINGS)) {
      expect(setting.default).toBeGreaterThanOrEqual(setting.min)
      expect(setting.default).toBeLessThanOrEqual(setting.max)
    }
  })
})
