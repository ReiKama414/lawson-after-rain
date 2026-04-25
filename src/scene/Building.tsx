import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { DOOR, EAVE, FASCIA, runtime, STORE } from './layout'
import { Box, GlassPane, Rod } from './parts'
import { emissiveGroups, glassDrops, glassReflect, glassTint, glow, interior, std, streamMaterial } from './materials'
import { fasciaTexture, LAWSON_BLUE, poleSignTexture, posterTexture, textPanel } from './textures'

const T = STORE.wallT

function useMats() {
  return useMemo(() => {
    const frontLen = STORE.x1 + EAVE.side - (STORE.x0 - 0.1)
    const sideLen = STORE.z1 + EAVE.front - STORE.z0
    const frontTex = fasciaTexture(frontLen, FASCIA.y1 - EAVE.y, 0.3)
    const sideTex = fasciaTexture(sideLen, FASCIA.y1 - EAVE.y, 0.46)
    const signFace = (key: string, t: THREE.Texture) => {
      const m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.8, roughness: 0.35 })
      m.name = key
      emissiveGroups.sign.push({ m, base: 0.8 })
      return m
    }
    const blue = std('fasciaBlue', { color: LAWSON_BLUE, roughness: 0.4, emissive: LAWSON_BLUE, emissiveIntensity: 0.15 })
    const front = signFace('fasciaFront', frontTex)
    const side = signFace('fasciaSide', sideTex)
    return {
      wall: std('extWall', { color: '#cfcbc3', roughness: 0.75 }),
      wallDark: std('extWallDark', { color: '#8b8a86', roughness: 0.8 }),
      alu: std('alu', { color: '#596067', metalness: 0.85, roughness: 0.32 }),
      frame: std('frameDark', { color: '#26292d', metalness: 0.6, roughness: 0.4 }),
      inner: interior('innerWall', { color: '#f1f2ef', roughness: 0.85 }, 0.18),
      ceiling: interior('ceiling', { color: '#f4f5f3', roughness: 0.9 }, 0.3),
      soffit: std('soffit', { color: '#e9ebec', roughness: 0.6 }),
      roof: std('roof', { color: '#4a4c4f', roughness: 0.6 }),
      unit: std('acUnit', { color: '#b9bcbc', roughness: 0.5, metalness: 0.2 }),
      grille: std('grille', { color: '#2a2c2e', roughness: 0.6 }),
      pipe: std('pipe', { color: '#7e8284', roughness: 0.45, metalness: 0.3 }),
      downlight: glow('downlight', 'interior', '#eaf2ff', 6),
      tint: glassTint(0.06),
      reflect: glassReflect(),
      dropsZ: glassDrops('z'),
      fasciaFront: [blue, blue, blue, blue, front, blue] as THREE.Material[],
      fasciaSide: [side, blue, blue, blue, blue, blue] as THREE.Material[],
      blue,
      pole: signFace('poleSign', poleSignTexture()),
      poster: [0, 1, 2, 3].map((k) => interior('poster' + k, { map: posterTexture(k), roughness: 0.6 }, 0.5)),
      sticker: std('doorSticker', { map: textPanel(['OPEN 24 HOURS'], 512, 96, '#0b5fb4', '#ffffff', 46), roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0.05 }),
      autodoor: std('autodoor', { map: textPanel(['自動ドア', 'AUTOMATIC DOOR'], 256, 128, '#ffffff', '#0b5fb4', 30), transparent: true, opacity: 0.9, roughness: 0.6 }),
      stream: streamMaterial(),
    }
  }, [])
}

