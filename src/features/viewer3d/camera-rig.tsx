import { OrbitControls } from '@react-three/drei'
import { invalidate, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, type ComponentRef, type RefObject } from 'react'
import { MOUSE, TOUCH, Vector3 } from 'three'
import { fitDistance } from './camera-fit'

export interface CameraRigApi {
  /** Zooms in on a point, or back out if already zoomed in. */
  toggleZoom: (point: Vector3) => void
  /** How far the reader has gone round the magazine, in radians (0 = in front of it). */
  azimuth: () => number
  /** Moves straight to the opposite side of the magazine. */
  goOpposite: () => void
}

/**
 * Zoom (wheel, pinch, double-click) and pan for everyone; free rotation only while
 * the magazine is closed, so an open magazine always faces the reader.
 */
export function CameraRig({
  singlePage,
  heightScale,
  widthScale,
  closed,
  zoomed,
  onZoomedChange,
  apiRef,
  embedded = false,
  rotatable = true,
}: {
  singlePage: boolean
  /** How much shorter the tilted magazine looks (see `fitDistance`). */
  heightScale: number
  widthScale: number
  closed: boolean
  zoomed: boolean
  onZoomedChange: (zoomed: boolean) => void
  apiRef: RefObject<CameraRigApi | null>
  /** Part of a scrolling page: no wheel or pinch zoom, no panning. */
  embedded?: boolean
  /** Whether the closed magazine can be dragged round. */
  rotatable?: boolean
}) {
  const camera = useThree((state) => state.camera)
  const aspect = useThree((state) => state.size.width / Math.max(1, state.size.height))
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const goal = useRef<{ position: Vector3; target: Vector3 } | null>(null)
  const distance = fitDistance(aspect, singlePage, heightScale, widthScale)

  const home = (target = new Vector3(), scale = 1) => ({
    position: target.clone().add(new Vector3(0, 0, distance * scale)),
    target,
  })

  // Back to the default view on resize, and whenever the magazine opens.
  useEffect(() => {
    goal.current = home()
    invalidate()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `home` only depends on distance
  }, [distance])
  useEffect(() => {
    if (!closed) {
      goal.current = home()
      invalidate()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run when opening only
  }, [closed])

  useEffect(() => {
    apiRef.current = {
      toggleZoom(point) {
        goal.current = zoomed ? home() : home(point.clone(), 0.42)
        invalidate()
      },
      azimuth: () => controls.current?.getAzimuthalAngle() ?? 0,
      goOpposite() {
        const control = controls.current
        if (!control) return
        goal.current = null
        for (const point of [camera.position, control.target]) {
          point.set(-point.x, point.y, -point.z)
        }
        control.update()
        invalidate()
      },
    }
  })

  useFrame((_, delta) => {
    const control = controls.current
    const next = goal.current
    if (!control || !next) return
    const step = Math.min(1, delta * 6)
    camera.position.lerp(next.position, step)
    control.target.lerp(next.target, step)
    control.update()
    if (
      camera.position.distanceTo(next.position) < 0.002 &&
      control.target.distanceTo(next.target) < 0.002
    ) {
      camera.position.copy(next.position)
      control.target.copy(next.target)
      control.update()
      goal.current = null
    }
    invalidate()
  })

  function onChange() {
    const control = controls.current
    if (!control) return
    const isZoomed = camera.position.distanceTo(control.target) < distance * 0.82
    if (isZoomed !== zoomed) onZoomedChange(isZoomed)
  }

  const rotate = rotatable && closed && !zoomed
  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.12}
      enableRotate={rotate}
      enablePan={!embedded}
      enableZoom={!embedded}
      screenSpacePanning
      minDistance={distance * 0.3}
      maxDistance={distance * 1.6}
      minPolarAngle={0.2}
      maxPolarAngle={Math.PI - 0.2}
      mouseButtons={{
        LEFT: zoomed ? MOUSE.PAN : MOUSE.ROTATE,
        MIDDLE: MOUSE.DOLLY,
        RIGHT: MOUSE.PAN,
      }}
      touches={{ ONE: zoomed ? TOUCH.PAN : TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN }}
      onStart={() => {
        goal.current = null
      }}
      onChange={onChange}
    />
  )
}
