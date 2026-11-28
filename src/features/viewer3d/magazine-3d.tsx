import { Environment, Lightformer } from '@react-three/drei'
import { Canvas, invalidate, useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import type { Vector3 } from 'three'
import { Book, type BookDetail, type PageDrag } from './book'
import { PAGE_W } from './book-geometry'
import type { Leaf } from './book-layout'
import { stepView, type BookView } from './book-view'
import { CAMERA_FOV, fitDistance } from './camera-fit'
import { CameraRig, type CameraRigApi } from './camera-rig'
import { MAGAZINE_STYLE, readCssColor } from './magazine-style'
import { playPageTurn } from './paper-sound'

type Tier = 'preview' | 'low' | 'full'

const DETAIL: Record<Tier, BookDetail & { dpr: number | [number, number]; shadows: boolean }> = {
  preview: { pixelHeight: 700, segments: 24, rows: 4, window: 1, dpr: 1, shadows: false },
  low: { pixelHeight: 1000, segments: 32, rows: 6, window: 1, dpr: 1, shadows: false },
  full: { pixelHeight: 1400, segments: 48, rows: 10, window: 2, dpr: [1, 2], shadows: true },
}

export type Magazine3DQuality = 'preview' | 'full'

export interface Magazine3DProps {
  leaves: Leaf[]
  view: BookView
  onViewChange: (view: BookView) => void
  /** Show one page at a time (phones in portrait). */
  singlePage?: boolean
  quality: Magazine3DQuality
  /** Play a paper sound on page turns. */
  sound?: boolean
}

/** Phones and small laptops with few cores or little memory get the lighter scene. */
function isLowEndDevice(): boolean {
  if (typeof navigator === 'undefined') return false
  const memory: unknown = Reflect.get(navigator, 'deviceMemory')
  return (navigator.hardwareConcurrency || 8) <= 4 || (typeof memory === 'number' && memory <= 4)
}

const TAP_DELAY_MS = 230
const TAP_MOVE_PX = 8

interface Gesture {
  pointerId: number
  x: number
  y: number
  time: number
  mode: 'pending' | 'page' | 'swipe' | 'none'
  direction: 1 | -1
  index: number
  progress: number
  lastX: number
  lastTime: number
  velocity: number
}

/**
 * The 3D magazine (React Three Fiber). Used full-size by the reader and small, with
 * lower quality, as the editor's live preview. Pull a page with the mouse or a finger
 * to turn it, or click/tap the left or right half. Wheel, pinch or double-click zooms;
 * a closed magazine can be turned around by dragging. Browser-only: import it lazily.
 */
export default function Magazine3D({
  leaves,
  view,
  onViewChange,
  singlePage = false,
  quality,
  sound = false,
}: Magazine3DProps) {
  const [lowEnd, setLowEnd] = useState(isLowEndDevice)
  const tier: Tier = quality === 'preview' ? 'preview' : lowEnd ? 'low' : 'full'
  const detail = DETAIL[tier]
  const count = leaves.length
  const closed = view.flipped <= 0 || view.flipped >= count
  const [zoomed, setZoomed] = useState(false)
  const [paperColor] = useState(() =>
    readCssColor(MAGAZINE_STYLE.paperToken, MAGAZINE_STYLE.paperFallback),
  )

  const dragRef = useRef<PageDrag | null>(null)
  const rigRef = useRef<CameraRigApi | null>(null)
  const gesture = useRef<Gesture | null>(null)
  const pointers = useRef(new Set<number>())
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const latest = useRef({ view, singlePage, count, onViewChange })
  useLayoutEffect(() => {
    latest.current = { view, singlePage, count, onViewChange }
  })

  // Paper sound whenever pages turn, however they were turned.
  const lastFlipped = useRef(view.flipped)
  useEffect(() => {
    const turned = Math.abs(view.flipped - lastFlipped.current)
    lastFlipped.current = view.flipped
    if (sound && turned > 0) playPageTurn(Math.min(1, 0.65 + turned * 0.15))
  }, [view.flipped, sound])

  useEffect(
    () => () => {
      if (tapTimer.current) clearTimeout(tapTimer.current)
    },
    [],
  )

  function endPageDrag() {
    if (dragRef.current) {
      dragRef.current = null
      invalidate()
    }
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    pointers.current.add(event.pointerId)
    if (pointers.current.size > 1) {
      // A second finger: pinch zoom, not a page turn.
      gesture.current = null
      endPageDrag()
      return
    }
    gesture.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      time: event.timeStamp,
      mode: 'pending',
      direction: 1,
      index: -1,
      progress: 0,
      lastX: event.clientX,
      lastTime: event.timeStamp,
      velocity: 0,
    }
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const g = gesture.current
    if (!g || g.pointerId !== event.pointerId) return
    const dx = event.clientX - g.x
    const dy = event.clientY - g.y
    const dt = Math.max(1, event.timeStamp - g.lastTime)
    g.velocity = g.velocity * 0.6 + ((event.clientX - g.lastX) / dt) * 0.4
    g.lastX = event.clientX
    g.lastTime = event.timeStamp

    if (g.mode === 'pending') {
      if (Math.hypot(dx, dy) < TAP_MOVE_PX) return
      if (closed || zoomed || Math.abs(dx) < Math.abs(dy) * 1.2) {
        g.mode = 'none' // The camera controls handle it (rotate, pan).
        return
      }
      g.direction = dx < 0 ? 1 : -1
      const pageStep = singlePage && (g.direction === 1) === (view.side === 'left')
      if (pageStep) {
        g.mode = 'swipe'
      } else {
        g.mode = 'page'
        g.index = g.direction === 1 ? view.flipped : view.flipped - 1
      }
    }

    if (g.mode === 'page') {
      const span = event.currentTarget.clientWidth * (singlePage ? 0.75 : 0.42)
      g.progress = Math.min(1, Math.max(0, (-dx * g.direction) / span))
      const angle = g.direction === 1 ? g.progress * Math.PI : (1 - g.progress) * Math.PI
      dragRef.current = { index: g.index, angle }
      invalidate()
    }
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId)
    const g = gesture.current
    if (!g || g.pointerId !== event.pointerId) return
    gesture.current = null
    const dx = event.clientX - g.x

    if (g.mode === 'pending' && event.timeStamp - g.time < 600) {
      const rect = event.currentTarget.getBoundingClientRect()
      const direction = event.clientX - rect.left > rect.width / 2 ? 1 : -1
      // Wait briefly: a second click means zoom, not two page turns.
      if (tapTimer.current) clearTimeout(tapTimer.current)
      tapTimer.current = setTimeout(() => {
        tapTimer.current = null
        const { view: v, singlePage: single, count: n, onViewChange: change } = latest.current
        const next = stepView(v, direction, single, n)
        if (next.flipped !== v.flipped || next.side !== v.side) change(next)
      }, TAP_DELAY_MS)
    } else if (g.mode === 'swipe') {
      if (Math.abs(dx) > 40) onViewChange(stepView(view, g.direction, singlePage, count))
    } else if (g.mode === 'page') {
      const flick = g.velocity * -g.direction > 0.5 && g.progress > 0.06
      if (g.progress > 0.4 || flick) {
        onViewChange(
          g.direction === 1
            ? { flipped: view.flipped + 1, side: 'left' }
            : { flipped: view.flipped - 1, side: 'right' },
        )
      }
    }
    endPageDrag()
  }

  function onPointerCancel(event: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId)
    gesture.current = null
    endPageDrag()
  }

  function onDoubleClick() {
    if (tapTimer.current) clearTimeout(tapTimer.current)
    tapTimer.current = null
  }

  // Center what's visible: the closed magazine, the open spread, or one page of it.
  let shiftX = 0
  if (view.flipped <= 0) shiftX = -PAGE_W / 2
  else if (view.flipped >= count) shiftX = PAGE_W / 2
  else if (singlePage) shiftX = view.side === 'right' ? -PAGE_W / 2 : PAGE_W / 2

  return (
    <div
      className={`h-full w-full touch-none select-none ${closed ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onDoubleClick={onDoubleClick}
    >
      <Canvas
        flat
        shadows={detail.shadows ? 'soft' : false}
        frameloop="demand"
        dpr={detail.dpr}
        camera={{ position: [0, 0, fitDistance(1.6, singlePage)], fov: CAMERA_FOV }}
        gl={{ antialias: true, alpha: true }}
      >
        <Lights shadows={detail.shadows} preview={tier === 'preview'} />
        {tier === 'full' && <FrameBudget onSlow={() => setLowEnd(true)} />}
        <CameraRig
          singlePage={singlePage}
          closed={closed}
          zoomed={zoomed}
          onZoomedChange={setZoomed}
          apiRef={rigRef}
        />
        {/* Tilted back a little, like a magazine held in front of you. */}
        <group rotation={[-0.3, 0, 0]}>
          <Book
            leaves={leaves}
            flipped={view.flipped}
            shiftX={shiftX}
            detail={detail}
            paperColor={paperColor}
            dragRef={dragRef}
            onDoubleClick={(point: Vector3) => rigRef.current?.toggleZoom(point)}
          />
        </group>
      </Canvas>
    </div>
  )
}

/**
 * A soft studio: one key light that casts the page shadows, plus an environment made
 * of a few light panels (built in the scene, nothing is downloaded) for the cover's gloss.
 */
function Lights({ shadows, preview }: { shadows: boolean; preview: boolean }) {
  return (
    <>
      <ambientLight intensity={0.18} />
      {/* Soft fill from the left, so a page in mid-turn isn't in deep shadow. */}
      <directionalLight position={[-5, 1, 4]} intensity={0.3} />
      {/* And from behind, for the back of a closed magazine turned around. */}
      <directionalLight position={[1, 2, -6]} intensity={0.7} />
      <directionalLight
        position={[2.2, 3.2, 7]}
        intensity={MAGAZINE_STYLE.keyLight}
        castShadow={shadows}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={6}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
        shadow-camera-near={1}
        shadow-camera-far={20}
      />
      <Environment resolution={preview ? 64 : 256} frames={1}>
        <Lightformer form="rect" intensity={2.2} position={[0, 4, 6]} scale={[12, 5, 1]} />
        <Lightformer form="rect" intensity={1.2} position={[-6, 0, 3]} scale={[3, 8, 1]} />
        <Lightformer form="rect" intensity={0.8} position={[6, -1, 4]} scale={[3, 8, 1]} />
        <Lightformer form="rect" intensity={0.5} position={[0, -6, 2]} scale={[12, 3, 1]} />
        <Lightformer form="rect" intensity={1.4} position={[0, 3, -6]} scale={[10, 5, 1]} />
      </Environment>
    </>
  )
}

/** Switches to the lighter scene if page turns run well below 30 frames per second. */
function FrameBudget({ onSlow }: { onSlow: () => void }) {
  const samples = useRef<number[]>([])
  const done = useRef(false)
  useFrame((_, delta) => {
    // Frames are only drawn while something moves; ignore the gaps in between.
    if (done.current || delta > 0.12) return
    samples.current.push(delta)
    if (samples.current.length < 90) return
    const sorted = [...samples.current].sort((a, b) => a - b)
    const median = sorted[Math.floor(sorted.length / 2)] ?? 0
    samples.current = []
    if (median > 1 / 28) {
      done.current = true
      onSlow()
    }
  })
  return null
}