function Doors({ m }: { m: ReturnType<typeof useMats> }) {
  const left = useRef<THREE.Group>(null!)
  const right = useRef<THREE.Group>(null!)
  const leaf = (DOOR.x1 - DOOR.x0) / 2
  useFrame(() => {
    const o = runtime.doorOpen * (leaf - 0.08)
    left.current.position.x = DOOR.x0 + leaf / 2 - o
    right.current.position.x = DOOR.x1 - leaf / 2 + o
  })
  const Leaf = () => (
    <group>
      <Box a={[-leaf / 2 + 0.05, 0.02, -0.022]} b={[leaf / 2 - 0.05, 0.09, 0.022]} m={m.alu} />
      <Box a={[-leaf / 2 + 0.05, DOOR.h - 0.06, -0.022]} b={[leaf / 2 - 0.05, DOOR.h, 0.022]} m={m.alu} />
      <Box a={[-leaf / 2, 0.02, -0.025]} b={[-leaf / 2 + 0.05, DOOR.h, 0.025]} m={m.alu} />
      <Box a={[leaf / 2 - 0.05, 0.02, -0.025]} b={[leaf / 2, DOOR.h, 0.025]} m={m.alu} />
      <GlassPane p={[0, DOOR.h / 2 + 0.03, 0.0]} w={leaf - 0.1} h={DOOR.h - 0.15} tint={m.tint} reflect={m.reflect} drops={m.dropsZ} />
      <mesh position={[0, 1.25, 0.03]} material={m.sticker} renderOrder={5}>
        <planeGeometry args={[0.62, 0.11]} />
      </mesh>
      <mesh position={[0, 1.48, 0.03]} material={m.autodoor} renderOrder={5}>
        <planeGeometry args={[0.32, 0.16]} />
      </mesh>
    </group>
  )
  return (
    <group position={[0, 0, 0.1]}>
      <group ref={left}><Leaf /></group>
      <group ref={right}><Leaf /></group>
      {/* header with motion sensor */}
      <Box a={[DOOR.x0 - 0.3, DOOR.h, -0.12]} b={[DOOR.x1 + 0.3, DOOR.h + 0.16, 0.16]} m={m.frame} />
      <Box a={[DOOR.cx - 0.12, DOOR.h - 0.05, 0.1]} b={[DOOR.cx + 0.12, DOOR.h, 0.17]} m={m.grille} />
    </group>
  )
}

function FrontFacade({ m }: { m: ReturnType<typeof useMats> }) {
  const mullions = [STORE.x0 + T + 0.04, -5.3, -3.6, -1.9, -0.2, 1.3, DOOR.x0, DOOR.x1, 5.9, STORE.x1 - T - 0.04]
  const top = 2.88
  const sill = 0.14
  const segs: [number, number][] = [[STORE.x0 + T, DOOR.x0], [DOOR.x1, STORE.x1 - T]]
  return (
    <group>
      {segs.map(([x0, x1], i) => (
        <group key={i}>
          <Box a={[x0, 0, -0.06]} b={[x1, sill, 0.08]} m={m.frame} />
          <GlassPane p={[(x0 + x1) / 2, (sill + top) / 2, 0]} w={x1 - x0} h={top - sill} tint={m.tint} reflect={m.reflect} drops={m.dropsZ} />
        </group>
      ))}
      {/* transom above door */}
      <GlassPane p={[DOOR.cx, (DOOR.h + 0.16 + top) / 2, 0]} w={DOOR.x1 - DOOR.x0} h={top - DOOR.h - 0.16} tint={m.tint} reflect={m.reflect} drops={m.dropsZ} />
      {mullions.map((x) => (
        <Box key={x} a={[x - 0.04, 0, -0.07]} b={[x + 0.04, top, 0.07]} m={m.alu} />
      ))}
      <Box a={[STORE.x0 + T, top, -0.08]} b={[STORE.x1 - T, top + 0.08, 0.08]} m={m.alu} />
      {/* wall band above the glazing, behind the fascia */}
      <Box a={[STORE.x0 + T, top + 0.08, -T]} b={[STORE.x1 - T, STORE.roof - 0.12, 0]} m={m.wall} />
      {/* posters on the inside of the glass */}
      {[[-6.15, 0], [-4.45, 1], [0.55, 2], [6.45, 3]].map(([x, k]) => (
        <mesh key={x} position={[x, 0.65, -0.03]} rotation-y={Math.PI} material={m.poster[k]}>
          <planeGeometry args={[0.6, 0.84]} />
        </mesh>
      ))}
      {[[-6.15, 0], [-4.45, 1], [0.55, 2], [6.45, 3]].map(([x, k]) => (
        <mesh key={'o' + x} position={[x, 0.65, -0.028]} material={m.poster[k]}>
          <planeGeometry args={[0.6, 0.84]} />
        </mesh>
      ))}
      <Doors m={m} />
    </group>
  )
}

