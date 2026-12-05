import { StaticCanvas } from 'fabric'
import { loadDesignInto } from '~/lib/fabric-design'
import { SPREAD_DESIGN_SIZE } from '~/lib/page-format'
import {
  PRINT_PAGE_MM,
  edgesMissingBleed,
  pageViewBox,
  type PrintPage,
  type PrintSpread,
} from './print-layout'
import { prefixSvgIds, svgImageAssetIds, withOriginalImages } from './print-svg'

/**
 * Turns the designs of an issue into print-ready SVG pages, in the browser. Fabric.js
 * lays out the text exactly as in the editor and exports it as SVG text, so the PDF the
 * browser prints from it keeps real (vector) text with the fonts embedded.
 */

export interface RenderedPage {
  /** Inline SVG markup, or null for a blank page. */
  svg: string | null
  background: string
}

export interface BleedWarning {
  spreadKey: string
  /** How many objects on the spread end at the paper edge without bleed. */
  objects: number
}

export interface RenderedIssue {
  pages: RenderedPage[]
  assetIds: string[]
  warnings: BleedWarning[]
}

interface RenderedSpread {
  halves: Record<'left' | 'right', string>
  missingBleed: number
}

async function renderSpread(spread: PrintSpread, index: number): Promise<RenderedSpread> {
  const element = document.createElement('canvas')
  const canvas = new StaticCanvas(element, {
    width: SPREAD_DESIGN_SIZE.width,
    height: SPREAD_DESIGN_SIZE.height,
    enableRetinaScaling: false,
    renderOnAddRemove: false,
  })
  try {
    await loadDesignInto(canvas, spread.design)
    const missingBleed = canvas
      .getObjects()
      .filter((object) => edgesMissingBleed(object.getBoundingRect()).length > 0).length
    const half = (side: 'left' | 'right') => {
      const svg = canvas.toSVG({
        suppressPreamble: true,
        viewBox: pageViewBox(side),
        width: '100%',
        height: '100%',
      })
      return prefixSvgIds(withOriginalImages(svg), `s${index}${side[0]}-`)
    }
    return { halves: { left: half('left'), right: half('right') }, missingBleed }
  } finally {
    await canvas.dispose()
  }
}

export async function renderIssueForPrint(
  pages: readonly PrintPage[],
  onProgress?: (done: number, total: number) => void,
): Promise<RenderedIssue> {
  const spreads = new Map<string, PrintSpread>()
  for (const page of pages) {
    if (page.kind === 'design')
      spreads.set(page.spreadKey, { key: page.spreadKey, design: page.design })
  }

  const rendered = new Map<string, RenderedSpread>()
  let done = 0
  onProgress?.(done, spreads.size)
  for (const [key, spread] of spreads) {
    // One at a time: each spread needs its fonts and images loaded before export.
    rendered.set(key, await renderSpread({ key, design: spread.design }, rendered.size))
    onProgress?.(++done, spreads.size)
  }

  const out: RenderedPage[] = pages.map((page) => {
    if (page.kind === 'blank') return { svg: null, background: '#ffffff' }
    const spread = rendered.get(page.spreadKey)
    return {
      svg: spread?.halves[page.half] ?? null,
      background: page.design.background ?? '#ffffff',
    }
  })

  const assetIds = new Set<string>()
  for (const page of out)
    if (page.svg) for (const id of svgImageAssetIds(page.svg)) assetIds.add(id)

  const warnings: BleedWarning[] = []
  for (const [spreadKey, spread] of rendered) {
    if (spread.missingBleed > 0) warnings.push({ spreadKey, objects: spread.missingBleed })
  }
  return { pages: out, assetIds: [...assetIds], warnings }
}

/** Loads and decodes images, so they are ready before the print dialog snapshots the page. */
export async function preloadImages(urls: readonly string[]): Promise<void> {
  await Promise.all(
    urls.map(async (url) => {
      const image = new Image()
      image.src = url
      try {
        await image.decode()
      } catch {
        // A missing image shows as empty in the PDF; don't block the export on it.
      }
    }),
  )
}

/** CSS that makes the browser print each page at the exact PDF page size, without margins. */
export const PRINT_PAGE_CSS = `@page { size: ${PRINT_PAGE_MM.width}mm ${PRINT_PAGE_MM.height}mm; margin: 0; }`
