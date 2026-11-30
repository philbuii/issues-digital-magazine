import type { BookSpread } from '~/features/viewer3d/book-layout'
import { EXAMPLE_COVER, EXAMPLE_SPREADS } from '~/features/viewer3d/example-magazine'
import type { Design, DesignObject } from '~/lib/design'
import { PAGE_DESIGN_SIZE } from '~/lib/page-format'

/**
 * The landing page demo: the example issue with a few things visitors may change. All
 * of it lives in the visitor's browser; nothing is saved or uploaded, and a reload
 * brings back the original.
 */

export interface DemoPhoto {
  /** A file in `public/example/`, or a local `blob:` URL for the visitor's own photo. */
  src: string
  label: string
  /** Natural size in pixels: [width, height]. */
  pixels: [number, number]
}

export const DEMO_PHOTOS: readonly DemoPhoto[] = [
  { src: '/example/houses.jpg', label: 'Houses', pixels: [1000, 1508] },
  { src: '/example/neon.jpg', label: 'Neon', pixels: [1000, 1508] },
  { src: '/example/shoes.jpg', label: 'Shoes', pixels: [684, 706] },
  { src: '/example/drawing.png', label: 'Drawing', pixels: [1200, 816] },
]

/** Fonts in the editor's library, so the demo shows what members can really pick. */
export const DEMO_FONTS = [
  'Poppins',
  'Playfair Display',
  'Bebas Neue',
  'Anton',
  'Abril Fatface',
  'Inter',
] as const

export const DEMO_TITLE_COLORS = ['#ff7b00', '#ffffff', '#eeff00', '#11ff00', '#ff0000', '#0011ff']
export const DEMO_PAGE_COLORS = ['#ff0000', '#ff7b00', '#eeff00', '#11ff00', '#0011ff', '#ffffff']

export const DEMO_TITLE_MAX = 12
export const DEMO_HEADLINE_MAX = 40

export interface DemoEdits {
  title: string
  titleFont: string
  titleColor: string
  coverPhoto: DemoPhoto
  headline: string
  pageColor: string
}

/** Which part of the magazine an edit changes, so the reader can show it. */
export type DemoPart = 'cover' | 'page'

export const DEMO_PARTS: Record<keyof DemoEdits, DemoPart> = {
  title: 'cover',
  titleFont: 'cover',
  titleColor: 'cover',
  coverPhoto: 'cover',
  headline: 'page',
  pageColor: 'page',
}

/** The spread the page edits change (0-based, after the cover). */
export const DEMO_PAGE_INDEX = 1

const ORIGINAL_PHOTO = '/example/houses.jpg'
const ORIGINAL_TITLE = '!ssues'
const ORIGINAL_HEADLINE = 'Worn in, not worn out.'

const coverDesign = EXAMPLE_COVER.design
const pageDesign = EXAMPLE_SPREADS[DEMO_PAGE_INDEX]?.design ?? { objects: [] }

const isText = (content: string) => (object: DesignObject) =>
  object.type === 'Textbox' && object.text === content

const findIndex = (design: Design, match: (object: DesignObject) => boolean): number => {
  const index = design.objects.findIndex(match)
  if (index < 0) throw new Error('The example issue changed: update the landing page demo.')
  return index
}

const COVER_PHOTO = findIndex(coverDesign, (o) => o.type === 'Image' && o.src === ORIGINAL_PHOTO)
const COVER_TITLE = findIndex(coverDesign, isText(ORIGINAL_TITLE))
const PAGE_HEADLINE = findIndex(pageDesign, isText(ORIGINAL_HEADLINE))

const stringProp = (object: DesignObject | undefined, key: string, fallback: string): string => {
  const value = object?.[key]
  return typeof value === 'string' ? value : fallback
}

const originalTitle = coverDesign.objects[COVER_TITLE]

export const DEFAULT_DEMO_EDITS: DemoEdits = {
  title: ORIGINAL_TITLE,
  titleFont: stringProp(originalTitle, 'fontFamily', 'Poppins'),
  titleColor: stringProp(originalTitle, 'fill', '#ff7b00'),
  coverPhoto: DEMO_PHOTOS[0] ?? { src: ORIGINAL_PHOTO, label: 'Houses', pixels: [1000, 1508] },
  headline: ORIGINAL_HEADLINE,
  pageColor: pageDesign.background ?? '#ff0000',
}

/**
 * A photo that fills the front cover (the right page of the cover spread), cropped
 * to the page so nothing spills onto the back cover.
 */
export function coverPhotoObject(photo: DemoPhoto): DesignObject {
  const [width, height] = photo.pixels
  const page = PAGE_DESIGN_SIZE
  const scale = Math.max(page.width / width, page.height / height)
  const cropWidth = page.width / scale
  const cropHeight = page.height / scale
  return {
    type: 'Image',
    src: photo.src,
    originX: 'left',
    originY: 'top',
    angle: 0,
    left: page.width,
    top: 0,
    width: cropWidth,
    height: cropHeight,
    cropX: (width - cropWidth) / 2,
    cropY: (height - cropHeight) / 2,
    scaleX: scale,
    scaleY: scale,
  }
}

const replaceAt = (objects: DesignObject[], index: number, next: DesignObject) =>
  objects.map((object, i) => (i === index ? next : object))

/** Stable short hash, so a texture key changes exactly when its design does. */
function hash(value: string): string {
  let h = 0
  for (let i = 0; i < value.length; i++) h = (Math.imul(31, h) + value.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}

const withKey = (prefix: string, design: Design): BookSpread => ({
  key: `${prefix}-${hash(JSON.stringify(design))}`,
  design,
})

/** The example issue with the visitor's edits applied. */
export function buildDemoIssue(edits: DemoEdits): { cover: BookSpread; spreads: BookSpread[] } {
  let coverObjects = coverDesign.objects
  if (edits.coverPhoto.src !== ORIGINAL_PHOTO) {
    coverObjects = replaceAt(coverObjects, COVER_PHOTO, coverPhotoObject(edits.coverPhoto))
  }
  const title = coverObjects[COVER_TITLE]
  if (title) {
    coverObjects = replaceAt(coverObjects, COVER_TITLE, {
      ...title,
      text: edits.title.slice(0, DEMO_TITLE_MAX),
      fontFamily: edits.titleFont,
      fill: edits.titleColor,
    })
  }

  const headline = pageDesign.objects[PAGE_HEADLINE]
  const page: Design = {
    ...pageDesign,
    background: edits.pageColor,
    objects: headline
      ? replaceAt(pageDesign.objects, PAGE_HEADLINE, {
          ...headline,
          text: edits.headline.slice(0, DEMO_HEADLINE_MAX),
        })
      : pageDesign.objects,
  }

  return {
    cover: withKey('demo-cover', { ...coverDesign, objects: coverObjects }),
    spreads: EXAMPLE_SPREADS.map((spread, index) =>
      index === DEMO_PAGE_INDEX ? withKey('demo-page', page) : spread,
    ),
  }
}
