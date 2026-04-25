import { useMemo } from 'react'
import * as THREE from 'three'
import { Box, GlassPane, Rod } from './parts'
import { glassReflect, glassTint, glow, interior, std } from './materials'
import { posterTexture, rng, screenTexture, textPanel } from './textures'
import type { Item } from './Interior'
import { GONDOLA, GONDOLA_X, gondolaToWorld } from './layout'

type V3 = [number, number, number]

const R = Math.PI / 2
/** Ice cream chest against the front window, right of the door. */
const FREEZER = { x0: 5.3, x1: 6.5, z0: -1.25, z1: -0.45 }

function useMats() {
  return useMemo(() => {
    const label = (key: string, lines: string[], bg: string, fg: string, w = 512, h = 128, size = 70) =>
      interior('dl-' + key, { map: textPanel(lines, w, h, bg, fg, size), roughness: 0.6 }, 0.6)
    const lit = (key: string, lines: string[], bg: string, fg: string, intensity: number, w = 512, h = 128, size = 70) =>
      glow('dg-' + key, 'interior', '#ffffff', intensity, textPanel(lines, w, h, bg, fg, size))
    return {
      white: interior('dWhite', { color: '#eef0f2', roughness: 0.45 }, 0.22),
      grey: interior('dGrey', { color: '#b9bec4', roughness: 0.5 }, 0.15),
      dark: interior('darkGrey', { color: '#3a3f45', roughness: 0.5 }, 0.08),
      black: interior('dBlack', { color: '#141619', roughness: 0.35, metalness: 0.3 }, 0.03),
      blue: interior('ilBlue', { color: '#0b5fb4', roughness: 0.5 }, 0.3),
      steel: interior('steel', { color: '#b8bec4', roughness: 0.25, metalness: 0.9 }, 0.08),
      coffee: interior('coffee', { color: '#202327', roughness: 0.3, metalness: 0.4 }, 0.05),
      cupWhite: interior('dCup', { color: '#f6f4ef', roughness: 0.4 }, 0.3),
      glassDark: std('dGlassDark', { color: '#0c0f12', roughness: 0.08, metalness: 0.2 }),
      mirror: std('dMirror', { color: '#d8dde2', metalness: 1, roughness: 0.05 }),
      tint: glassTint(0.05),
      reflect: glassReflect(),
      warm: glow('warmLight', 'interior', '#ffcf7a', 3),
      cool: glow('coolerLight', 'interior', '#f6fbff', 5),
      scanRed: glow('dScan', 'interior', '#ff2a1a', 4),
      ledGreen: glow('dLed', 'interior', '#38ff7a', 3),
      ledBlue: glow('dLedBlue', 'interior', '#58b4ff', 3),
      pos: glow('posScreen', 'interior', '#ffffff', 1.4, screenTexture('pos')),
      kiosk: glow('kiosk', 'interior', '#ffffff', 1.3, screenTexture('kiosk')),
      broth: glow('dBroth', 'interior', '#8a4b16', 0.9),
      customer: lit('cust', ['いらっしゃいませ', '合計  ¥ 0'], '#0e2236', '#7fe0ff', 1.3, 256, 128, 34),
      cafe: lit('cafe', ['CAFÉ', 'ホット ・ アイス'], '#2b1d14', '#f2e4c9', 1.1, 256, 128, 40),
      hotHeader: lit('hot', ['ホットスナック  揚げたて'], '#d9232d', '#ffffff', 1.4, 512, 96, 56),
      odenSign: label('oden', ['おでん  70円〜'], '#f6e7c8', '#7a2e12', 512, 128, 72),
      exit: glow('dExit', 'interior', '#ffffff', 2.2, textPanel(['非常口  EXIT'], 512, 160, '#13a24a', '#ffffff', 80)),
      staff: label('staff', ['STAFF ONLY', '関係者以外立入禁止'], '#2a2f36', '#ffffff', 512, 192, 54),
      recruit: label('recruit', ['スタッフ募集', '深夜 時給1,500円〜'], '#ffffff', '#0b5fb4', 360, 480, 46),
      copyLbl: label('copy', ['マルチコピー', 'COPY · PRINT · FAX'], '#ffffff', '#0b5fb4', 512, 160, 52),
      ice: label('ice', ['ICE CREAM  アイス'], '#5fb7ff', '#ffffff', 512, 96, 56),
      queue: label('queue', ['こちらに お並びください'], '#ffe14d', '#20262e', 512, 128, 54),
      mat: label('mat', ['WELCOME'], '#2a2f36', '#5d6774', 512, 256, 110),
      sale: label('sale', ['特売  SALE'], '#d9232d', '#ffffff', 512, 160, 80),
      fresh: label('new', ['新商品  NEW'], '#ffe14d', '#d9232d', 512, 160, 80),
      flag: interior('dl-flag', { map: textPanel(['お買得'], 256, 256, '#ffe14d', '#d9232d', 90), roughness: 0.6, side: THREE.DoubleSide }, 0.6),
      poster: [0, 1, 2, 3].map((k) => interior('poster' + k, { map: posterTexture(k), roughness: 0.6 }, 0.5)),
      clock: interior('dClock', { map: clockTexture(), roughness: 0.4 }, 0.4),
      basket: interior('dBasket', { map: basketTexture(), roughness: 0.55, side: THREE.DoubleSide }, 0.25),
      basketRim: interior('dBasketRim', { color: '#1b5fc4', roughness: 0.45 }, 0.25),
      basketFloor: interior('dBasketFloor', { color: '#123f86', roughness: 0.6 }, 0.15),
    }
  }, [])
}
type M = ReturnType<typeof useMats>

