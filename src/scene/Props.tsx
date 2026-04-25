import { useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Box, Rod } from './parts'
import { glassReflect, glow, phys, std } from './materials'
import { binLabelTexture, dropletNormalMap, kPlateTexture, textPanel, vendingTexture } from './textures'
import { BIKE, CAR } from './layout'
import { useApp } from '../state/store'

type V3 = [number, number, number]

/** Tall-wagon kei car parked nose-in, beaded with rain. */
function KeiCar() {
  const m = useMemo(() => {
    const drops = dropletNormalMap(11).clone()
    drops.repeat.set(3, 3)
    drops.needsUpdate = true
    return {
      paint: phys('carPaint', {
        color: '#b9bec2', metalness: 0.45, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.04,
        clearcoatNormalMap: drops, clearcoatNormalScale: new THREE.Vector2(0.7, 0.7), envMapIntensity: 0.8,
      }),
      glass: phys('carGlass', {
        color: '#0b0e12', metalness: 0.1, roughness: 0.03, clearcoat: 1, clearcoatNormalMap: drops,
        clearcoatNormalScale: new THREE.Vector2(0.5, 0.5), envMapIntensity: 1.6,
      }),
      trim: std('carTrim', { color: '#141619', roughness: 0.55 }),
      tire: std('tire', { color: '#101112', roughness: 0.9 }),
      wheel: std('wheel', { color: '#a7acb1', metalness: 0.9, roughness: 0.25 }),
      head: glow('headlight', 'street', '#e9f1ff', 0.25),
      tail: glow('taillight', 'street', '#ff1a12', 0.6),
      plate: std('plate', { map: kPlateTexture(), roughness: 0.5 }),
    }
  }, [])
  const L = CAR.len
  const W = CAR.wid
  const wheels: V3[] = [[-W / 2 + 0.1, 0.29, -L / 2 + 0.6], [W / 2 - 0.1, 0.29, -L / 2 + 0.6], [-W / 2 + 0.1, 0.29, L / 2 - 0.55], [W / 2 - 0.1, 0.29, L / 2 - 0.55]]
  // nose points to -Z (toward the store)
  return (
    <group position={[CAR.x, 0, CAR.z]}>
      <RoundedBox args={[W, 0.78, L]} radius={0.12} smoothness={4} position={[0, 0.66, 0]} material={m.paint} castShadow receiveShadow />
      <RoundedBox args={[W - 0.06, 0.82, L - 0.75]} radius={0.14} smoothness={4} position={[0, 1.36, 0.28]} material={m.paint} castShadow />
      {/* hood slope */}
      <mesh position={[0, 1.02, -L / 2 + 0.42]} rotation-x={-0.5} material={m.paint} castShadow>
        <boxGeometry args={[W - 0.08, 0.06, 0.62]} />
      </mesh>
      {/* windows */}
      <mesh position={[0, 1.38, -L / 2 + 0.69]} rotation-x={-0.42} material={m.glass}>
        <planeGeometry args={[W - 0.2, 0.78]} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * (W / 2 - 0.02), 1.42, 0.2]} rotation-y={s * Math.PI / 2} material={m.glass}>
            <planeGeometry args={[L - 1.2, 0.5]} />
          </mesh>
          <mesh position={[s * (W / 2 + 0.06), 1.15, -L / 2 + 0.95]} material={m.trim}>
            <boxGeometry args={[0.1, 0.1, 0.16]} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 1.4, L / 2 + 0.005]} material={m.glass}>
        <planeGeometry args={[W - 0.3, 0.55]} />
      </mesh>
      {/* bumpers and lamps */}
      <Box a={[-W / 2, 0.25, -L / 2 - 0.02]} b={[W / 2, 0.45, -L / 2 + 0.1]} m={m.trim} />
      <Box a={[-W / 2, 0.25, L / 2 - 0.1]} b={[W / 2, 0.45, L / 2 + 0.02]} m={m.trim} />
      {[-1, 1].map((s) => (
        <group key={'l' + s}>
          <mesh position={[s * (W / 2 - 0.2), 0.86, -L / 2 - 0.005]} rotation-y={Math.PI} material={m.head}>
            <planeGeometry args={[0.26, 0.14]} />
          </mesh>
          <mesh position={[s * (W / 2 - 0.08), 1.0, L / 2 + 0.006]} material={m.tail}>
            <planeGeometry args={[0.1, 0.5]} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.62, L / 2 + 0.008]} material={m.plate}>
        <planeGeometry args={[0.33, 0.165]} />
      </mesh>
      {wheels.map((p, i) => (
        <group key={i} position={p} rotation-z={Math.PI / 2}>
          <mesh material={m.tire} castShadow>
            <cylinderGeometry args={[0.29, 0.29, 0.18, 22]} />
          </mesh>
          <mesh position={[0, p[0] > 0 ? 0.092 : -0.092, 0]} material={m.wheel}>
            <cylinderGeometry args={[0.18, 0.18, 0.01, 18]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Japanese "mamachari" city bicycle on its kickstand. */
function Bicycle() {
  const frame = std('bikeFrame', { color: '#7b1f2a', metalness: 0.5, roughness: 0.3 })
  const chrome = std('chrome', { color: '#cfd4d8', metalness: 1, roughness: 0.15 })
  const rubber = std('tire', { color: '#101112', roughness: 0.9 })
  const seat = std('seat', { color: '#1b1b1d', roughness: 0.6 })
  const R = 0.33
  const f: V3 = [0.53, R, 0]
  const b: V3 = [-0.53, R, 0]
  const crank: V3 = [-0.05, 0.3, 0]
  const seatTop: V3 = [-0.25, 0.92, 0]
  const head: V3 = [0.4, 0.9, 0]
  return (
    <group position={[BIKE.x, 0, BIKE.z]} rotation-y={0.08}>
      <group rotation-x={0.07}>
        {[f, b].map((p, i) => (
          <group key={i} position={p}>
            <mesh material={rubber} castShadow>
              <torusGeometry args={[R, 0.02, 8, 36]} />
            </mesh>
            <mesh material={chrome}>
              <torusGeometry args={[R - 0.03, 0.007, 6, 36]} />
            </mesh>
            {Array.from({ length: 12 }, (_, k) => (
              <mesh key={k} rotation-z={(k / 12) * Math.PI} material={chrome}>
                <cylinderGeometry args={[0.002, 0.002, 2 * (R - 0.03), 3]} />
              </mesh>
            ))}
            <mesh position={[0, 0, 0]} rotation-x={Math.PI / 2} material={chrome}>
              <cylinderGeometry args={[0.03, 0.03, 0.08, 10]} />
            </mesh>
          </group>
        ))}
        <Rod from={b} to={crank} r={0.014} m={frame} />
        <Rod from={crank} to={seatTop} r={0.018} m={frame} />
        <Rod from={crank} to={[0.38, 0.72, 0]} r={0.022} m={frame} />
        <Rod from={b} to={[-0.22, 0.82, 0]} r={0.012} m={frame} />
        <Rod from={head} to={f} r={0.016} m={chrome} />
        <Rod from={head} to={[0.32, 1.12, 0]} r={0.014} m={chrome} />
        <Rod from={[0.3, 1.12, -0.28]} to={[0.3, 1.12, 0.28]} r={0.012} m={chrome} />
        <Rod from={seatTop} to={[-0.27, 1.0, 0]} r={0.012} m={chrome} />
        <mesh position={[-0.28, 1.02, 0]} material={seat} castShadow>
          <boxGeometry args={[0.24, 0.06, 0.15]} />
        </mesh>
        {/* front basket */}
        <group position={[0.62, 0.95, 0]}>
          <mesh>
            <boxGeometry args={[0.3, 0.22, 0.38]} />
            <meshStandardMaterial color="#bfc5ca" metalness={0.9} roughness={0.3} wireframe />
          </mesh>
        </group>
        {/* fenders and rear carrier */}
        <mesh position={[-0.53, R, 0]} rotation-z={0.3} material={chrome}>
          <torusGeometry args={[R + 0.04, 0.025, 4, 20, Math.PI * 0.8]} />
        </mesh>
        <Box a={[-0.8, 0.7, -0.09]} b={[-0.3, 0.72, 0.09]} m={chrome} />
      </group>
    </group>
  )
}

function VendingMachines() {
  const body = std('vendBody', { color: '#e6e9ec', roughness: 0.4, metalness: 0.2 })
  const fronts = [glow('vend1', 'street', '#ffffff', 1.6, vendingTexture(1)), glow('vend2', 'street', '#ffffff', 1.6, vendingTexture(2))]
  return (
    <group>
      {[-6.92, -5.98].map((x, i) => (
        <group key={x}>
          <Box a={[x, 0, 0.25]} b={[x + 0.92, 1.83, 0.98]} m={body} />
          <mesh position={[x + 0.46, 1.0, 0.985]} material={fronts[i]}>
            <planeGeometry args={[0.82, 1.62]} />
          </mesh>
          <mesh position={[x + 0.46, 1.0, 0.99]} material={glassReflect()} renderOrder={3}>
            <planeGeometry args={[0.82, 1.62]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function UmbrellaStand() {
  const steel = std('standSteel', { color: '#9aa0a6', metalness: 0.9, roughness: 0.3 })
  const vinyl = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: '#e9f1f4', transparent: true, opacity: 0.45, roughness: 0.15, clearcoat: 1, side: THREE.DoubleSide }),
    [],
  )
  const handle = std('umbHandle', { color: '#f4f4f4', roughness: 0.4 })
  const umbrellas: [number, number, number][] = [[5.15, 0.4, 0.15], [5.35, 0.55, -0.1], [5.55, 0.42, 0.12], [5.7, 0.58, -0.18]]
  return (
    <group>
      <Box a={[5.04, 0.05, 0.28]} b={[5.76, 0.09, 0.72]} m={steel} />
      <Box a={[5.04, 0.55, 0.28]} b={[5.76, 0.58, 0.72]} m={steel} />
      {[5.02, 5.78].map((x) => (
        <Box key={x} a={[x - 0.02, 0, 0.28]} b={[x + 0.02, 0.58, 0.72]} m={steel} />
      ))}
      {umbrellas.map(([x, z, t], i) => (
        <group key={i} position={[x, 0.42, z]} rotation-z={t}>
          <mesh material={vinyl}>
            <cylinderGeometry args={[0.07, 0.015, 0.72, 10, 1, true]} />
          </mesh>
          <Rod from={[0, 0.36, 0]} to={[0, 0.52, 0]} r={0.008} m={steel} />
          <mesh position={[0.04, 0.53, 0]} material={handle}>
            <torusGeometry args={[0.04, 0.012, 6, 12, Math.PI]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function TrashBins() {
  const body = std('binBody', { color: '#d9dde0', roughness: 0.5, metalness: 0.1 })
  const face = std('binFace', { map: binLabelTexture(), roughness: 0.5 })
  return (
    <group>
      <Box a={[1.5, 0, 0.22]} b={[2.6, 0.95, 0.72]} m={body} />
      <mesh position={[2.05, 0.6, 0.725]} material={face}>
        <planeGeometry args={[1.08, 0.36]} />
      </mesh>
    </group>
  )
}

function LotDetails() {
  const concrete = std('wheelStop', { color: '#9b9a95', roughness: 0.85 })
  const yellow = std('bollard', { color: '#e3b81b', roughness: 0.5 })
  const pSign = std('parkSign', { map: textPanel(['P', '駐車場'], 256, 320, '#1d5fb0', '#ffffff', 96), roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0.05 })
  const pole = std('signPole', { color: '#9aa0a6', metalness: 0.8, roughness: 0.35 })
  return (
    <group>
      {[-5.7, -3.1, -0.5].map((x) => (
        <Box key={x} a={[x - 0.45, 0, 2.05]} b={[x + 0.45, 0.12, 2.25]} m={concrete} />
      ))}
      {[-8.5, -8.5].map((x, i) => (
        <Box key={i} a={[x - 0.06, 0, 6.5 - i * 4]} b={[x + 0.06, 0.8, 6.62 - i * 4]} m={yellow} />
      ))}
      <group position={[1.8, 0, 7.1]}>
        <Box a={[-0.03, 0, -0.03]} b={[0.03, 2.1, 0.03]} m={pole} />
        <mesh position={[0, 2.0, 0.035]} material={pSign}>
          <planeGeometry args={[0.5, 0.62]} />
        </mesh>
        <mesh position={[0, 2.0, -0.035]} rotation-y={Math.PI} material={pSign}>
          <planeGeometry args={[0.5, 0.62]} />
        </mesh>
      </group>
    </group>
  )
}

export function Props() {
  const showCar = useApp((s) => s.settings.showCar)
  const showBike = useApp((s) => s.settings.showBike)
  const showProps = useApp((s) => s.settings.showProps)
  return (
    <group>
      <VendingMachines />
      {showCar && <KeiCar />}
      {showBike && <Bicycle />}
      {showProps && (
        <group>
          <UmbrellaStand />
          <TrashBins />
          <LotDetails />
        </group>
      )}
    </group>
  )
}
