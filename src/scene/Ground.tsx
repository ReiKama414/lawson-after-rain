import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { NOISE } from '../shaders/common'
import { GROUND_MAP, LAYER_FLOOR, STORE } from './layout'
import { floorTileTexture, groundTextures } from './textures'
import { QUALITY_SPECS, settingsNow, useApp } from '../state/store'

/** Uniforms shared by every planar-reflective floor at y≈0. */
const shared = {
  uReflect: { value: null as THREE.Texture | null },
  uTexMatrix: { value: new THREE.Matrix4() },
  uTime: { value: 0 },
  uWet: { value: 1 },
  uRain: { value: 1 },
  uReflRes: { value: new THREE.Vector2(512, 512) },
}

function makeFloorMaterial(indoor: boolean, taps: number) {
  const { albedo, puddles } = groundTextures()
  // canvas rows run along +Z, so keep them unflipped for world-space lookup
  for (const t of [albedo, puddles]) if (t.flipY) { t.flipY = false; t.needsUpdate = true }
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 })
  const uniforms = {
    ...shared,
    uAlbedo: { value: indoor ? floorTileTexture() : albedo },
    uPuddle: { value: puddles },
    uMap: { value: new THREE.Vector3(GROUND_MAP.x0, GROUND_MAP.z0, GROUND_MAP.size) },
  }
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.defines = { ...(shader.defines ?? {}), TAPS: taps, ...(indoor ? { INDOOR: 1 } : {}) }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        uniform mat4 uTexMatrix;
        varying vec3 vWPos;
        varying vec4 vRefl;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp4 = modelMatrix * vec4(transformed, 1.0);
        vWPos = wp4.xyz;
        vRefl = uTexMatrix * wp4;`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uReflect, uAlbedo, uPuddle;
        uniform vec3 uMap;
        uniform float uTime, uWet, uRain;
        uniform vec2 uReflRes;
        varying vec3 vWPos;
        varying vec4 vRefl;
        ${NOISE}
        // Expanding rings from raindrop impacts, returns height-derivative (dx, dz).
        vec2 ripples(vec2 p, float t){
          vec2 g = vec2(0.0);
          for (int layer = 0; layer < 2; layer++){
            float sc = layer == 0 ? 4.3 : 6.1;
            vec2 q = p * sc + float(layer) * 7.31;
            vec2 id = floor(q);
            for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){
              vec2 cid = id + vec2(i, j);
              vec2 h = hash22(cid);
              float speed = 1.0 + h.x * 0.6;
              float ph = fract(t * speed * 0.9 + h.y);
              vec2 c = cid + 0.2 + 0.6 * hash22(cid + 3.1);
              vec2 d = q - c;
              float r = length(d);
              float radius = ph * 0.6;
              float x = r - radius;
              float ring = sin(x * 40.0) * exp(-x * x * 140.0) * (1.0 - ph) * (1.0 - ph);
              g += ring * d / max(r, 1e-3) * step(hash12(cid + 9.7), uRain);
            }
          }
          return g;
        }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        #ifdef INDOOR
          vec3 alb = texture2D(uAlbedo, vWPos.xz / 1.2).rgb;
          float puddle = 0.0;
          float wet = 0.0;
        #else
          vec2 guv = (vWPos.xz - uMap.xy) / uMap.z;
          vec3 alb = texture2D(uAlbedo, guv).rgb;
          float inside = step(0.0, guv.x) * step(guv.x, 1.0) * step(0.0, guv.y) * step(guv.y, 1.0);
          alb = mix(vec3(0.16), alb, inside);
          float pmap = texture2D(uPuddle, guv).r * inside;
          float n = fbm(vWPos.xz * 0.45);
          float n2 = vnoise(vWPos.xz * 3.1);
          float pv = pmap * 0.85 + n * 0.55 + n2 * 0.08 - 0.25;
          float th = 1.02 - uWet * 0.5;
          float puddle = smoothstep(th, th + 0.04, pv) * step(0.05, uWet);
          float wet = clamp(uWet * (0.75 + 0.5 * n), 0.0, 1.0);
          alb *= mix(1.0, 0.3, wet);
          alb = mix(alb, alb * 0.35, puddle);
        #endif
        diffuseColor.rgb *= alb;`)
      .replace('#include <roughnessmap_fragment>', `
        float grain = vnoise(vWPos.xz * 23.0);
        #ifdef INDOOR
          float roughnessFactor = 0.22 + grain * 0.05;
        #else
          float roughnessFactor = mix(mix(0.88, 0.38, wet) * (0.85 + 0.3 * grain), 0.03, puddle);
        #endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 slope = vec2(0.0);
        #ifndef INDOOR
          float g1 = vnoise(vWPos.xz * 31.0), g2 = vnoise(vWPos.xz * 31.0 + vec2(0.05, 0.0)), g3 = vnoise(vWPos.xz * 31.0 + vec2(0.0, 0.05));
          slope += vec2(g2 - g1, g3 - g1) * 2.2 * (1.0 - puddle);
          if (uRain > 0.01) slope += ripples(vWPos.xz, uTime) * (0.05 + 0.25 * puddle) * min(1.0, uRain * 1.6);
        #endif
        vec3 nW = normalize(vec3(-slope.x, 1.0, -slope.y));
        normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);`)
      .replace('#include <opaque_fragment>', `
        {
          vec3 V = normalize(cameraPosition - vWPos);
          float cosT = clamp(dot(V, nW), 0.0, 1.0);
          float F = 0.02 + 0.98 * pow(1.0 - cosT, 5.0);
          vec2 ruv = vRefl.xy / vRefl.w + nW.xz * vec2(0.6, 0.6) * (0.04 + 0.1 * puddle);
          #ifdef INDOOR
            float spread = 0.012;
            float amt = mix(0.06, 0.6, F);
          #else
            float spread = mix(0.04, 0.0015, puddle) * (0.6 + 0.4 * (1.0 - wet));
            float amt = mix(wet * mix(0.03, 0.45, F), mix(0.3, 1.0, F), puddle);
          #endif
          vec3 refl = vec3(0.0);
          float wsum = 0.0;
          for (int i = 0; i < TAPS; i++){
            float k = (float(i) + hash12(gl_FragCoord.xy + float(i)) ) / float(TAPS);
            float w = 1.0 - k * 0.7;
            vec2 o = vec2((hash12(gl_FragCoord.yx + float(i) * 3.7) - 0.5) * spread * 0.25, -k * spread * 1.6 + spread * 0.25);
            refl += texture2D(uReflect, ruv + o).rgb * w;
            wsum += w;
          }
          refl /= wsum;
          // in standing water the planar reflection stands in for analytic specular
          outgoingLight -= totalSpecular * puddle * 0.85;
          outgoingLight += refl * amt;
        }
        #include <opaque_fragment>`)
  }
  mat.customProgramCacheKey = () => `floor-${indoor}-${taps}`
  return mat
}