/** Blue plastic shopping-basket wall: solid rim band over rows of rounded slots. */
function basketTexture() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 256
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#1d63c6'
  ctx.fillRect(0, 0, 256, 256)
  ctx.fillStyle = '#0b2a5c'
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 7; col++) {
      const x = 10 + col * 35
      const y = 60 + row * 64
      ctx.beginPath()
      ctx.roundRect(x, y, 24, 46, 8)
      ctx.fill()
    }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function clockTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.beginPath(); ctx.arc(128, 128, 124, 0, 7); ctx.fill()
  ctx.strokeStyle = '#20262e'; ctx.lineWidth = 8
  ctx.beginPath(); ctx.arc(128, 128, 118, 0, 7); ctx.stroke()
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    ctx.lineWidth = i % 3 ? 4 : 8
    ctx.beginPath(); ctx.moveTo(128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96); ctx.lineTo(128 + Math.sin(a) * 110, 128 - Math.cos(a) * 110); ctx.stroke()
  }
  // 2:47 a.m.
  const hand = (a: number, len: number, w: number) => {
    ctx.lineWidth = w; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128 + Math.sin(a) * len, 128 - Math.cos(a) * len); ctx.stroke()
  }
  hand(((2 + 47 / 60) / 12) * Math.PI * 2, 60, 9)
  hand((47 / 60) * Math.PI * 2, 92, 6)
  ctx.strokeStyle = '#d9232d'
  hand((12 / 60) * Math.PI * 2, 100, 2)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** Flat panel; ry rotates about Y, rx tilts it. */
function Flat({ p, w, h, m, ry = 0, rx = 0, order }: { p: V3; w: number; h: number; m: THREE.Material; ry?: number; rx?: number; order?: number }) {
  return (
    <mesh position={p} rotation={[rx, ry, 0, 'YXZ']} material={m} renderOrder={order ?? 0}>
      <planeGeometry args={[w, h]} />
    </mesh>
  )
}

function Register({ z, m }: { z: number; m: M }) {
  return (
    <group position={[0, 0, z]}>
      {/* cash drawer and terminal */}
      <Box a={[5.2, 1.02, -0.22]} b={[5.6, 1.12, 0.22]} m={m.dark} />
      <Box a={[5.194, 1.07, -0.2]} b={[5.2, 1.1, 0.2]} m={m.grey} shadow={false} />
      <Box a={[5.39, 1.12, -0.03]} b={[5.44, 1.28, 0.03]} m={m.dark} />
      <Box a={[5.38, 1.28, -0.21]} b={[5.46, 1.56, 0.21]} m={m.black} />
      <Flat p={[5.462, 1.42, 0]} w={0.38} h={0.24} ry={R} m={m.pos} />
      <Flat p={[5.377, 1.42, 0]} w={0.36} h={0.18} ry={-R} m={m.customer} />
      {/* scanner with red window */}
      <Box a={[5.0, 1.02, 0.1]} b={[5.14, 1.065, 0.3]} m={m.black} />
      <Flat p={[5.07, 1.07, 0.2]} w={0.09} h={0.12} rx={-R} m={m.scanRed} />
      {/* card terminal, tilted toward the customer */}
      <group position={[5.0, 1.06, -0.3]} rotation={[0, 0, 0.35]}>
        <Box a={[-0.06, -0.03, -0.05]} b={[0.06, 0.0, 0.05]} m={m.black} />
        <Flat p={[0, 0.001, 0]} w={0.1} h={0.08} rx={-R} ry={-R} m={m.kiosk} />
      </group>
      {/* receipt printer, change tray, bag hooks */}
      <Box a={[5.45, 1.02, 0.25]} b={[5.6, 1.13, 0.4]} m={m.white} />
      <Box a={[5.5, 1.13, 0.27]} b={[5.505, 1.18, 0.38]} m={m.cupWhite} shadow={false} />
      <Box a={[4.93, 1.02, -0.12]} b={[5.08, 1.032, 0.06]} m={m.blue} shadow={false} />
      <Rod from={[5.68, 0.85, -0.25]} to={[5.68, 0.85, 0.25]} r={0.006} m={m.steel} seg={5} shadow={false} />
      {[-0.18, -0.06, 0.06, 0.18].map((dz) => (
        <Box key={dz} a={[5.67, 0.55, dz - 0.04]} b={[5.69, 0.85, dz + 0.04]} m={m.cupWhite} shadow={false} />
      ))}
    </group>
  )
}

