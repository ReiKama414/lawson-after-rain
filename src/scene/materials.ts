import * as THREE from 'three'
import { NOISE } from '../shaders/common'

/** Materials whose emissive intensity follows a control (interior fill, sign glow…). */
export const emissiveGroups = {
  interior: [] as { m: THREE.MeshStandardMaterial; base: number }[],
  sign: [] as { m: THREE.MeshStandardMaterial; base: number }[],
  street: [] as { m: THREE.MeshStandardMaterial; base: number }[],
}

const cache = new Map<string, THREE.Material>()
function once<T extends THREE.Material>(key: string, make: () => T): T {
  let m = cache.get(key) as T | undefined
  if (!m) {
    m = make()
    cache.set(key, m)
  }
  return m
}

export function std(key: string, p: THREE.MeshStandardMaterialParameters) {
  return once(key, () => new THREE.MeshStandardMaterial(p))
}

export function phys(key: string, p: THREE.MeshPhysicalMaterialParameters) {
  return once(key, () => new THREE.MeshPhysicalMaterial(p))
}

/**
 * Interior surfaces get a small self-lit term standing in for the bounce light
 * of a bright, white store; it scales with the interior light control.
 */
export function interior(key: string, p: THREE.MeshStandardMaterialParameters, fill = 0.22) {
  return once(key, () => {
    const m = new THREE.MeshStandardMaterial(p)
    if (!p.emissive) {
      m.emissive = new THREE.Color(p.color ?? 0xffffff)
      if (p.map) m.emissiveMap = p.map
    }
    emissiveGroups.interior.push({ m, base: fill })
    m.emissiveIntensity = fill
    return m
  })
}

export function glow(key: string, group: keyof typeof emissiveGroups, color: THREE.ColorRepresentation, intensity: number, map?: THREE.Texture) {
  return once(key, () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: color,
      emissiveIntensity: intensity,
      emissiveMap: map ?? null,
      roughness: 0.6,
    })
    emissiveGroups[group].push({ m, base: intensity })
    return m
  })
}

/** Glass reflection layer: black dielectric, added on top, so only fresnel reflections show. */
export function glassReflect() {
  return once('glassReflect', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0x000000,
      roughness: 0.04,
      metalness: 0,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      envMapIntensity: 1.6,
    })
    return m
  })
}

export function glassTint(opacity = 0.07) {
  return once('glassTint' + opacity, () =>
    new THREE.MeshBasicMaterial({ color: 0x9fb4c0, transparent: true, opacity, depthWrite: false }),
  )
}

/** Water drops beading and sliding down a window, in world-space meters. */
export const glassDropUniforms = {
  uTime: { value: 0 },
  uRain: { value: 1 },
  uWet: { value: 1 },
  uGlow: { value: new THREE.Color(1.6, 1.7, 1.8) },
}

