import {
  ActiveSelection,
  Canvas,
  Circle,
  FabricImage,
  Line,
  Rect,
  Shadow,
  Textbox,
  cache,
  type FabricObject,
} from 'fabric'
import { assetUrl, parseDesign, type Design } from '~/lib/design'
import { designFromCanvas, loadDesignInto } from '~/lib/fabric-design'
import { DEFAULT_FONT, loadFont } from '~/lib/fonts'
import { applyLook, lookOf, type ImageLook } from './image-look'
import {
  BLEND_MODES,
  useEditorStore,
  type BlendMode,
  type SelectionInfo,
  type ShadowSettings,
} from './store'

export interface DesignSize {
  width: number
  height: number
}

export type SelectionChanges = Partial<
  Omit<SelectionInfo, 'kind' | 'crop' | 'look'> & {
    crop: NonNullable<SelectionInfo['crop']>
    look: ImageLook
  }
>

const store = () => useEditorStore.getState()

/**
 * Owns the Fabric.js canvas of one editor session: adding and changing objects,
 * history snapshots, and loading/saving designs. React components call its methods;
 * UI state goes to the Zustand store.
 */
export class EditorController {
  readonly canvas: Canvas
  readonly size: DesignSize
  private restoring = false
  private commitScheduled = false
  private disposed = false
  private readonly abort = new AbortController()

