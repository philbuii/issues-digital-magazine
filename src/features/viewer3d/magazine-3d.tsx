import { Canvas, useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import {
  BackSide,
  BufferAttribute,
  CanvasTexture,
  FrontSide,
  PlaneGeometry,
  SRGBColorSpace,
  type Group,
} from 'three'
import type { Leaf } from './book-layout'
import { curlPositions } from './curl'
import { PageRenderer } from './render-design'

/** Page size in scene units (A4 proportions). */
const PAGE_W = 2.1
const PAGE_H = 2.97
const LEAF_GAP = 0.004
const CURL = 1.1

const QUALITY = {
  preview: { pixelHeight: 700, segments: 24, dpr: 1 as const, window: 1 },
  full: { pixelHeight: 1400, segments: 48, dpr: [1, 2] as [number, number], window: 2 },
}

export type Magazine3DQuality = keyof typeof QUALITY

export interface Magazine3DProps {
  leaves: Leaf[]
  /** How many leaves are turned to the left (0 = closed, showing the cover). */
  flipped: number
  onFlip: (flipped: number) => void
  quality: Magazine3DQuality
}

/**
 * The 3D magazine (React Three Fiber). Used full-size by the reader and small, with
 * lower quality, as the editor's live preview. Click or swipe to turn pages.
 * Browser-only: import it lazily.
 */
export default function Magazine3D({ leaves, flipped, onFlip, quality }: Magazine3DProps) {
  const settings = QUALITY[quality]
  const start = useRef<{ x: number; y: number } | null>(null)

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    start.current = { x: event.clientX, y: event.clientY }
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    const from = start.current
    start.current = null
    if (!from) return
    const dx = event.clientX - from.x
    let direction: 1 | -1
    if (Math.abs(dx) > 30) {
      direction = dx < 0 ? 1 : -1
    } else {
      const rect = event.currentTarget.getBoundingClientRect()
      direction = event.clientX - rect.left > rect.width / 2 ? 1 : -1
    }
    const next = Math.min(leaves.length, Math.max(0, flipped + direction))
    if (next !== flipped) onFlip(next)
  }

  return (
    <div
      className="h-full w-full cursor-pointer touch-none select-none"
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
    >
      <Canvas flat camera={{ position: [0, 0, 8.6], fov: 32 }} dpr={settings.dpr}>
        <ambientLight intensity={1.6} />
        <directionalLight position={[1.5, 2.5, 6]} intensity={1.6} />
        {/* Tilted back a little, like a magazine held in front of you. */}
        <group rotation={[-0.32, 0, 0]}>
          <Book leaves={leaves} flipped={flipped} quality={quality} />
        </group>
      </Canvas>
    </div>
  )
}

function Book({
  leaves,
  flipped,
  quality,
}: {
  leaves: Leaf[]
  flipped: number
  quality: Magazine3DQuality
}) {
  const settings = QUALITY[quality]
  const group = useRef<Group>(null)
  const renderer = useMemo(() => new PageRenderer(settings.pixelHeight), [settings.pixelHeight])
  const [canvases, setCanvases] = useState<ReadonlyMap<string, HTMLCanvasElement>>(new Map())

  // Render only the pages near the open spread; forget the rest.
  useEffect(() => {
    let active = true
    const from = Math.max(0, flipped - 1 - settings.window)
    const to = Math.min(leaves.length - 1, flipped + settings.window)
    const keep = new Set<string>()
    for (let i = from; i <= to; i++) {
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
  }, [leaves, flipped, renderer, settings.window])

  // Center the closed book, open book centred on the spine.
  useFrame((_, delta) => {
    if (!group.current) return
    const target = flipped === 0 ? -PAGE_W / 2 : flipped >= leaves.length ? PAGE_W / 2 : 0
    group.current.position.x += (target - group.current.position.x) * Math.min(1, delta * 5)
  })

  return (
    <group ref={group} position={[-PAGE_W / 2, 0, 0]}>
      {leaves.map((leaf, index) => {
        const frontKey = PageRenderer.pageKey(leaf.front)
        const backKey = PageRenderer.pageKey(leaf.back)
        return (
          <LeafMesh
            key={index}
            index={index}
            count={leaves.length}
            turned={index < flipped}
            front={frontKey ? (canvases.get(frontKey) ?? null) : null}
            back={backKey ? (canvases.get(backKey) ?? null) : null}
            segments={settings.segments}
          />
        )
      })}
    </group>
  )
}

function useCanvasTexture(canvas: HTMLCanvasElement | null, mirrored: boolean) {
  const texture = useMemo(() => {
    if (!canvas) return null
    const t = new CanvasTexture(canvas)
    t.colorSpace = SRGBColorSpace
    t.anisotropy = 4
    if (mirrored) {
      // The back of a leaf is seen from behind, so flip it horizontally.
      t.repeat.set(-1, 1)
      t.offset.set(1, 0)
    }
    return t
  }, [canvas, mirrored])
  useEffect(() => () => texture?.dispose(), [texture])
  return texture
}

function LeafMesh({
  index,
  count,
  turned,
  front,
  back,
  segments,
}: {
  index: number
  count: number
  turned: boolean
  front: HTMLCanvasElement | null
  back: HTMLCanvasElement | null
  segments: number
}) {
  const group = useRef<Group>(null)
  const angle = useRef(turned ? Math.PI : 0)
  const frontTexture = useCanvasTexture(front, false)
  const backTexture = useCanvasTexture(back, true)

  const { geometry, baseX } = useMemo(() => {
    const g = new PlaneGeometry(PAGE_W, PAGE_H, segments, 1)
    g.translate(PAGE_W / 2, 0, 0)
    const position = g.getAttribute('position')
    const xs = new Float32Array(position.count)
    for (let i = 0; i < position.count; i++) xs[i] = position.getX(i)
    return { geometry: g, baseX: xs }
  }, [segments])
  useEffect(() => () => geometry.dispose(), [geometry])

  const lastAngle = useRef<number | null>(null)
  useFrame((_, delta) => {
    const target = turned ? Math.PI : 0
    angle.current += (target - angle.current) * Math.min(1, delta * 4.5)
    if (Math.abs(target - angle.current) < 0.0005) angle.current = target

    if (lastAngle.current !== angle.current) {
      lastAngle.current = angle.current
      const position = geometry.getAttribute('position')
      if (position instanceof BufferAttribute && position.array instanceof Float32Array) {
        curlPositions(position.array, baseX, PAGE_W, angle.current, CURL)
        position.needsUpdate = true
        geometry.computeVertexNormals()
      }
    }
    if (group.current) {
      // Stack order: unturned leaves with the lowest index on top on the right,
      // turned leaves with the highest index on top on the left.
      const t = angle.current / Math.PI
      const right = (count - index) * LEAF_GAP
      const left = (index + 1) * LEAF_GAP
      group.current.position.z = right + (left - right) * t
    }
  })

  return (
    <group ref={group}>
      <mesh geometry={geometry}>
        {/* Keyed so the shader is rebuilt when a texture arrives. */}
        <meshStandardMaterial
          key={frontTexture?.uuid ?? 'blank'}
          side={FrontSide}
          map={frontTexture}
          color="#ffffff"
          roughness={0.85}
          metalness={0}
        />
      </mesh>
      <mesh geometry={geometry}>
        <meshStandardMaterial
          key={backTexture?.uuid ?? 'blank'}
          side={BackSide}
          map={backTexture}
          color="#ffffff"
          roughness={0.85}
          metalness={0}
        />
      </mesh>
    </group>
  )
}
