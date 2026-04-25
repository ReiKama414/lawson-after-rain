import * as THREE from 'three'
import { GROUND_MAP } from './layout'

export const LAWSON_BLUE = '#0b5fb4'

export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  return { c, ctx }
}

function tex(c: HTMLCanvasElement, srgb = true, repeat = false) {
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.needsUpdate = true
  return t
}

const memo = new Map<string, THREE.Texture>()
function cached(key: string, make: () => THREE.Texture) {
  let t = memo.get(key)
  if (!t) {
    t = make()
    memo.set(key, t)
  }
  return t
}

/** LAWSON milk-can mark (bottle of milk with lid, neck, shoulder and body bands). */
export function drawMilkCan(ctx: CanvasRenderingContext2D, cx: number, top: number, h: number, fg: string, bg: string) {
  const u = h / 100
  ctx.save()
  ctx.translate(cx, top)
  ctx.fillStyle = fg
  // lid
  roundRect(ctx, -17 * u, 0, 34 * u, 9 * u, 3 * u)
  ctx.fill()
  // neck
  ctx.beginPath()
  ctx.moveTo(-12 * u, 9 * u)
  ctx.lineTo(12 * u, 9 * u)
  ctx.lineTo(13 * u, 24 * u)
  // shoulder
  ctx.bezierCurveTo(30 * u, 30 * u, 33 * u, 36 * u, 33 * u, 46 * u)
  ctx.lineTo(33 * u, 92 * u)
  ctx.quadraticCurveTo(33 * u, 100 * u, 25 * u, 100 * u)
  ctx.lineTo(-25 * u, 100 * u)
  ctx.quadraticCurveTo(-33 * u, 100 * u, -33 * u, 92 * u)
  ctx.lineTo(-33 * u, 46 * u)
  ctx.bezierCurveTo(-33 * u, 36 * u, -30 * u, 30 * u, -13 * u, 24 * u)
  ctx.closePath()
  ctx.fill()
  // bands
  ctx.fillStyle = bg
  ctx.fillRect(-33 * u, 52 * u, 66 * u, 5 * u)
  ctx.fillRect(-33 * u, 80 * u, 66 * u, 5 * u)
  ctx.restore()
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function wordmark(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, spacing = 0.08, align: CanvasTextAlign = 'left') {
  ctx.save()
  ctx.fillStyle = color
  ctx.font = `900 ${size}px "Arial Black", "Helvetica Neue", Arial, sans-serif`
  ctx.textBaseline = 'middle'
  const widths = [...text].map((ch) => ctx.measureText(ch).width)
  const total = widths.reduce((a, b) => a + b, 0) + spacing * size * (text.length - 1)
  let px = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x
  ;[...text].forEach((ch, i) => {
    ctx.fillText(ch, px, y)
    px += widths[i] + spacing * size
  })
  ctx.restore()
  return total
}

/** Front fascia band: blue panel with white pinstripes, milk-can mark and LAWSON wordmark. */
export function fasciaTexture(lengthM: number, heightM: number, logoAt: number) {
  return cached(`fascia${lengthM}-${logoAt}`, () => {
    const ppm = 256 / heightM
    const W = Math.min(8192, Math.round(lengthM * ppm))
    const H = 256
    const { c, ctx } = canvas(W, H)
    ctx.fillStyle = LAWSON_BLUE
    ctx.fillRect(0, 0, W, H)
    // pinstripes top & bottom
    ctx.fillStyle = '#f4f8ff'
    ctx.fillRect(0, 18, W, 7)
    ctx.fillRect(0, H - 25, W, 7)
    // subtle panel seams
    ctx.fillStyle = 'rgba(0,0,0,0.12)'
    for (let x = 0; x < W; x += ppm * 1.8) ctx.fillRect(x, 0, 3, H)
    if (logoAt >= 0) {
      const lx = logoAt * W
      // white square holding the blue milk can
      const s = 170
      ctx.fillStyle = '#f7fbff'
      roundRect(ctx, lx, (H - s) / 2, s, s, 10)
      ctx.fill()
      drawMilkCan(ctx, lx + s / 2, (H - s) / 2 + 22, s - 44, LAWSON_BLUE, '#f7fbff')
      wordmark(ctx, 'LAWSON', lx + s + 60, H / 2 + 6, 150, '#f7fbff', 0.07)
    }
    return tex(c)
  })
}

/** Square logo for the roadside pole sign. */
export function poleSignTexture() {
  return cached('pole', () => {
    const { c, ctx } = canvas(512, 640)
    ctx.fillStyle = '#f2f6fb'
    ctx.fillRect(0, 0, 512, 640)
    ctx.fillStyle = LAWSON_BLUE
    roundRect(ctx, 24, 24, 464, 592, 18)
    ctx.fill()
    drawMilkCan(ctx, 256, 80, 280, '#f7fbff', LAWSON_BLUE)
    wordmark(ctx, 'LAWSON', 256, 470, 92, '#f7fbff', 0.05, 'center')
    ctx.fillStyle = '#f7fbff'
    ctx.fillRect(70, 540, 372, 5)
    ctx.font = '700 34px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('24 HOURS', 256, 586)
    return tex(c)
  })
}

export function groundTextures() {
  const albedo = cached('groundA', () => {
    const S = 4096
    const ppm = S / GROUND_MAP.size
    const { c, ctx } = canvas(S, S)
    const X = (x: number) => (x - GROUND_MAP.x0) * ppm
    const Z = (z: number) => (z - GROUND_MAP.z0) * ppm
    const rect = (x0: number, z0: number, x1: number, z1: number, col: string) => {
      ctx.fillStyle = col
      ctx.fillRect(X(x0), Z(z0), X(x1) - X(x0), Z(z1) - Z(z0))
    }
    const r = rng(7)
    // asphalt base
    rect(-40, -40, 40, 40, '#3b3b3d')
    // large tonal blotches & patch repairs
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = `rgba(${r() < 0.5 ? '20,20,22' : '80,80,82'},${0.05 + r() * 0.08})`
      ctx.beginPath()
      ctx.ellipse(r() * S, r() * S, 40 + r() * 260, 30 + r() * 180, r() * 3, 0, Math.PI * 2)
      ctx.fill()
    }
    for (let i = 0; i < 18; i++) {
      const x = -20 + r() * 50
      const z = 9 + r() * 7
      ctx.fillStyle = 'rgba(25,25,27,0.55)'
      ctx.fillRect(X(x), Z(z), (1 + r() * 4) * ppm, (0.6 + r() * 2) * ppm)
    }
    // concrete store lot
    rect(-9.5, -13, 9.6, 7.45, '#4f4e4b')
    ctx.strokeStyle = 'rgba(30,30,30,0.5)'
    ctx.lineWidth = 3
    for (let x = -9.5; x < 9.6; x += 3.2) {
      ctx.beginPath(); ctx.moveTo(X(x), Z(-13)); ctx.lineTo(X(x), Z(7.45)); ctx.stroke()
    }
    for (let z = -13; z < 7.45; z += 3.2) {
      ctx.beginPath(); ctx.moveTo(X(-9.5), Z(z)); ctx.lineTo(X(9.6), Z(z)); ctx.stroke()
    }
    // stains on concrete
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = `rgba(30,28,25,${0.04 + r() * 0.08})`
      ctx.beginPath()
      ctx.ellipse(X(-9 + r() * 18), Z(0 + r() * 7), 10 + r() * 60, 8 + r() * 40, r() * 3, 0, Math.PI * 2)
      ctx.fill()
    }
    // concrete gutter with grates between lot and road
    rect(-40, 7.45, 10, 7.85, '#59585a')
    for (let x = -40; x < 10; x += 2.0) rect(x + 0.1, 7.5, x + 0.9, 7.8, '#1f1f21')
    rect(9.6, -40, 10, 7.85, '#59585a')
    const white = '#d9d8d2'
    // main road lines
    rect(-40, 8.92, 10, 9.07, white)
    rect(16, 8.92, 40, 9.07, white)
    rect(-40, 15.93, 40, 16.08, white)
    for (let x = -40; x < 40; x += 10) if (x + 5 < 9 || x > 16) rect(x, 12.43, x + 5, 12.57, white)
    // side road
    rect(9.93, -40, 10.07, 8.9, white)
    rect(15.93, -40, 16.07, 8.9, white)
    for (let z = -40; z < 5; z += 8) rect(12.93, z, 13.07, z + 4, white)
    rect(13, 8.0, 15.9, 8.45, white)
    // 止まれ, stretched along travel direction, readable by a driver heading +Z
    ctx.save()
    ctx.translate(X(14.45), Z(5.6))
    ctx.rotate(Math.PI)
    ctx.scale(1, 2.6)
    ctx.fillStyle = white
    ctx.font = `700 ${0.85 * ppm}px "Yu Gothic", "Meiryo", sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('止まれ', 0, 0)
    ctx.restore()
    // zebra crossing on main road beyond the intersection
    for (let z = 9.4; z < 15.7; z += 0.9) rect(17.2, z, 20.2, z + 0.45, white)
    // parking bays
    for (const x of [-7.0, -4.4, -1.8, 0.8]) rect(x - 0.06, 1.8, x + 0.06, 6.9, white)
    rect(-7.0, 6.84, 0.8, 6.96, white)
    // entrance walkway hatch near the door
    ctx.strokeStyle = 'rgba(217,216,210,0.85)'
    ctx.lineWidth = 0.1 * ppm
    for (let i = 0; i < 9; i++) {
      ctx.beginPath()
      ctx.moveTo(X(1.6 + i * 0.5), Z(2.2))
      ctx.lineTo(X(2.4 + i * 0.5), Z(1.4))
      ctx.stroke()
    }
    // manhole
    ctx.save()
    ctx.translate(X(2.5), Z(12.0))
    ctx.fillStyle = '#2b2a28'
    ctx.beginPath(); ctx.arc(0, 0, 0.32 * ppm, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#4b4945'
    ctx.lineWidth = 2
    for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.arc(0, 0, k * 0.08 * ppm, 0, Math.PI * 2); ctx.stroke() }
    ctx.restore()
    // paint wear
    for (let i = 0; i < 9000; i++) {
      ctx.fillStyle = `rgba(55,55,57,${r() * 0.5})`
      ctx.fillRect(r() * S, r() * S, 1 + r() * 3, 1 + r() * 3)
    }
    // fine speckle
    const img = ctx.getImageData(0, 0, S, S)
    const d = img.data
    for (let i = 0; i < d.length; i += 4) {
      const n = (r() - 0.5) * 18
      d[i] += n; d[i + 1] += n; d[i + 2] += n
    }
    ctx.putImageData(img, 0, 0)
    return tex(c)
  })

  const puddles = cached('groundP', () => {
    const S = 1024
    const ppm = S / GROUND_MAP.size
    const { c, ctx } = canvas(S, S)
    const X = (x: number) => (x - GROUND_MAP.x0) * ppm
    const Z = (z: number) => (z - GROUND_MAP.z0) * ppm
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, S, S)
    ctx.filter = 'blur(5px)'
    const r = rng(21)
    const blob = (x: number, z: number, rx: number, rz: number, a: number) => {
      ctx.fillStyle = `rgba(255,255,255,${a})`
      ctx.beginPath()
      ctx.ellipse(X(x), Z(z), rx * ppm, rz * ppm, r() * Math.PI, 0, Math.PI * 2)
      ctx.fill()
    }
    // gutters & road edges collect water
    for (let x = -30; x < 34; x += 0.8) {
      blob(x, 8.8 + r() * 0.5, 0.5 + r() * 1.4, 0.3 + r() * 0.4, 0.5 + r() * 0.4)
      blob(x, 15.8 + r() * 0.5, 0.5 + r() * 1.2, 0.3 + r() * 0.5, 0.4 + r() * 0.4)
    }
    for (let z = -30; z < 9; z += 0.9) {
      blob(10.3 + r() * 0.4, z, 0.3 + r() * 0.4, 0.5 + r() * 1.2, 0.4 + r() * 0.4)
      blob(15.6 + r() * 0.4, z, 0.3 + r() * 0.4, 0.5 + r() * 1.2, 0.4 + r() * 0.4)
    }
    // irregular puddles on the lot and road
    const spots: [number, number, number, number][] = [
      [-5.6, 5.4, 2.2, 1.0], [0.6, 4.6, 1.6, 0.9], [-1.4, 6.3, 1.1, 0.5], [5.2, 4.3, 1.8, 1.1], [7.5, 2.4, 1.0, 0.7],
      [-8.4, 2.3, 1.2, 0.8], [3.0, 2.9, 1.0, 0.6], [-2.6, 11.2, 2.4, 1.0], [5.6, 13.4, 2.0, 0.9], [-9.0, 14.0, 2.6, 1.0],
      [12.4, 11.0, 1.6, 1.4], [14.5, 3.0, 0.8, 1.6], [-14, 10.8, 1.8, 0.8], [20, 13, 2, 1], [2.0, 15.0, 1.5, 0.5],
    ]
    for (const [x, z, rx, rz] of spots) {
      for (let k = 0; k < 6; k++) blob(x + (r() - 0.5) * rx, z + (r() - 0.5) * rz, rx * (0.35 + r() * 0.5), rz * (0.35 + r() * 0.5), 0.55 + r() * 0.4)
    }
    for (let i = 0; i < 120; i++) blob(-30 + r() * 64, -30 + r() * 64, 0.2 + r() * 0.8, 0.2 + r() * 0.6, 0.25 + r() * 0.35)
    ctx.filter = 'none'
    return tex(c, false)
  })
  return { albedo, puddles }
}

export function floorTileTexture() {
  return cached('tile', () => {
    const S = 1024
    const { c, ctx } = canvas(S, S)
    const r = rng(3)
    const n = 4
    const s = S / n
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const v = 226 + r() * 14
        ctx.fillStyle = `rgb(${v},${v},${v - 4})`
        ctx.fillRect(i * s, j * s, s, s)
        for (let k = 0; k < 160; k++) {
          ctx.fillStyle = `rgba(${r() < 0.5 ? 150 : 255},${r() < 0.5 ? 150 : 255},150,${r() * 0.12})`
          ctx.fillRect(i * s + r() * s, j * s + r() * s, 2 + r() * 5, 2 + r() * 5)
        }
      }
    ctx.strokeStyle = '#a9a9a3'
    ctx.lineWidth = 3
    for (let i = 0; i <= n; i++) {
      ctx.beginPath(); ctx.moveTo(i * s, 0); ctx.lineTo(i * s, S); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(0, i * s); ctx.lineTo(S, i * s); ctx.stroke()
    }
    return tex(c, true, true)
  })
}

const KANA = ['茶', '水', '緑茶', 'ほうじ', '炭酸', 'コーラ', 'みかん', '乳酸菌', 'ブラック', 'ラテ', '塩', 'のり', 'チョコ', 'ポテト', 'えび', 'うま', 'カレー', 'しお', 'BBQ', 'MILK', 'CAFE', 'TEA', 'POP', 'NEW']

/** 8×8 atlas of generic packaging. Tile groups: 0–31 snacks, 32–43 drinks, 44–49 cup noodles, 50–53 onigiri, 54–59 bento, 60–63 magazines. */
export function productAtlas() {
  return cached('atlas', () => {
    const S = 2048
    const T = S / 8
    const { c, ctx } = canvas(S, S)
    const r = rng(42)
    const palette = ['#e63b2e', '#f5a623', '#f8d84a', '#3cb44b', '#1e88e5', '#8e44ad', '#ff6f91', '#ffffff', '#20262e', '#00a3a3', '#c0392b', '#ff8c1a', '#6ab04c', '#0a3d91', '#f2e4c9', '#7b4b2a']
    const pick = () => palette[Math.floor(r() * palette.length)]
    for (let i = 0; i < 64; i++) {
      const x = (i % 8) * T
      const y = Math.floor(i / 8) * T
      ctx.save()
      ctx.beginPath(); ctx.rect(x, y, T, T); ctx.clip()
      ctx.translate(x, y)
      if (i < 32) {
        const a = pick(); const b = pick()
        ctx.fillStyle = a; ctx.fillRect(0, 0, T, T)
        ctx.fillStyle = b
        if (r() < 0.5) { ctx.beginPath(); ctx.arc(T * r(), T * (0.4 + r() * 0.4), T * (0.2 + r() * 0.3), 0, 7); ctx.fill() }
        else { ctx.fillRect(0, T * (0.25 + r() * 0.3), T, T * (0.1 + r() * 0.25)) }
        ctx.fillStyle = r() < 0.5 ? '#fff' : '#111'
        ctx.font = `900 ${T * 0.2}px "Yu Gothic", "Meiryo", sans-serif`
        ctx.textAlign = 'center'
        ctx.fillText(KANA[Math.floor(r() * KANA.length)], T / 2, T * 0.3)
        ctx.fillStyle = pick()
        ctx.fillRect(T * 0.1, T * 0.8, T * 0.5, T * 0.08)
      } else if (i < 44) {
        // drink label: clear upper area, colored band label
        ctx.fillStyle = r() < 0.4 ? '#cfe6f0' : pick(); ctx.fillRect(0, 0, T, T)
        const band = pick()
        ctx.fillStyle = band; ctx.fillRect(0, T * 0.35, T, T * 0.4)
        ctx.fillStyle = band === '#ffffff' ? '#1a4' : '#fff'
        ctx.font = `800 ${T * 0.14}px "Yu Gothic", sans-serif`
        ctx.textAlign = 'center'
        for (let k = 0; k < 2; k++) ctx.fillText(KANA[Math.floor(r() * KANA.length)], T * (0.25 + k * 0.5), T * 0.6)
      } else if (i < 50) {
        const a = pick()
        ctx.fillStyle = '#f7f3ea'; ctx.fillRect(0, 0, T, T)
        ctx.fillStyle = a; ctx.fillRect(0, T * 0.2, T, T * 0.45)
        ctx.fillStyle = '#fff'
        ctx.font = `900 ${T * 0.18}px "Yu Gothic", sans-serif`
        ctx.textAlign = 'center'
        ctx.fillText(['しお', 'しょうゆ', 'カレー', 'みそ', 'とんこつ', 'うどん'][i - 44], T / 2, T * 0.5)
        ctx.fillStyle = '#d33'; ctx.fillRect(0, T * 0.82, T, T * 0.06)
      } else if (i < 54) {
        ctx.fillStyle = '#f4f1e8'; ctx.fillRect(0, 0, T, T)
        ctx.fillStyle = '#18221a'; ctx.fillRect(T * 0.3, T * 0.45, T * 0.4, T * 0.55)
        ctx.fillStyle = ['#e74c3c', '#27ae60', '#e67e22', '#2980b9'][i - 50]
        ctx.fillRect(0, 0, T, T * 0.12)
      } else if (i < 60) {
        ctx.fillStyle = '#111'; ctx.fillRect(0, 0, T, T)
        const cells = [[0.05, 0.05, 0.55, 0.9], [0.62, 0.05, 0.33, 0.43], [0.62, 0.52, 0.33, 0.43]]
        const foods = ['#f4efe2', '#c9772b', '#e8c547', '#6a9b3b', '#b23a2a', '#e98a5d']
        for (const [a, b, w, h] of cells) { ctx.fillStyle = foods[Math.floor(r() * foods.length)]; ctx.fillRect(a * T, b * T, w * T, h * T) }
        ctx.fillStyle = '#d9483b'; ctx.beginPath(); ctx.arc(T * 0.3, T * 0.5, T * 0.06, 0, 7); ctx.fill()
      } else {
        ctx.fillStyle = pick(); ctx.fillRect(0, 0, T, T)
        ctx.fillStyle = 'rgba(255,255,255,0.85)'
        ctx.fillRect(T * 0.1, T * 0.35, T * 0.8, T * 0.5)
        ctx.fillStyle = '#111'
        ctx.font = `900 ${T * 0.2}px Arial, sans-serif`
        ctx.fillText(['WEEKLY', 'CAR', 'GAME', 'MODE'][i - 60], T * 0.06, T * 0.24)
      }
      ctx.restore()
    }
    return tex(c)
  })
}

export function vendingTexture(seed: number) {
  return cached('vend' + seed, () => {
    const { c, ctx } = canvas(512, 1024)
    const r = rng(seed)
    const g = ctx.createLinearGradient(0, 0, 0, 1024)
    g.addColorStop(0, '#f6fbff'); g.addColorStop(1, '#dfe9f2')
    ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 1024)
    ctx.fillStyle = seed % 2 ? '#d9232d' : '#1d6fd1'
    ctx.fillRect(0, 0, 512, 110)
    ctx.fillStyle = '#fff'
    ctx.font = '900 56px "Yu Gothic", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(seed % 2 ? 'つめた〜い' : 'あったか〜い', 256, 76)
    const cols = ['#e63b2e', '#f5a623', '#3cb44b', '#1e88e5', '#20262e', '#8e44ad', '#f2e4c9', '#00a3a3', '#ff8c1a']
    for (let row = 0; row < 4; row++)
      for (let k = 0; k < 6; k++) {
        const x = 30 + k * 76
        const y = 150 + row * 170
        ctx.fillStyle = cols[Math.floor(r() * cols.length)]
        roundRect(ctx, x, y, 56, 120, 10); ctx.fill()
        ctx.fillStyle = 'rgba(255,255,255,0.7)'
        ctx.fillRect(x + 6, y + 40, 44, 22)
        ctx.fillStyle = '#ff3636'
        ctx.fillRect(x + 10, y + 128, 36, 14)
        ctx.fillStyle = row % 2 ? '#d33' : '#22c'
        ctx.fillRect(x + 4, y + 146, 48, 4)
      }
    ctx.fillStyle = '#2a2f36'; ctx.fillRect(0, 840, 512, 184)
    ctx.fillStyle = '#0d0f12'; ctx.fillRect(60, 900, 392, 90)
    ctx.fillStyle = '#7ec8ff'; ctx.fillRect(400, 860, 60, 20)
    return tex(c)
  })
}

export function posterTexture(kind: number) {
  return cached('poster' + kind, () => {
    const { c, ctx } = canvas(512, 720)
    const variants = [
      { bg: '#ffe14d', fg: '#d9232d', title: 'おにぎり', sub: '100円セール', dot: '#d9232d' },
      { bg: '#0b5fb4', fg: '#ffffff', title: 'CAFÉ', sub: 'いれたて珈琲', dot: '#f2e4c9' },
      { bg: '#f2f2f2', fg: '#e8581f', title: 'からあげ', sub: '揚げたて', dot: '#f5a623' },
      { bg: '#2a2f36', fg: '#ffe14d', title: 'ATM', sub: '24時間', dot: '#ffe14d' },
    ]
    const v = variants[kind % variants.length]
    ctx.fillStyle = v.bg; ctx.fillRect(0, 0, 512, 720)
    ctx.fillStyle = v.dot
    ctx.beginPath(); ctx.arc(256, 400, 170, 0, 7); ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1
    ctx.fillStyle = v.fg
    ctx.font = '900 120px "Yu Gothic", "Meiryo", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(v.title, 256, 200)
    ctx.font = '800 70px "Yu Gothic", "Meiryo", sans-serif'
    ctx.fillText(v.sub, 256, 600)
    return tex(c)
  })
}

export function windowsTexture(cols: number, rows: number, lit: number, seed: number) {
  return cached(`win${cols}-${rows}-${lit}-${seed}`, () => {
    const W = cols * 32
    const H = rows * 48
    const { c, ctx } = canvas(W, H)
    const r = rng(seed)
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H)
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        if (r() > lit) continue
        const warm = r() < 0.75
        ctx.fillStyle = warm ? `hsl(${32 + r() * 10},${70 + r() * 20}%,${45 + r() * 20}%)` : `hsl(200,30%,${55 + r() * 20}%)`
        ctx.fillRect(x * 32 + 5, y * 48 + 8, 22, 30)
        if (r() < 0.5) { ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x * 32 + 5 + r() * 12, y * 48 + 8, 8, 30) }
      }
    return tex(c)
  })
}

export function shutterTexture() {
  return cached('shutter', () => {
    const { c, ctx } = canvas(256, 512)
    for (let y = 0; y < 512; y += 8) {
      const g = ctx.createLinearGradient(0, y, 0, y + 8)
      g.addColorStop(0, '#8a8d90'); g.addColorStop(0.5, '#b4b7ba'); g.addColorStop(1, '#5c5f62')
      ctx.fillStyle = g; ctx.fillRect(0, y, 256, 8)
    }
    ctx.fillStyle = 'rgba(40,30,20,0.25)'
    const r = rng(9)
    for (let i = 0; i < 40; i++) ctx.fillRect(r() * 256, 300 + r() * 212, 2 + r() * 10, 20 + r() * 80)
    return tex(c, true, true)
  })
}

export function screenTexture(kind: 'pos' | 'signage' | 'kiosk') {
  return cached('screen' + kind, () => {
    const { c, ctx } = canvas(512, 320)
    if (kind === 'pos') {
      ctx.fillStyle = '#e9f2fb'; ctx.fillRect(0, 0, 512, 320)
      ctx.fillStyle = '#0b5fb4'; ctx.fillRect(0, 0, 512, 46)
      ctx.fillStyle = '#fff'; ctx.font = '700 28px Arial'; ctx.fillText('ご利用ありがとうございます', 20, 32)
      ctx.fillStyle = '#334'
      for (let i = 0; i < 5; i++) { ctx.fillRect(24, 70 + i * 40, 280, 14); ctx.fillRect(380, 70 + i * 40, 100, 14) }
      ctx.fillStyle = '#e8581f'; ctx.font = '900 48px Arial'; ctx.fillText('¥ 0', 330, 300)
    } else if (kind === 'signage') {
      const g = ctx.createLinearGradient(0, 0, 512, 320)
      g.addColorStop(0, '#0b5fb4'); g.addColorStop(1, '#46b4ff')
      ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 320)
      ctx.fillStyle = '#fff'; ctx.font = '900 78px "Yu Gothic", sans-serif'; ctx.textAlign = 'center'
      ctx.fillText('新発売', 256, 140)
      ctx.font = '700 40px "Yu Gothic", sans-serif'; ctx.fillText('とろける冬のプリン', 256, 220)
      ctx.fillStyle = '#ffe14d'; ctx.fillRect(156, 250, 200, 8)
    } else {
      ctx.fillStyle = '#f7f7f7'; ctx.fillRect(0, 0, 512, 320)
      ctx.fillStyle = '#0b5fb4'; ctx.fillRect(0, 0, 512, 60)
      ctx.fillStyle = '#ddd'
      for (let i = 0; i < 6; i++) ctx.fillRect(30 + (i % 3) * 160, 90 + Math.floor(i / 3) * 110, 130, 90)
    }
    return tex(c)
  })
}

export function textPanel(lines: string[], w: number, h: number, bg: string, fg: string, size: number) {
  return cached('txt' + lines.join('|') + bg + fg + w + h, () => {
    // drawn at 2x for crisp small signs; each line shrinks to fit the panel width
    const k = 2
    const { c, ctx } = canvas(w * k, h * k)
    ctx.scale(k, k)
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = fg
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const font = (px: number) => `800 ${px}px "Yu Gothic", "Meiryo", Arial, sans-serif`
    lines.forEach((l, i) => {
      ctx.font = font(size)
      const fit = Math.min(size, (size * w * 0.88) / Math.max(1, ctx.measureText(l).width))
      ctx.font = font(fit)
      ctx.fillText(l, w / 2, (h / (lines.length + 1)) * (i + 1))
    })
    return tex(c)
  })
}

export function shelfStripTexture() {
  return cached('strip', () => {
    const { c, ctx } = canvas(1024, 32)
    ctx.fillStyle = '#f4f6f8'; ctx.fillRect(0, 0, 1024, 32)
    const r = rng(5)
    for (let x = 6; x < 1024; x += 36 + r() * 30) {
      ctx.fillStyle = r() < 0.3 ? '#ffe14d' : '#ffffff'
      ctx.fillRect(x, 4, 26, 24)
      ctx.fillStyle = r() < 0.5 ? '#d33' : '#222'
      ctx.fillRect(x + 4, 14, 18, 6)
    }
    ctx.fillStyle = '#0b5fb4'; ctx.fillRect(0, 0, 1024, 3)
    return tex(c, true, true)
  })
}

export function kPlateTexture() {
  return cached('plate', () => {
    const { c, ctx } = canvas(256, 128)
    ctx.fillStyle = '#f1cf1f'; ctx.fillRect(0, 0, 256, 128)
    ctx.strokeStyle = '#222'; ctx.lineWidth = 4; ctx.strokeRect(4, 4, 248, 120)
    ctx.fillStyle = '#1a1a1a'
    ctx.font = '700 30px "Yu Gothic", sans-serif'; ctx.textAlign = 'center'
    ctx.fillText('世田谷 580', 128, 40)
    ctx.font = '800 62px Arial'; ctx.fillText('42-19', 140, 104)
    ctx.font = '700 34px "Yu Gothic"'; ctx.fillText('あ', 34, 100)
    return tex(c)
  })
}

/** Tangent-space normal map of scattered beaded water drops. */
export function dropletNormalMap(seed = 11) {
  return cached('dropN' + seed, () => {
    const S = 512
    const { c, ctx } = canvas(S, S)
    const img = ctx.createImageData(S, S)
    const d = img.data
    for (let i = 0; i < d.length; i += 4) { d[i] = 128; d[i + 1] = 128; d[i + 2] = 255; d[i + 3] = 255 }
    const r = rng(seed)
    for (let k = 0; k < 900; k++) {
      const cx = r() * S, cy = r() * S
      const rad = 1.5 + Math.pow(r(), 3) * 9
      for (let y = -rad; y <= rad; y++)
        for (let x = -rad; x <= rad; x++) {
          const q = (x * x + y * y) / (rad * rad)
          if (q > 1) continue
          const px = ((Math.round(cx + x) % S) + S) % S
          const py = ((Math.round(cy + y) % S) + S) % S
          const nx = x / rad, ny = y / rad
          const nz = Math.sqrt(Math.max(0, 1 - q))
          const o = (py * S + px) * 4
          d[o] = 128 + nx * 110; d[o + 1] = 128 - ny * 110; d[o + 2] = 128 + nz * 127
        }
    }
    ctx.putImageData(img, 0, 0)
    return tex(c, false, true)
  })
}

export function binLabelTexture() {
  return cached('bins', () => {
    const { c, ctx } = canvas(768, 256)
    ctx.fillStyle = '#e9ecef'; ctx.fillRect(0, 0, 768, 256)
    const labels = [['もえるごみ', '#d9483b'], ['カン・ビン', '#1e88e5'], ['ペットボトル', '#2e9b4f']]
    labels.forEach(([t, col], i) => {
      const x = i * 256
      ctx.fillStyle = col; ctx.fillRect(x + 16, 18, 224, 50)
      ctx.fillStyle = '#fff'; ctx.font = '800 32px "Yu Gothic", sans-serif'; ctx.textAlign = 'center'
      ctx.fillText(t, x + 128, 54)
      ctx.fillStyle = '#15171a'
      if (i === 0) { ctx.fillRect(x + 58, 110, 140, 70) }
      else { ctx.beginPath(); ctx.arc(x + 128, 150, 42, 0, 7); ctx.fill() }
    })
    return tex(c)
  })
}