  constructor(element: HTMLCanvasElement, size: DesignSize, options: { showFold: boolean }) {
    this.size = size
    this.canvas = new Canvas(element, {
      width: size.width,
      height: size.height,
      backgroundColor: '#ffffff',
      preserveObjectStacking: true,
      controlsAboveOverlay: true,
    })

    const commit = () => this.scheduleCommit()
    this.canvas.on('object:added', commit)
    this.canvas.on('object:removed', commit)
    this.canvas.on('object:modified', commit)
    this.canvas.on('text:editing:exited', commit)

    // Fonts split into character slices (Chinese, Japanese, Korean) load the slices a text
    // needs only once it is drawn. Re-measure and redraw text when they arrive.
    document.fonts.addEventListener('loadingdone', this.onFontsLoaded, {
      signal: this.abort.signal,
    })

    const select = () => this.syncSelection()
    this.canvas.on('selection:created', select)
    this.canvas.on('selection:updated', select)
    this.canvas.on('selection:cleared', select)
    this.canvas.on('object:modified', select)

    if (options.showFold) {
      // The fold between the two pages: a guide only, never saved.
      this.canvas.on('after:render', ({ ctx }) => {
        const [scaleX, , , scaleY, offsetX, offsetY] = this.canvas.viewportTransform
        const x = offsetX + (size.width / 2) * scaleX
        ctx.save()
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)'
        ctx.setLineDash([6, 6])
        ctx.beginPath()
        ctx.moveTo(x, offsetY)
        ctx.lineTo(x, offsetY + size.height * scaleY)
        ctx.stroke()
        ctx.restore()
      })
    }
  }

  async load(design: Design) {
    this.restoring = true
    try {
      await loadDesignInto(this.canvas, design, this.abort.signal)
    } catch (error) {
      if (this.disposed) return
      throw error
    } finally {
      this.restoring = false
    }
    if (this.disposed) return
    store().reset(this.snapshot(), design.background ?? '#ffffff')
  }

  /** Display scale: the design keeps its logical size, only the view zooms. */
  setZoom(zoom: number) {
    this.canvas.setDimensions({
      width: Math.round(this.size.width * zoom),
      height: Math.round(this.size.height * zoom),
    })
    this.canvas.setZoom(zoom)
    this.canvas.requestRenderAll()
  }

  toDesign(): Design {
    return designFromCanvas(this.canvas)
  }

  private snapshot(): string {
    return JSON.stringify(this.toDesign())
  }

  /** Batches the events of one user action into a single history entry. */
  private scheduleCommit() {
    if (this.restoring || this.commitScheduled) return
    this.commitScheduled = true
    queueMicrotask(() => {
      this.commitScheduled = false
      if (this.restoring || this.disposed) return
      store().commit(this.snapshot())
    })
  }

  private async restore(snapshot: string | null) {
    if (!snapshot) return
    this.restoring = true
    try {
      const design = parseDesign(JSON.parse(snapshot))
      await loadDesignInto(this.canvas, design, this.abort.signal)
      store().setBackground(design.background ?? '#ffffff')
    } finally {
      this.restoring = false
    }
    this.syncSelection()
  }

  undo() {
    return this.restore(store().undo())
  }

  redo() {
    return this.restore(store().redo())
  }

  // ----- Adding objects -------------------------------------------------------

  /** Position (top-left origin) that centres an object of this size on the canvas. */
  private centerOf(width: number, height: number) {
    return {
      originX: 'left' as const,
      originY: 'top' as const,
      left: (this.size.width - width) / 2,
      top: (this.size.height - height) / 2,
    }
  }

  private place(object: FabricObject) {
    this.canvas.add(object)
    this.canvas.setActiveObject(object)
    this.canvas.requestRenderAll()
    this.syncSelection()
  }

  async addText() {
    await loadFont(DEFAULT_FONT)
    const width = this.size.width * 0.3
    const text = new Textbox('Your text', {
      ...this.centerOf(width, 60),
      width,
      fontFamily: DEFAULT_FONT,
      fontSize: 48,
      fill: '#111111',
      lineHeight: 1.2,
    })
    this.place(text)
  }

  addRect() {
    const size = this.size.height * 0.25
    this.place(
      new Rect({
        ...this.centerOf(size, size),
        width: size,
        height: size,
        fill: '#d6d3d1',
        strokeWidth: 0,
      }),
    )
  }

  addCircle() {
    const radius = this.size.height * 0.12
    this.place(
      new Circle({
        ...this.centerOf(radius * 2, radius * 2),
        radius,
        fill: '#d6d3d1',
        strokeWidth: 0,
      }),
    )
  }

  addLine() {
    const length = this.size.width * 0.2
    const { left, top } = this.centerOf(length, 0)
    this.place(
      new Line([left, top, left + length, top], {
        originX: 'left',
        originY: 'top',
        stroke: '#111111',
        strokeWidth: 4,
      }),
    )
  }

  async addImage(assetId: string) {
    const image = await FabricImage.fromURL(assetUrl(assetId), { crossOrigin: 'anonymous' })
    image.set({ assetId })
    // Fit into 60% of a page.
    const maxWidth = this.size.width * 0.3
    const maxHeight = this.size.height * 0.6
    const scale = Math.min(1, maxWidth / image.width, maxHeight / image.height)
    image.scale(scale)
    image.set(this.centerOf(image.width * scale, image.height * scale))
    this.place(image)
  }

  // ----- Changing objects -----------------------------------------------------

  private selected(): FabricObject[] {
    return this.canvas.getActiveObjects()
  }

  deleteSelection() {
    const objects = this.selected()
    if (objects.length === 0) return
    if (objects.some((o) => o instanceof Textbox && o.isEditing)) return
    this.canvas.discardActiveObject()
    this.canvas.remove(...objects)
    this.canvas.requestRenderAll()
    this.syncSelection()
  }

  async duplicateSelection() {
    const active = this.canvas.getActiveObject()
    if (!active) return
    const copy = await active.clone(['assetId'])
    copy.set({ left: (copy.left ?? 0) + 20, top: (copy.top ?? 0) + 20 })
    this.canvas.discardActiveObject()
    if (copy instanceof ActiveSelection) {
      copy.canvas = this.canvas
      copy.forEachObject((object) => this.canvas.add(object))
      copy.setCoords()
      this.canvas.setActiveObject(copy)
    } else {
      this.canvas.add(copy)
      this.canvas.setActiveObject(copy)
    }
    this.canvas.requestRenderAll()
    this.syncSelection()
  }

  arrange(direction: 'front' | 'forward' | 'backward' | 'back') {
    for (const object of this.selected()) {
      if (direction === 'front') this.canvas.bringObjectToFront(object)
      if (direction === 'forward') this.canvas.bringObjectForward(object)
      if (direction === 'backward') this.canvas.sendObjectBackwards(object)
      if (direction === 'back') this.canvas.sendObjectToBack(object)
    }
    this.canvas.requestRenderAll()
    this.scheduleCommit()
  }

  setBackground(color: string) {
    this.canvas.backgroundColor = color
    this.canvas.requestRenderAll()
    store().setBackground(color)
    this.scheduleCommit()
  }

  async updateSelection(changes: SelectionChanges) {
    if (changes.fontFamily) {
      const text = this.selected()
        .map((object) => (object instanceof Textbox ? object.text : ''))
        .join('')
      await loadFont(changes.fontFamily, text)
    }
    for (const object of this.selected()) {
      if (changes.opacity !== undefined) object.set({ opacity: changes.opacity })
      if (changes.blendMode !== undefined)
        object.set({ globalCompositeOperation: changes.blendMode })
      if (changes.shadow !== undefined) object.set({ shadow: toShadow(changes.shadow) })
      if (object instanceof Line) {
        if (changes.stroke !== undefined) object.set({ stroke: changes.stroke })
        if (changes.strokeWidth !== undefined) object.set({ strokeWidth: changes.strokeWidth })
      } else if (object instanceof Rect || object instanceof Circle) {
        if (changes.fill !== undefined) object.set({ fill: changes.fill })
        if (changes.stroke !== undefined) object.set({ stroke: changes.stroke })
        if (changes.strokeWidth !== undefined) object.set({ strokeWidth: changes.strokeWidth })
      } else if (object instanceof Textbox) {
        if (changes.fill !== undefined) object.set({ fill: changes.fill })
        if (changes.fontFamily !== undefined) {
          cache.clearFontCache(changes.fontFamily)
          object.set({ fontFamily: changes.fontFamily })
        }
        if (changes.fontSize !== undefined) object.set({ fontSize: changes.fontSize })
        if (changes.bold !== undefined) object.set({ fontWeight: changes.bold ? 'bold' : 'normal' })
        if (changes.italic !== undefined)
          object.set({ fontStyle: changes.italic ? 'italic' : 'normal' })
        if (changes.underline !== undefined) object.set({ underline: changes.underline })
        if (changes.textAlign !== undefined) object.set({ textAlign: changes.textAlign })
        if (changes.lineHeight !== undefined) object.set({ lineHeight: changes.lineHeight })
        if (changes.charSpacing !== undefined) object.set({ charSpacing: changes.charSpacing })
        object.initDimensions()
      } else if (object instanceof FabricImage) {
        if (changes.crop) applyCrop(object, changes.crop)
        if (changes.look) applyLook(object, changes.look)
      }
      object.setCoords()
    }
    this.canvas.requestRenderAll()
    this.syncSelection()
    this.scheduleCommit()
  }

  private readonly onFontsLoaded = () => {
    if (this.disposed) return
    cache.clearFontCache()
    for (const object of this.canvas.getObjects()) {
      if (object instanceof Textbox) {
        object.initDimensions()
        object.setCoords()
      }
    }
    this.canvas.requestRenderAll()
  }

  syncSelection() {
    store().setSelection(describeSelection(this.selected()))
  }

  dispose() {
    this.disposed = true
    this.abort.abort()
    void this.canvas.dispose()
  }
}

