import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { Box, GlassPane, Rod } from './parts'
import { glassReflect, glassTint, glow, interior } from './materials'
import { productAtlas, rng, screenTexture, shelfStripTexture, textPanel } from './textures'
import { GONDOLA, GONDOLA_X, gondolaToWorld, STORE } from './layout'
import { detailItems, InteriorDetails } from './InteriorDetails'

type Kind = 'box' | 'bottle' | 'can' | 'cup' | 'onigiri' | 'bento' | 'mag' | 'pack'
export interface Item { k: Kind; p: [number, number, number]; s: [number, number, number]; ry: number; tile: number; tilt?: number }

const TILES = {
  snack: [0, 32] as const,
  drink: [32, 44] as const,
  cup: [44, 50] as const,
  onigiri: [50, 54] as const,
  bento: [54, 60] as const,
  mag: [60, 64] as const,
}

function bottleGeometry() {
  const pts = [
    [0.0, 0], [0.44, 0], [0.5, 0.04], [0.5, 0.58], [0.46, 0.66], [0.3, 0.8], [0.2, 0.88], [0.18, 1.0], [0.0, 1.0],
  ].map(([r, y]) => new THREE.Vector2(r, y))
  const g = new THREE.LatheGeometry(pts, 14)
  return g
}

function geometryFor(k: Kind) {
  switch (k) {
    case 'bottle': return bottleGeometry()
    case 'can': return new THREE.CylinderGeometry(0.5, 0.5, 1, 14).translate(0, 0.5, 0)
    case 'cup': return new THREE.CylinderGeometry(0.5, 0.36, 1, 18).translate(0, 0.5, 0)
    case 'onigiri': return new THREE.CylinderGeometry(0.5, 0.5, 1, 3).rotateX(-Math.PI / 2).translate(0, 0.42, 0)
    case 'pack': {
      // pillow-shaped snack bag: flat seams at the edges, puffed in the middle
      const g = new THREE.BoxGeometry(1, 1, 1, 6, 8, 1)
      const pos = g.attributes.position
      for (let i = 0; i < pos.count; i++) {
        const bx = 1 - (2 * pos.getX(i)) ** 2
        const by = 1 - (2 * pos.getY(i)) ** 2
        pos.setZ(i, pos.getZ(i) * (0.15 + 0.85 * Math.sqrt(Math.max(0, bx * by))))
      }
      g.computeVertexNormals()
      return g.translate(0, 0.5, 0)
    }
    default: return new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
  }
}

/** All products share one atlas; per-instance tile index selects the package design. */
function atlasMaterial() {
  const m = interior('atlas', { map: productAtlas(), roughness: 0.5 }, 0.42)
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aTile;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        vec2 tileOff = vec2(mod(aTile, 8.0), 7.0 - floor(aTile / 8.0));
        vMapUv = (fract(vMapUv * 0.999) + tileOff) / 8.0;
        #ifdef USE_EMISSIVEMAP
          vEmissiveMapUv = vMapUv;
        #endif`)
  }
  m.customProgramCacheKey = () => 'atlas'
  return m
}