function HotCase({ m }: { m: M }) {
  const z0 = -3.35
  const z1 = -2.45
  const zc = (z0 + z1) / 2
  return (
    <group>
      <Box a={[5.0, 1.02, z0]} b={[5.6, 1.08, z1]} m={m.steel} />
      <Box a={[5.0, 1.44, z0]} b={[5.6, 1.5, z1]} m={m.steel} />
      {[z0, z1].map((z) => (
        <Box key={z} a={[5.0, 1.08, z - 0.012]} b={[5.6, 1.44, z + 0.012]} m={m.steel} shadow={false} />
      ))}
      <Box a={[5.05, 1.25, z0]} b={[5.58, 1.262, z1]} m={m.steel} shadow={false} />
      <Flat p={[5.3, 1.438, zc]} w={0.5} h={0.8} rx={R} m={m.warm} />
      <Flat p={[5.3, 1.248, zc]} w={0.5} h={0.8} rx={R} m={m.warm} />
      <GlassPane p={[4.995, 1.26, zc]} w={0.88} h={0.36} ry={-R} tint={m.tint} reflect={m.reflect} />
      <GlassPane p={[5.605, 1.26, zc]} w={0.88} h={0.36} ry={R} tint={m.tint} reflect={m.reflect} />
      <Flat p={[5.0, 1.58, zc]} w={0.9} h={0.15} ry={-R} m={m.hotHeader} />
      <Box a={[5.01, 1.5, zc - 0.44]} b={[5.02, 1.65, zc + 0.44]} m={m.dark} shadow={false} />
      {/* price tags along the front rail */}
      {[-0.3, -0.1, 0.1, 0.3].map((dz) => (
        <Flat key={dz} p={[4.984, 1.1, zc + dz]} w={0.12} h={0.04} ry={-R} m={m.flag} />
      ))}
    </group>
  )
}

const ODEN = [
  { k: 'egg', c: '#d9b07a' }, { k: 'daikon', c: '#e8c98f' }, { k: 'konnyaku', c: '#6f6a64' },
  { k: 'chikuwa', c: '#b4733a' }, { k: 'tofu', c: '#c9934f' }, { k: 'daikon', c: '#e2c085' },
] as const

