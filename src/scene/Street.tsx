import { useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Box, Rod } from './parts'
import { coneMaterial, glow, std } from './materials'
import { rng, shutterTexture, textPanel, windowsTexture } from './textures'

type V3 = [number, number, number]

/** Utility poles; `lamp` adds a street light arm pointing toward ±Z. */
export const POLES: { x: number; z: number; lamp?: 1 | -1; transformer?: boolean }[] = [
  { x: -11, z: 8.55, lamp: 1, transformer: true },
  { x: 9.75, z: 8.6 },
  { x: -17, z: 16.75 },
  { x: -1, z: 16.75, lamp: -1 },
  { x: 16.6, z: 16.75, lamp: -1, transformer: true },
  { x: 10.35, z: -9, lamp: 1 },
]
export const LAMP_HEAD = (p: (typeof POLES)[number]): V3 => [p.x, 7.0, p.z + (p.lamp ?? 0) * 1.55]

const POLE_H = 11

function catenary(a: THREE.Vector3, b: THREE.Vector3, sag: number, r: number) {
  const pts: THREE.Vector3[] = []
  for (let i = 0; i <= 16; i++) {
    const t = i / 16
    const p = a.clone().lerp(b, t)
    p.y -= sag * 4 * t * (1 - t)
    pts.push(p)
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, r, 4, false)
}

function Wires() {
  const geo = useMemo(() => {
    const parts: THREE.BufferGeometry[] = []
    const runs: [number, number][][] = [
      [[-34, 8.55], [-11, 8.55], [9.75, 8.6], [36, 8.6]],
      [[-36, 16.75], [-17, 16.75], [-1, 16.75], [16.6, 16.75], [36, 16.75]],
      [[9.75, 8.6], [10.35, -9], [10.35, -34]],
    ]
    const heights = [10.35, 10.05, 9.1, 7.9, 6.6]
    for (const run of runs)
      for (let i = 0; i < run.length - 1; i++)
        heights.forEach((h, k) => {
          const a = new THREE.Vector3(run[i][0], h, run[i][1] + (k % 2 ? 0.25 : -0.25))
          const b = new THREE.Vector3(run[i + 1][0], h, run[i + 1][1] + (k % 2 ? 0.25 : -0.25))
          const len = a.distanceTo(b)
          parts.push(catenary(a, b, len * (0.018 + k * 0.006), k > 2 ? 0.014 : 0.009))
        })
    // across the street and the service drop to the store
    const cross: [V3, V3, number][] = [
      [[-11, 9.3, 8.55], [-17, 9.4, 16.75], 0.5],
      [[9.75, 9.1, 8.6], [16.6, 9.1, 16.75], 0.45],
      [[-11, 7.9, 8.55], [-1, 7.9, 16.75], 0.6],
      [[9.75, 7.6, 8.6], [6.9, 3.9, -0.6], 0.35],
      [[9.75, 7.9, 8.6], [6.9, 3.85, -1.0], 0.4],
    ]
    for (const [a, b, s] of cross) parts.push(catenary(new THREE.Vector3(...a), new THREE.Vector3(...b), s, 0.012))
    return mergeGeometries(parts)
  }, [])
  return <mesh geometry={geo} material={std('wire', { color: '#101214', roughness: 0.5, metalness: 0.3 })} />
}