/** Planar reflection pass + outdoor ground and indoor polished floor. */
export function Ground() {
  const { gl, scene, camera, size } = useThree()
  const quality = useApp((s) => s.quality)
  const spec = QUALITY_SPECS[quality]
  const outdoor = useMemo(() => makeFloorMaterial(false, spec.reflectTaps), [spec.reflectTaps])
  const indoor = useMemo(() => makeFloorMaterial(true, Math.max(4, spec.reflectTaps - 2)), [spec.reflectTaps])
  const groundRef = useRef<THREE.Mesh>(null!)
  const floorRef = useRef<THREE.Mesh>(null!)

  const rt = useMemo(
    () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: true, samples: 0 }),
    [],
  )
  useEffect(() => {
    const dpr = gl.getPixelRatio()
    const w = Math.max(64, Math.floor(size.width * dpr * spec.reflection))
    const h = Math.max(64, Math.floor(size.height * dpr * spec.reflection))
    rt.setSize(w, h)
    shared.uReflRes.value.set(w, h)
  }, [size, spec.reflection, gl, rt])
  useEffect(() => () => rt.dispose(), [rt])

  const tmp = useMemo(
    () => ({
      cam: new THREE.PerspectiveCamera(),
      view: new THREE.Vector3(),
      target: new THREE.Vector3(),
      look: new THREE.Vector3(),
      rot: new THREE.Matrix4(),
      plane: new THREE.Plane(),
      clip: new THREE.Vector4(),
      q: new THREE.Vector4(),
      n: new THREE.Vector3(0, 1, 0),
      bias: new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1),
    }),
    [],
  )

  useEffect(() => {
    tmp.cam.layers.set(0)
    groundRef.current.layers.set(LAYER_FLOOR)
    floorRef.current.layers.set(LAYER_FLOOR)
    camera.layers.enable(LAYER_FLOOR)
  }, [camera, tmp])

  useFrame((state) => {
    const s = settingsNow()
    shared.uTime.value = state.clock.elapsedTime
    shared.uWet.value = s.wetness
    shared.uRain.value = s.rainAmount
    shared.uReflect.value = rt.texture

    const cam = camera as THREE.PerspectiveCamera
    const { view: camPos, target, look, rot, plane, clip, q, n } = tmp
    const vcam = tmp.cam
    camPos.setFromMatrixPosition(cam.matrixWorld)
    if (camPos.y < 0.01) return
    // mirror camera across y = 0
    rot.extractRotation(cam.matrixWorld)
    look.set(0, 0, -1).applyMatrix4(rot).add(camPos)
    target.set(look.x, -look.y, look.z)
    vcam.position.set(camPos.x, -camPos.y, camPos.z)
    vcam.up.set(0, 1, 0).applyMatrix4(rot).reflect(n)
    vcam.lookAt(target)
    vcam.far = cam.far
    vcam.near = cam.near
    vcam.updateMatrixWorld()
    vcam.projectionMatrix.copy(cam.projectionMatrix)
    vcam.matrixWorldInverse.copy(vcam.matrixWorld).invert()

    shared.uTexMatrix.value.copy(tmp.bias).multiply(vcam.projectionMatrix).multiply(vcam.matrixWorldInverse)

    // oblique near plane so nothing below the floor leaks into the reflection
    plane.set(n, 0)
    plane.applyMatrix4(vcam.matrixWorldInverse)
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant)
    const pm = vcam.projectionMatrix.elements
    q.x = (Math.sign(clip.x) + pm[8]) / pm[0]
    q.y = (Math.sign(clip.y) + pm[9]) / pm[5]
    q.z = -1
    q.w = (1 + pm[10]) / pm[14]
    clip.multiplyScalar(2 / clip.dot(q))
    pm[2] = clip.x
    pm[6] = clip.y
    pm[10] = clip.z + 1 - 0.003
    pm[14] = clip.w
    vcam.projectionMatrixInverse.copy(vcam.projectionMatrix).invert()

    const prevTarget = gl.getRenderTarget()
    const prevShadow = gl.shadowMap.autoUpdate
    gl.shadowMap.autoUpdate = false
    gl.setRenderTarget(rt)
    gl.clear()
    gl.render(scene, vcam)
    gl.setRenderTarget(prevTarget)
    gl.shadowMap.autoUpdate = prevShadow
  }, -2)

  return (
    <group>
      <mesh ref={groundRef} rotation-x={-Math.PI / 2} material={outdoor} receiveShadow>
        <planeGeometry args={[240, 240, 1, 1]} />
      </mesh>
      <mesh
        ref={floorRef}
        rotation-x={-Math.PI / 2}
        position={[(STORE.x0 + STORE.x1) / 2, 0.012, (STORE.z0 + STORE.z1) / 2]}
        material={indoor}
        receiveShadow
      >
        <planeGeometry args={[STORE.x1 - STORE.x0 - 0.3, STORE.z1 - STORE.z0 - 0.3]} />
      </mesh>
    </group>
  )
}