function OdenPot({ m }: { m: M }) {
  const x0 = 5.02
  const x1 = 5.52
  const z0 = -3.98
  const z1 = -3.44
  const pieces = useMemo(() => {
    const r = rng(31)
    const out: { p: V3; k: (typeof ODEN)[number]['k']; c: string; ry: number }[] = []
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 2; j++) {
        const kind = ODEN[(i * 2 + j) % ODEN.length]
        const cx = x0 + 0.09 + i * 0.16
        const cz = z0 + 0.14 + j * 0.27
        for (let n = 0; n < 3; n++) out.push({ p: [cx + (r() - 0.5) * 0.07, 1.165, cz + (r() - 0.5) * 0.12], k: kind.k, c: kind.c, ry: r() * 3 })
      }
    return out
  }, [])
  const geos = useMemo(
    () => ({
      egg: new THREE.SphereGeometry(0.028, 12, 8).scale(1, 0.8, 1.25),
      daikon: new THREE.CylinderGeometry(0.035, 0.035, 0.03, 16),
      konnyaku: new THREE.CylinderGeometry(0.04, 0.04, 0.018, 3),
      chikuwa: new THREE.CylinderGeometry(0.016, 0.016, 0.1, 10).rotateZ(R),
      tofu: new THREE.BoxGeometry(0.05, 0.03, 0.04),
    }),
    [],
  )
  return (
    <group>
      <Box a={[x0, 1.02, z0]} b={[x1, 1.2, z1]} m={m.steel} />
      <Flat p={[(x0 + x1) / 2, 1.172, (z0 + z1) / 2]} w={x1 - x0 - 0.03} h={z1 - z0 - 0.03} rx={-R} m={m.broth} />
      {[1, 2].map((i) => (
        <Box key={i} a={[x0 + i * 0.16, 1.16, z0 + 0.02]} b={[x0 + i * 0.16 + 0.006, 1.205, z1 - 0.02]} m={m.steel} shadow={false} />
      ))}
      <Box a={[x0 + 0.02, 1.16, (z0 + z1) / 2 - 0.003]} b={[x1 - 0.02, 1.205, (z0 + z1) / 2 + 0.003]} m={m.steel} shadow={false} />
      {pieces.map((pc, i) => (
        <mesh key={i} position={pc.p} rotation-y={pc.ry} geometry={geos[pc.k]}>
          <meshStandardMaterial color={pc.c} roughness={0.45} emissive={pc.c} emissiveIntensity={0.12} />
        </mesh>
      ))}
      {/* half lid propped open and a ladle */}
      <group position={[x1 - 0.01, 1.2, (z0 + z1) / 2]} rotation-z={0.9}>
        <Box a={[-0.25, 0, -0.27]} b={[0, 0.008, 0.27]} m={m.steel} shadow={false} />
      </group>
      <Rod from={[x0 + 0.05, 1.18, z1 - 0.06]} to={[x0 - 0.06, 1.34, z1 - 0.02]} r={0.006} m={m.steel} seg={5} />
      <Flat p={[x0 - 0.005, 1.11, (z0 + z1) / 2]} w={0.5} h={0.12} ry={-R} m={m.odenSign} />
    </group>
  )
}

function CoffeeMachine({ m }: { m: M }) {
  return (
    <group>
      <Box a={[5.1, 1.02, -7.22]} b={[5.6, 1.78, -6.62]} m={m.coffee} />
      <Box a={[5.08, 1.62, -7.22]} b={[5.1, 1.78, -6.62]} m={m.black} shadow={false} />
      <Flat p={[5.078, 1.7, -6.92]} w={0.52} h={0.14} ry={-R} m={m.cafe} />
      {/* dispensing bay */}
      <Flat p={[5.098, 1.25, -6.92]} w={0.26} h={0.3} ry={-R} m={m.black} />
      <Box a={[5.02, 1.03, -7.06]} b={[5.18, 1.06, -6.78]} m={m.steel} />
      <mesh position={[5.16, 1.37, -6.92]} material={m.steel}>
        <cylinderGeometry args={[0.012, 0.008, 0.05, 8]} />
      </mesh>
      <mesh position={[5.13, 1.12, -6.92]} material={m.cupWhite} castShadow>
        <cylinderGeometry args={[0.04, 0.03, 0.11, 16]} />
      </mesh>
      {/* buttons */}
      {[0, 1, 2, 3].map((i) => (
        <Flat key={i} p={[5.097, 1.5, -7.07 + i * 0.1]} w={0.06} h={0.03} ry={-R} m={i < 2 ? m.ledBlue : m.cool} />
      ))}
      {/* cup stacks, lids and sleeves */}
      {[-6.52, -6.42].map((z, i) => (
        <mesh key={z} position={[5.25, 1.02 + 0.13, z]} material={i ? m.tint : m.cupWhite}>
          <cylinderGeometry args={[0.045, 0.034, 0.26, 16]} />
        </mesh>
      ))}
      <Box a={[5.35, 1.02, -6.58]} b={[5.55, 1.1, -6.3]} m={m.white} />
      <mesh position={[5.45, 1.15, -6.38]} material={m.steel}>
        <cylinderGeometry args={[0.025, 0.025, 0.1, 10]} />
      </mesh>
    </group>
  )
}

