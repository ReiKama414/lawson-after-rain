import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js'
import { NOISE, RAIN_LIGHTS } from '../shaders/common'
import { coneK, coneTime, emissiveGroups, glassDropUniforms, streamUniforms } from './materials'
import { DOOR, EAVE, LAYER_FX, runtime, STORE } from './layout'
import { LAMP_HEAD, POLES } from './Street'
import { QUALITY_SPECS, settingsNow, useApp, type TimeOfDay } from '../state/store'

RectAreaLightUniformsLib.init()

interface TimeLook { zenith: string; horizon: string; glow: string; fog: string; hemiSky: string; hemiGround: string; hemi: number; street: number; cloud: number }
export const TIME_LOOK: Record<TimeOfDay, TimeLook> = {
  dusk: { zenith: '#141a33', horizon: '#4a3a52', glow: '#b8664a', fog: '#231f2c', hemiSky: '#5a5f86', hemiGround: '#1a1414', hemi: 0.5, street: 1, cloud: 0.55 },
  night: { zenith: '#020308', horizon: '#0a0e18', glow: '#2a1c12', fog: '#080a10', hemiSky: '#1d2740', hemiGround: '#050505', hemi: 0.16, street: 1, cloud: 0.35 },
  dawn: { zenith: '#18222f', horizon: '#46525e', glow: '#7d8a92', fog: '#2b333c', hemiSky: '#7a8ba0', hemiGround: '#1a1c1e', hemi: 0.7, street: 0.55, cloud: 0.7 },
}

const lerpColor = (a: THREE.Color, target: string, k: number) => a.lerp(new THREE.Color(target), k)

