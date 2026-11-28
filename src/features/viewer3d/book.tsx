import { invalidate, useFrame, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import {
  BufferAttribute,
  CylinderGeometry,
  ExtrudeGeometry,
  MeshStandardMaterial,
  PlaneGeometry,
  Shape,
  type Group,
  type Mesh,
  type Vector3,
} from 'three'
import {
  GUTTER_WIDTH,
  LEAF_THICKNESS,
  PAGE_H,
  PAGE_W,
  bindingFor,
  gutterDip,
  leafHeight,
} from './book-geometry'
import type { Leaf } from './book-layout'
import { shapeLeaf } from './curl'
import { MAGAZINE_STYLE, edgeColor } from './magazine-style'
import {
  createEdgeMaterial,
  createPageMaterial,
  createPageTexture,
  setPageImage,
  type PageFinish,
} from './materials'
import { PageRenderer } from './render-design'

export interface BookDetail {
  /** Page image height in pixels. */
  pixelHeight: number
  /** Grid of each leaf: columns across, rows down. */
  segments: number
  rows: number
  /** Leaves rendered around the open spread. */
  window: number
}

/** A page being pulled by the reader's finger or mouse. */
export interface PageDrag {
  index: number
  angle: number
}

/** Values the leaves and blocks share every frame (mutable, not React state). */
interface BookFrame {
  angles: Float32Array
  openness: number
  leftBlock: number
  rightBlock: number
}

const SETTLED = 0.002

export function Book({
  leaves,
  flipped,
  shiftX,
  detail,
  paperColor,
  dragRef,
  onDoubleClick,
}: {
  leaves: Leaf[]
  flipped: number
  /** Where the book should sit along x (to center the visible page or pages). */
  shiftX: number
  detail: BookDetail
  paperColor: string
  dragRef: RefObject<PageDrag | null>
  onDoubleClick: (point: Vector3) => void
}) {
  const count = leaves.length
  const group = useRef<Group>(null)
  const renderer = useMemo(() => new PageRenderer(detail.pixelHeight), [detail.pixelHeight])
  const [canvases, setCanvases] = useState<ReadonlyMap<string, HTMLCanvasElement>>(new Map())
  const frame = useRef<BookFrame>({
    angles: new Float32Array(0),
    openness: 0,
    leftBlock: 0,
    rightBlock: 0,
  })
  const reportAngle = (index: number, angle: number) => {
    const angles = frame.current.angles
    if (index < angles.length) angles[index] = angle
  }

  // Render only the pages near the open spread; forget the rest.
  useEffect(() => {
    let active = true
    const from = Math.max(0, flipped - 1 - detail.window)
    const to = Math.min(count - 1, flipped + detail.window)
    const keep = new Set<string>()
    // Keep the covers: the spine color comes from the front cover.
    const indices = new Set([0, count - 1])
    for (let i = from; i <= to; i++) indices.add(i)
    for (const i of indices) {
      const leaf = leaves[i]
      if (!leaf) continue
      for (const page of [leaf.front, leaf.back]) {
        const key = PageRenderer.pageKey(page)
        const promise = renderer.render(page)
        if (!key || !promise) continue
        keep.add(key)
        void promise.then((canvas) => {
          if (!active) return
          setCanvases((current) => {
            if (current.get(key) === canvas) return current
            const next = new Map([...current].filter(([k]) => keep.has(k)))
            next.set(key, canvas)
            return next
          })
        })
      }
    }
    renderer.prune(keep)
    return () => {
      active = false
    }
  }, [leaves, flipped, renderer, detail.window, count])

  useEffect(() => invalidate(), [flipped, shiftX, canvases])

  useFrame((_, delta) => {
    const state = frame.current
    let moving = false
    if (state.angles.length !== count) {
      state.angles = Float32Array.from({ length: count }, (_, i) => (i < flipped ? Math.PI : 0))
    }

    // Paper blocks follow the leaves that have landed, so a page in the air never sinks.
    let left = 0
    while (left < count && (state.angles[left] ?? 0) >= Math.PI - SETTLED) left++
    let right = 0
    while (right < count && (state.angles[count - 1 - right] ?? 0) <= SETTLED) right++
    state.leftBlock = Math.max(0, left - 0.5) * LEAF_THICKNESS
    state.rightBlock = Math.max(0, right - 0.5) * LEAF_THICKNESS

    const open = flipped > 0 && flipped < count ? 1 : 0
    const step = Math.min(1, delta * 5)
    if (Math.abs(open - state.openness) > 0.001) {
      state.openness += (open - state.openness) * step
      moving = true
    } else state.openness = open

    if (group.current) {
      const x = group.current.position.x
      if (Math.abs(shiftX - x) > 0.0005) {
        group.current.position.x = x + (shiftX - x) * step
        moving = true
      } else group.current.position.x = shiftX
    }
    if (moving) invalidate()
  })

  const binding = bindingFor(count)
  const coverKey = leaves[0] ? PageRenderer.pageKey(leaves[0].front) : null
  const coverCanvas = coverKey ? canvases.get(coverKey) : undefined
  const spineColor = useMemo(
    () => (coverCanvas ? edgeColor(coverCanvas, paperColor) : paperColor),
    [coverCanvas, paperColor],
  )
  const edgeMaterial = useMemo(() => createEdgeMaterial(paperColor), [paperColor])
  useEffect(() => () => edgeMaterial.dispose(), [edgeMaterial])

  function handleDoubleClick(event: ThreeEvent<MouseEvent>) {
    event.stopPropagation()
    onDoubleClick(event.point)
  }

  return (
    <group ref={group} position={[shiftX, 0, 0]} onDoubleClick={handleDoubleClick}>
      {leaves.map((leaf, index) => {
        const frontKey = PageRenderer.pageKey(leaf.front)
        const backKey = PageRenderer.pageKey(leaf.back)
        return (
          <LeafMesh
            key={index}
            index={index}
            count={count}
            turned={index < flipped}
            front={frontKey ? (canvases.get(frontKey) ?? null) : null}
            back={backKey ? (canvases.get(backKey) ?? null) : null}
            finish={index === 0 || index === count - 1 ? 'cover' : 'inner'}
            detail={detail}
            paperColor={paperColor}
            frame={frame}
            reportAngle={reportAngle}
            dragRef={dragRef}
          />
        )
      })}
      <StackBlock side="right" frame={frame} material={edgeMaterial} />
      <StackBlock side="left" frame={frame} material={edgeMaterial} />
      <Spine
        binding={binding}
        thickness={count * LEAF_THICKNESS}
        side={flipped >= count ? 'right' : 'left'}
        color={spineColor}
        frame={frame}
      />
      {binding === 'saddle' && flipped === Math.round(count / 2) && <CenterStaples />}
    </group>
  )
}

function useLeafGeometry(segments: number, rows: number) {
  const value = useMemo(() => {
    const geometry = new PlaneGeometry(PAGE_W, PAGE_H, segments, rows)
    geometry.translate(PAGE_W / 2, 0, 0)
    const position = geometry.getAttribute('position')
    const xs = new Float32Array(position.count)
    const ys = new Float32Array(position.count)
    for (let i = 0; i < position.count; i++) {
      xs[i] = position.getX(i)
      ys[i] = position.getY(i)
    }
    return { geometry, baseX: xs, baseY: ys }
  }, [segments, rows])
  useEffect(() => () => value.geometry.dispose(), [value.geometry])
  return value
}

function usePageTexture(canvas: HTMLCanvasElement | null, mirrored: boolean) {
  const texture = useMemo(
    () => (canvas ? createPageTexture(canvas, mirrored) : null),
    [canvas, mirrored],
  )
  useEffect(() => () => texture?.dispose(), [texture])
  return texture
}

function usePageMaterial(
  finish: PageFinish,
  side: 'front' | 'back',
  paperColor: string,
  texture: ReturnType<typeof usePageTexture>,
  outside: boolean,
) {
  // The outside of the covers has no fold, so no fold shadow.
  const material = useMemo(
    () => createPageMaterial(finish, side, paperColor, outside ? 0 : MAGAZINE_STYLE.gutterShadow),
    [finish, side, paperColor, outside],
  )
  useEffect(() => () => material.dispose(), [material])
  useEffect(() => {
    setPageImage(material, texture, paperColor)
    invalidate()
  }, [material, texture, paperColor])
  return material
}

/** Spring stiffness of a falling page: higher turns faster. */
const TURN_STIFFNESS = 55

function LeafMesh({
  index,
  count,
  turned,
  front,
  back,
  finish,
  detail,
  paperColor,
  frame,
  reportAngle,
  dragRef,
}: {
  index: number
  count: number
  turned: boolean
  front: HTMLCanvasElement | null
  back: HTMLCanvasElement | null
  finish: PageFinish
  detail: BookDetail
  paperColor: string
  frame: RefObject<BookFrame>
  reportAngle: (index: number, angle: number) => void
  dragRef: RefObject<PageDrag | null>
}) {
  const group = useRef<Group>(null)
  const angle = useRef(turned ? Math.PI : 0)
  const velocity = useRef(0)
  const { geometry, baseX, baseY } = useLeafGeometry(detail.segments, detail.rows)
  const frontMaterial = usePageMaterial(
    finish,
    'front',
    paperColor,
    usePageTexture(front, false),
    index === 0,
  )
  const backMaterial = usePageMaterial(
    finish,
    'back',
    paperColor,
    usePageTexture(back, true),
    index === count - 1,
  )
  const drawn = useRef<{ angle: number; openness: number; curl: number } | null>(null)

  useEffect(() => invalidate(), [turned])

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 1 / 30)
    const drag = dragRef.current
    let a = angle.current
    if (drag && drag.index === index) {
      const next = a + (drag.angle - a) * Math.min(1, delta * 22)
      velocity.current = (next - a) / Math.max(delta, 1e-3)
      a = next
    } else {
      const target = turned ? Math.PI : 0
      // Critically damped spring: the page swings over and settles without bouncing.
      const damping = 2 * Math.sqrt(TURN_STIFFNESS)
      velocity.current += (TURN_STIFFNESS * (target - a) - damping * velocity.current) * delta
      a += velocity.current * delta
      if (Math.abs(target - a) < 0.0005 && Math.abs(velocity.current) < 0.01) {
        a = target
        velocity.current = 0
      }
    }
    a = Math.min(Math.PI, Math.max(0, a))
    angle.current = a

    const shared = frame.current
    reportAngle(index, a)
    const baseCurl = finish === 'cover' ? MAGAZINE_STYLE.coverCurl : MAGAZINE_STYLE.pageCurl
    // A fast-moving page trails a little more.
    const curl = baseCurl * (1 + Math.min(0.5, Math.abs(velocity.current) * 0.06))
    const height = leafHeight(index, count, a / Math.PI)
    const last = drawn.current
    if (
      !last ||
      last.angle !== a ||
      Math.abs(last.openness - shared.openness) > 1e-4 ||
      Math.abs(last.curl - curl) > 1e-3
    ) {
      drawn.current = { angle: a, openness: shared.openness, curl }
      const position = geometry.getAttribute('position')
      if (position instanceof BufferAttribute && position.array instanceof Float32Array) {
        shapeLeaf(position.array, baseX, baseY, {
          width: PAGE_W,
          height: PAGE_H,
          angle: a,
          curl,
          tilt: MAGAZINE_STYLE.pageTilt,
          restHeight: height,
          openness: shared.openness,
        })
        position.needsUpdate = true
        geometry.computeVertexNormals()
        geometry.computeBoundingSphere()
      }
      invalidate()
    }
    if (group.current) group.current.position.z = height
  })

  return (
    <group ref={group}>
      <mesh geometry={geometry} material={frontMaterial} castShadow receiveShadow />
      <mesh geometry={geometry} material={backMaterial} receiveShadow />
    </group>
  )
}

