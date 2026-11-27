import { describe, expect, it } from 'vitest'
import { fitWithin } from './image-processing'

describe('fitWithin', () => {
  it('scales large images down, keeping the aspect ratio', () => {
    expect(fitWithin(6000, 4000, 2560)).toEqual({ width: 2560, height: 1707 })
    expect(fitWithin(1000, 5000, 2560)).toEqual({ width: 512, height: 2560 })
  })

  it('never scales up', () => {
    expect(fitWithin(800, 600, 2560)).toEqual({ width: 800, height: 600 })
  })
})
