/**
 * Post-processing of the SVG that Fabric.js exports for a printed page. Pure string
 * functions, so they run (and are tested) anywhere.
 */

// Fabric writes the image's resolved URL, so it may start with the app's origin.
const ASSET_IMAGE = /(xlink:href|href)="(?:https?:\/\/[^/"]+)?\/api\/assets\/([^/"]+)\/editor"/g

/**
 * Points every uploaded image at its full-resolution original instead of the compressed
 * editor version. The image keeps the editor version's size in the SVG (Fabric's crop
 * and scale are measured in those pixels), so the original is drawn into the same box,
 * just with all its pixels. `preserveAspectRatio="none"` keeps rounding in the editor
 * version's size from leaving hairline gaps.
 */
export function withOriginalImages(svg: string): string {
  return svg.replace(
    ASSET_IMAGE,
    (_match, attribute: string, assetId: string) =>
      `${attribute}="/api/assets/${assetId}/original" preserveAspectRatio="none"`,
  )
}

/** Asset ids of the images an SVG shows (after `withOriginalImages`). */
export function svgImageAssetIds(svg: string): string[] {
  const ids = new Set<string>()
  for (const match of svg.matchAll(/href="\/api\/assets\/([^/"]+)\/(?:original|editor)"/g)) {
    if (match[1]) ids.add(match[1])
  }
  return [...ids]
}

/**
 * Prefixes every id in an SVG (clip paths, gradients) and the references to them. All
 * pages are inline in one HTML document, and the two halves of a spread are exported from
 * the same canvas, so without a prefix their ids would collide.
 */
export function prefixSvgIds(svg: string, prefix: string): string {
  return svg
    .replace(/\bid="([^"]+)"/g, (_m, id: string) => `id="${prefix}${id}"`)
    .replace(/url\(#([^)]+)\)/g, (_m, id: string) => `url(#${prefix}${id})`)
    .replace(/(xlink:href|href)="#([^"]+)"/g, (_m, attr: string, id: string) => {
      return `${attr}="#${prefix}${id}"`
    })
}
