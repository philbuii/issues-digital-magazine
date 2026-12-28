import type { Design, DesignObject } from '~/lib/design'
import type { BookSpread } from './book-layout'

/**
 * A small sample issue for trying out the reader's look without showing anyone's real
 * pages: a cover and four double pages, designed by Philip in the editor. The pictures
 * ship with the app (`public/example/`), so they load for everyone without a login and
 * without any third-party request.
 */

// Design units: a spread is 1680 × 1188, each page 840 wide.
export const PAGE = 840

const at = (object: DesignObject): DesignObject => ({
  originX: 'left',
  originY: 'top',
  angle: 0,
  ...object,
})

export const rect = (left: number, top: number, width: number, height: number, fill: string) =>
  at({ type: 'Rect', left, top, width, height, fill })

export const circle = (left: number, top: number, radius: number, fill: string) =>
  at({ type: 'Circle', left, top, radius, fill })

/**
 * A picture `width` design units wide, from a file in `public/example/` that is
 * `pixels` = [width, height] large.
 */
export const picture = (
  file: string,
  left: number,
  top: number,
  width: number,
  pixels: [number, number],
) =>
  at({
    type: 'Image',
    src: `/example/${file}`,
    left,
    top,
    width: pixels[0],
    height: pixels[1],
    scaleX: width / pixels[0],
    scaleY: width / pixels[0],
  })

export const text = (
  left: number,
  top: number,
  width: number,
  content: string,
  size: number,
  options: { fill?: string; font?: string; align?: string; angle?: number } = {},
) =>
  at({
    type: 'Textbox',
    left,
    top,
    width,
    text: content,
    fontSize: size,
    fill: options.fill ?? '#111111',
    fontFamily: options.font ?? 'Inter',
    textAlign: options.align ?? 'left',
    angle: options.angle ?? 0,
    lineHeight: 1.2,
  })

const ORANGE = '#ff7b00'

// `rect`, `circle`, `picture` and `text` are also used by the landing page's feature spreads.

const cover: Design = {
  background: '#000000',
  objects: [
    // Front cover (right page): a photo with the title running up the spine.
    picture('houses.jpg', PAGE, -71, 845, [1000, 1508]),
    text(842, 508, 564, '!ssues', 154, { fill: ORANGE, font: 'Poppins', angle: 270 }),
    text(844, 1175, 77, 'no. 1', 29, { fill: ORANGE, angle: 270 }),
    picture('barcode.png', 1514, 1081, 145, [716, 428]),
    // Back cover (left page): a smaller photo on black.
    picture('neon.jpg', 194, 253, 466, [1000, 1508]),
  ],
}

const spreads: Design[] = [
  {
    background: '#ffffff',
    objects: [
      text(
        34,
        20,
        504,
        'Once a month a few friends make a magazine together. Everyone designs their own ' +
          'double pages, alone and in secret. Nobody sees what the others are making.',
        48,
      ),
      rect(PAGE, -6, 964, 1195, '#000000'),
      text(
        1157,
        204,
        504,
        'Then the deadline passes, the pages are shuffled, and the issue comes out. ' +
          'Everyone opens it at the same time and turns the pages for the first time.',
        48,
        { fill: '#ffffff', align: 'right' },
      ),
    ],
  },
  {
    background: '#ff0000',
    objects: [
      text(43, 29, 504, 'Worn in, not worn out.', 48),
      picture('shoes.jpg', 878, 404, 504, [684, 706]),
    ],
  },
  {
    background: '#0011ff',
    objects: [rect(120, 126, 297, 297, '#eeff00'), circle(1197, 730, 185, '#11ff00')],
  },
  {
    background: '#3b3b3b',
    objects: [picture('drawing.png', 341, 290, 986, [1200, 816])],
  },
]

export const EXAMPLE_COVER: BookSpread = { key: 'example-cover', design: cover }

export const EXAMPLE_SPREADS: BookSpread[] = spreads.map((design, index) => ({
  key: `example-${index}`,
  design,
}))
