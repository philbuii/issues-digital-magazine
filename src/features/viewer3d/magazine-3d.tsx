import { Environment, Lightformer } from '@react-three/drei'
import { Canvas, invalidate, useFrame } from '@react-three/fiber'
import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from 'react'
import type { Group } from 'three'
import { useTheme } from '~/lib/theme'
import { CenterStaples, Spine } from './binding'
import { bindingFor, PAGE_W, SHEET_GAP } from './book-geometry'
import type { Leaf } from './book-layout'
import { isSeenFromBehind, isTurnover, oppositeCover, stepView, type BookView } from './book-view'
import { CAMERA_FOV, fitDistance } from './camera-fit'
import { CameraRig, type CameraRigApi } from './camera-rig'
import {
  edgeColor,
  MAGAZINE_STYLE,
  OPEN_DELAY_MS,
  readCssColor,
  SUN_DIRECTION,
} from './magazine-style'
import { DEFAULT_LOOK, type MagazineLook } from './look'
import { PaperMagazine, type PaperDetail } from './paper-magazine'
import { playPageTurn } from './paper-sound'

type Tier = 'preview' | 'low' | 'full'

const DETAIL: Record<Tier, PaperDetail & { dpr: number | [number, number] }> = {
  preview: { pixelHeight: 700, window: 1, dpr: 1, shadows: false },
  low: { pixelHeight: 1000, window: 1, dpr: 1, shadows: false },
  full: { pixelHeight: 1400, window: 2, dpr: [1, 2], shadows: true },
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
  /** `front`: upright, floating in space. `table`: lying on a table, seen from a low angle. */
  stage?: Magazine3DStage
  /** Paper, page-turn and light settings. */
  look?: MagazineLook
  /**
   * Shown inside a scrolling page (the landing page): the wheel and vertical swipes
   * scroll the page instead of zooming. Double-click still zooms.
   */
  embedded?: boolean
  /** While closed, turn slowly around the upright axis (with `singlePage`: sway). */
  spin?: boolean
  /**
   * The page around it decides which spread is open (the landing page, by scrolling).
   * Closed, it can't be dragged round to the other cover and only sways with `spin`;
   * double-click doesn't zoom.
   */
  guided?: boolean
}

export type Magazine3DStage = 'front' | 'table'

/** How far the magazine leans back, per stage (radians), and how much shorter that makes it look. */
const STAGES: Record<Magazine3DStage, { tilt: number; heightScale: number; widthScale: number }> = {
  front: { tilt: 0.3, heightScale: 1, widthScale: 1 },
  table: { tilt: 1.05, heightScale: 0.62, widthScale: 1.22 },
}

/** Phones and small laptops with few cores or little memory get the lighter scene. */
function isLowEndDevice(): boolean {
  if (typeof navigator === 'undefined') return false
  const memory: unknown = Reflect.get(navigator, 'deviceMemory')
  return (navigator.hardwareConcurrency || 8) <= 4 || (typeof memory === 'number' && memory <= 4)
}

/**
 * Lets vertical swipes scroll the page. OrbitControls sets `touch-action: none` inline
 * on its element, so this has to override it.
 */
const EMBEDDED_TOUCH = 'touch-pan-y [&_div]:touch-pan-y!'

const TAP_DELAY_MS = 230
const TAP_MOVE_PX = 8