function blendModeOf(object: FabricObject): BlendMode {
  const mode = object.globalCompositeOperation
  return BLEND_MODES.find((m) => m === mode) ?? 'source-over'
}

/** Shadow colours are stored as rgba() so the strength survives a save. */
function toShadow(settings: ShadowSettings | null): Shadow | null {
  if (!settings) return null
  const n = Number.parseInt(settings.color.slice(1), 16)
  const alpha = Math.min(1, Math.max(0, settings.strength))
  return new Shadow({
    color: `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`,
    blur: settings.blur,
    offsetX: settings.offsetX,
    offsetY: settings.offsetY,
  })
}

function shadowOf(object: FabricObject): ShadowSettings | null {
  const shadow = object.shadow
  if (!shadow) return null
  const match = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/.exec(shadow.color)
  const hex = (v: string | undefined) =>
    Number(v ?? 0)
      .toString(16)
      .padStart(2, '0')
  return {
    color: match ? `#${hex(match[1])}${hex(match[2])}${hex(match[3])}` : '#000000',
    strength: match?.[4] !== undefined ? Number(match[4]) : 1,
    blur: shadow.blur,
    offsetX: shadow.offsetX,
    offsetY: shadow.offsetY,
  }
}

function colorOf(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined
}

/** Crop in percent per side, from the image's crop box. */
function cropOf(image: FabricImage) {
  const element = image.getElement()
  const naturalWidth = 'naturalWidth' in element ? element.naturalWidth : element.width
  const naturalHeight = 'naturalHeight' in element ? element.naturalHeight : element.height
  if (!naturalWidth || !naturalHeight) return { left: 0, top: 0, right: 0, bottom: 0 }
  return {
    left: (image.cropX / naturalWidth) * 100,
    top: (image.cropY / naturalHeight) * 100,
    right: ((naturalWidth - image.cropX - image.width) / naturalWidth) * 100,
    bottom: ((naturalHeight - image.cropY - image.height) / naturalHeight) * 100,
  }
}