function Products({ items }: { items: Item[] }) {
  const meshes = useMemo(() => {
    const mat = atlasMaterial()
    const capMat = interior('caps', { color: '#ffffff', roughness: 0.4 }, 0.3)
    const groups = new Map<Kind, Item[]>()
    for (const it of items) {
      const arr = groups.get(it.k) ?? []
      arr.push(it)
      groups.set(it.k, arr)
    }
    const out: THREE.Object3D[] = []
    const o = new THREE.Object3D()
    const caps: Item[] = []
    for (const [k, arr] of groups) {
      const geo = geometryFor(k)
      const tiles = new Float32Array(arr.length)
      const mesh = new THREE.InstancedMesh(geo, mat, arr.length)
      arr.forEach((it, i) => {
        o.position.set(...it.p)
        o.rotation.set(it.tilt ?? 0, it.ry, 0, 'YXZ')
        o.scale.set(...it.s)
        o.updateMatrix()
        mesh.setMatrixAt(i, o.matrix)
        tiles[i] = it.tile
        if (k === 'bottle' || k === 'cup') caps.push(it)
      })
      geo.setAttribute('aTile', new THREE.InstancedBufferAttribute(tiles, 1))
      mesh.instanceMatrix.needsUpdate = true
      mesh.castShadow = false
      mesh.receiveShadow = true
      mesh.frustumCulled = false
      out.push(mesh)
    }
    // caps on bottles, lids on cups
    const capGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 10).translate(0, 0.5, 0)
    const capMesh = new THREE.InstancedMesh(capGeo, capMat, caps.length)
    const r = rng(77)
    const colors = ['#ffffff', '#e63b2e', '#1e88e5', '#3cb44b', '#f5a623', '#20262e']
    const col = new THREE.Color()
    caps.forEach((it, i) => {
      const isCup = it.k === 'cup'
      o.position.set(it.p[0], it.p[1] + it.s[1] * (isCup ? 1 : 1), it.p[2])
      o.rotation.set(it.tilt ?? 0, it.ry, 0, 'YXZ')
      o.scale.set(it.s[0] * (isCup ? 1.0 : 0.36), isCup ? 0.006 : it.s[1] * 0.06, it.s[2] * (isCup ? 1.0 : 0.36))
      o.updateMatrix()
      capMesh.setMatrixAt(i, o.matrix)
      capMesh.setColorAt(i, col.set(isCup ? '#f3f0ea' : colors[Math.floor(r() * colors.length)]))
    })
    capMesh.frustumCulled = false
    out.push(capMesh)
    return out
  }, [items])
  useEffect(() => () => meshes.forEach((m) => (m as THREE.InstancedMesh).geometry.dispose()), [meshes])
  return (
    <group>
      {meshes.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
    </group>
  )
}

const rand = rng(2024)
const pickTile = (range: readonly [number, number]) => range[0] + Math.floor(rand() * (range[1] - range[0]))

/** Fill a shelf run along X with facings of one product kind. dir = +1 faces +Z, -1 faces -Z. */
function fillRunX(out: Item[], x0: number, x1: number, y: number, zFront: number, dir: 1 | -1, depth: number, k: Kind, size: [number, number, number], tiles: readonly [number, number]) {
  let x = x0 + 0.03
  let tile = pickTile(tiles)
  let run = 0
  while (x + size[0] < x1) {
    if (run <= 0) { tile = pickTile(tiles); run = 2 + Math.floor(rand() * 5) }
    const jitter = 0.92 + rand() * 0.12
    const rows = Math.max(1, Math.floor(depth / (size[2] + 0.01)))
    for (let r = 0; r < rows; r++) {
      if (r > 0 && rand() < 0.15) continue
      out.push({ k, p: [x + size[0] / 2, y, zFront - dir * (size[2] / 2 + 0.02 + r * (size[2] + 0.01))], s: [size[0] * 0.94, size[1] * jitter, size[2]], ry: dir === 1 ? 0 : Math.PI, tile })
    }
    x += size[0] + 0.012
    run--
    if (rand() < 0.03) x += size[0]
  }
}

function fillRunZ(out: Item[], z0: number, z1: number, y: number, xFront: number, depth: number, k: Kind, size: [number, number, number], tiles: readonly [number, number], tilt = 0) {
  let z = z0 + 0.03
  let tile = pickTile(tiles)
  let run = 0
  while (z + size[0] < z1) {
    if (run <= 0) { tile = pickTile(tiles); run = 2 + Math.floor(rand() * 4) }
    const rows = Math.max(1, Math.floor(depth / (size[2] + 0.01)))
    for (let r = 0; r < rows; r++) {
      out.push({ k, p: [xFront - (size[2] / 2 + 0.02 + r * (size[2] + 0.01)), y + r * 0.012, z + size[0] / 2], s: [size[0] * 0.94, size[1], size[2]], ry: Math.PI / 2, tile, tilt })
    }
    z += size[0] + 0.015
    run--
  }
}