export function glassDrops(axis: 'x' | 'z') {
  return once('glassDrops' + axis, () =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: glassDropUniforms,
      defines: axis === 'x' ? { AXIS_X: 1 } : {},
      vertexShader: /* glsl */ `
        varying vec2 vP;
        varying vec3 vW;
        void main(){
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xyz;
          #ifdef AXIS_X
            vP = vec2(w.z, w.y);
          #else
            vP = vec2(w.x, w.y);
          #endif
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        ${NOISE}
        uniform float uTime, uRain, uWet;
        uniform vec3 uGlow;
        varying vec2 vP;
        varying vec3 vW;
        // static beads
        float beads(vec2 uv, float sc, float dens){
          vec2 q = uv * sc;
          vec2 id = floor(q);
          vec2 f = fract(q) - 0.5;
          vec2 h = hash22(id);
          vec2 c = (h - 0.5) * 0.6;
          float r = 0.12 + 0.2 * hash12(id + 4.7);
          float d = length(f - c);
          return smoothstep(r, r * 0.6, d) * step(hash12(id + 1.3), dens);
        }
        // sliding drops with trails
        vec2 sliders(vec2 uv, float t){
          float colW = 0.11;
          float cx = floor(uv.x / colW);
          float h = hash11(cx * 1.7);
          float speed = 0.25 + h * 0.5;
          float x = (fract(uv.x / colW) - 0.5) * colW;
          float y = uv.y + t * speed + h * 9.0;
          float cell = 2.2;
          float cy = floor(y / cell);
          float ly = fract(y / cell) * cell; // 0..cell, drop head near small ly
          float wig = sin(uv.y * 9.0 + cx) * 0.012 + sin(uv.y * 23.0 + h * 5.0) * 0.004;
          float present = step(hash12(vec2(cx, cy)), 0.5);
          float head = length(vec2((x - wig) * 1.0, (ly - 0.12) * 0.75));
          float drop = smoothstep(0.018, 0.012, head);
          float trail = smoothstep(0.006, 0.002, abs(x - wig)) * smoothstep(0.12, 0.2, ly) * smoothstep(1.4, 0.2, ly);
          float tb = beads(vec2(uv.x, ly + cy * 3.0), 60.0, 0.6) * trail * 2.0;
          return vec2(drop, max(trail * 0.35, tb)) * present;
        }
        void main(){
          vec2 uv = vP;
          float t = uTime;
          float b = beads(uv, 38.0, 0.25 * uWet) + beads(uv + 3.1, 70.0, 0.22 * uWet) * 0.8;
          vec2 s = sliders(uv, t) * step(0.02, uRain + uWet * 0.2);
          float drop = max(b * 0.7, s.x);
          float trail = s.y;
          float m = clamp(drop + trail, 0.0, 1.0);
          float rim = smoothstep(0.2, 0.6, m) * (1.0 - smoothstep(0.6, 1.0, m));
          vec3 c = uGlow * (0.18 * m + 0.35 * rim);
          float a = m * 0.4;
          float fade = smoothstep(0.08, 0.3, vW.y);
          gl_FragColor = vec4(c, a * fade);
        }`,
    }),
  )
}

/** Thin falling water column (gutter overflow, downspout outlet). */
export const streamUniforms = { uTime: { value: 0 }, uFlow: { value: 1 }, uCol: { value: new THREE.Color(0.6, 0.7, 0.8) } }
export function streamMaterial() {
  return once('stream', () =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: streamUniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){
          vUv = uv;
          vec4 w = modelMatrix * vec4(position, 1.0);
          vN = normalize(mat3(modelMatrix) * normal);
          vV = normalize(cameraPosition - w.xyz);
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        ${NOISE}
        uniform float uTime, uFlow; uniform vec3 uCol;
        varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){
          float n = vnoise(vec2(vUv.x * 12.0, vUv.y * 6.0 + uTime * 9.0));
          float n2 = vnoise(vec2(vUv.x * 30.0, vUv.y * 14.0 + uTime * 13.0));
          float edge = pow(max(1.0 - abs(dot(vN, vV)), 0.0), 1.5);
          float a = (0.25 + 0.6 * n * n2 + edge * 0.6) * uFlow * smoothstep(0.0, 0.05, vUv.y);
          gl_FragColor = vec4(uCol * a, a);
        }`,
    }),
  )
}

/** Soft volumetric-looking light cone with rain sparkle inside. */
export function coneMaterial(color: THREE.ColorRepresentation) {
  return once('cone' + String(color), () =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uCol: { value: new THREE.Color(color) }, uK: coneK, uTime: coneTime },
      vertexShader: /* glsl */ `
        varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW;
        void main(){
          vUv = uv;
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xyz;
          vN = normalize(mat3(modelMatrix) * normal);
          vV = normalize(cameraPosition - w.xyz);
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        ${NOISE}
        uniform vec3 uCol; uniform float uK, uTime;
        varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW;
        void main(){
          float facing = abs(dot(normalize(vN), vV));
          float core = pow(facing, 2.0);
          float along = pow(clamp(vUv.y, 0.0, 1.0), 1.6);
          float streak = 0.75 + 0.5 * vnoise(vec2(vW.x * 9.0 + vW.z * 9.0, vW.y * 1.5 + uTime * 9.0));
          float a = core * along * uK * streak;
          gl_FragColor = vec4(uCol * a, a);
        }`,
    }),
  )
}
export const coneTime = { value: 0 }

export const coneK = { value: 0.3 }
