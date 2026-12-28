import { invalidate, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { LeafThroughObject, type PageChangeDetail } from 'leafthrough'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { CanvasTexture, SRGBColorSpace, type Vector3 } from 'three'
import { PAGE_H, PAGE_W, SHEET_GAP } from './book-geometry'
import type { Leaf, PageSource } from './book-layout'
import type { BookView } from './book-view'
import type { MagazineLook } from './look'
import { OPEN_DELAY_MS, SUN_DIRECTION } from './magazine-style'
import { pageForView, viewForPage } from './page-index'
import { PageRenderer } from './render-design'

export interface PaperDetail {
  /** Height in pixels of each rendered page image. */
  pixelHeight: number
  /** Pages rendered either side of the visible ones. */
  window: number
  shadows: boolean
}

function blankCanvas(color: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = 4
  canvas.height = 4
  const context = canvas.getContext('2d')
  if (context) {
    context.fillStyle = color
    context.fillRect(0, 0, 4, 4)
  }
  return canvas
}

/** The paper and motion options for a look. */
function lookOptions(look: MagazineLook, paperColor: string) {
  return {
    paper: {
      backColor: paperColor,
      sheetGap: SHEET_GAP,
      grain: look.grain > 0,
      grainStrength: look.grain,
      inkGloss: look.inkGloss,
      roughness: look.roughness,
      showThrough: look.showThrough,
      bulge: look.bulge,
      wrinkles: look.wrinkles,
    },
    motion: { curl: look.curl, maxTilt: look.tilt, speed: look.speed },
  }
}

/** The magazine is an object we own and configure from effects. */
function setInputEnabled(magazine: LeafThroughObject, enabled: boolean) {
  magazine.enabled = enabled
}

function pageTexture(color: string): CanvasTexture {
  const texture = new CanvasTexture(blankCanvas(color))
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/**
 * The pages, as a leafthrough magazine: paper that bulges off the spine, bends where
 * you hold it, and catches the light. Page images are rendered here on demand from the
 * designs and handed over as textures, so only the pages near the reader use memory.
 *
 * In this group's units a page is `PAGE_W` wide, the spine runs up the y axis, and a
 * magazine closed on its front cover covers x 0 to `PAGE_W`.
 */
export function PaperMagazine({
  leaves,
  view,
  onViewChange,
  singlePage,
  inputEnabled,
  detail,
  paperColor,
  onDoubleClick,
  onCoverRendered,
  look,
}: {
  leaves: Leaf[]
  view: BookView
  onViewChange: (view: BookView) => void
  singlePage: boolean
  /** Whether page drags go to the magazine (off while closed or zoomed in). */
  inputEnabled: boolean
  detail: PaperDetail
  paperColor: string
  onDoubleClick: (point: Vector3) => void
  /** The front cover's image, once rendered (for the spine's color). */
  onCoverRendered?: (canvas: HTMLCanvasElement) => void
  look: MagazineLook
}) {
  const { gl, camera } = useThree()
  const pages = useMemo(() => leaves.flatMap((leaf) => [leaf.front, leaf.back]), [leaves])
  const leafCount = leaves.length

  // One texture per page, blank paper until its image is rendered.
  const textures = useMemo(() => pages.map(() => pageTexture(paperColor)), [pages, paperColor])
  useEffect(() => () => textures.forEach((texture) => texture.dispose()), [textures])

  const [magazine] = useState(
    () =>
      new LeafThroughObject(
        { renderer: gl, camera },
        {
          pages: textures,
          startPage: pageForView(view, leafCount, singlePage),
          layout: singlePage ? 'single' : 'spread',
          pageAspect: PAGE_H / PAGE_W,
          loop: false,
          ...lookOptions(look, paperColor),
          lighting: { sun: { position: SUN_DIRECTION }, shadows: detail.shadows },
          // Taps, keys and zoom are handled by the reader; the magazine takes drags.
          interaction: { click: false, hold: false, keyboard: false },
        },
      ),
  )
  useEffect(() => () => magazine.dispose(), [magazine])

  useEffect(() => {
    magazine.update({
      pages: textures,
      layout: singlePage ? 'single' : 'spread',
      ...lookOptions(look, paperColor),
      lighting: { sun: { position: SUN_DIRECTION }, shadows: detail.shadows },
    })
    invalidate()
  }, [magazine, textures, singlePage, paperColor, detail.shadows, look])

  useEffect(() => setInputEnabled(magazine, inputEnabled), [magazine, inputEnabled])

  // Our view drives the magazine; the magazine reports turns made by dragging.
  const latest = useRef({ view, onViewChange, leafCount, singlePage, onCoverRendered })
  useLayoutEffect(() => {
    latest.current = { view, onViewChange, leafCount, singlePage, onCoverRendered }
  })
  // The page of a jump from cover to cover: the magazine reports it a frame later, when the
  // view may have moved on, so that report must not be taken for a turn by the reader.
  const jumpedTo = useRef<number | null>(null)
  // The page it is leafing to. It reports every page it passes on the way, and those reports
  // must not be taken for turns by the reader either, or a jump over several pages stops short.
  const leafingTo = useRef<number | null>(null)
  useEffect(() => {
    function onPageChange(event: { detail: PageChangeDetail }) {
      const {
        view: current,
        onViewChange: change,
        leafCount: count,
        singlePage: single,
      } = latest.current
      const page = event.detail.page
      if (page === jumpedTo.current) return
      if (leafingTo.current !== null) {
        if (page === leafingTo.current) leafingTo.current = null
        return
      }
      if (page === pageForView(current, count, single)) return
      change(viewForPage(page, count, single))
    }
    function onChange() {
      invalidate()
    }
    // Taking hold of a page ends the leafing: from here on the reader turns the pages.
    function onPointerDown() {
      leafingTo.current = null
    }
    const element = magazine.domElement
    element.addEventListener('pointerdown', onPointerDown)
    magazine.addEventListener('pagechange', onPageChange)
    magazine.addEventListener('change', onChange)
    return () => {
      element.removeEventListener('pointerdown', onPointerDown)
      magazine.removeEventListener('pagechange', onPageChange)
      magazine.removeEventListener('change', onChange)
    }
  }, [magazine])

  const targetPage = pageForView(view, leafCount, singlePage)
  useEffect(() => {
    if (magazine.page === targetPage) return
    const lastPage = leafCount * 2 - 1
    const isClosed = (page: number) => page <= 0 || page >= lastPage
    // From cover to cover the whole magazine is turned over, so no pages turn.
    if (
      (magazine.page <= 0 && targetPage >= lastPage) ||
      (magazine.page >= lastPage && targetPage <= 0)
    ) {
      jumpedTo.current = targetPage
      leafingTo.current = null
      magazine.goTo(targetPage, { animate: false })
      invalidate()
      return
    }
    // Opening a spread: the magazine first glides to the middle, then the cover turns.
    const delay =
      !singlePage && isClosed(magazine.page) && !isClosed(targetPage) ? OPEN_DELAY_MS : 0
    const timer = window.setTimeout(() => {
      jumpedTo.current = null
      leafingTo.current = targetPage
      magazine.goTo(targetPage, { animate: true })
      invalidate()
    }, delay)
    return () => window.clearTimeout(timer)
  }, [magazine, targetPage, leafCount, singlePage])

  // Render the page images near the reader; forget the rest.
  const [renderer] = useState(() => new PageRenderer(detail.pixelHeight))
  useEffect(() => {
    let active = true
    const from = Math.max(0, targetPage - 2 * detail.window - 1)
    const to = Math.min(pages.length - 1, targetPage + 2 * detail.window + 1)
    const indices = new Set([0, pages.length - 1])
    for (let i = from; i <= to; i++) indices.add(i)
    const keep = new Set<string>()
    for (const index of indices) {
      const page: PageSource | undefined = pages[index]
      const texture = textures[index]
      if (!page || !texture) continue
      const key = PageRenderer.pageKey(page)
      const promise = renderer.render(page)
      if (!key || !promise) continue
      keep.add(key)
      void promise.then((canvas) => {
        if (!active || texture.image === canvas) return
        // A new size needs new GPU storage: free the old one first.
        texture.dispose()
        texture.image = canvas
        texture.needsUpdate = true
        invalidate()
        if (index === 0) latest.current.onCoverRendered?.(canvas)
      })
    }
    renderer.prune(keep)
    // Pages far away go back to blank paper, freeing their GPU memory.
    textures.forEach((texture, index) => {
      if (indices.has(index) || !(texture.image instanceof HTMLCanvasElement)) return
      if (texture.image.width > 4) {
        texture.dispose()
        texture.image = blankCanvas(paperColor)
        texture.needsUpdate = true
      }
    })
    return () => {
      active = false
    }
  }, [pages, textures, targetPage, renderer, detail.window, paperColor])

  useFrame(() => {
    if (magazine.tick(performance.now())) invalidate()
  })

  function handleDoubleClick(event: ThreeEvent<MouseEvent>) {
    event.stopPropagation()
    onDoubleClick(event.point)
  }

  return (
    <primitive
      object={magazine}
      scale={[PAGE_W, PAGE_W, PAGE_W]}
      onDoubleClick={handleDoubleClick}
    />
  )
}