/** Merchandise per gondola side (bottom shelf first), in GONDOLA_X order; front = local +z = world +x. */
const GONDOLA_SIDES: { front: Kind[]; back: Kind[] }[] = [
  { front: ['pack', 'pack', 'box', 'pack'], back: ['box', 'box', 'pack', 'box'] },
  { front: ['cup', 'cup', 'cup', 'box'], back: ['box', 'pack', 'pack', 'box'] },
  { front: ['bottle', 'bottle', 'box', 'bottle'], back: ['cup', 'box', 'cup', 'cup'] },
  { front: ['box', 'pack', 'box', 'box'], back: ['pack', 'box', 'pack', 'box'] },
]
const SHELF_Y = [0.13, 0.47, 0.81, 1.15]
const SIZES: Record<Kind, [number, number, number]> = {
  box: [0.16, 0.22, 0.07],
  pack: [0.2, 0.26, 0.09],
  cup: [0.105, 0.11, 0.105],
  bottle: [0.075, 0.23, 0.075],
  can: [0.066, 0.122, 0.066],
  onigiri: [0.105, 0.1, 0.04],
  bento: [0.21, 0.055, 0.16],
  mag: [0.21, 0.29, 0.012],
}
const TILE_FOR: Record<Kind, readonly [number, number]> = {
  box: TILES.snack, pack: TILES.snack, cup: TILES.cup, bottle: TILES.drink, can: TILES.drink, onigiri: TILES.onigiri, bento: TILES.bento, mag: TILES.mag,
}

function useLayout() {
  return useMemo(() => {
    const items: Item[] = []
    GONDOLA_X.forEach((cx, gi) => {
      const g = GONDOLA_SIDES[gi]
      const local: Item[] = []
      const face = GONDOLA.half - 0.03
      SHELF_Y.forEach((y, i) => {
        fillRunX(local, -GONDOLA.len / 2, GONDOLA.len / 2, y + 0.02, face, 1, 0.33, g.front[i], SIZES[g.front[i]], TILE_FOR[g.front[i]])
        fillRunX(local, -GONDOLA.len / 2, GONDOLA.len / 2, y + 0.02, -face, -1, 0.33, g.back[i], SIZES[g.back[i]], TILE_FOR[g.back[i]])
      })
      for (const it of local) {
        const [wx, wz] = gondolaToWorld(cx, it.p[0], it.p[2])
        items.push({ ...it, p: [wx, it.p[1], wz], ry: it.ry + GONDOLA.rot })
      }
    })
    // walk-in drink cooler on the back wall: 5 shelves of bottles / cans
    const fy = [0.12, 0.5, 0.88, 1.26, 1.64]
    fy.forEach((y, i) => {
      const k: Kind = i === 0 ? 'bottle' : i === 4 ? 'can' : i % 2 ? 'bottle' : 'can'
      const sz = k === 'bottle' && i === 0 ? [0.1, 0.3, 0.1] as [number, number, number] : SIZES[k]
      fillRunX(items, -6.75, 3.15, y + 0.02, -9.12, 1, 0.6, k, sz, TILES.drink)
    })
    // open chilled case on the left wall: onigiri, sandwiches, bento
    const cy = [0.55, 0.9, 1.22, 1.52]
    cy.forEach((y, i) => {
      const xFront = -6.12 - i * 0.1
      const k: Kind = i === 0 ? 'bento' : i === 3 ? 'box' : 'onigiri'
      const sz = k === 'box' ? [0.13, 0.13, 0.06] as [number, number, number] : SIZES[k]
      fillRunZ(items, -8.85, -2.3, y + 0.02, xFront, 0.55 - i * 0.08, k, sz, k === 'box' ? TILES.snack : TILE_FOR[k], k === 'onigiri' ? 0.35 : 0)
    })
    // magazine rack by the window, covers face into the store and lean back against the rack (+z)
    for (let x = -6.4; x < 2.25; x += 0.23) {
      for (const [y, z, t] of [[0.5, -0.5, -0.25], [0.79, -0.4, -0.25]] as const) {
        items.push({ k: 'mag', p: [x + 0.11, y, z], s: [0.21, 0.29, 0.012], ry: Math.PI, tile: rand() < 0.6 ? pickTile(TILES.mag) : pickTile(TILES.snack), tilt: t })
      }
    }
    // cigarette wall behind the counter
    for (let row = 0; row < 7; row++)
      for (let z = -7.2; z < -2.45; z += 0.062)
        items.push({ k: 'box', p: [6.6, 1.0 + row * 0.15, z + 0.03], s: [0.055, 0.085, 0.022], ry: -Math.PI / 2, tile: pickTile(TILES.snack) })
    items.push(...detailItems((a, b) => pickTile([a, b])))
    return items
  }, [])
}

