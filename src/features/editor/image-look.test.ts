import { describe, expect, it } from 'vitest'
import { duotoneMatrix, filtersForLook, isNeutralLook, NEUTRAL_LOOK, parseLook } from './image-look'

describe('parseLook', () => {
  it('falls back to a neutral look for bad data', () => {
    expect(parseLook(undefined)).toEqual(NEUTRAL_LOOK)
    expect(parseLook('x')).toEqual(NEUTRAL_LOOK)
    expect(parseLook({ preset: 'nope', brightness: 'a', dark: 'red' })).toEqual(NEUTRAL_LOOK)
  })

  it('clamps values into range', () => {
    const look = parseLook({ preset: 'sepia', brightness: 5, blur: -1, grain: 0.3 })
    expect(look).toMatchObject({ preset: 'sepia', brightness: 1, blur: 0, grain: 0.3 })
  })
})

describe('filtersForLook', () => {
  it('adds no filters for a neutral look', () => {
    expect(isNeutralLook(NEUTRAL_LOOK)).toBe(true)
    expect(filtersForLook(NEUTRAL_LOOK)).toEqual([])
  })

  it('applies adjustments, then the preset, then blur and grain', () => {
    const list = filtersForLook({
      ...NEUTRAL_LOOK,
      preset: 'duotone',
      brightness: 0.2,
      contrast: -0.1,
      blur: 0.5,
      grain: 1,
    })
    expect(list.map((f) => f.type)).toEqual([
      'Brightness',
      'Contrast',
      'Grayscale',
      'ColorMatrix',
      'Blur',
      'Noise',
    ])
  })
})

describe('duotoneMatrix', () => {
  it('maps black to the dark colour and white to the light colour', () => {
    const m = duotoneMatrix('#000080', '#ffffff')
    const apply = (l: number) =>
      [0, 1, 2].map((row) => {
        const r = m.slice(row * 5, row * 5 + 5)
        return (r[0] ?? 0) * l + (r[1] ?? 0) * l + (r[2] ?? 0) * l + (r[4] ?? 0)
      })
    expect(apply(0).map((v) => Math.round(v * 255))).toEqual([0, 0, 128])
    expect(apply(1).map((v) => Math.round(v * 255))).toEqual([255, 255, 255])
  })
})