/** Bottom of a paper block: between the outermost leaf (1 leaf up) and the next one. */
const BLOCK_FLOOR = 1.5 * LEAF_THICKNESS

/** Builds the paper block of one stack: a profile in x/z (dipping into the gutter) extruded along y. */
function blockGeometry(height: number, openness: number): ExtrudeGeometry {
  // The block starts above the outermost leaf, so that leaf (the back cover of a closed
  // magazine) stays visible from behind. Open, it reaches down to the binding as before.
  const bottom = BLOCK_FLOOR * (1 - openness)
  const shape = new Shape()
  shape.moveTo(0, bottom)
  const steps = 16
  for (let i = 0; i <= steps; i++) {
    const s = (i / steps) * GUTTER_WIDTH
    // Dip a little deeper than the leaf above, so the two never touch at the spine.
    shape.lineTo(s, height + gutterDip(s, height + LEAF_THICKNESS, openness))
  }
  shape.lineTo(PAGE_W - 0.002, height)
  shape.lineTo(PAGE_W - 0.002, bottom)
  shape.closePath()
  const geometry = new ExtrudeGeometry(shape, { depth: PAGE_H - 0.004, bevelEnabled: false })
  geometry.rotateX(Math.PI / 2)
  geometry.translate(0, PAGE_H / 2 - 0.002, 0)
  return geometry
}

