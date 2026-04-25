import * as THREE from 'three'

/** World units are meters. The store front faces +Z toward the main road. */
export const STORE = { x0: -7, x1: 7, z0: -10, z1: 0, wallT: 0.22, ceil: 2.9, roof: 3.55 }
export const DOOR = { x0: 2.8, x1: 4.8, h: 2.35, cx: 3.8 }
export const EAVE = { y: 2.82, front: 1.2, side: 1.0 }
export const FASCIA = { y0: 2.95, y1: 3.95 }

export const ROAD = { z0: 9, z1: 16, sideX0: 10, sideX1: 16 }

export const CAR = { x: -3.1, z: 3.6, len: 3.4, wid: 1.48, h: 1.78 }
export const BIKE = { x: 6.0, z: 1.75 }

/**
 * Double-sided gondolas run front-to-back so every aisle opens toward the window,
 * as in a real Japanese convenience store: ~0.9 m deep, ~1.3 m aisles.
 * Local frame: x along the run, z across it (front face +z).
 */
export const GONDOLA = { len: 4.6, half: 0.45, cap: 0.3, cz: -4.95, rot: Math.PI / 2 }
export const GONDOLA_X = [-4.35, -2.15, 0.05, 2.25]
export function gondolaToWorld(cx: number, lx: number, lz: number): [number, number] {
  return [cx + lz, GONDOLA.cz - lx]
}

export const GROUND_MAP = { x0: -32, z0: -32, size: 66 }

export interface Box2 { x0: number; x1: number; z0: number; z1: number; tag?: string }

/** Static obstacles for first-person walking (XZ footprint). */
export const COLLIDERS: Box2[] = [
  // back / side walls
  { x0: -7.1, x1: 7.1, z0: -10.15, z1: -9.85 },
  { x0: -7.15, x1: -6.85, z0: -10.1, z1: 0.1 },
  { x0: 6.85, x1: 7.15, z0: -10.1, z1: 0.1 },
  // front glass, door gap between
  { x0: -7.1, x1: DOOR.x0, z0: -0.14, z1: 0.14 },
  { x0: DOOR.x1, x1: 7.1, z0: -0.14, z1: 0.14 },
  // interior fixtures
  ...GONDOLA_X.map((cx) => ({
    x0: cx - GONDOLA.half - 0.05,
    x1: cx + GONDOLA.half + 0.05,
    z0: GONDOLA.cz - GONDOLA.len / 2 - GONDOLA.cap - 0.03,
    z1: GONDOLA.cz + GONDOLA.len / 2 + GONDOLA.cap + 0.03,
  })),
  { x0: 3.25, x1: 4.2, z0: -9.85, z1: -9.05 },
  { x0: -6.9, x1: 3.3, z0: -9.9, z1: -9.0 },
  { x0: -6.9, x1: -6.0, z0: -8.9, z1: -2.2 },
  { x0: -6.6, x1: 2.4, z0: -0.85, z1: -0.25 },
  { x0: 4.65, x1: 6.95, z0: -7.4, z1: -2.2 },
  { x0: -6.9, x1: -6.05, z0: -2.1, z1: -0.9 },
  { x0: 5.25, x1: 6.55, z0: -1.3, z1: -0.4 },
  { x0: 2.36, x1: 2.8, z0: -0.8, z1: -0.2 },
  // outside props
  { x0: -6.95, x1: -5.05, z0: 0.2, z1: 1.05 },
  { x0: 1.5, x1: 2.6, z0: 0.2, z1: 0.75, tag: 'props' },
  { x0: 5.0, x1: 5.8, z0: 0.25, z1: 0.75, tag: 'props' },
  { x0: CAR.x - CAR.wid / 2 - 0.05, x1: CAR.x + CAR.wid / 2 + 0.05, z0: CAR.z - CAR.len / 2, z1: CAR.z + CAR.len / 2, tag: 'car' },
  { x0: BIKE.x - 0.95, x1: BIKE.x + 0.95, z0: BIKE.z - 0.25, z1: BIKE.z + 0.25, tag: 'bike' },
  { x0: 8.35, x1: 8.85, z0: 7.3, z1: 7.8 },
]

export const DOOR_COLLIDER: Box2 = { x0: DOOR.x0, x1: DOOR.x1, z0: -0.12, z1: 0.12 }
export const WORLD_BOUNDS = { x0: -26, x1: 30, z0: -24, z1: 16.8 }

/** Shared mutable runtime state (read/written in frame loops, never triggers React renders). */
export const runtime = {
  doorOpen: 0,
  rainLights: {
    pos: Array.from({ length: 8 }, () => new THREE.Vector3()),
    col: Array.from({ length: 8 }, () => new THREE.Vector3()),
  },
  ambient: new THREE.Vector3(0.02, 0.025, 0.035),
  fogDensity: 0.03,
  fogColor: new THREE.Color(),
  cameraTarget: new THREE.Vector3(),
}

/** Layers: 0 = everything reflected, 1 = reflective floors, 2 = rain/particles. */
export const LAYER_FLOOR = 1
export const LAYER_FX = 2