interface Gesture {
  pointerId: number
  x: number
  y: number
  time: number
  /** `pending` until the pointer moves; a moved pointer is a drag for the magazine or camera. */
  mode: 'pending' | 'none'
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
  stage = 'front',
  look = DEFAULT_LOOK,
  embedded = false,
  spin = false,
  guided = false,
}: Magazine3DProps) {
  const [lowEnd, setLowEnd] = useState(isLowEndDevice)
  const tier: Tier = quality === 'preview' ? 'preview' : lowEnd ? 'low' : 'full'
  const detail = DETAIL[tier]
  const count = leaves.length
  // What the scene shows. It follows `view`, except when the closed magazine is turned
  // over: then the other cover only appears halfway, when the magazine is edge-on.
  const [shown, setShown] = useState(view)
  const [turnTo, setTurnTo] = useState<BookView | null>(null)
  useEffect(() => {
    if (turnTo || (shown.flipped === view.flipped && shown.side === view.side)) return
    // In an effect on purpose: after a turnover the scene has to show the other cover once
    // before it moves on, or the paper would leaf through every page in between.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isTurnover(shown, view, count)) setTurnTo(view)
    else setShown(view)
  }, [turnTo, shown, view, count])
  const closed = shown.flipped <= 0 || shown.flipped >= count
  const [zoomed, setZoomed] = useState(false)
  const [spineColor, setSpineColor] = useState<string | null>(null)
  const [paperColor] = useState(() =>
    readCssColor(MAGAZINE_STYLE.paperToken, MAGAZINE_STYLE.paperFallback),
  )
  // Read again when the theme changes: the table is darker in dark mode.
  const theme = useTheme()
  const tableColor = useMemo(
    () => readCssColor(MAGAZINE_STYLE.tableToken, MAGAZINE_STYLE.tableFallback),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the CSS token depends on the theme
    [theme],
  )

  const rigRef = useRef<CameraRigApi | null>(null)
  const spinRef = useRef<Group>(null)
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
    const from = lastFlipped.current
    const turned = Math.abs(view.flipped - from)
    lastFlipped.current = view.flipped
    if (!sound || turned === 0) return
    const { count: leafCount, singlePage: single } = latest.current
    const isClosed = (flipped: number) => flipped <= 0 || flipped >= leafCount
    // Only turned over, from one cover to the other: no page moves.
    if (isClosed(from) && isClosed(view.flipped)) return
    const cover = isClosed(from) || isClosed(view.flipped)
    // When it opens, the cover waits for the magazine to glide to the middle.
    const delay = !single && isClosed(from) && !isClosed(view.flipped) ? OPEN_DELAY_MS / 1000 : 0
    playPageTurn(cover ? 'cover' : 'page', 0.65 + turned * 0.15, delay)
  }, [view.flipped, sound])

  useEffect(
    () => () => {
      if (tapTimer.current) clearTimeout(tapTimer.current)
    },
    [],
  )

  /** The closed magazine is edge-on: from here on its other cover is the one in view. */
  function showOtherCover() {
    const other = oppositeCover(shown, count)
    if (!other) return
    setShown(other)
    onViewChange(other)
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    pointers.current.add(event.pointerId)
    if (pointers.current.size > 1) {
      // A second finger: pinch zoom, not a page turn.
      gesture.current = null
      return
    }
    gesture.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      time: event.timeStamp,
      mode: 'pending',
    }
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const g = gesture.current
    if (!g || g.pointerId !== event.pointerId || g.mode !== 'pending') return
    // Pages are dragged by the magazine itself; the camera handles the rest.
    if (Math.hypot(event.clientX - g.x, event.clientY - g.y) >= TAP_MOVE_PX) g.mode = 'none'
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId)
    const g = gesture.current
    if (!g || g.pointerId !== event.pointerId) return
    gesture.current = null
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
    }
  }

  function onPointerCancel(event: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId)
    gesture.current = null
  }

  function onDoubleClick() {
    if (tapTimer.current) clearTimeout(tapTimer.current)
    tapTimer.current = null
  }

  const binding = bindingFor(count)
  const middle = Math.round(count / 2)

  // Center what's visible: the closed magazine, the open spread, or one page of it.
  // One page at a time, every page (the back cover too) lies right of the spine.
  let shiftX = 0
  if (singlePage || shown.flipped <= 0) shiftX = -PAGE_W / 2
  else if (shown.flipped >= count) shiftX = PAGE_W / 2

  return (
    <div
      className={`h-full w-full select-none ${embedded ? EMBEDDED_TOUCH : 'touch-none'} ${closed && !guided ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onDoubleClick={onDoubleClick}
    >
      <Canvas
        flat
        shadows={detail.shadows ? 'basic' : false}
        frameloop="demand"
        dpr={detail.dpr}
        camera={{ position: [0, 0, fitDistance(1.6, singlePage)], fov: CAMERA_FOV }}
        gl={{ antialias: true, alpha: true }}
      >
        <Lights shadows={detail.shadows} preview={tier === 'preview'} look={look} />
        {tier === 'full' && <FrameBudget onSlow={() => setLowEnd(true)} />}
        <CameraRig
          // Guided, the closed magazine is framed on its own, so it isn't tiny on a phone.
          singlePage={singlePage || (guided && closed)}
          heightScale={STAGES[stage].heightScale * (spin && closed ? SPIN_ROOM : 1)}
          widthScale={STAGES[stage].widthScale}
          closed={closed}
          zoomed={zoomed}
          onZoomedChange={setZoomed}
          apiRef={rigRef}
          embedded={embedded}
          rotatable={!guided}
        />
        <FaceReader
          enabled={closed && turnTo === null}
          cover={shown.flipped <= 0 ? 'front' : 'back'}
          onOtherCover={showOtherCover}
          rigRef={rigRef}
          spinRef={spinRef}
        />
        {/* Tilted back a little, like a magazine held in front of you, or lying on a table. */}
        <Tilt angle={STAGES[stage].tilt} rigRef={rigRef}>
          {stage === 'table' && <Table color={tableColor} shadow={look.shadow} />}
          <Spin
            active={spin && closed}
            swing={singlePage || guided}
            paused={zoomed || turnTo !== null}
            pointers={pointers}
            cover={shown.flipped <= 0 ? 'front' : 'back'}
            onOtherCover={showOtherCover}
            groupRef={spinRef}
          >
            <Turnover
              to={turnTo === null ? null : turnTo.flipped <= 0 ? 'front' : 'back'}
              lift={stage === 'table'}
              onHalfway={() => {
                if (turnTo) setShown(turnTo)
                setTurnTo(null)
              }}
            >
              <ShiftX x={shiftX} closed={closed}>
                <PaperMagazine
                  leaves={leaves}
                  view={shown}
                  onViewChange={onViewChange}
                  singlePage={singlePage}
                  inputEnabled={!closed && !zoomed}
                  detail={detail}
                  paperColor={paperColor}
                  onDoubleClick={(point) => {
                    if (!guided) rigRef.current?.toggleZoom(point)
                  }}
                  onCoverRendered={(canvas) => setSpineColor(edgeColor(canvas, paperColor))}
                  look={look}
                />
                {closed && (
                  <Spine
                    binding={binding}
                    thickness={Math.max(0.004, count * SHEET_GAP * PAGE_W)}
                    side={singlePage || shown.flipped <= 0 ? 'right' : 'left'}
                    color={spineColor ?? paperColor}
                  />
                )}
                {binding === 'saddle' && shown.flipped === middle && (
                  <CenterStaples
                    z={
                      (Math.max(middle - 1, count - 1 - middle) + 0.5) * SHEET_GAP * PAGE_W + 0.004
                    }
                  />
                )}
              </ShiftX>
            </Turnover>
          </Spin>
        </Tilt>
      </Canvas>
    </div>
  )
}

/**
 * Daylight from a window: a warm sky light, and a sun from the upper left that casts the
 * page shadows. A few light panels (built in the scene, nothing is downloaded) give the
 * ink and the cover a soft sheen.
 */
function Lights({
  shadows,
  preview,
  look,
}: {
  shadows: boolean
  preview: boolean
  look: MagazineLook
}) {
  return (
    <>
      <hemisphereLight args={['#fffdf8', '#c2bba9', look.sky]} />
      {/* From behind, for the far side of a sheet while it turns. */}
      <directionalLight position={[1, 2, -6]} intensity={0.6} />
      <directionalLight
        position={SUN_DIRECTION}
        intensity={look.sun}
        color="#fffaf0"
        castShadow={shadows}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0007}
        shadow-normalBias={0.002}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
        shadow-camera-near={0.5}
        shadow-camera-far={20}
      />
      <Environment resolution={preview ? 64 : 256} frames={1}>
        <Lightformer form="rect" intensity={1.2} position={[-4, 3, 6]} scale={[8, 5, 1]} />
        <Lightformer form="rect" intensity={0.5} position={[6, -1, 4]} scale={[3, 8, 1]} />
        <Lightformer form="rect" intensity={0.8} position={[0, 3, -6]} scale={[10, 5, 1]} />
      </Environment>
    </>
  )
}

/** One slow turn of a spinning magazine, in seconds. */
const SPIN_SECONDS = 24
/** Extra height to leave free: a corner turned towards the camera looks bigger. */
const SPIN_ROOM = 1.15
/** How far a swinging magazine turns to each side (radians), and one full swing in seconds. */
const SWING_ANGLE = 0.6
const SWING_SECONDS = 12

/**
 * Turns its children slowly around the upright axis while `active`, and back to facing
 * the reader when not. Waits while a pointer holds the magazine or it is `paused`.
 * With `swing` it sways to and fro instead, always showing the front: one page at a time,
 * the paper engine leaves the backs blank. Stays still for people who prefer reduced motion.
 */
function Spin({
  active,
  swing,
  paused,
  pointers,
  cover,
  onOtherCover,
  groupRef,
  children,
}: {
  active: boolean
  swing: boolean
  paused: boolean
  /** The pointers currently pressed on the magazine. */
  pointers: RefObject<Set<number>>
  /** The cover in view. */
  cover: 'front' | 'back'
  /** Called when it is edge-on: the caller then shows the other cover. */
  onOtherCover: () => void
  groupRef: RefObject<Group | null>
  children: ReactNode
}) {
  const group = useRef<Group>(null)
  useImperativeHandle<Group | null, Group | null>(groupRef, () => group.current, [])
  // 0 to 1, so the turn starts gently.
  const speed = useRef(0)
  const swingPhase = useRef(0)
  const waiting = useRef(false)
  useLayoutEffect(() => {
    // The other cover is in place: carry on from the opposite edge, which looks the same.
    if (waiting.current && group.current) group.current.rotation.y -= Math.PI
    waiting.current = false
    invalidate()
  }, [cover])
  const [reducedMotion] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const turning = active && !reducedMotion
  useEffect(() => invalidate(), [turning])
  useFrame((_, delta) => {
    const current = group.current
    if (!current) return
    // A long frame (page images being drawn) must not make it jump.
    const step = Math.min(delta, 1 / 30)
    if (turning) {
      if (waiting.current) return
      const held = paused || pointers.current.size > 0
      speed.current = held ? 0 : Math.min(1, speed.current + step / 1.5)
      if (swing) {
        swingPhase.current += (speed.current * step * 2 * Math.PI) / SWING_SECONDS
        current.rotation.y = SWING_ANGLE * Math.sin(swingPhase.current)
        invalidate()
        return
      }
      const angle = current.rotation.y + (speed.current * step * 2 * Math.PI) / SPIN_SECONDS
      current.rotation.y = angle
      if (angle >= Math.PI / 2) {
        waiting.current = true
        onOtherCover()
        return
      }
      invalidate()
      return
    }
    waiting.current = false
    speed.current = 0
    swingPhase.current = 0
    if (current.rotation.y === 0) return
    const next = current.rotation.y * (1 - Math.min(1, step * 7))
    current.rotation.y = Math.abs(next) < 0.0005 ? 0 : next
    invalidate()
  })
  return <group ref={group}>{children}</group>
}

/**
 * Keeps the cover in view on the sunlit side. The light stands in front of the magazine, so
 * when the reader drags a closed magazine round to its back, the other cover is brought to
 * the front and the camera moves to the opposite side. That looks the same, except that
 * both covers get the same light and gloss.
 */
function FaceReader({
  enabled,
  cover,
  onOtherCover,
  rigRef,
  spinRef,
}: {
  enabled: boolean
  /** The cover on the sunlit side. */
  cover: 'front' | 'back'
  /** Called when the reader has gone round: the caller then shows the other cover. */
  onOtherCover: () => void
  rigRef: RefObject<CameraRigApi | null>
  spinRef: RefObject<Group | null>
}) {
  const waiting = useRef(false)
  useLayoutEffect(() => {
    // The other cover is in place: move the camera along with it.
    if (waiting.current) rigRef.current?.goOpposite()
    waiting.current = false
  }, [cover, rigRef])
  useFrame(() => {
    if (!enabled || waiting.current) return
    const spin = spinRef.current?.rotation.y ?? 0
    if (!isSeenFromBehind(spin, rigRef.current?.azimuth() ?? 0)) return
    waiting.current = true
    onOtherCover()
  })
  return null
}

/**
 * Leans its children away from the reader by `angle` (radians), smoothly. The lean follows
 * the reader round the magazine: upright seen from the side, and away from them again
 * seen from the other side.
 */
function Tilt({
  angle,
  rigRef,
  children,
}: {
  angle: number
  rigRef: RefObject<CameraRigApi | null>
  children: ReactNode
}) {
  const group = useRef<Group>(null)
  const lean = useRef(angle)
  useFrame((_, delta) => {
    const current = group.current
    if (!current) return
    if (Math.abs(angle - lean.current) < 0.0005) lean.current = angle
    else {
      lean.current += (angle - lean.current) * Math.min(1, delta * 4)
      invalidate()
    }
    current.rotation.x = -lean.current * Math.cos(rigRef.current?.azimuth() ?? 0)
  })
  useEffect(() => invalidate(), [angle])
  // Set once: afterwards only the frame loop turns it, so a new angle eases over.
  const [initialAngle] = useState(angle)
  return (
    <group ref={group} rotation-x={-initialAngle}>
      {children}
    </group>
  )
}

/** How long turning the closed magazine over takes, in seconds. */
const TURNOVER_SECONDS = 0.9

/**
 * Turns the closed magazine over to its other cover. `onHalfway` is called when it is
 * edge-on: the caller then shows the other cover and clears `to`, and the second half
 * of the turn brings that cover round to the reader.
 */
function Turnover({
  to,
  lift,
  onHalfway,
  children,
}: {
  to: 'front' | 'back' | null
  /** Raise the magazine while it turns, so it doesn't cut through the table. */
  lift: boolean
  onHalfway: () => void
  children: ReactNode
}) {
  const group = useRef<Group>(null)
  const turn = useRef({ progress: 1, direction: 1, waiting: false })
  useLayoutEffect(() => {
    if (to) turn.current = { progress: 0, direction: to === 'front' ? -1 : 1, waiting: false }
    else turn.current.waiting = false
    invalidate()
  }, [to])
  useFrame((_, delta) => {
    const current = group.current
    const state = turn.current
    if (!current || state.progress >= 1 || state.waiting) return
    const before = state.progress
    state.progress = Math.min(1, before + Math.min(delta, 1 / 30) / TURNOVER_SECONDS)
    if (before < 0.5 && state.progress >= 0.5) {
      // Hold edge-on until the other cover is in place.
      state.progress = 0.5
      state.waiting = true
      onHalfway()
    }
    const angle = easeInOut(state.progress) * Math.PI
    // From halfway on it is the other cover, coming from the opposite side.
    const facing = state.progress > 0.5 ? angle - Math.PI : angle
    current.rotation.y = state.progress >= 1 ? 0 : state.direction * facing
    current.position.z = lift ? (Math.sin(angle) * PAGE_W) / 2 : 0
    invalidate()
  })
  return <group ref={group}>{children}</group>
}

/** A plain table top under the magazine, with its shadow at `shadow` strength. */
function Table({ color, shadow }: { color: string; shadow: number }) {
  return (
    <>
      <mesh position={[0, 0, -0.031]}>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color={color} roughness={0.85} metalness={0} />
      </mesh>
      <mesh position={[0, 0, -0.03]} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <shadowMaterial opacity={shadow} />
      </mesh>
    </>
  )
}

/** Slides its children along x to `x`, smoothly. */
/** How long the magazine takes to slide sideways when it opens or closes. */
const SHIFT_SECONDS = 0.6

/** Starts slowly, speeds up, and settles gently. */
function easeInOut(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
}

function ShiftX({ x, closed, children }: { x: number; closed: boolean; children: ReactNode }) {
  const group = useRef<Group>(null)
  // The slide in progress: where it started, where it goes, and how far along it is.
  const slide = useRef({ from: x, to: x, progress: 1 })
  const wasClosed = useRef(closed)
  useLayoutEffect(() => {
    const current = group.current
    // Turned over from one cover to the other: already in the middle, so no slide.
    if (current && closed && wasClosed.current) current.position.x = x
    wasClosed.current = closed
    const from = current ? current.position.x : x
    slide.current = { from, to: x, progress: from === x ? 1 : 0 }
    invalidate()
  }, [x, closed])
  useFrame((_, delta) => {
    const current = group.current
    const state = slide.current
    if (!current || state.progress >= 1) return
    // A long frame (page images being drawn as the magazine opens) must not skip the slide.
    state.progress = Math.min(1, state.progress + Math.min(delta, 1 / 30) / SHIFT_SECONDS)
    current.position.x = state.from + (state.to - state.from) * easeInOut(state.progress)
    invalidate()
  })
  // The position is set once here and then only by the slide, so a new `x` glides over
  // instead of jumping.
  const [initialX] = useState(x)
  return (
    <group ref={group} position-x={initialX}>
      {children}
    </group>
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