function StackBlock({
  side,
  frame,
  material,
}: {
  side: 'left' | 'right'
  frame: RefObject<BookFrame>
  material: MeshStandardMaterial
}) {
  const mesh = useRef<Mesh>(null)
  const built = useRef<{ height: number; openness: number } | null>(null)

  useFrame(() => {
    const current = mesh.current
    if (!current) return
    const shared = frame.current
    const height = side === 'left' ? shared.leftBlock : shared.rightBlock
    const last = built.current
    if (last && last.height === height && Math.abs(last.openness - shared.openness) < 1e-3) return
    built.current = { height, openness: shared.openness }
    current.geometry.dispose()
    const show = height > BLOCK_FLOOR * (1 - shared.openness) + 1e-6
    current.visible = show
    if (show) current.geometry = blockGeometry(height, shared.openness)
    invalidate()
  })
  useEffect(() => {
    const current = mesh.current
    return () => current?.geometry.dispose()
  }, [])

  return (
    <mesh
      ref={mesh}
      material={material}
      scale={[side === 'left' ? -1 : 1, 1, 1]}
      visible={false}
      castShadow
      receiveShadow
    />
  )
}

/** The magazine's back: a rounded fold when stapled, a flat glued spine otherwise. Shown while closed. */
function Spine({
  binding,
  thickness,
  side,
  color,
  frame,
}: {
  binding: 'saddle' | 'perfect'
  thickness: number
  side: 'left' | 'right'
  color: string
  frame: RefObject<BookFrame>
}) {
  const group = useRef<Group>(null)
  const radius = thickness / 2
  const geometry = useMemo(() => {
    if (binding === 'saddle') {
      return new CylinderGeometry(radius, radius, PAGE_H, 20, 1, true, Math.PI, Math.PI)
    }
    return new CylinderGeometry(radius, radius, PAGE_H, 2, 1, true, Math.PI, Math.PI)
  }, [binding, radius])
  useEffect(() => () => geometry.dispose(), [geometry])
  const material = useMemo(
    () =>
      new MeshStandardMaterial({
        color,
        roughness: MAGAZINE_STYLE.coverRoughness,
        metalness: 0,
        envMapIntensity: MAGAZINE_STYLE.environment,
      }),
    [color],
  )
  useEffect(() => () => material.dispose(), [material])
  const steel = useStapleMaterial()

  useFrame(() => {
    if (!group.current) return
    const closed = 1 - frame.current.openness
    group.current.visible = closed > 0.02
    // Flatten into the gutter as the magazine opens.
    group.current.scale.set(side === 'left' ? closed : -closed, 1, 1)
  })

  return (
    <group ref={group} position={[0, 0, radius]}>
      {/* A flat spine is a half cylinder squashed to a sliver. */}
      <mesh
        geometry={geometry}
        material={material}
        scale={[binding === 'saddle' ? 1 : 0.12, 1, 1]}
        castShadow
        receiveShadow
      />
      {binding === 'saddle' &&
        [-1, 1].map((sign) => (
          <mesh
            key={sign}
            material={steel}
            position={[-radius - 0.0008, sign * PAGE_H * 0.27, 0]}
            castShadow
          >
            <boxGeometry args={[0.002, 0.13, Math.max(0.006, radius * 0.9)]} />
          </mesh>
        ))}
    </group>
  )
}

function useStapleMaterial() {
  const material = useMemo(
    () =>
      new MeshStandardMaterial({
        color: MAGAZINE_STYLE.stapleColor,
        roughness: 0.45,
        metalness: 0.6,
        envMapIntensity: 0.6,
      }),
    [],
  )
  useEffect(() => () => material.dispose(), [material])
  return material
}

/** The two staples visible in the middle of a stapled magazine. */
function CenterStaples() {
  const steel = useStapleMaterial()
  return (
    <group position={[0, 0, 0.003]}>
      {[-1, 1].map((sign) => (
        <mesh key={sign} material={steel} position={[0, sign * PAGE_H * 0.27, 0]} castShadow>
          <boxGeometry args={[0.016, 0.13, 0.003]} />
        </mesh>
      ))}
    </group>
  )
}
