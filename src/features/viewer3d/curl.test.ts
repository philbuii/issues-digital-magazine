import { describe, expect, it } from 'vitest'
import { curlPoint } from './curl'

describe('curlPoint', () => {
  it('lies flat at rest', () => {
    expect(curlPoint(2, 2, 0, 1)).toEqual({ x: 2, z: 0 })
    const turned = curlPoint(2, 2, Math.PI, 1)
    expect(turned.x).toBeCloseTo(-2)
    expect(turned.z).toBeCloseTo(0)
  })

  it('keeps the paper length while bending', () => {
    const width = 2
    const steps = 200
    let length = 0
    let previous = curlPoint(0, width, Math.PI / 2, 1.2)
    for (let i = 1; i <= steps; i++) {
      const next = curlPoint((i / steps) * width, width, Math.PI / 2, 1.2)
      length += Math.hypot(next.x - previous.x, next.z - previous.z)
      previous = next
    }
    expect(length).toBeCloseTo(width, 2)
  })

  it('makes the outer edge trail behind mid-turn', () => {
    const straight = curlPoint(2, 2, Math.PI / 2, 0)
    const bent = curlPoint(2, 2, Math.PI / 2, 1)
    expect(bent.x).toBeGreaterThan(straight.x)
  })
})