function useMats() {
  return useMemo(() => {
    const strip = shelfStripTexture()
    strip.repeat.set(6, 1)
    return {
      shelf: interior('shelfWhite', { color: '#e8eaec', roughness: 0.5, metalness: 0.2 }, 0.2),
      shelfBack: interior('shelfBack', { color: '#d5d9dd', roughness: 0.7 }, 0.18),
      strip: interior('strip', { map: strip, roughness: 0.5 }, 0.5),
      dark: interior('darkGrey', { color: '#3a3f45', roughness: 0.5 }, 0.08),
      counterTop: interior('counterTop', { color: '#e4ded3', roughness: 0.35 }, 0.2),
      counterFront: interior('counterFront', { color: '#f2f4f6', roughness: 0.5 }, 0.22),
      blue: interior('ilBlue', { color: '#0b5fb4', roughness: 0.5 }, 0.3),
      tube: glow('tube', 'interior', '#f3f8ff', 7),
      coolerLight: glow('coolerLight', 'interior', '#f6fbff', 5),
      warmLight: glow('warmLight', 'interior', '#ffcf7a', 3),
      pos: glow('posScreen', 'interior', '#ffffff', 1.4, screenTexture('pos')),
      signage: glow('signage', 'interior', '#ffffff', 1.8, screenTexture('signage')),
      kiosk: glow('kiosk', 'interior', '#ffffff', 1.3, screenTexture('kiosk')),
      tint: glassTint(0.05),
      reflect: glassReflect(),
      coffee: interior('coffee', { color: '#202327', roughness: 0.3, metalness: 0.4 }, 0.05),
      steel: interior('steel', { color: '#b8bec4', roughness: 0.25, metalness: 0.9 }, 0.08),
      label: (t: string, bg: string, fg: string) => interior('lbl' + t, { map: textPanel([t], 512, 128, bg, fg, 70), roughness: 0.6 }, 0.6),
    }
  }, [])
}

type M = ReturnType<typeof useMats>

function GondolaShelf({ cx, m }: { cx: number; m: M }) {
  const H = 1.45
  const x0 = -GONDOLA.len / 2
  const x1 = GONDOLA.len / 2
  const d = GONDOLA.half
  return (
    <group position={[cx, 0, GONDOLA.cz]} rotation-y={GONDOLA.rot}>
      <Box a={[x0 + 0.03, 0, -0.05]} b={[x1 - 0.03, H, 0.05]} m={m.shelfBack} />
      <Box a={[x0, 0, -d - 0.02]} b={[x1, 0.12, d + 0.02]} m={m.dark} />
      {SHELF_Y.slice(1).map((y) => (
        <group key={y}>
          <Box a={[x0, y - 0.025, -d + 0.02]} b={[x1, y + 0.02, d - 0.02]} m={m.shelf} shadow={false} />
          <Box a={[x0 + 0.03, y - 0.07, d - 0.02]} b={[x1 - 0.03, y + 0.02, d]} m={m.strip} shadow={false} />
          <Box a={[x0 + 0.03, y - 0.07, -d]} b={[x1 - 0.03, y + 0.02, -d + 0.02]} m={m.strip} shadow={false} />
        </group>
      ))}
      {[x0, x1].map((x) => (
        <Box key={x} a={[x - 0.03, 0, -d]} b={[x + 0.03, H, d]} m={m.shelf} />
      ))}
    </group>
  )
}

