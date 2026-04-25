import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { NOISE, OCCLUDERS, RAIN_LIGHTS } from '../shaders/common'
import { CAR, EAVE, LAYER_FX, runtime, STORE } from './layout'
import { QUALITY_SPECS, settingsNow, useApp } from '../state/store'

function lightUniforms() {
  return {
    uLPos: { value: runtime.rainLights.pos },
    uLCol: { value: runtime.rainLights.col },
    uAmbient: { value: runtime.ambient },
    uFog: { value: 0.03 },
    uCarBox: { value: new THREE.Vector4() },
  }
}

function updateCommon(u: Record<string, THREE.IUniform>) {
  const s = settingsNow()
  u.uFog.value = runtime.fogDensity
  const cb = u.uCarBox.value as THREE.Vector4
  if (s.showCar) cb.set(CAR.x - CAR.wid / 2, CAR.z - CAR.len / 2, CAR.x + CAR.wid / 2, CAR.z + CAR.len / 2)
  else cb.set(0, 0, 0, 0)
}

function quadInstances(count: number, seed: number, extra?: (g: THREE.InstancedBufferGeometry) => void) {
  const base = new THREE.PlaneGeometry(1, 1)
  const g = new THREE.InstancedBufferGeometry()
  g.index = base.index
  g.setAttribute('position', base.getAttribute('position'))
  g.setAttribute('uv', base.getAttribute('uv'))
  const a = new Float32Array(count * 4)
  let s = seed
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < a.length; i++) a[i] = rnd()
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(a, 4))
  g.instanceCount = count
  extra?.(g)
  return g
}

const RAIN_VERT = /* glsl */ `
${OCCLUDERS}
${RAIN_LIGHTS}
uniform float uTime, uSpeed, uRadius, uInner, uHeight, uAmount, uLen, uWidth, uFog, uBright;
uniform vec2 uWind;
attribute vec4 aSeed;
varying vec2 vUv;
varying vec3 vCol;
varying float vA;
void main(){
  vUv = uv;
  float speed = uSpeed * (0.82 + 0.36 * aSeed.w);
  vec3 vel = vec3(uWind.x, -speed, uWind.y);
  float H = uHeight;
  float y = mod(aSeed.y * H - uTime * speed, H);
  vec2 box = vec2(uRadius * 2.0);
  vec2 base = aSeed.xz * box;
  vec2 drift = uWind * ((H - y) / speed);
  vec2 xz = cameraPosition.xz + (fract((base + drift - cameraPosition.xz) / box) - 0.5) * box;
  vec3 p = vec3(xz.x, y, xz.y);
  float vis = step(aSeed.w * 0.999, uAmount) ;
  float dxz = length(xz - cameraPosition.xz);
  vis *= step(uInner, dxz) * step(dxz, uRadius);
  vis *= step(floorAt(xz), y);
  vec3 dir = normalize(vel);
  vec3 toCam = normalize(cameraPosition - p);
  vec3 side = normalize(cross(dir, toCam));
  float len = uLen * (0.7 + 0.6 * fract(aSeed.w * 13.7));
  vec3 wp = p + side * position.x * uWidth + dir * position.y * len;
  float dist = length(cameraPosition - wp);
  vCol = particleLight(p) * uBright;
  vA = vis * exp(-dist * uFog * 0.6) * smoothstep(0.25, 1.2, dist);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  if (vis < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`

const RAIN_FRAG = /* glsl */ `
varying vec2 vUv;
varying vec3 vCol;
varying float vA;
uniform float uAlpha;
void main(){
  float x = abs(vUv.x * 2.0 - 1.0);
  float body = pow(max(1.0 - x, 0.0), 1.6);
  float taper = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.75, vUv.y);
  float a = body * taper * vA * uAlpha;
  if (a < 0.002) discard;
  gl_FragColor = vec4(vCol * a, a);
}`

interface Layer { radius: number; inner: number; share: number; len: number; width: number; alpha: number; bright: number }
const LAYERS: Layer[] = [
  { radius: 5, inner: 0, share: 0.12, len: 0.38, width: 0.007, alpha: 0.38, bright: 0.9 },
  { radius: 22, inner: 5, share: 0.58, len: 0.6, width: 0.016, alpha: 0.42, bright: 1.0 },
  { radius: 70, inner: 22, share: 0.3, len: 1.1, width: 0.06, alpha: 0.18, bright: 0.8 },
]

