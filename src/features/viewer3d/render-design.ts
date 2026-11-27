import { StaticCanvas } from 'fabric'
import type { Design } from '~/lib/design'
import { loadDesignInto } from '~/lib/fabric-design'
import { PAGE_DESIGN_SIZE, SPREAD_DESIGN_SIZE } from '~/lib/page-format'
import type { PageSource } from './book-layout'

/** Renders a design (spread or single page) into a canvas `pixelHeight` tall. */
export async function renderDesign(
  design: Design,
  size: { width: number; height: number },
  pixelHeight: number,
): Promise<HTMLCanvasElement> {
  const scale = pixelHeight / size.height
  const element = document.createElement('canvas')
  const canvas = new StaticCanvas(element, {
    width: Math.round(size.width * scale),
    height: pixelHeight,
    enableRetinaScaling: false,
    renderOnAddRemove: false,
  })
  canvas.setZoom(scale)
  await loadDesignInto(canvas, design)
  canvas.renderAll()
  // Copy the pixels out so the Fabric canvas can be disposed.
  const output = document.createElement('canvas')
  output.width = element.width
  output.height = element.height
  output.getContext('2d')?.drawImage(element, 0, 0)
  await canvas.dispose()
  return output
}

function cropHalf(source: HTMLCanvasElement, half: 'left' | 'right'): HTMLCanvasElement {
  const width = Math.floor(source.width / 2)
  const page = document.createElement('canvas')
  page.width = width
  page.height = source.height
  page
    .getContext('2d')
    ?.drawImage(
      source,
      half === 'left' ? 0 : source.width - width,
      0,
      width,
      source.height,
      0,
      0,
      width,
      source.height,
    )
  return page
}

/**
 * Renders the page images of a book on demand and caches them by design key, so a
 * spread shared by two leaves is rendered once.
 */
export class PageRenderer {
  private readonly spreads = new Map<string, Promise<HTMLCanvasElement>>()
  private readonly pages = new Map<string, Promise<HTMLCanvasElement>>()

  constructor(private readonly pixelHeight: number) {}

  static pageKey(page: PageSource): string | null {
    if (page.kind === 'blank') return null
    return page.kind === 'cover' ? `cover:${page.key}` : `${page.key}:${page.half}`
  }

  render(page: PageSource): Promise<HTMLCanvasElement> | null {
    const key = PageRenderer.pageKey(page)
    if (!key || page.kind === 'blank') return null
    const cached = this.pages.get(key)
    if (cached) return cached

    let promise: Promise<HTMLCanvasElement>
    if (page.kind === 'cover') {
      promise = renderDesign(page.design, PAGE_DESIGN_SIZE, this.pixelHeight)
    } else {
      let spread = this.spreads.get(page.key)
      if (!spread) {
        spread = renderDesign(page.design, SPREAD_DESIGN_SIZE, this.pixelHeight)
        this.spreads.set(page.key, spread)
      }
      promise = spread.then((canvas) => cropHalf(canvas, page.half))
    }
    this.pages.set(key, promise)
    return promise
  }

  /** Forgets everything not in `keep` (page keys), to free memory. */
  prune(keep: ReadonlySet<string>) {
    for (const key of this.pages.keys()) if (!keep.has(key)) this.pages.delete(key)
    const spreadKeys = new Set([...keep].map((k) => k.slice(0, k.lastIndexOf(':'))))
    for (const key of this.spreads.keys()) if (!spreadKeys.has(key)) this.spreads.delete(key)
  }
}
