import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Bloom, DepthOfField, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing'
import { BlendFunction, DepthOfFieldEffect, Effect, ToneMappingMode, type BloomEffect } from 'postprocessing'
import * as THREE from 'three'
import { QUALITY_SPECS, settingsNow, useApp } from '../state/store'
import { runtime } from './layout'

/** Exposure, white balance and saturation applied in linear HDR, before tone mapping. */
class GradeEffect extends Effect {
  constructor() {
    super(
      'GradeEffect',
      /* glsl */ `
      uniform float uExposure, uTemp, uSat;
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor){
        vec3 c = inputColor.rgb * uExposure;
        c *= vec3(1.0 + uTemp * 0.12, 1.0 + uTemp * 0.02, 1.0 - uTemp * 0.14);
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(vec3(l), c, uSat);
        // lift the deepest shadows toward a cold blue, like night film stock
        c += vec3(0.0015, 0.0025, 0.005) * (1.0 - smoothstep(0.0, 0.05, l));
        outputColor = vec4(max(c, 0.0), inputColor.a);
      }`,
      {
        uniforms: new Map<string, THREE.Uniform>([
          ['uExposure', new THREE.Uniform(1)],
          ['uTemp', new THREE.Uniform(0)],
          ['uSat', new THREE.Uniform(1)],
        ]),
      },
    )
  }
}

export function Effects() {
  const quality = useApp((s) => s.quality)
  const dof = useApp((s) => s.settings.dof)
  const spec = QUALITY_SPECS[quality]
  const grade = useMemo(() => new GradeEffect(), [])
  const bloom = useRef<BloomEffect>(null)
  const dofRef = useRef<DepthOfFieldEffect>(null)

  useFrame(() => {
    const s = settingsNow()
    grade.uniforms.get('uExposure')!.value = s.exposure * 0.9
    grade.uniforms.get('uTemp')!.value = s.temperature
    grade.uniforms.get('uSat')!.value = s.saturation
    if (bloom.current) bloom.current.intensity = s.bloom
    if (dofRef.current) {
      dofRef.current.target = runtime.cameraTarget
      dofRef.current.bokehScale = 1 + s.dofStrength * 4.5
    }
  })

  return (
    <EffectComposer multisampling={spec.msaa} frameBufferType={THREE.HalfFloatType}>
      <>{dof && <DepthOfField ref={dofRef} worldFocusRange={11} bokehScale={3} resolutionScale={0.5} />}</>
      <Bloom ref={bloom} mipmapBlur intensity={0.9} luminanceThreshold={0.85} luminanceSmoothing={0.35} radius={0.75} levels={quality === 'low' ? 5 : 7} />
      <primitive object={grade} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.28} darkness={0.62} />
      <Noise premultiply blendFunction={BlendFunction.SCREEN} opacity={0.05} />
    </EffectComposer>
  )
}