function CounterExtras({ m }: { m: M }) {
  return (
    <group>
      {/* promo posters on the customer face of the counter */}
      {[[-2.9, 2], [-5.15, 0], [-6.65, 1]].map(([z, k]) => (
        <Flat key={z} p={[4.885, 0.6, z]} w={0.42} h={0.6} ry={-R} m={m.poster[k]} />
      ))}
      {/* impulse racks with gum and candy */}
      {[[-5.62, -4.78], [-7.15, -6.25]].map(([z0, z1]) => (
        <group key={z0}>
          <Box a={[4.7, 0.8, z0]} b={[4.89, 0.815, z1]} m={m.white} shadow={false} />
          <Box a={[4.7, 0.815, z0]} b={[4.712, 0.86, z1]} m={m.white} shadow={false} />
        </group>
      ))}
      {/* queue sticker on the floor */}
      <Flat p={[4.05, 0.016, -5.15]} w={0.62} h={0.16} rx={-R} ry={R} m={m.queue} />
      {/* staff-side back counter: microwaves and fryer */}
      {[-7.15, -6.6].map((z) => (
        <group key={z}>
          <Box a={[6.12, 0.93, z]} b={[6.6, 1.22, z + 0.5]} m={m.white} />
          <Flat p={[6.118, 1.075, z + 0.21]} w={0.36} h={0.24} ry={-R} m={m.glassDark} />
          <Flat p={[6.118, 1.17, z + 0.44]} w={0.06} h={0.025} ry={-R} m={m.ledGreen} />
          <Box a={[6.1, 0.98, z + 0.39]} b={[6.12, 1.18, z + 0.41]} m={m.grey} shadow={false} />
        </group>
      ))}
      <Box a={[6.1, 0.93, -3.3]} b={[6.6, 1.25, -2.55]} m={m.steel} />
      {[-3.1, -2.75].map((z) => (
        <Rod key={z} from={[6.2, 1.25, z]} to={[6.02, 1.32, z]} r={0.01} m={m.black} seg={6} />
      ))}
      {/* hot water dispenser for cup noodles at the counter end */}
      <group position={[5.3, 1.02, -2.38]}>
        <mesh position={[0, 0.17, 0]} material={m.white} castShadow>
          <cylinderGeometry args={[0.1, 0.11, 0.34, 20]} />
        </mesh>
        <Flat p={[-0.105, 0.22, 0]} w={0.07} h={0.04} ry={-R} m={m.ledBlue} />
      </group>
    </group>
  )
}

function Freezer({ m }: { m: M }) {
  const { x0, x1, z0, z1 } = FREEZER
  const t = 0.05
  const H = 0.85
  const cx = (x0 + x1) / 2
  const cz = (z0 + z1) / 2
  return (
    <group>
      <Box a={[x0, 0, z0]} b={[x1, 0.45, z1]} m={m.white} />
      <Box a={[x0, 0.45, z0]} b={[x1, H, z0 + t]} m={m.white} />
      <Box a={[x0, 0.45, z1 - t]} b={[x1, H, z1]} m={m.white} />
      <Box a={[x0, 0.45, z0 + t]} b={[x0 + t, H, z1 - t]} m={m.white} />
      <Box a={[x1 - t, 0.45, z0 + t]} b={[x1, H, z1 - t]} m={m.white} />
      <Box a={[x0 - 0.003, 0.1, z0 - 0.003]} b={[x1 + 0.003, 0.2, z1 + 0.003]} m={m.blue} shadow={false} />
      <Flat p={[cx, 0.452, cz]} w={x1 - x0 - 2 * t} h={z1 - z0 - 2 * t} rx={-R} m={m.grey} />
      <Box a={[x0 + t, H - 0.04, z0 + t]} b={[x1 - t, H - 0.02, z0 + t + 0.02]} m={m.cool} shadow={false} />
      {/* sliding glass lids on a steel rim */}
      <Box a={[x0, H, z0]} b={[x1, H + 0.015, z0 + 0.03]} m={m.steel} shadow={false} />
      <Box a={[x0, H, z1 - 0.03]} b={[x1, H + 0.015, z1]} m={m.steel} shadow={false} />
      {[[x0 + 0.03, 0.006], [cx - 0.08, 0.02]].map(([x, dy]) => (
        <group key={x}>
          <Flat p={[x + 0.3, H + dy, cz]} w={0.6} h={z1 - z0 - 0.06} rx={-R} m={m.tint} order={2} />
          <Flat p={[x + 0.3, H + dy + 0.002, cz]} w={0.6} h={z1 - z0 - 0.06} rx={-R} m={m.reflect} order={3} />
          <Box a={[x + 0.27, H + dy, z0 + 0.05]} b={[x + 0.33, H + dy + 0.015, z0 + 0.12]} m={m.steel} shadow={false} />
        </group>
      ))}
      <Flat p={[cx, 0.6, z0 - 0.002]} w={0.9} h={0.17} ry={Math.PI} m={m.ice} />
    </group>
  )
}