function Canopy({ m }: { m: ReturnType<typeof useMats> }) {
  const fx0 = STORE.x0 - 0.1
  const fx1 = STORE.x1 + EAVE.side
  const fz1 = STORE.z1 + EAVE.front
  const lights: [number, number][] = [[-5.5, 0.6], [-2.5, 0.6], [0.5, 0.6], [3.8, 0.6], [6.2, 0.6], [7.5, -2], [7.5, -6]]
  return (
    <group>
      {/* soffit under the canopy */}
      <Box a={[fx0, EAVE.y, 0]} b={[fx1 - 0.3, EAVE.y + 0.1, fz1 - 0.3]} m={m.soffit} />
      <Box a={[STORE.x1, EAVE.y, STORE.z0]} b={[fx1 - 0.3, EAVE.y + 0.1, 0]} m={m.soffit} />
      {/* sign fascia along front and side */}
      <Box a={[fx0, EAVE.y - 0.02, fz1 - 0.3]} b={[fx1, FASCIA.y1, fz1]} m={m.fasciaFront} />
      <Box a={[fx1 - 0.3, EAVE.y - 0.02, STORE.z0]} b={[fx1, FASCIA.y1, fz1 - 0.3]} m={m.fasciaSide} />
      {/* fascia top cap */}
      <Box a={[fx0, FASCIA.y1, fz1 - 0.32]} b={[fx1, FASCIA.y1 + 0.04, fz1 + 0.02]} m={m.alu} />
      <Box a={[fx1 - 0.32, FASCIA.y1, STORE.z0]} b={[fx1 + 0.02, FASCIA.y1 + 0.04, fz1 - 0.32]} m={m.alu} />
      {/* recessed downlights */}
      {lights.map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, EAVE.y - 0.002, z]} rotation-x={Math.PI / 2} material={m.downlight}>
          <circleGeometry args={[0.09, 20]} />
        </mesh>
      ))}
    </group>
  )
}

function Downspouts({ m }: { m: ReturnType<typeof useMats> }) {
  const spouts: [number, number][] = [[STORE.x0 - 0.02, EAVE.front - 0.35], [STORE.x1 + EAVE.side - 0.4, STORE.z0 + 0.15]]
  const overflow = [-0.95, 5.35]
  return (
    <group>
      {spouts.map(([x, z]) => (
        <group key={x}>
          <Rod from={[x, 0.18, z]} to={[x, EAVE.y, z]} r={0.05} m={m.pipe} />
          <Rod from={[x, 0.18, z]} to={[x, 0.1, z + 0.2]} r={0.05} m={m.pipe} />
          <mesh position={[x, 0.06, z + 0.28]} material={m.stream}>
            <cylinderGeometry args={[0.04, 0.07, 0.12, 12, 1, true]} />
          </mesh>
        </group>
      ))}
      {/* gutter overflowing at two points of the canopy edge */}
      {overflow.map((x) => (
        <mesh key={x} position={[x, EAVE.y / 2 - 0.02, EAVE.front + 0.04]} material={m.stream}>
          <cylinderGeometry args={[0.018, 0.028, EAVE.y - 0.04, 10, 1, true]} />
        </mesh>
      ))}
    </group>
  )
}

function Roof({ m }: { m: ReturnType<typeof useMats> }) {
  return (
    <group>
      <Box a={[STORE.x0 - 0.05, STORE.roof - 0.12, STORE.z0 - 0.05]} b={[STORE.x1 + 0.05, STORE.roof, STORE.z1 + 0.02]} m={m.roof} />
      {/* parapet */}
      <Box a={[STORE.x0 - 0.05, STORE.roof, STORE.z0 - 0.05]} b={[STORE.x1 + 0.05, STORE.roof + 0.35, STORE.z0 + 0.1]} m={m.wall} />
      <Box a={[STORE.x0 - 0.05, STORE.roof, STORE.z0 + 0.1]} b={[STORE.x0 + 0.1, STORE.roof + 0.35, STORE.z1]} m={m.wall} />
      {/* outdoor AC units */}
      {[-4.5, -2.6, -0.7].map((x) => (
        <group key={x}>
          <Box a={[x, STORE.roof, -8.6]} b={[x + 1.5, STORE.roof + 1.1, -7.8]} m={m.unit} />
          <mesh position={[x + 0.75, STORE.roof + 0.55, -7.79]} material={m.grille}>
            <circleGeometry args={[0.38, 24]} />
          </mesh>
        </group>
      ))}
      <Box a={[2.5, STORE.roof, -6]} b={[3.4, STORE.roof + 0.6, -5.1]} m={m.unit} />
      <Rod from={[3.0, STORE.roof + 0.6, -5.5]} to={[3.0, STORE.roof + 1.1, -5.5]} r={0.12} m={m.pipe} />
    </group>
  )
}

