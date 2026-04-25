import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Environment, Lightformer, PerformanceMonitor } from '@react-three/drei'
import { Atmosphere } from './Atmosphere'
import { Building } from './Building'
import { CameraRig } from './CameraRig'
import { Effects } from './Effects'
import { Ground } from './Ground'
import { Interior } from './Interior'
import { Props } from './Props'
import { Rain } from './Rain'
import { Street } from './Street'
import { useApp, type Quality } from '../state/store'
import { LAYER_FX } from './layout'

const ORDER: Quality[] = ['low', 'medium', 'high', 'ultra']

function FpsMeter() {
  const acc = useRef({ t: 0, n: 0 })
  useFrame((st, dt) => {
    st.camera.layers.enable(LAYER_FX)
    const a = acc.current
    a.t += dt
    a.n++
    if (a.t > 0.5) {
      useApp.getState().setFps(Math.round(a.n / a.t))
      a.t = 0
      a.n = 0
    }
  })
  return null
}

/** Night-street reflection environment: storefront glow, blue sign, warm lamps. */
function ReflectionEnv() {
  return (
    <Environment resolution={256} frames={1} environmentIntensity={0.45}>
      <color attach="background" args={['#05070c']} />
      <Lightformer form="rect" intensity={2.2} color="#eef4ff" position={[0, 1.6, -9]} scale={[16, 3, 1]} />
      <Lightformer form="rect" intensity={4} color="#2f78ff" position={[0, 3.6, -9]} scale={[16, 0.9, 1]} />
      <Lightformer form="circle" intensity={9} color="#ffb169" position={[-1, 7, 12]} scale={1.2} />
      <Lightformer form="circle" intensity={7} color="#ffb169" position={[-12, 7, 9]} scale={1.0} />
      <Lightformer form="circle" intensity={7} color="#ffb169" position={[16, 7, 14]} scale={1.0} />
      <Lightformer form="rect" intensity={1.2} color="#dbeaff" position={[-8, 1, 3]} scale={[1.8, 1.8, 1]} />
      <Lightformer form="ring" intensity={0.25} color="#33405a" position={[0, 30, 0]} scale={40} />
    </Environment>
  )
}

export function World() {
  const autoQuality = useApp((s) => s.autoQuality)
  const step = (dir: 1 | -1) => {
    const s = useApp.getState()
    if (!s.autoQuality) return
    const i = ORDER.indexOf(s.quality) + dir
    if (i >= 0 && i < ORDER.length) s.setAutoDetected(ORDER[i])
  }
  return (
    <>
      {autoQuality && <PerformanceMonitor bounds={() => [42, 120]} flipflops={3} onDecline={() => step(-1)} />}
      <FpsMeter />
      <ReflectionEnv />
      <Atmosphere />
      <Ground />
      <Building />
      <Interior />
      <Street />
      <Props />
      <Rain />
      <CameraRig />
      <Effects />
    </>
  )
}