function EndCap({ x, z, dir, header, m }: { x: number; z: number; dir: 1 | -1; header: THREE.Material; m: M }) {
  const d = 0.3
  const xa = dir > 0 ? x : x - d
  const xb = dir > 0 ? x + d : x
  // inner volumes stop 1.5 cm short of the front so no face is shared with the side panels
  const ia = dir > 0 ? xa : xa + 0.015
  const ib = dir > 0 ? xb - 0.015 : xb
  return (
    <group>
      <Box a={[ia, 0, z - 0.41]} b={[ib, 0.12, z + 0.41]} m={m.dark} />
      {[0.5, 0.88].map((y) => (
        <Box key={y} a={[ia, y - 0.02, z - 0.41]} b={[ib, y, z + 0.41]} m={m.white} shadow={false} />
      ))}
      {[z - 0.43, z + 0.43].map((zz) => (
        <Box key={zz} a={[xa, 0, zz - 0.02]} b={[xb, 1.45, zz + 0.02]} m={m.white} />
      ))}
      <Flat p={[dir > 0 ? xb + 0.001 : xa - 0.001, 1.62, z]} w={0.88} h={0.28} ry={dir * R} m={header} />
      <Rod from={[(xa + xb) / 2, 1.45, z]} to={[(xa + xb) / 2, 1.5, z]} r={0.01} m={m.steel} seg={5} />
    </group>
  )
}

/** Nested shopping baskets tucked between the magazine rack and the door: one hollow stack with a rim for every basket and folded handles on top. */
function BasketStack({ m }: { m: M }) {
  const W = 0.48
  const D = 0.34
  const t = 0.01
  const count = 5
  const step = 0.045
  const base = 0.03
  const top = base + 0.22 + (count - 1) * step
  const rims = Array.from({ length: count }, (_, i) => base + 0.22 + i * step)
  return (
    <group position={[2.58, 0, -0.5]} rotation-y={R}>
      <Box a={[-W / 2 - 0.02, 0, -D / 2 - 0.02]} b={[W / 2 + 0.02, base, D / 2 + 0.02]} m={m.dark} />
      {/* walls: long sides span the full width, short sides fit between them */}
      <Box a={[-W / 2, base, D / 2 - t]} b={[W / 2, top, D / 2]} m={m.basket} />
      <Box a={[-W / 2, base, -D / 2]} b={[W / 2, top, -D / 2 + t]} m={m.basket} />
      <Box a={[-W / 2, base, -D / 2 + t]} b={[-W / 2 + t, top, D / 2 - t]} m={m.basket} />
      <Box a={[W / 2 - t, base, -D / 2 + t]} b={[W / 2, top, D / 2 - t]} m={m.basket} />
      <Flat p={[0, top - 0.2, 0]} w={W - 2 * t} h={D - 2 * t} rx={-R} m={m.basketFloor} />
      {/* one rim per nested basket, standing just proud of the walls */}
      {rims.map((y) => (
        <group key={y}>
          <Box a={[-W / 2 - 0.008, y - 0.014, D / 2]} b={[W / 2 + 0.008, y, D / 2 + 0.008]} m={m.basketRim} shadow={false} />
          <Box a={[-W / 2 - 0.008, y - 0.014, -D / 2 - 0.008]} b={[W / 2 + 0.008, y, -D / 2]} m={m.basketRim} shadow={false} />
          <Box a={[-W / 2 - 0.008, y - 0.014, -D / 2]} b={[-W / 2, y, D / 2]} m={m.basketRim} shadow={false} />
          <Box a={[W / 2, y - 0.014, -D / 2]} b={[W / 2 + 0.008, y, D / 2]} m={m.basketRim} shadow={false} />
        </group>
      ))}
      {/* handles folded down over the long sides */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <Rod from={[-0.17, top + 0.006, s * (D / 2 + 0.012)]} to={[0.17, top + 0.006, s * (D / 2 + 0.012)]} r={0.007} m={m.steel} seg={6} shadow={false} />
          {[-0.17, 0.17].map((x) => (
            <Rod key={x} from={[x, top - 0.03, s * (D / 2 + 0.012)]} to={[x, top + 0.006, s * (D / 2 + 0.012)]} r={0.006} m={m.steel} seg={6} shadow={false} />
          ))}
        </group>
      ))}
    </group>
  )
}