function UtilityPole({ p }: { p: (typeof POLES)[number] }) {
  const concrete = std('poleConcrete', { color: '#8d8e8a', roughness: 0.8 })
  const steel = std('poleSteel', { color: '#55595c', roughness: 0.5, metalness: 0.7 })
  const insul = std('insulator', { color: '#d8d6cf', roughness: 0.3 })
  const sleeve = std('poleSleeve', { map: stripes(), roughness: 0.6 })
  const lampBody = std('lampBody', { color: '#9ea2a4', roughness: 0.4, metalness: 0.6 })
  const lampGlow = glow('lampGlow', 'street', '#ffc07a', 9)
  const dir = p.lamp ?? 0
  return (
    <group position={[p.x, 0, p.z]}>
      <mesh position={[0, POLE_H / 2, 0]} material={concrete} castShadow receiveShadow>
        <cylinderGeometry args={[0.13, 0.19, POLE_H, 14]} />
      </mesh>
      <mesh position={[0, 1.0, 0]} material={sleeve}>
        <cylinderGeometry args={[0.2, 0.205, 1.8, 14, 1, true]} />
      </mesh>
      {[10.35, 9.1].map((h) => (
        <group key={h}>
          <Box a={[-0.9, h - 0.08, -0.05]} b={[0.9, h, 0.05]} m={steel} />
          {[-0.75, -0.25, 0.25, 0.75].map((x) => (
            <mesh key={x} position={[x, h + 0.08, 0]} material={insul}>
              <cylinderGeometry args={[0.05, 0.06, 0.14, 8]} />
            </mesh>
          ))}
        </group>
      ))}
      {p.transformer && (
        <group>
          <mesh position={[0, 8.2, 0.4]} material={steel} castShadow>
            <cylinderGeometry args={[0.28, 0.28, 0.9, 16]} />
          </mesh>
          <mesh position={[0.7, 8.2, 0.4]} material={steel} castShadow>
            <cylinderGeometry args={[0.24, 0.24, 0.8, 16]} />
          </mesh>
        </group>
      )}
      {/* step bolts */}
      {Array.from({ length: 10 }, (_, i) => (
        <Rod key={i} from={[0, 2.4 + i * 0.45, 0]} to={[i % 2 ? 0.32 : -0.32, 2.4 + i * 0.45, 0]} r={0.012} m={steel} seg={5} shadow={false} />
      ))}
      {dir !== 0 && (
        <group>
          <Rod from={[0, 6.6, 0]} to={[0, 7.15, dir * 1.6]} r={0.04} m={lampBody} />
          <mesh position={[0, 7.08, dir * 1.6]} material={lampBody} castShadow>
            <boxGeometry args={[0.28, 0.1, 0.62]} />
          </mesh>
          <mesh position={[0, 7.025, dir * 1.6]} rotation-x={Math.PI / 2} material={lampGlow}>
            <planeGeometry args={[0.22, 0.5]} />
          </mesh>
          {/* atmospheric scattering cone */}
          <mesh position={[0, 3.5, dir * 1.6 + dir * 0.4]} rotation-x={-dir * 0.12} material={coneMaterial('#ffb36b')} renderOrder={7}>
            <cylinderGeometry args={[0.12, 3.0, 7.0, 32, 1, true]} />
          </mesh>
        </group>
      )}
    </group>
  )
}

let stripeTex: THREE.Texture | null = null
function stripes() {
  if (stripeTex) return stripeTex
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 256
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#e8c21a'
  ctx.fillRect(0, 0, 64, 256)
  ctx.fillStyle = '#151515'
  ctx.save()
  ctx.transform(1, -0.6, 0, 1, 0, 0)
  for (let y = -100; y < 400; y += 48) ctx.fillRect(0, y, 64, 24)
  ctx.restore()
  stripeTex = new THREE.CanvasTexture(c)
  stripeTex.colorSpace = THREE.SRGBColorSpace
  return stripeTex
}

function TrafficMirror() {
  const orange = std('mirrorOrange', { color: '#e8641e', roughness: 0.5 })
  const mirror = std('mirror', { color: '#d8dde2', metalness: 1, roughness: 0.04 })
  return (
    <group position={[10.1, 0, 7.45]}>
      <mesh position={[0, 1.6, 0]} material={orange} castShadow>
        <cylinderGeometry args={[0.04, 0.04, 3.2, 10]} />
      </mesh>
      <group position={[0, 3.0, 0.1]} rotation-y={-0.6}>
        <mesh material={orange}>
          <torusGeometry args={[0.4, 0.04, 8, 32]} />
        </mesh>
        <mesh position={[0, 0, 0.01]} material={mirror}>
          <sphereGeometry args={[0.42, 24, 12, 0, Math.PI * 2, 0, 0.45]} />
        </mesh>
      </group>
    </group>
  )
}

interface HouseSpec { x: number; z: number; w: number; d: number; h: number; ry: number; seed: number; lit: number; color: string }