function Cooler({ m }: { m: M }) {
  const x0 = -6.78
  const x1 = 3.2
  const zf = -9.05
  const doors: number[] = []
  for (let x = x0; x < x1 - 0.1; x += 0.78) doors.push(x)
  return (
    <group>
      <Box a={[x0, 0, -9.85]} b={[x1, 0.1, zf]} m={m.dark} />
      <Box a={[x0, 2.05, -9.85]} b={[x1, 2.4, zf + 0.05]} m={m.counterFront} />
      <mesh position={[(x0 + x1) / 2, 2.22, zf + 0.056]} material={m.label('DRINK  ·  ICE  ·  ALCOHOL', '#0b5fb4', '#ffffff')}>
        <planeGeometry args={[4.2, 0.24]} />
      </mesh>
      {[0.12, 0.5, 0.88, 1.26, 1.64].map((y) => (
        <Box key={y} a={[x0, y - 0.02, -9.8]} b={[x1, y + 0.01, zf - 0.03]} m={m.shelf} shadow={false} />
      ))}
      {doors.map((x) => (
        <group key={x}>
          <Box a={[x, 0.1, zf - 0.02]} b={[x + 0.04, 2.05, zf + 0.03]} m={m.dark} shadow={false} />
          <mesh position={[x + 0.06, 1.05, zf - 0.06]} material={m.coolerLight}>
            <boxGeometry args={[0.02, 1.9, 0.02]} />
          </mesh>
          <GlassPane p={[x + 0.39, 1.08, zf + 0.01]} w={0.74} h={1.95} tint={m.tint} reflect={m.reflect} />
          <Box a={[x + 0.68, 0.8, zf + 0.03]} b={[x + 0.7, 1.4, zf + 0.06]} m={m.steel} shadow={false} />
        </group>
      ))}
      <Box a={[x1, 0, -9.85]} b={[x1 + 0.05, 2.4, zf + 0.05]} m={m.dark} />
    </group>
  )
}

function ChilledCase({ m }: { m: M }) {
  const z0 = -8.9
  const z1 = -2.2
  const zc = (z0 + z1) / 2
  const len = z1 - z0
  return (
    <group>
      <Box a={[-6.85, 0, z0 + 0.03]} b={[-6.02, 0.55, z1 - 0.03]} m={m.counterFront} />
      <Box a={[-6.06, 0.1, z0]} b={[-6.0, 0.5, z1]} m={m.blue} />
      <Box a={[-6.85, 0.55, z0 + 0.03]} b={[-6.62, 2.05, z1 - 0.03]} m={m.shelfBack} />
      {[0.9, 1.22, 1.52].map((y, i) => (
        <Box key={y} a={[-6.62, y - 0.02, z0]} b={[-6.12 - (i + 1) * 0.1, y + 0.005, z1]} m={m.shelf} shadow={false} />
      ))}
      <Box a={[-6.85, 1.95, z0 + 0.03]} b={[-6.15, 2.08, z1 - 0.03]} m={m.counterFront} />
      <mesh position={[-6.2, 1.94, zc]} material={m.coolerLight}>
        <boxGeometry args={[0.03, 0.02, len]} />
      </mesh>
      <mesh position={[-6.14, 2.015, zc]} rotation-y={Math.PI / 2} material={m.label('おにぎり  ·  お弁当  ·  サンドイッチ', '#ffffff', '#0b5fb4')}>
        <planeGeometry args={[3.6, 0.11]} />
      </mesh>
      {[z0, z1].map((z) => (
        <Box key={z} a={[-6.85, 0, z - 0.03]} b={[-6.02, 2.08, z + 0.03]} m={m.counterFront} />
      ))}
    </group>
  )
}

function Counter({ m }: { m: M }) {
  const z0 = -7.3
  const z1 = -2.3
  return (
    <group>
      <Box a={[4.9, 0, z0]} b={[5.65, 0.98, z1]} m={m.counterFront} />
      <Box a={[4.87, 0.2, z0]} b={[4.9, 0.3, z1]} m={m.blue} />
      <Box a={[4.85, 0.98, z0 - 0.02]} b={[5.7, 1.02, z1 + 0.02]} m={m.counterTop} />
      {/* back wall cigarette shelf */}
      <Box a={[6.62, 0, z0]} b={[6.78, 2.3, z1]} m={m.shelfBack} />
      <Box a={[6.0, 0, z0]} b={[6.62, 0.9, z1]} m={m.counterFront} />
      <Box a={[5.95, 0.9, z0]} b={[6.62, 0.93, z1]} m={m.counterTop} />
      {/* signage screen above counter */}
      <Box a={[5.3, 2.12, -5.6]} b={[5.36, 2.62, -4.7]} m={m.dark} />
      <mesh position={[5.295, 2.37, -5.15]} rotation-y={-Math.PI / 2} material={m.signage}>
        <planeGeometry args={[0.86, 0.46]} />
      </mesh>
    </group>
  )
}

