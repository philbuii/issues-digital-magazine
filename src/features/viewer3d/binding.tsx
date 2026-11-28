import { useEffect, useMemo } from 'react'
import {
  CatmullRomCurve3,
  CylinderGeometry,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  TubeGeometry,
  Vector3,
} from 'three'
import { PAGE_H } from './book-geometry'
import { MAGAZINE_STYLE } from './magazine-style'

/** Staple wire: about 0.5 mm thick and 12 mm long on a 210 mm page (1 unit = 100 mm). */
const WIRE_RADIUS = 0.0034
const CROWN_LENGTH = 0.13
/** Distance of each staple from the middle of the spine, as a share of the page height. */
const STAPLE_POSITION = 0.27

function useSteel() {
  const material = useMemo(
    () =>
      new MeshPhysicalMaterial({
        color: MAGAZINE_STYLE.stapleColor,
        metalness: 1,
        roughness: 0.18,
        envMapIntensity: 1.6,
        clearcoat: 0.4,
        clearcoatRoughness: 0.1,
      }),
    [],
  )
  useEffect(() => () => material.dispose(), [material])
  return material
}

/** A wire along `points`, with rounded bends (the curve passes through every point). */
function wire(points: [number, number, number][], segments: number) {
  const curve = new CatmullRomCurve3(
    points.map(([x, y, z]) => new Vector3(x, y, z)),
    false,
    'centripetal',
  )
  return new TubeGeometry(curve, segments, WIRE_RADIUS, 10, false)
}

/**
 * Inside the middle spread: the two clinched legs of each staple, bent flat along the fold
 * towards each other. `z` is the height of the fold above the spine.
 */
export function CenterStaples({ z }: { z: number }) {
  const steel = useSteel()
  const geometry = useMemo(() => {
    const half = CROWN_LENGTH / 2
    const leg = CROWN_LENGTH * 0.36
    const r = WIRE_RADIUS
    // One leg: up out of the paper at the end of the crown, bent over, along the fold.
    return wire(
      [
        [0, -half, -r * 3],
        [0, -half + r * 0.3, 0],
        [0, -half + r * 2.2, r * 0.9],
        [0, -half + leg * 0.5, r],
        [0, -half + leg, r * 0.85],
      ],
      24,
    )
  }, [])
  useEffect(() => () => geometry.dispose(), [geometry])

  return (
    <group position={[0, 0, z]}>
      {[-1, 1].map((sign) => (
        <group key={sign} position={[0, sign * PAGE_H * STAPLE_POSITION, 0]}>
          <mesh geometry={geometry} material={steel} castShadow />
          <mesh geometry={geometry} material={steel} rotation={[0, 0, Math.PI]} castShadow />
        </group>
      ))}
    </group>
  )
}

/**
 * The back of a closed magazine: a rounded fold with the staple crowns when stapled, a
 * flat glued spine otherwise. `side` is where the pages lie: right when closed on the
 * front cover, left when closed on the back cover.
 */
export function Spine({
  binding,
  thickness,
  side,
  color,
}: {
  binding: 'saddle' | 'perfect'
  thickness: number
  side: 'left' | 'right'
  color: string
}) {
  const radius = thickness / 2
  const geometry = useMemo(
    () =>
      new CylinderGeometry(
        radius,
        radius,
        PAGE_H,
        binding === 'saddle' ? 24 : 2,
        1,
        true,
        Math.PI,
        Math.PI,
      ),
    [binding, radius],
  )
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
  const steel = useSteel()
  const crown = useMemo(() => {
    const half = CROWN_LENGTH / 2
    const r = WIRE_RADIUS
    // Rounded corners where the wire goes into the paper at both ends.
    return wire(
      [
        [r * 3, -half, 0],
        [0, -half + r * 0.4, 0],
        [-r * 0.2, -half + r * 2.5, 0],
        [-r * 0.2, half - r * 2.5, 0],
        [0, half - r * 0.4, 0],
        [r * 3, half, 0],
      ],
      32,
    )
  }, [])
  useEffect(() => () => crown.dispose(), [crown])

  return (
    <group position={[0, 0, radius]} scale={[side === 'right' ? 1 : -1, 1, 1]}>
      {/* A flat spine is a half cylinder squashed to a sliver. */}
      <mesh
        geometry={geometry}
        material={material}
        rotation={[0, 0, 0]}
        scale={[binding === 'saddle' ? 1 : 0.12, 1, 1]}
        castShadow
        receiveShadow
      />
      {binding === 'saddle' &&
        [-1, 1].map((sign) => (
          <mesh
            key={sign}
            geometry={crown}
            material={steel}
            position={[-radius - WIRE_RADIUS * 0.6, sign * PAGE_H * STAPLE_POSITION, 0]}
            castShadow
          />
        ))}
    </group>
  )
}
