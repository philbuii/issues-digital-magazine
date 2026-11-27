import { describe, expect, it } from 'vitest'
import {
  designAssetIds,
  isDesignEmpty,
  parseDesign,
  withAssetSources,
  withoutAssetSources,
} from './design'

describe('design helpers', () => {
  it('parses bad data as an empty page', () => {
    expect(parseDesign(null).objects).toEqual([])
    expect(parseDesign({ objects: 'nope' }).objects).toEqual([])
    expect(isDesignEmpty(parseDesign(undefined))).toBe(true)
  })

  it('keeps valid objects and drops junk', () => {
    const design = parseDesign({
      objects: [{ type: 'Rect' }, 3, { nope: true }],
      background: '#000',
    })
    expect(design.objects).toEqual([{ type: 'Rect' }])
    expect(design.background).toBe('#000')
  })

  it('finds asset ids, also inside groups', () => {
    const design = parseDesign({
      objects: [
        { type: 'Image', assetId: 'a' },
        {
          type: 'Group',
          objects: [
            { type: 'Image', assetId: 'b' },
            { type: 'Image', assetId: 'a' },
          ],
        },
      ],
    })
    expect(designAssetIds(design).sort()).toEqual(['a', 'b'])
  })

  it('stores images by asset id only and rebuilds the src on load', () => {
    const loaded = withAssetSources(parseDesign({ objects: [{ type: 'Image', assetId: 'x' }] }))
    expect(loaded.objects[0]?.src).toBe('/api/assets/x/editor')
    const saved = withoutAssetSources(loaded)
    expect(saved.objects[0]).toEqual({ type: 'Image', assetId: 'x' })
  })
})