function WallsAndCeiling({ m }: { m: M }) {
  return (
    <group>
      <Flat p={[3.8, 2.68, -0.245]} w={0.6} h={0.19} ry={Math.PI} m={m.exit} />
      <Box a={[3.48, 2.58, -0.24]} b={[4.12, 2.78, -0.2]} m={m.white} shadow={false} />
      {/* security domes and a corner mirror */}
      {[[0.2, -2.0], [4.6, -7.8], [-4.8, -8.4]].map(([x, z]) => (
        <group key={x} position={[x, 2.9, z]}>
          <mesh rotation-x={Math.PI} material={m.black}>
            <sphereGeometry args={[0.08, 16, 8, 0, Math.PI * 2, 0, R]} />
          </mesh>
          <mesh position={[0, -0.005, 0]} material={m.white}>
            <cylinderGeometry args={[0.1, 0.1, 0.012, 20]} />
          </mesh>
        </group>
      ))}
      <group position={[3.15, 2.45, -9.6]} rotation={[R + 0.35, -0.5, 0]}>
        <mesh material={m.mirror}>
          <sphereGeometry args={[0.28, 24, 12, 0, Math.PI * 2, 0, 0.6]} />
        </mesh>
      </group>
      {/* ceiling AC cassettes and smoke detectors */}
      {[[-2.4, -4.2], [2.0, -6.6], [-4.6, -6.6]].map(([x, z]) => (
        <group key={x} position={[x, 2.885, z]}>
          <Box a={[-0.32, -0.02, -0.32]} b={[0.32, 0, 0.32]} m={m.white} shadow={false} />
          {[-0.24, 0.24].map((o) => (
            <Flat key={o} p={[o, -0.024, 0]} w={0.06} h={0.42} rx={R} m={m.dark} />
          ))}
          {[-0.24, 0.24].map((o) => (
            <Flat key={'z' + o} p={[0, -0.024, o]} w={0.42} h={0.06} rx={R} m={m.dark} />
          ))}
        </group>
      ))}
      {[[-3.5, -2.2], [1.0, -8.6], [5.5, -4.0]].map(([x, z]) => (
        <mesh key={x} position={[x, 2.88, z]} material={m.white}>
          <cylinderGeometry args={[0.05, 0.05, 0.03, 16]} />
        </mesh>
      ))}
      {/* back corner: staff door, clock, recruiting poster */}
      <Box a={[4.65, 0, -9.79]} b={[5.55, 2.1, -9.76]} m={m.grey} />
      <Box a={[4.62, 2.1, -9.79]} b={[5.58, 2.15, -9.74]} m={m.dark} shadow={false} />
      <Rod from={[5.42, 1.0, -9.74]} to={[5.42, 1.1, -9.74]} r={0.012} m={m.steel} seg={6} />
      <Flat p={[5.1, 1.62, -9.755]} w={0.5} h={0.19} m={m.staff} />
      <mesh position={[5.1, 2.5, -9.77]} rotation-x={R} material={m.dark}>
        <cylinderGeometry args={[0.17, 0.17, 0.03, 32]} />
      </mesh>
      <Flat p={[5.1, 2.5, -9.75]} w={0.32} h={0.32} m={m.clock} />
      <Flat p={[6.1, 1.4, -9.765]} w={0.36} h={0.48} m={m.recruit} />
      {/* multifunction copier */}
      <group>
        <Box a={[3.3, 0, -9.8]} b={[4.15, 0.95, -9.12]} m={m.white} />
        <Box a={[3.3, 0.95, -9.8]} b={[4.15, 1.04, -9.2]} m={m.grey} />
        <Box a={[3.32, 0.5, -9.12]} b={[4.13, 0.52, -9.08]} m={m.dark} shadow={false} />
        <group position={[3.95, 1.04, -9.18]} rotation-x={-0.6}>
          <Box a={[-0.15, 0, -0.1]} b={[0.15, 0.03, 0.1]} m={m.dark} />
          <Flat p={[0, 0.031, 0]} w={0.26} h={0.16} rx={-R} m={m.kiosk} />
        </group>
        <Flat p={[3.62, 0.75, -9.114]} w={0.56} h={0.17} m={m.copyLbl} />
        {[0.15, 0.32].map((y) => (
          <Box key={y} a={[3.36, y, -9.12]} b={[4.09, y + 0.12, -9.115]} m={m.grey} shadow={false} />
        ))}
      </group>
      {/* entrance mat */}
      <Flat p={[3.8, 0.017, -0.95]} w={1.8} h={1.2} rx={-R} m={m.mat} />
    </group>
  )
}

