import { useMemo } from 'react'
import * as THREE from 'three'

type V3 = [number, number, number]

interface BoxProps {
  /** min corner */
  a: V3
  /** max corner */
  b: V3
  m: THREE.Material | THREE.Material[]
  shadow?: boolean
}

/** Axis-aligned box given by two corners — keeps architectural code readable. */
export function Box({ a, b, m, shadow = true }: BoxProps) {
  return (
    <mesh
      position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]}
      material={m}
      castShadow={shadow}
      receiveShadow
    >
      <boxGeometry args={[Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2])]} />
    </mesh>
  )
}

/** Cylinder between two points. */
export function Rod({ from, to, r, m, seg = 10, shadow = true }: { from: V3; to: V3; r: number; m: THREE.Material; seg?: number; shadow?: boolean }) {
  const { pos, quat, len } = useMemo(() => {
    const A = new THREE.Vector3(...from)
    const B = new THREE.Vector3(...to)
    const d = B.clone().sub(A)
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())
    return { pos: A.add(B).multiplyScalar(0.5), quat: q, len: d.length() }
  }, [from, to])
  return (
    <mesh position={pos} quaternion={quat} material={m} castShadow={shadow}>
      <cylinderGeometry args={[r, r, len, seg]} />
    </mesh>
  )
}

/** Vertical plane facing +Z (or rotated), centred on given point. */
export function Panel({ p, w, h, m, ry = 0, order }: { p: V3; w: number; h: number; m: THREE.Material; ry?: number; order?: number }) {
  return (
    <mesh position={p} rotation-y={ry} material={m} renderOrder={order ?? 0}>
      <planeGeometry args={[w, h]} />
    </mesh>
  )
}

/** Three-layer window: faint tint, additive fresnel reflection, rain beads on the outside face. */
export function GlassPane({ p, w, h, ry = 0, tint, reflect, drops }: { p: V3; w: number; h: number; ry?: number; tint: THREE.Material; reflect: THREE.Material; drops?: THREE.Material }) {
  const n = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry))
  const at = (o: number): V3 => [p[0] + n.x * o, p[1], p[2] + n.z * o]
  return (
    <group>
      <Panel p={p} w={w} h={h} m={tint} ry={ry} order={2} />
      <Panel p={at(0.004)} w={w} h={h} m={reflect} ry={ry} order={3} />
      {drops && <Panel p={at(0.008)} w={w} h={h} m={drops} ry={ry} order={4} />}
    </group>
  )
}