function House({ s }: { s: HouseSpec }) {
  const wall = std('house' + s.color, { color: s.color, roughness: 0.85 })
  const roofM = std('houseRoof', { color: '#2b2e33', roughness: 0.7, metalness: 0.2 })
  const floors = Math.max(1, Math.round(s.h / 2.8))
  const winTex = windowsTexture(Math.max(2, Math.round(s.w / 1.8)), floors, s.lit, s.seed)
  const win = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#15181c', emissive: '#ffffff', emissiveMap: winTex, emissiveIntensity: 1.1, roughness: 0.3, metalness: 0.4 }),
    [winTex],
  )
  const roof = useMemo(() => {
    const sh = new THREE.Shape()
    sh.moveTo(-s.w / 2 - 0.3, 0)
    sh.lineTo(0, 1.4)
    sh.lineTo(s.w / 2 + 0.3, 0)
    sh.closePath()
    return new THREE.ExtrudeGeometry(sh, { depth: s.d + 0.6, bevelEnabled: false }).translate(0, 0, -(s.d + 0.6) / 2)
  }, [s.w, s.d])
  return (
    <group position={[s.x, 0, s.z]} rotation-y={s.ry}>
      <Box a={[-s.w / 2, 0, -s.d / 2]} b={[s.w / 2, s.h, s.d / 2]} m={wall} />
      <mesh position={[0, s.h, 0]} geometry={roof} material={roofM} castShadow />
      <mesh position={[0, s.h / 2, s.d / 2 + 0.01]} material={win}>
        <planeGeometry args={[s.w * 0.9, s.h * 0.92]} />
      </mesh>
    </group>
  )
}

function Apartment() {
  const wall = std('apt', { color: '#a7a49c', roughness: 0.85 })
  const rail = std('aptRail', { color: '#6d7174', roughness: 0.5, metalness: 0.5 })
  const corridor = glow('aptCorridor', 'street', '#d9f0ff', 2.2)
  const doors = std('aptDoor', { color: '#4a4d52', roughness: 0.5 })
  const floors = 4
  return (
    <group position={[-7, 0, 25]} rotation-y={Math.PI}>
      <Box a={[-7, 0, -4]} b={[7, floors * 2.9 + 0.4, 4]} m={wall} />
      {Array.from({ length: floors }, (_, f) => {
        const y = f * 2.9 + 0.3
        return (
          <group key={f}>
            <Box a={[-7, y + 2.6, 4]} b={[7, y + 2.75, 5.4]} m={wall} />
            <Box a={[-7, y, 5.3]} b={[7, y + 1.1, 5.4]} m={rail} />
            {[-5.5, -2, 1.5, 5].map((x) => (
              <group key={x}>
                <Box a={[x - 0.45, y, 3.98]} b={[x + 0.45, y + 2.0, 4.02]} m={doors} />
                <mesh position={[x + 1.2, y + 2.5, 4.4]} rotation-x={Math.PI / 2} material={corridor}>
                  <circleGeometry args={[0.1, 12]} />
                </mesh>
              </group>
            ))}
          </group>
        )
      })}
    </group>
  )
}

function ClosedShop() {
  const shutter = useMemo(() => {
    const t = shutterTexture().clone()
    t.repeat.set(3, 1)
    t.needsUpdate = true
    return std('shutter', { map: t, roughness: 0.45, metalness: 0.6 })
  }, [])
  const wall = std('shopWall', { color: '#7a776f', roughness: 0.85 })
  const sign = std('shopSign', { map: textPanel(['田中酒店'], 1024, 192, '#2a3b2e', '#e8e2cc', 130), roughness: 0.6 })
  return (
    <group>
      <Box a={[-18, 0, -12]} b={[-9.6, 6.2, -1.2]} m={wall} />
      <mesh position={[-13.8, 1.35, -1.19]} material={shutter}>
        <planeGeometry args={[7.2, 2.7]} />
      </mesh>
      <mesh position={[-13.8, 3.2, -1.18]} material={sign}>
        <planeGeometry args={[4.6, 0.86]} />
      </mesh>
      <Box a={[-18, 2.8, -1.2]} b={[-9.6, 2.9, -0.4]} m={wall} />
    </group>
  )
}

function BlockWall() {
  const block = std('block', { color: '#8f8e88', roughness: 0.9 })
  const segs: [number, number][] = [[-34, -9], [-5, 15.6], [21.5, 36]]
  return (
    <group>
      {segs.map(([a, b]) => (
        <Box key={a} a={[a, 0, 17.55]} b={[b, 1.55, 17.7]} m={block} />
      ))}
      <Box a={[-12, 0, -24]} b={[-12.15, 1.55, -12.5]} m={block} />
    </group>
  )
}