function Lights({ m }: { m: M }) {
  const rows = [-1.6, -3.0, -5.4, -8.0]
  const tubes: [number, number, number][] = []
  for (const z of rows) for (let x = -6.0; x < 6.0; x += 2.4) tubes.push([x + 1.0, 2.88, z])
  return (
    <group>
      {tubes.map((p, i) => (
        <group key={i} position={p}>
          <mesh material={m.shelf}><boxGeometry args={[1.9, 0.03, 0.22]} /></mesh>
          <mesh position={[0, -0.025, -0.05]} material={m.tube}><boxGeometry args={[1.8, 0.025, 0.035]} /></mesh>
          <mesh position={[0, -0.025, 0.05]} material={m.tube}><boxGeometry args={[1.8, 0.025, 0.035]} /></mesh>
        </group>
      ))}
    </group>
  )
}

function Fixtures({ m }: { m: M }) {
  return (
    <group>
      {/* magazine rack */}
      <Box a={[-6.5, 0, -0.8]} b={[2.35, 0.45, -0.28]} m={m.counterFront} />
      <Box a={[-6.5, 0.45, -0.32]} b={[2.35, 1.08, -0.26]} m={m.shelfBack} />
      <Box a={[-6.5, 0.45, -0.6]} b={[2.35, 0.48, -0.32]} m={m.shelf} />
      <Box a={[-6.5, 0.74, -0.5]} b={[2.35, 0.77, -0.32]} m={m.shelf} />
      {/* ATM / multimedia kiosk */}
      <Box a={[-6.85, 0, -2.05]} b={[-6.15, 1.6, -1.35]} m={m.dark} />
      <mesh position={[-6.14, 1.2, -1.7]} rotation-y={Math.PI / 2} material={m.kiosk}>
        <planeGeometry args={[0.42, 0.3]} />
      </mesh>
      <mesh position={[-6.14, 1.48, -1.7]} rotation-y={Math.PI / 2} material={m.label('ATM', '#ffe14d', '#20262e')}>
        <planeGeometry args={[0.5, 0.12]} />
      </mesh>
      {/* hanging aisle signs */}
      {[[-3.25, -2.9, '日用品  DAILY'], [-1.05, -2.9, 'カップめん  NOODLE'], [1.15, -2.9, 'おかし  SNACK']].map(([x, z, t]) => (
        <group key={String(t)} position={[x as number, 2.55, z as number]}>
          <mesh material={m.label(String(t), '#0b5fb4', '#ffffff')}><planeGeometry args={[1.4, 0.24]} /></mesh>
          <mesh rotation-y={Math.PI} material={m.label(String(t), '#0b5fb4', '#ffffff')}><planeGeometry args={[1.4, 0.24]} /></mesh>
          {[-0.55, 0.55].map((dx) => (
            <Rod key={dx} from={[dx, 0.12, 0]} to={[dx, 0.35, 0]} r={0.005} m={m.steel} seg={4} shadow={false} />
          ))}
        </group>
      ))}
    </group>
  )
}

export function Interior() {
  const m = useMats()
  const items = useLayout()
  return (
    <group>
      {GONDOLA_X.map((cx) => <GondolaShelf key={cx} cx={cx} m={m} />)}
      <Cooler m={m} />
      <ChilledCase m={m} />
      <Counter m={m} />
      <Fixtures m={m} />
      <Lights m={m} />
      <InteriorDetails />
      <Products items={items} />
      {/* blue accent band along upper inner walls */}
      <Box a={[STORE.x0 + STORE.wallT + 0.01, 2.6, STORE.z0 + 0.25]} b={[STORE.x0 + STORE.wallT + 0.02, 2.75, -0.3]} m={m.blue} shadow={false} />
    </group>
  )
}