function PoleSign({ m }: { m: ReturnType<typeof useMats> }) {
  const x = 8.6
  const z = 7.55
  return (
    <group position={[x, 0, z]}>
      <Box a={[-0.14, 0, -0.14]} b={[0.14, 5.2, 0.14]} m={m.alu} />
      <Box a={[-0.85, 5.1, -0.22]} b={[0.85, 7.3, 0.22]} m={m.frame} />
      <mesh position={[0, 6.2, 0.226]} material={m.pole}>
        <planeGeometry args={[1.6, 2.0]} />
      </mesh>
      <mesh position={[0, 6.2, -0.226]} rotation-y={Math.PI} material={m.pole}>
        <planeGeometry args={[1.6, 2.0]} />
      </mesh>
      <Box a={[-0.4, 0, -0.4]} b={[0.4, 0.25, 0.4]} m={m.wallDark} />
    </group>
  )
}

export function Building() {
  const m = useMats()
  return (
    <group>
      {/* shell */}
      <Box a={[STORE.x0, 0, STORE.z0]} b={[STORE.x1, STORE.roof - 0.12, STORE.z0 + T]} m={m.wall} />
      <Box a={[STORE.x0, 0, STORE.z0 + T]} b={[STORE.x0 + T, STORE.roof - 0.12, STORE.z1]} m={m.wall} />
      <Box a={[STORE.x1 - T, 0, STORE.z0 + T]} b={[STORE.x1, STORE.roof - 0.12, STORE.z1 - 0.08]} m={m.wall} />
      {/* skirting */}
      <Box a={[STORE.x0 - 0.02, 0, STORE.z0 - 0.02]} b={[STORE.x0 + 0.02, 0.35, STORE.z1 - 0.01]} m={m.wallDark} />
      <Box a={[STORE.x1 - 0.02, 0, STORE.z0 - 0.02]} b={[STORE.x1 + 0.02, 0.35, STORE.z1 - 0.09]} m={m.wallDark} />
      {/* interior lining & ceiling */}
      <mesh position={[0, STORE.ceil / 2, STORE.z0 + T + 0.005]} material={m.inner}>
        <planeGeometry args={[STORE.x1 - STORE.x0 - 2 * T, STORE.ceil]} />
      </mesh>
      <mesh position={[STORE.x0 + T + 0.005, STORE.ceil / 2, (STORE.z0 + STORE.z1) / 2]} rotation-y={Math.PI / 2} material={m.inner}>
        <planeGeometry args={[STORE.z1 - STORE.z0, STORE.ceil]} />
      </mesh>
      <mesh position={[STORE.x1 - T - 0.005, STORE.ceil / 2, (STORE.z0 + STORE.z1) / 2]} rotation-y={-Math.PI / 2} material={m.inner}>
        <planeGeometry args={[STORE.z1 - STORE.z0, STORE.ceil]} />
      </mesh>
      <mesh position={[0, STORE.ceil, (STORE.z0 + STORE.z1) / 2]} rotation-x={Math.PI / 2} material={m.ceiling}>
        <planeGeometry args={[STORE.x1 - STORE.x0, STORE.z1 - STORE.z0]} />
      </mesh>
      {/* plenum above the ceiling (keeps the gap dark) */}
      <Box a={[STORE.x0 + T, STORE.ceil + 0.01, STORE.z0 + T]} b={[STORE.x1 - T, STORE.ceil + 0.03, -0.02]} m={m.grille} shadow={false} />
      <FrontFacade m={m} />
      <Canopy m={m} />
      <Downspouts m={m} />
      <Roof m={m} />
      <PoleSign m={m} />
      {/* back service door */}
      <Box a={[4.5, 0, STORE.z0 - 0.04]} b={[5.4, 2.1, STORE.z0]} m={m.frame} />
    </group>
  )
}