function CoinParking() {
  const sign = glow('coinP', 'street', '#ffffff', 2.5, textPanel(['P', '24h  ¥200'], 256, 384, '#f0c419', '#1b1b1b', 120))
  const frame = std('coinPole', { color: '#3a3d40', roughness: 0.5, metalness: 0.6 })
  return (
    <group position={[17.6, 0, 6]}>
      <Box a={[-0.05, 0, -0.05]} b={[0.05, 3.2, 0.05]} m={frame} />
      <mesh position={[0, 3.3, 0.02]} rotation-y={-0.7} material={sign}>
        <planeGeometry args={[0.8, 1.2]} />
      </mesh>
    </group>
  )
}

function Skyline() {
  const meshes = useMemo(() => {
    const r = rng(404)
    const out: { p: V3; s: V3; seed: number }[] = []
    for (let i = 0; i < 46; i++) {
      const a = r() * Math.PI * 2
      const d = 75 + r() * 60
      const h = 12 + Math.pow(r(), 2) * 55
      out.push({ p: [Math.cos(a) * d, h / 2, Math.sin(a) * d], s: [8 + r() * 16, h, 8 + r() * 16], seed: i })
    }
    return out
  }, [])
  const red = glow('aviation', 'street', '#ff2a1a', 6)
  return (
    <group>
      {meshes.map((b) => {
        const tex = windowsTexture(Math.round(b.s[0] / 2), Math.round(b.s[1] / 3.2), 0.12, b.seed + 900)
        return (
          <group key={b.seed}>
            <mesh position={b.p}>
              <boxGeometry args={b.s} />
              <meshStandardMaterial color="#0d1015" emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.55} roughness={0.9} />
            </mesh>
            {b.s[1] > 40 && (
              <mesh position={[b.p[0], b.s[1] + 0.4, b.p[2]]} material={red}>
                <sphereGeometry args={[0.35, 8, 6]} />
              </mesh>
            )}
          </group>
        )
      })}
    </group>
  )
}

const HOUSES: HouseSpec[] = [
  { x: -27, z: 22, w: 8, d: 7, h: 5.6, ry: Math.PI, seed: 1, lit: 0.15, color: '#b9b2a4' },
  { x: 5, z: 22, w: 7.5, d: 7, h: 5.6, ry: Math.PI, seed: 2, lit: 0.25, color: '#c9c3b6' },
  { x: 13.5, z: 21.5, w: 6.5, d: 6.5, h: 5.6, ry: Math.PI, seed: 3, lit: 0.1, color: '#9fa39e' },
  { x: 24, z: 22, w: 8, d: 7, h: 5.6, ry: Math.PI, seed: 4, lit: 0.2, color: '#b4ab9a' },
  { x: -4, z: -17, w: 8, d: 7, h: 5.6, ry: 0, seed: 5, lit: 0.1, color: '#a9a497' },
  { x: 5, z: -17, w: 7, d: 7, h: 5.6, ry: 0, seed: 6, lit: 0.15, color: '#bdb6a7' },
  { x: 22, z: -4, w: 7, d: 8, h: 5.6, ry: -Math.PI / 2, seed: 7, lit: 0.2, color: '#c2bcb0' },
  { x: 22, z: -15, w: 7, d: 8, h: 5.6, ry: -Math.PI / 2, seed: 8, lit: 0.1, color: '#a5a092' },
  { x: -22, z: -6, w: 7, d: 8, h: 5.6, ry: Math.PI / 2, seed: 9, lit: 0.15, color: '#b1ab9e' },
  { x: -24, z: 1.5, w: 6, d: 6, h: 8.4, ry: 0, seed: 10, lit: 0.2, color: '#9c9890' },
]

export function Street() {
  return (
    <group>
      {POLES.map((p) => <UtilityPole key={`${p.x},${p.z}`} p={p} />)}
      <Wires />
      <TrafficMirror />
      <BlockWall />
      <ClosedShop />
      <Apartment />
      <CoinParking />
      {HOUSES.map((h) => <House key={h.seed} s={h} />)}
      <Skyline />
    </group>
  )
}