/** Product placements for the detail fixtures, merged into the shared instanced product meshes. */
export function detailItems(pick: (a: number, b: number) => number): Item[] {
  const items: Item[] = []
  const r = rng(808)
  // hot snack case: paper bags and cups on two tiers
  for (const y of [1.085, 1.265])
    for (let z = -3.27; z < -2.55; z += 0.13) {
      const cup = r() < 0.4
      items.push({ k: cup ? 'cup' : 'pack', p: [5.28 + (r() - 0.5) * 0.08, y, z + 0.06], s: cup ? [0.08, 0.1, 0.08] : [0.11, 0.13, 0.05], ry: -R, tile: cup ? pick(44, 50) : pick(0, 8) })
    }
  // freezer: ice cream cups and bars lying flat
  for (let x = FREEZER.x0 + 0.1; x < FREEZER.x1 - 0.1; x += 0.1)
    for (let z = FREEZER.z0 + 0.1; z < FREEZER.z1 - 0.15; z += 0.1) {
      if (r() < 0.5) items.push({ k: 'cup', p: [x + 0.04, 0.455, z + 0.04], s: [0.085, 0.06, 0.085], ry: 0, tile: pick(0, 32) })
      else items.push({ k: 'box', p: [x + 0.04, 0.47, z + 0.05], s: [0.06, 0.16, 0.025], ry: r() * 0.3, tile: pick(0, 32), tilt: -R })
    }
  // gum and candy on the impulse racks
  for (const [z0, z1] of [[-5.6, -4.8], [-7.13, -6.27]])
    for (let z = z0; z < z1; z += 0.07) items.push({ k: 'box', p: [4.8, 0.815, z + 0.035], s: [0.055, 0.08, 0.03], ry: -R, tile: pick(0, 32) })
  // gondola end caps, built in gondola-local space then placed in the store
  const place = (cx: number, it: Item): Item => {
    const [wx, wz] = gondolaToWorld(cx, it.p[0], it.p[2])
    return { ...it, p: [wx, it.p[1], wz], ry: it.ry + GONDOLA.rot }
  }
  for (const cx of GONDOLA_X)
    for (const dir of [-1, 1] as const)
      for (const y of [0.12, 0.5, 0.88])
        for (let z = -0.32; z < 0.36; z += 0.16) {
          const xf = dir * (GONDOLA.len / 2 + 0.3)
          items.push(place(cx, { k: y > 0.8 ? 'pack' : 'box', p: [xf - dir * 0.05, y + 0.005, z], s: y > 0.8 ? [0.14, 0.22, 0.08] : [0.13, 0.2, 0.08], ry: dir * R, tile: pick(0, 32) }))
          items.push(place(cx, { k: 'box', p: [xf - dir * 0.16, y + 0.005, z], s: [0.13, 0.2, 0.08], ry: dir * R, tile: pick(0, 32) }))
        }
  return items
}

export function InteriorDetails() {
  const m = useMats()
  const flags = useMemo(() => {
    const r = rng(77)
    const out: V3[] = []
    for (const cx of GONDOLA_X)
      for (const side of [-1, 1])
        for (let i = 0; i < 3; i++) {
          const [wx, wz] = gondolaToWorld(cx, (r() - 0.5) * (GONDOLA.len - 0.5), side * (GONDOLA.half + 0.05))
          out.push([wx, [0.47, 0.81, 1.15][Math.floor(r() * 3)] - 0.03, wz])
        }
    return out
  }, [])
  return (
    <group>
      <Register z={-4.4} m={m} />
      <Register z={-5.9} m={m} />
      <HotCase m={m} />
      <OdenPot m={m} />
      <CoffeeMachine m={m} />
      <CounterExtras m={m} />
      <Freezer m={m} />
      {GONDOLA_X.map((cx, i) => (
        <group key={cx} position={[cx, 0, GONDOLA.cz]} rotation-y={GONDOLA.rot}>
          <EndCap x={-GONDOLA.len / 2 - 0.03} z={0} dir={-1} header={i % 2 ? m.sale : m.fresh} m={m} />
          <EndCap x={GONDOLA.len / 2 + 0.03} z={0} dir={1} header={i % 2 ? m.fresh : m.sale} m={m} />
        </group>
      ))}
      {flags.map((p, i) => (
        <mesh key={i} position={p} rotation-y={R + GONDOLA.rot} material={m.flag}>
          <planeGeometry args={[0.1, 0.1]} />
        </mesh>
      ))}
      <BasketStack m={m} />
      <WallsAndCeiling m={m} />
    </group>
  )
}
