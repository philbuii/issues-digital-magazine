import type { Design, DesignObject } from '~/lib/design'
import type { BookSpread } from './book-layout'

/**
 * A small sample issue for trying out the reader's look without showing anyone's real
 * pages: a cover, a picture next to an article, a text spread and a double-page picture.
 * Pictures are drawn from plain shapes, so nothing is downloaded.
 */

// Design units: a spread is 1680 × 1188, each page 840 wide.
const W = 1680
const H = 1188
const PAGE = 840

const at = (object: DesignObject): DesignObject => ({ originX: 'left', originY: 'top', ...object })

const rect = (left: number, top: number, width: number, height: number, fill: string) =>
  at({ type: 'Rect', left, top, width, height, fill })

const circle = (left: number, top: number, radius: number, fill: string) =>
  at({ type: 'Circle', left, top, radius, fill })

const triangle = (left: number, top: number, width: number, height: number, fill: string) =>
  at({ type: 'Triangle', left, top, width, height, fill })

const text = (
  left: number,
  top: number,
  width: number,
  content: string,
  size: number,
  options: { fill?: string; font?: string; weight?: string; lineHeight?: number } = {},
) =>
  at({
    type: 'Textbox',
    left,
    top,
    width,
    text: content,
    fontSize: size,
    fill: options.fill ?? '#1f1f1f',
    fontFamily: options.font ?? 'Georgia',
    fontWeight: options.weight ?? 'normal',
    lineHeight: options.lineHeight ?? 1.35,
  })

const LOREM =
  'Every month a few friends fill a magazine together. Each of them designs their own ' +
  'pages, nobody sees the others until the issue comes out, and then everyone reads it ' +
  'at once. This page is only an example, so you can see how paper, light and page ' +
  'turns look before you choose them for your own magazine.'

/** A landscape picture made of shapes, filling the given box. */
function landscape(left: number, top: number, width: number, height: number): DesignObject[] {
  return [
    rect(left, top, width, height, '#9cc3d5'),
    circle(left + width * 0.68, top + height * 0.16, height * 0.09, '#f6d58e'),
    triangle(left, top + height * 0.38, width * 0.7, height * 0.62, '#5f7f6b'),
    triangle(left + width * 0.3, top + height * 0.3, width * 0.7, height * 0.7, '#46624f'),
    rect(left, top + height * 0.82, width, height * 0.18, '#2f4538'),
  ]
}

const cover: Design = {
  background: '#efe9de',
  objects: [
    // Back cover (left page): calm, with the title small.
    rect(0, 0, PAGE, H, '#2c3e50'),
    text(80, H - 200, PAGE - 160, 'Example issue · Issues', 34, { fill: '#e8e2d6', font: 'Inter' }),
    // Front cover (right page).
    ...landscape(PAGE, 0, PAGE, H),
    text(PAGE + 70, 70, PAGE - 140, 'ISSUES', 190, { fill: '#ffffff', weight: 'bold' }),
    text(PAGE + 76, 300, PAGE - 140, 'The example issue', 52, { fill: '#ffffff', font: 'Inter' }),
  ],
}

const spreads: Design[] = [
  {
    background: '#ffffff',
    objects: [
      ...landscape(0, 0, PAGE, H),
      text(PAGE + 90, 120, PAGE - 180, 'A walk in the hills', 88, { weight: 'bold' }),
      text(PAGE + 90, 360, PAGE - 180, LOREM, 30),
      text(PAGE + 90, 700, PAGE - 180, LOREM, 30),
    ],
  },
  {
    background: '#fbf8f2',
    objects: [
      text(90, 110, PAGE - 180, 'Notes from the month', 64, { weight: 'bold' }),
      text(90, 300, (PAGE - 220) / 2, `${LOREM} ${LOREM}`, 24),
      text(130 + (PAGE - 220) / 2, 300, (PAGE - 220) / 2, `${LOREM} ${LOREM}`, 24),
      rect(PAGE + 90, 110, PAGE - 180, 6, '#c0392b'),
      text(PAGE + 90, 160, PAGE - 180, '“Nobody sees the pages until the issue comes out.”', 64, {
        fill: '#c0392b',
        lineHeight: 1.2,
      }),
      text(PAGE + 90, 560, PAGE - 180, LOREM, 26),
      circle(PAGE + 520, 860, 110, '#e8c26a'),
    ],
  },
  {
    background: '#ffffff',
    objects: [
      ...landscape(0, 0, W, H),
      text(PAGE + 120, H - 190, PAGE - 240, 'Double page picture', 44, {
        fill: '#ffffff',
        font: 'Inter',
      }),
    ],
  },
]

export const EXAMPLE_COVER: BookSpread = { key: 'example-cover', design: cover }

export const EXAMPLE_SPREADS: BookSpread[] = spreads.map((design, index) => ({
  key: `example-${index}`,
  design,
}))