function Sky() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uZenith: { value: new THREE.Color(TIME_LOOK.night.zenith) },
          uHorizon: { value: new THREE.Color(TIME_LOOK.night.horizon) },
          uGlow: { value: new THREE.Color(TIME_LOOK.night.glow) },
          uCloud: { value: 0.4 },
          uTime: { value: 0 },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main(){
            vDir = normalize(position);
            vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            gl_Position = p.xyww;
          }`,
        fragmentShader: /* glsl */ `
          ${NOISE}
          uniform vec3 uZenith, uHorizon, uGlow;
          uniform float uCloud, uTime;
          varying vec3 vDir;
          void main(){
            vec3 d = normalize(vDir);
            float h = clamp(d.y, -0.2, 1.0);
            vec3 col = mix(uHorizon, uZenith, smoothstep(0.0, 0.5, h));
            col += uGlow * pow(1.0 - abs(h), 8.0) * 0.6;
            vec2 p = d.xz / max(0.12, d.y + 0.15) * 1.4 + vec2(uTime * 0.01, uTime * 0.004);
            float c = fbm(p) * fbm(p * 0.5 + 3.0);
            col = mix(col, col * 1.6 + uGlow * 0.08, smoothstep(0.15, 0.5, c) * uCloud * smoothstep(-0.05, 0.25, d.y));
            if (d.y < 0.0) col = mix(col, uHorizon * 0.6, smoothstep(0.0, -0.1, d.y));
            gl_FragColor = vec4(col, 1.0);
          }`,
      }),
    [],
  )
  useFrame((st, dt) => {
    const look = TIME_LOOK[settingsNow().time]
    const k = 1 - Math.exp(-dt * 3)
    const u = mat.uniforms
    lerpColor(u.uZenith.value, look.zenith, k)
    lerpColor(u.uHorizon.value, look.horizon, k)
    lerpColor(u.uGlow.value, look.glow, k)
    u.uCloud.value += (look.cloud - u.uCloud.value) * k
    u.uTime.value = st.clock.elapsedTime
  })
  return (
    <mesh material={mat} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[450, 32, 16]} />
    </mesh>
  )
}

const MIST_FRAG = /* glsl */ `
${NOISE}
uniform float uTime, uK;
uniform vec3 uCol;
varying vec2 vUv;
varying vec3 vL;
varying float vSeed;
void main(){
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float n = fbm(vUv * 2.5 + vec2(uTime * 0.03 + vSeed * 7.0, uTime * 0.01));
  float a = smoothstep(1.0, 0.1, r) * n * uK;
  vec3 c = uCol + vL * 0.6;
  gl_FragColor = vec4(c * a, a);
}`

const MIST_VERT = /* glsl */ `
${RAIN_LIGHTS}
attribute vec4 aMist; // xyz centre, w size
varying vec2 vUv;
varying vec3 vL;
varying float vSeed;
void main(){
  vUv = uv;
  vSeed = aMist.w;
  vec3 c = aMist.xyz;
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(0.0, 1.0, 0.0);
  vec3 wp = c + right * position.x * aMist.w + up * position.y * aMist.w * 0.35;
  vL = particleLight(c);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`

function Mist() {
  const { geo, mat } = useMemo(() => {
    const base = new THREE.PlaneGeometry(1, 1)
    const g = new THREE.InstancedBufferGeometry()
    g.index = base.index
    g.setAttribute('position', base.getAttribute('position'))
    g.setAttribute('uv', base.getAttribute('uv'))
    const spots: number[][] = [
      [-18, 1.5, 12.5, 26], [8, 1.2, 12.5, 22], [26, 1.6, 12.5, 26], [-5, 3.5, 30, 50], [20, 4, 32, 50],
      [-30, 3, 0, 40], [13, 1.5, -12, 24], [0, 5, -30, 60], [35, 4, -10, 50], [-8, 0.8, 14, 14],
      [4, 0.7, 6.5, 10], [-14, 6, 18, 40],
    ]
    const a = new Float32Array(spots.flat())
    g.setAttribute('aMist', new THREE.InstancedBufferAttribute(a, 4))
    g.instanceCount = spots.length
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: MIST_VERT,
      fragmentShader: MIST_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uK: { value: 0.1 },
        uCol: { value: new THREE.Color() },
        uLPos: { value: runtime.rainLights.pos },
        uLCol: { value: runtime.rainLights.col },
        uAmbient: { value: runtime.ambient },
      },
    })
    return { geo: g, mat: m }
  }, [])
  useFrame((st) => {
    const s = settingsNow()
    mat.uniforms.uTime.value = st.clock.elapsedTime
    mat.uniforms.uK.value = 0.05 + s.fog * 0.22
    ;(mat.uniforms.uCol.value as THREE.Color).copy(runtime.fogColor).multiplyScalar(1.4)
  })
  return <mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={8} layers={LAYER_FX} />
}

/** Glow halos around light sources, scattered by rain and fog. */
function Halos() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const ctx = c.getContext('2d')!
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.2, 'rgba(255,255,255,0.35)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
    return new THREE.CanvasTexture(c)
  }, [])
  const halos = useMemo(() => {
    const out: { p: [number, number, number]; s: number; c: string; group: 'street' | 'sign' }[] = POLES.filter((p) => p.lamp).map((p) => {
      const h = LAMP_HEAD(p)
      return { p: [h[0], h[1] - 0.15, h[2]] as [number, number, number], s: 2.0, c: '#ffb066', group: 'street' as const }
    })
    out.push({ p: [8.6, 6.2, 7.9], s: 4.5, c: '#5d9cff', group: 'sign' })
    return out
  }, [])
  const refs = useRef<THREE.SpriteMaterial[]>([])
  useFrame(() => {
    const s = settingsNow()
    const street = TIME_LOOK[s.time].street
    halos.forEach((h, i) => {
      const m = refs.current[i]
      if (m) m.opacity = (0.05 + s.fog * 0.2) * (h.group === 'sign' ? s.signLight * 0.6 : street)
    })
  })
  return (
    <group>
      {halos.map((h, i) => (
        <sprite key={i} position={h.p} scale={[h.s, h.s, 1]} layers={LAYER_FX} renderOrder={9}>
          <spriteMaterial
            ref={(m) => { if (m) refs.current[i] = m }}
            map={tex}
            color={h.c}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            fog={false}
          />
        </sprite>
      ))}
    </group>
  )
}

function Lights() {
  const quality = useApp((s) => s.quality)
  const shadowSize = QUALITY_SPECS[quality].shadows
  const hemi = useRef<THREE.HemisphereLight>(null!)
  const interior = useRef<THREE.SpotLight[]>([])
  const rectFront = useRef<THREE.RectAreaLight>(null!)
  const rectSign = useRef<THREE.RectAreaLight>(null!)
  const rectSide = useRef<THREE.RectAreaLight>(null!)
  const eaves = useRef<THREE.SpotLight[]>([])
  const street = useRef<THREE.SpotLight[]>([])
  const vend = useRef<THREE.PointLight>(null!)
  const pole = useRef<THREE.PointLight>(null!)
  const lamps = POLES.filter((p) => p.lamp)

  useEffect(() => {
    rectFront.current.lookAt(0, 1.2, 20)
    rectSign.current.lookAt(0.5, 0, 12)
    rectSide.current.lookAt(30, 0, -4)
  }, [])

  useFrame(() => {
    const s = settingsNow()
    const look = TIME_LOOK[s.time]
    hemi.current.intensity = look.hemi
    hemi.current.color.set(look.hemiSky)
    hemi.current.groundColor.set(look.hemiGround)
    const il = s.interiorLight
    interior.current.forEach((l) => l && (l.intensity = 14 * il))
    rectFront.current.intensity = 1.6 * il
    rectSign.current.intensity = 2.0 * s.signLight
    rectSide.current.intensity = 2.2 * s.signLight
    eaves.current.forEach((l) => l && (l.intensity = 9 * il))
    street.current.forEach((l) => l && (l.intensity = 70 * look.street))
    vend.current.intensity = 3.5
    pole.current.intensity = 5 * s.signLight

    for (const { m, base } of emissiveGroups.interior) m.emissiveIntensity = base * il * 0.75
    for (const { m, base } of emissiveGroups.sign) m.emissiveIntensity = base * s.signLight
    for (const { m, base } of emissiveGroups.street) m.emissiveIntensity = base * look.street

    // particle lighting rig
    const P = runtime.rainLights.pos
    const C = runtime.rainLights.col
    P[0].set(0, 1.4, 0.9); C[0].set(1.1, 1.2, 1.3).multiplyScalar(1.5 * il)
    P[1].set(0.5, 3.4, 1.7); C[1].set(0.25, 0.55, 1.4).multiplyScalar(1.4 * s.signLight)
    P[2].set(-3, 2.5, 0.9); C[2].set(1, 1.05, 1.1).multiplyScalar(0.7 * il)
    P[3].set(DOOR.cx, 2.5, 0.9); C[3].set(1, 1.05, 1.1).multiplyScalar(0.7 * il)
    for (let i = 0; i < 4; i++) {
      const lp = lamps[i]
      if (lp) {
        const h = LAMP_HEAD(lp)
        P[4 + i].set(h[0], h[1] - 0.8, h[2])
        C[4 + i].set(1.4, 0.9, 0.5).multiplyScalar(1.6 * look.street)
      } else C[4 + i].set(0, 0, 0)
    }
    const ambient = new THREE.Color(look.hemiSky).multiplyScalar(0.05 + look.hemi * 0.08)
    runtime.ambient.set(ambient.r, ambient.g, ambient.b)
  })

  const interiorSpots: [number, number][] = [[-4.2, -4.6], [0.4, -4.6], [4.4, -4.6], [-2, -8.2]]
  const eaveSpots: [number, number][] = [[-3, 0.6], [DOOR.cx, 0.6]]

  return (
    <group>
      <hemisphereLight ref={hemi} args={['#1d2740', '#050505', 0.2]} />
      {interiorSpots.map(([x, z], i) => (
        <spotLight
          key={i}
          ref={(l) => { if (l) { interior.current[i] = l; l.target.position.set(x, 0, z); l.target.updateMatrixWorld() } }}
          position={[x, 2.86, z]}
          angle={1.05}
          penumbra={0.8}
          distance={0}
          decay={2}
          color="#eef4ff"
        />
      ))}
      <rectAreaLight ref={rectFront} position={[0, 1.45, 0.12]} width={13.6} height={2.6} color="#e9f1ff" />
      <rectAreaLight ref={rectSign} position={[0.45, 3.0, EAVE.front + 0.05]} width={15} height={0.9} color="#5f9bff" />
      <rectAreaLight ref={rectSide} position={[8.05, 3.0, -4.4]} width={11} height={0.9} color="#5f9bff" />
      {eaveSpots.map(([x, z], i) => (
        <spotLight
          key={i}
          ref={(l) => { if (l) { eaves.current[i] = l; l.target.position.set(x, 0, z + 0.3); l.target.updateMatrixWorld() } }}
          position={[x, EAVE.y - 0.05, z]}
          angle={0.95}
          penumbra={0.9}
          decay={2}
          color="#f2f6ff"
          castShadow={i === 1 && shadowSize >= 2048}
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.0004}
          shadow-normalBias={0.02}
        />
      ))}
      {lamps.map((p, i) => {
        const h = LAMP_HEAD(p)
        const main = p.x === -1
        // the side-street lamp leans away from the store so it cannot leak through the wall
        const side = p.x > STORE.x1
        return (
          <spotLight
            key={i}
            ref={(l) => { if (l) { street.current[i] = l; l.target.position.set(h[0] + (side ? 3 : 0), 0, h[2] - (side ? 0 : (p.lamp ?? 0) * 2.5)); l.target.updateMatrixWorld() } }}
            position={h}
            angle={side ? 0.9 : 1.2}
            penumbra={0.65}
            decay={2}
            color="#ffb169"
            castShadow={main && shadowSize > 0}
            shadow-mapSize={[shadowSize || 512, shadowSize || 512]}
            shadow-bias={-0.0003}
            shadow-normalBias={0.03}
            shadow-camera-near={0.5}
            shadow-camera-far={40}
          />
        )
      })}
      <pointLight ref={vend} position={[-6.0, 1.1, 1.6]} distance={5} decay={2} color="#e3f1ff" />
      <pointLight ref={pole} position={[8.6, 6.2, 8.4]} distance={10} decay={2} color="#6aa6ff" />
    </group>
  )
}

/** Scene-wide fog, time-of-day lerps and shared shader clocks. */
function Environment() {
  const { scene } = useThree()
  const fog = useMemo(() => new THREE.FogExp2('#080a10', 0.03), [])
  useEffect(() => {
    scene.fog = fog
    return () => { scene.fog = null }
  }, [scene, fog])
  useFrame((st, dt) => {
    const s = settingsNow()
    const look = TIME_LOOK[s.time]
    const k = 1 - Math.exp(-dt * 3)
    fog.color.lerp(new THREE.Color(look.fog), k)
    fog.density = 0.008 + s.fog * 0.03 + s.rainAmount * 0.006
    runtime.fogDensity = fog.density
    runtime.fogColor.copy(fog.color)
    const t = st.clock.elapsedTime
    glassDropUniforms.uTime.value = t
    glassDropUniforms.uRain.value = s.rainAmount
    glassDropUniforms.uWet.value = s.wetness
    glassDropUniforms.uGlow.value.setRGB(1.3, 1.4, 1.5).multiplyScalar(0.4 + 0.6 * s.interiorLight)
    streamUniforms.uTime.value = t
    streamUniforms.uFlow.value = Math.min(1.2, 0.15 + s.rainAmount)
    streamUniforms.uCol.value.setRGB(0.55, 0.62, 0.72).multiplyScalar(0.5 + 0.5 * s.interiorLight)
    coneTime.value = t
    coneK.value = (0.04 + s.fog * 0.16 + s.rainAmount * 0.06) * look.street
  })
  return null
}

export function Atmosphere() {
  return (
    <group>
      <Environment />
      <Sky />
      <Mist />
      <Halos />
      <Lights />
    </group>
  )
}