function RainLayer({ layer, count, seed }: { layer: Layer; count: number; seed: number }) {
  const geo = useMemo(() => quadInstances(count, seed), [count, seed])
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: RAIN_VERT,
        fragmentShader: RAIN_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        uniforms: {
          ...lightUniforms(),
          uTime: { value: 0 },
          uSpeed: { value: 9 },
          uRadius: { value: layer.radius },
          uInner: { value: layer.inner },
          uHeight: { value: 14 },
          uAmount: { value: 1 },
          uLen: { value: layer.len },
          uWidth: { value: layer.width },
          uAlpha: { value: layer.alpha },
          uBright: { value: layer.bright },
          uWind: { value: new THREE.Vector2(0.6, 0.25) },
        },
      }),
    [layer],
  )
  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])
  useFrame((state) => {
    const s = settingsNow()
    const u = mat.uniforms
    u.uTime.value = state.clock.elapsedTime
    u.uSpeed.value = 9.5 * s.rainSpeed
    u.uAmount.value = Math.min(1, s.rainAmount)
    u.uAlpha.value = layer.alpha * (s.rainAmount > 1 ? 1 + (s.rainAmount - 1) * 0.8 : 1)
    u.uLen.value = layer.len * s.rainSpeed
    ;(u.uWind.value as THREE.Vector2).set(0.5 + s.rainAmount * 0.4, 0.2)
    updateCommon(u)
  })
  return <mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={5} layers={LAYER_FX} />
}

const SPLASH_VERT = /* glsl */ `
${OCCLUDERS}
${RAIN_LIGHTS}
${NOISE}
uniform float uTime, uRadius, uAmount, uFog, uLife;
attribute vec4 aSeed;
varying vec2 vUv;
varying vec3 vCol;
varying float vA, vPh, vSeed;
void main(){
  vUv = uv;
  float t = uTime / uLife + aSeed.x * 7.0;
  float cyc = floor(t);
  vPh = fract(t);
  vec2 h = hash22(vec2(cyc, aSeed.y * 113.0));
  float rr = sqrt(h.x) * uRadius;
  float an = h.y * 6.2831;
  vec2 xz = floor(cameraPosition.xz * 0.5) * 2.0 + vec2(cos(an), sin(an)) * rr;
  float y = floorAt(xz);
  float vis = step(aSeed.w, uAmount);
  if (y > 3.0) vis = 0.0;
  // splashes only on the outside, not under the eave
  if (y > 2.0 && y < 3.0) vis = 0.0;
  vec3 p = vec3(xz.x, y + 0.002, xz.y);
  vSeed = aSeed.z;
  float size = (0.08 + 0.1 * aSeed.z) * (0.6 + 0.8 * vPh);
  vec3 toCam = cameraPosition - p;
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toCam));
  vec3 wp = p + right * position.x * size * 2.0 + vec3(0.0, 1.0, 0.0) * (position.y + 0.5) * size;
  float dist = length(cameraPosition - wp);
  vCol = particleLight(p + vec3(0.0, 0.2, 0.0));
  vA = vis * exp(-dist * uFog * 0.7) * smoothstep(0.4, 1.0, dist);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  if (vis < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`

const SPLASH_FRAG = /* glsl */ `
${NOISE}
varying vec2 vUv;
varying vec3 vCol;
varying float vA, vPh, vSeed;
void main(){
  vec2 p = vec2(vUv.x * 2.0 - 1.0, vUv.y);
  float a = 0.0;
  // crown droplets thrown on parabolic arcs
  for (int i = 0; i < 7; i++){
    float fi = float(i);
    float ang = (fi / 6.0 - 0.5) * 2.4 + (hash11(fi + vSeed * 31.0) - 0.5) * 0.4;
    float v = 0.6 + 0.4 * hash11(fi * 3.3 + vSeed * 17.0);
    float t = vPh;
    vec2 c = vec2(sin(ang) * v * t * 0.9, (cos(ang) * v * 1.6 * t - 1.8 * t * t) * 0.9);
    float d = length((p - c) * vec2(1.0, 0.8));
    a += smoothstep(0.08, 0.0, d);
  }
  // base sheet
  float sheet = smoothstep(0.12, 0.0, abs(p.y - 0.02)) * smoothstep(0.3 + vPh * 0.7, 0.0, abs(p.x)) * (1.0 - vPh);
  a += sheet * 0.8;
  a *= (1.0 - vPh) * vA * 0.55;
  if (a < 0.003) discard;
  gl_FragColor = vec4(vCol * a * 1.3, a);
}`

function Splashes({ count }: { count: number }) {
  const geo = useMemo(() => quadInstances(count, 99), [count])
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SPLASH_VERT,
        fragmentShader: SPLASH_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        uniforms: { ...lightUniforms(), uTime: { value: 0 }, uRadius: { value: 16 }, uAmount: { value: 1 }, uLife: { value: 0.32 } },
      }),
    [],
  )
  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])
  useFrame((state) => {
    const s = settingsNow()
    mat.uniforms.uTime.value = state.clock.elapsedTime
    mat.uniforms.uAmount.value = Math.min(1, s.rainAmount)
    updateCommon(mat.uniforms)
  })
  return <mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={6} layers={LAYER_FX} />
}

