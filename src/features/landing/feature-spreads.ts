import type { Design, DesignObject } from '~/lib/design'
import type { BookSpread } from '~/features/viewer3d/book-layout'
import { circle, PAGE, picture, rect, text } from '~/features/viewer3d/example-magazine'

/**
 * The magazine on the landing page: one double page per feature, in the style of
 * Philip's example issue (flat colors, his photos and drawing). The words that explain a
 * feature stand beside the magazine as real text, so the pages only show it.
 */
export interface Feature {
  title: string
  body: string
  spread: BookSpread
}

const WHITE = '#ffffff'
const BLACK = '#000000'
const RED = '#ff0000'
const BLUE = '#0011ff'
const YELLOW = '#eeff00'
const GREEN = '#11ff00'
const ORANGE = '#ff7b00'

/** The frame and handles the editor shows around a selected element. */
function selection(left: number, top: number, size: number): DesignObject[] {
  const handle = 30
  const frame = {
    ...rect(left, top, size, size, 'transparent'),
    stroke: WHITE,
    strokeWidth: 6,
  }
  const stops = [0, size / 2, size]
  const handles = stops.flatMap((x) =>
    stops
      .filter((y) => x !== size / 2 || y !== size / 2)
      .map((y) => rect(left + x - handle / 2 + 3, top + y - handle / 2 + 3, handle, handle, WHITE)),
  )
  return [frame, ...handles]
}

const editor: Design = {
  background: BLUE,
  objects: [
    rect(120, 126, 297, 297, YELLOW),
    text(90, 560, 760, 'Aa', 560, { fill: WHITE, font: 'Abril Fatface' }),
    picture('shoes.jpg', 1000, 110, 420, [684, 706]),
    circle(1130, 690, 185, GREEN),
    ...selection(1100, 660, 430),
  ],
}

const secret: Design = {
  background: '#3b3b3b',
  objects: [picture('drawing.png', 190, 160, 1300, [1200, 816])],
}

/** A month of dots, six across, that ends on the deadline. */
const deadline: Design = {
  background: RED,
  objects: Array.from({ length: 30 }, (_, day) => {
    const column = day % 6
    // Three columns per page, clear of the fold.
    const page = column < 3 ? 0 : PAGE
    return circle(
      page + 105 + (column % 3) * 230,
      84 + Math.floor(day / 6) * 212,
      85,
      day === 29 ? YELLOW : BLACK,
    )
  }),
}

const reader: Design = {
  background: ORANGE,
  objects: [
    text(70, 60, 720, 'Go on, turn the page.', 150, { fill: BLACK }),
    picture('neon.jpg', PAGE, -40, 845, [1000, 1508]),
  ],
}

/** A speech bubble with one line of text. */
function bubble(left: number, top: number, width: number, content: string, fill: string) {
  return [
    { ...rect(left, top, width, 190, fill), rx: 95, ry: 95 },
    text(left + 60, top + 56, width - 70, content, 60, { fill: fill === BLACK ? WHITE : BLACK }),
  ]
}

const discussion: Design = {
  background: WHITE,
  objects: [
    picture('shoes.jpg', 0, 0, PAGE, [684, 706]),
    rect(0, 867, PAGE, 321, GREEN),
    ...bubble(890, 130, 640, 'Whose are these?', YELLOW),
    ...bubble(980, 370, 640, 'Mine, since 2019', BLACK),
    ...bubble(980, 610, 640, 'Never clean them', YELLOW),
    ...bubble(890, 850, 640, 'Cover of no. 2?', ORANGE),
  ],
}

export const FEATURES: readonly Feature[] = [
  {
    title: 'Design your own pages',
    body: 'Place photos, type and shapes freely on a double page. The editor runs in your browser on a computer.',
    spread: { key: 'feature-editor', design: editor },
  },
  {
    title: 'Hidden until it’s out',
    body: 'You only see your own pages while everyone is working. What the others are making stays a surprise.',
    spread: { key: 'feature-secret', design: secret },
  },
  {
    title: 'The deadline publishes it',
    body: 'When the date passes, the pages are shuffled, the contents are written and the issue comes out by itself.',
    spread: { key: 'feature-deadline', design: deadline },
  },
  {
    title: 'Read it like paper',
    body: 'Pull a page and it bends, catches the light and rustles. It works on your phone too.',
    spread: { key: 'feature-reader', design: reader },
  },
  {
    title: 'Talk about it',
    body: 'Every issue has its own discussion, with replies and reactions. Only members of the magazine can read it.',
    spread: { key: 'feature-discussion', design: discussion },
  },
]
