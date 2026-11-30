import { describe, expect, it } from 'vitest'
import { prefixSvgIds, svgImageAssetIds, withOriginalImages } from './print-svg'

const ID = '0b6c1f8e-3a52-4c1e-9f6a-2d7c5e8b9a10'

describe('withOriginalImages', () => {
  it('swaps the editor version of an upload for the original', () => {
    const svg = `<image xlink:href="/api/assets/${ID}/editor" x="-10" width="2560" height="1707"></image>`
    expect(withOriginalImages(svg)).toBe(
      `<image xlink:href="/api/assets/${ID}/original" preserveAspectRatio="none" x="-10" width="2560" height="1707"></image>`,
    )
  })

  it('handles the absolute URL Fabric writes', () => {
    const svg = `<image xlink:href="https://issuesmag.app/api/assets/${ID}/editor"></image>`
    expect(withOriginalImages(svg)).toBe(
      `<image xlink:href="/api/assets/${ID}/original" preserveAspectRatio="none"></image>`,
    )
  })

  it('leaves other images alone', () => {
    const svg = '<image xlink:href="data:image/png;base64,AAAA"></image>'
    expect(withOriginalImages(svg)).toBe(svg)
  })
})

describe('svgImageAssetIds', () => {
  it('lists each image once', () => {
    const svg = withOriginalImages(
      `<image xlink:href="/api/assets/${ID}/editor"/><image xlink:href="/api/assets/${ID}/editor"/>`,
    )
    expect(svgImageAssetIds(svg)).toEqual([ID])
  })
})

describe('prefixSvgIds', () => {
  it('prefixes ids and every reference to them', () => {
    const svg =
      '<clipPath id="imageCrop_3"><rect/></clipPath><linearGradient id="SVGID_1"/>' +
      '<rect style="fill: url(#SVGID_1)"/><g clip-path="url(#imageCrop_3)"/><use xlink:href="#SVGID_1"/>'
    expect(prefixSvgIds(svg, 'p1-')).toBe(
      '<clipPath id="p1-imageCrop_3"><rect/></clipPath><linearGradient id="p1-SVGID_1"/>' +
        '<rect style="fill: url(#p1-SVGID_1)"/><g clip-path="url(#p1-imageCrop_3)"/><use xlink:href="#p1-SVGID_1"/>',
    )
  })

  it('does not touch image links', () => {
    const svg = `<image xlink:href="/api/assets/${ID}/original"/>`
    expect(prefixSvgIds(svg, 'p1-')).toBe(svg)
  })
})