/** Drips falling off the eave edges, plus their impacts on the ground. */
const DRIP_VERT = /* glsl */ `
${RAIN_LIGHTS}
uniform float uTime, uAmount, uFog, uRate;
uniform vec4 uEdgeA, uEdgeB; // segment endpoints xz (A: front, B: side)
uniform float uTop;
attribute vec4 aSeed;
varying vec2 vUv;
varying vec3 vCol;
varying float vA, vMode, vPh;
void main(){
  vUv = uv;
  float fallT = sqrt(2.0 * uTop / 9.8);
  float period = fallT + 0.25 + aSeed.z * 1.5 / max(uRate, 0.05);
  float t = uTime + aSeed.x * 37.0;
  float ph = mod(t, period);
  float cyc = floor(t / period);
  float r = fract(sin(cyc * 12.9898 + aSeed.y * 78.233) * 43758.5453);
  vec4 e = aSeed.w < 0.6 ? uEdgeA : uEdgeB;
  vec2 xz = mix(e.xy, e.zw, fract(aSeed.y + r * 0.03));
  float vis = step(aSeed.z, uAmount);
  vec3 p; vec3 wp;
  vec3 toCam;
  if (ph < fallT){
    vMode = 0.0;
    float y = uTop - 0.5 * 9.8 * ph * ph;
    float v = 9.8 * ph;
    p = vec3(xz.x, y, xz.y);
    toCam = normalize(cameraPosition - p);
    vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), toCam));
    wp = p + side * position.x * 0.012 + vec3(0.0, 1.0, 0.0) * position.y * (0.05 + v * 0.03);
    vPh = 0.0;
  } else {
    vMode = 1.0;
    vPh = clamp((ph - fallT) / 0.3, 0.0, 1.0);
    p = vec3(xz.x, 0.003, xz.y);
    toCam = cameraPosition - p;
    vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toCam));
    float sz = 0.16 * (0.6 + 0.8 * vPh);
    wp = p + right * position.x * sz * 2.0 + vec3(0.0, 1.0, 0.0) * (position.y + 0.5) * sz;
    if (vPh >= 1.0) vis = 0.0;
  }
  float dist = length(cameraPosition - wp);
  vCol = particleLight(p);
  vA = vis * exp(-dist * uFog * 0.6) * smoothstep(0.3, 1.0, dist);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  if (vis < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`

const DRIP_FRAG = /* glsl */ `
varying vec2 vUv;
varying vec3 vCol;
varying float vA, vMode, vPh;
void main(){
  float a;
  if (vMode < 0.5){
    float x = abs(vUv.x * 2.0 - 1.0);
    a = (1.0 - x) * smoothstep(0.0, 0.4, vUv.y) * 0.8;
  } else {
    vec2 p = vec2(vUv.x * 2.0 - 1.0, vUv.y);
    float ring = smoothstep(0.1, 0.0, abs(length(p * vec2(1.0, 2.5)) - vPh * 0.8)) * step(p.y, 0.25);
    float spray = smoothstep(0.1, 0.0, length(p - vec2(0.0, vPh * 0.7 - vPh * vPh * 0.6))) ;
    a = (ring * 0.7 + spray) * (1.0 - vPh) * 0.7;
  }
  a *= vA;
  if (a < 0.003) discard;
  gl_FragColor = vec4(vCol * a * 1.4, a);
}`

function EaveDrips({ count }: { count: number }) {
  const geo = useMemo(() => quadInstances(count, 7), [count])
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: DRIP_VERT,
        fragmentShader: DRIP_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        uniforms: {
          ...lightUniforms(),
          uTime: { value: 0 },
          uAmount: { value: 1 },
          uRate: { value: 1 },
          uTop: { value: EAVE.y - 0.04 },
          uEdgeA: { value: new THREE.Vector4(STORE.x0 + 0.05, EAVE.front + 0.02, STORE.x1 - 0.05, EAVE.front + 0.02) },
          uEdgeB: { value: new THREE.Vector4(STORE.x1 + EAVE.side + 0.02, STORE.z0 + 0.1, STORE.x1 + EAVE.side + 0.02, 0.0) },
        },
      }),
    [],
  )
  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])
  useFrame((state) => {
    const s = settingsNow()
    mat.uniforms.uTime.value = state.clock.elapsedTime
    // water keeps dripping a little after the rain stops
    mat.uniforms.uAmount.value = Math.max(0.12, Math.min(1, s.rainAmount * 1.2))
    mat.uniforms.uRate.value = Math.max(0.15, s.rainAmount)
    updateCommon(mat.uniforms)
  })
  return <mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={6} layers={LAYER_FX} />
}

export function Rain() {
  const quality = useApp((s) => s.quality)
  const spec = QUALITY_SPECS[quality]
  return (
    <group>
      {LAYERS.map((l, i) => (
        <RainLayer key={`${quality}-${i}`} layer={l} count={Math.floor(spec.rain * l.share)} seed={1234 + i * 77} />
      ))}
      <Splashes key={'s' + quality} count={spec.splash} />
      <EaveDrips count={quality === 'low' ? 140 : 320} />
    </group>
  )
}
