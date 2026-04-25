import { Suspense, useEffect } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import { World } from './scene/World'
import { Panel } from './ui/Panel'
import { QUALITY_SPECS, useApp, type Quality } from './state/store'

function detectQuality(gl: THREE.WebGLRenderer): Quality {
  const ctx = gl.getContext()
  const ext = ctx.getExtension('WEBGL_debug_renderer_info')
  const name = String(ext ? ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ctx.getParameter(ctx.RENDERER)).toLowerCase()
  if (/rtx|radeon rx|geforce gtx 1[06-9]|arc/.test(name)) return 'high'
  if (/swiftshader|llvmpipe|software/.test(name)) return 'low'
  return 'medium'
}

export default function App() {
  const quality = useApp((s) => s.quality)
  const uiHidden = useApp((s) => s.uiHidden)
  const dpr = Math.min(window.devicePixelRatio || 1, QUALITY_SPECS[quality].dpr)
  const shadows = QUALITY_SPECS[quality].shadows > 0

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return
      if (e.code === 'KeyH') useApp.getState().toggleUi()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className={uiHidden ? 'app pure' : 'app'}>
      <Canvas
        flat
        dpr={dpr}
        shadows={shadows ? 'soft' : false}
        camera={{ fov: 38, near: 0.1, far: 600, position: [-16, 3.2, 19] }}
        gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.NoToneMapping
          gl.outputColorSpace = THREE.SRGBColorSpace
          useApp.getState().setAutoDetected(detectQuality(gl))
        }}
      >
        <Suspense fallback={null}>
          <World />
        </Suspense>
      </Canvas>
      <Panel />
    </div>
  )
}