function applyCrop(
  image: FabricImage,
  crop: { left: number; top: number; right: number; bottom: number },
) {
  const element = image.getElement()
  const naturalWidth = 'naturalWidth' in element ? element.naturalWidth : element.width
  const naturalHeight = 'naturalHeight' in element ? element.naturalHeight : element.height
  const clamp = (v: number) => Math.min(95, Math.max(0, v))
  const left = clamp(crop.left)
  const top = clamp(crop.top)
  const right = Math.min(clamp(crop.right), 95 - left)
  const bottom = Math.min(clamp(crop.bottom), 95 - top)
  // Keep the visible part where it is on the page while the crop box changes.
  const before = cropOf(image)
  const scaleX = image.scaleX
  const scaleY = image.scaleY
  const dx = ((left - before.left) / 100) * naturalWidth * scaleX
  const dy = ((top - before.top) / 100) * naturalHeight * scaleY
  image.set({
    cropX: (left / 100) * naturalWidth,
    cropY: (top / 100) * naturalHeight,
    width: ((100 - left - right) / 100) * naturalWidth,
    height: ((100 - top - bottom) / 100) * naturalHeight,
  })
  if (image.angle === 0) image.set({ left: image.left + dx, top: image.top + dy })
}

export function describeSelection(objects: FabricObject[]): SelectionInfo | null {
  const [first] = objects
  if (!first) return null
  const common = {
    opacity: first.opacity,
    blendMode: blendModeOf(first),
    shadow: shadowOf(first),
  }
  if (objects.length > 1) return { kind: 'multiple', ...common }
  if (first instanceof Textbox) {
    return {
      kind: 'text',
      ...common,
      fill: colorOf(first.fill),
      fontFamily: first.fontFamily,
      fontSize: first.fontSize,
      bold: first.fontWeight === 'bold' || Number(first.fontWeight) >= 600,
      italic: first.fontStyle === 'italic',
      underline: first.underline,
      textAlign: first.textAlign,
      lineHeight: first.lineHeight,
      charSpacing: first.charSpacing,
    }
  }
  if (first instanceof FabricImage) {
    return { kind: 'image', ...common, crop: cropOf(first), look: lookOf(first) }
  }
  if (first instanceof Line) {
    return {
      kind: 'line',
      ...common,
      stroke: colorOf(first.stroke),
      strokeWidth: first.strokeWidth,
    }
  }
  return {
    kind: 'shape',
    ...common,
    fill: colorOf(first.fill),
    stroke: colorOf(first.stroke),
    strokeWidth: first.strokeWidth,
  }
}
