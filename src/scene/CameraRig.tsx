import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import gsap from 'gsap'
import * as THREE from 'three'
import { useApp, type CamView } from '../state/store'
import { COLLIDERS, DOOR, DOOR_COLLIDER, runtime, STORE, WORLD_BOUNDS, type Box2 } from './layout'
import { POLES } from './Street'

type V3 = [number, number, number]
type Zone = 'outside' | 'inside'

const VIEWS: Record<Exclude<CamView, 'walk'>, { pos: V3; target: V3; zone: Zone }> = {
  cinematic: { pos: [-9.4, 1.2, 11.6], target: [1.2, 1.95, -2.2], zone: 'outside' },
  front: { pos: [0.6, 1.6, 13.8], target: [0.6, 1.85, -3], zone: 'outside' },
  side45: { pos: [15.5, 2.9, 9.2], target: [1.0, 1.6, -3.6], zone: 'outside' },
  interior: { pos: [-5.7, 1.62, -1.35], target: [1.6, 1.15, -7.4], zone: 'inside' },
  top: { pos: [19, 25, 25], target: [1, 0, -1.5], zone: 'outside' },
}
const DOOR_OUT: V3 = [DOOR.cx, 1.6, 3.2]
const DOOR_IN: V3 = [DOOR.cx, 1.6, -1.6]
const WALK_SPAWN: V3 = [DOOR.cx, 1.6, 6.5]
const EYE = 1.6

const SOLIDS = [
  new THREE.Box3(new THREE.Vector3(STORE.x0 - 0.35, -1, STORE.z0 - 0.35), new THREE.Vector3(STORE.x1 + 0.35, 4.3, STORE.z1 + 0.35)),
  new THREE.Box3(new THREE.Vector3(STORE.x0 - 0.4, 2.65, 0), new THREE.Vector3(STORE.x1 + 1.35, 4.3, 1.55)),
  new THREE.Box3(new THREE.Vector3(STORE.x1, 2.65, STORE.z0 - 0.3), new THREE.Vector3(STORE.x1 + 1.35, 4.3, 1.55)),
]
const INSIDE = new THREE.Box3(new THREE.Vector3(STORE.x0 + 0.5, 0.4, STORE.z0 + 0.5), new THREE.Vector3(STORE.x1 - 0.5, 2.7, STORE.z1 - 0.5))

function pushOutOfSolids(p: THREE.Vector3) {
  for (const b of SOLIDS) {
    if (!b.containsPoint(p)) continue
    const d = [p.x - b.min.x, b.max.x - p.x, p.y - b.min.y, b.max.y - p.y, p.z - b.min.z, b.max.z - p.z]
    let k = 0
    for (let i = 1; i < 6; i++) if (d[i] < d[k]) k = i
    if (k === 0) p.x = b.min.x
    else if (k === 1) p.x = b.max.x
    else if (k === 3) p.y = b.max.y
    else if (k === 4) p.z = b.min.z
    else if (k === 5) p.z = b.max.z
  }
  p.y = Math.max(p.y, 0.25)
}

function isInsideStore(p: THREE.Vector3) {
  return p.x > STORE.x0 && p.x < STORE.x1 && p.z > STORE.z0 && p.z < STORE.z1 - 0.1
}

function walkColliders(): Box2[] {
  const s = useApp.getState().settings
  const list = COLLIDERS.filter((c) => (c.tag === 'car' ? s.showCar : c.tag === 'bike' ? s.showBike : c.tag === 'props' ? s.showProps : true))
  for (const p of POLES) list.push({ x0: p.x - 0.25, x1: p.x + 0.25, z0: p.z - 0.25, z1: p.z + 0.25 })
  list.push({ x0: -18, x1: -9.6, z0: -12, z1: -1.2 }, { x0: 9.9, x1: 10.3, z0: 7.3, z1: 7.6 })
  if (runtime.doorOpen < 0.75) list.push(DOOR_COLLIDER)
  return list
}

function blocked(x: number, z: number, r: number, list: Box2[]) {
  if (x < WORLD_BOUNDS.x0 || x > WORLD_BOUNDS.x1 || z < WORLD_BOUNDS.z0 || z > WORLD_BOUNDS.z1) return true
  for (const b of list) {
    const cx = Math.max(b.x0, Math.min(x, b.x1))
    const cz = Math.max(b.z0, Math.min(z, b.z1))
    if ((x - cx) ** 2 + (z - cz) ** 2 < r * r) return true
  }
  return false
}

export function CameraRig() {
  const view = useApp((s) => s.view)
  const nonce = useApp((s) => s.viewNonce)
  const { camera, gl } = useThree()
  const controls = useRef<OrbitControlsImpl>(null!)
  const state = useRef({ zone: 'outside' as Zone, tweening: false, tl: null as gsap.core.Timeline | null, first: true })
  const walk = useRef({ yaw: 0, pitch: 0, keys: new Set<string>(), bob: 0, turn: 0, active: false })

  // keyboard & pointer-lock look for first-person mode
  useEffect(() => {
    const keys = walk.current.keys
    // IMEs (e.g. 注音) report key 'Process' / keyCode 229 and can swallow the matching keyup
    const ime = (e: KeyboardEvent) => e.key === 'Process' || e.keyCode === 229 || e.isComposing
    const down = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.code) keys.add(e.code)
    }
    const up = (e: KeyboardEvent) => {
      if (e.code && keys.has(e.code)) keys.delete(e.code)
      else if (ime(e) || !e.code) keys.clear()
      if (e.key === 'Shift') { keys.delete('ShiftLeft'); keys.delete('ShiftRight') }
    }
    const release = () => keys.clear()
    // look: pointer lock, or drag with the mouse held down; a click without dragging locks the pointer
    const drag = { on: false, dist: 0 }
    const move = (e: MouseEvent) => {
      const locked = document.pointerLockElement === gl.domElement
      if (!locked && !(drag.on && walk.current.active)) return
      const w = walk.current
      const k = locked ? 0.0022 : 0.0045
      if (!locked) drag.dist += Math.abs(e.movementX) + Math.abs(e.movementY)
      w.yaw -= e.movementX * k
      w.pitch = THREE.MathUtils.clamp(w.pitch - e.movementY * k, -1.35, 1.35)
    }
    const press = (e: PointerEvent) => {
      if (e.button !== 0) return
      drag.on = true
      drag.dist = 0
    }
    const lift = () => { drag.on = false }
    const click = () => {
      if (walk.current.active && drag.dist < 6 && document.pointerLockElement !== gl.domElement) gl.domElement.requestPointerLock()
    }
    const lockChange = () => {
      keys.clear()
      useApp.getState().setWalkLocked(document.pointerLockElement === gl.domElement)
    }
    const visibility = () => document.hidden && keys.clear()
    window.addEventListener('keydown', down, true)
    window.addEventListener('keyup', up, true)
    window.addEventListener('blur', release)
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('mousemove', move)
    gl.domElement.addEventListener('pointerdown', press)
    window.addEventListener('pointerup', lift)
    gl.domElement.addEventListener('click', click)
    document.addEventListener('pointerlockchange', lockChange)
    return () => {
      window.removeEventListener('keydown', down, true)
      window.removeEventListener('keyup', up, true)
      window.removeEventListener('blur', release)
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('mousemove', move)
      gl.domElement.removeEventListener('pointerdown', press)
      window.removeEventListener('pointerup', lift)
      gl.domElement.removeEventListener('click', click)
      document.removeEventListener('pointerlockchange', lockChange)
    }
  }, [gl])

  useEffect(() => {
    const c = controls.current
    const st = state.current
    st.tl?.kill()
    const pos = camera.position
    const tgt = c.target

    if (view === 'walk') {
      const w = walk.current
      const start = new THREE.Vector3(pos.x, EYE, pos.z)
      if (blocked(start.x, start.z, 0.3, walkColliders()) || pos.y > 6) start.set(...WALK_SPAWN)
      const dir = new THREE.Vector3().subVectors(tgt, pos)
      if (pos.y > 6 || start.z === WALK_SPAWN[2]) dir.set(0, 0, -1)
      c.enabled = false
      st.tweening = true
      const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ')
      const look = { yaw: e.y, pitch: e.x }
      // turn the short way round
      let yaw = Math.atan2(-dir.x, -dir.z)
      yaw = look.yaw + Math.atan2(Math.sin(yaw - look.yaw), Math.cos(yaw - look.yaw))
      w.yaw = look.yaw
      w.pitch = look.pitch
      st.tl = gsap.timeline({
        onComplete: () => {
          st.tweening = false
          w.active = true
          st.zone = isInsideStore(pos) ? 'inside' : 'outside'
        },
      })
      st.tl.to(look, { yaw, pitch: 0, duration: 1.0, ease: 'power2.inOut', onUpdate: () => { w.yaw = look.yaw; w.pitch = look.pitch } })
      st.tl.to(pos, { x: start.x, y: start.y, z: start.z, duration: 1.2, ease: 'power2.inOut' }, 0)
      return
    }

    walk.current.active = false
    if (document.pointerLockElement === gl.domElement) document.exitPointerLock()
    const v = VIEWS[view]
    const fromZone: Zone = isInsideStore(pos) ? 'inside' : 'outside'
    const path: { pos: V3; target: V3; dur: number }[] = []
    if (fromZone !== v.zone) {
      if (fromZone === 'outside') {
        path.push({ pos: DOOR_OUT, target: [DOOR.cx, 1.5, -4], dur: 1.6 })
        path.push({ pos: DOOR_IN, target: [DOOR.cx - 1, 1.4, -6], dur: 1.4 })
      } else {
        path.push({ pos: DOOR_IN, target: [DOOR.cx, 1.5, 4], dur: 1.4 })
        path.push({ pos: DOOR_OUT, target: [DOOR.cx, 1.6, 10], dur: 1.4 })
      }
    }
    const intro = st.first && view === 'cinematic'
    if (intro) {
      pos.set(-16, 3.2, 19)
      tgt.set(1.2, 2.4, -2.2)
    }
    path.push({ pos: v.pos, target: v.target, dur: intro ? 5.5 : fromZone !== v.zone ? 1.8 : 2.2 })
    st.first = false
    c.enabled = false
    st.tweening = true
    if (v.zone === 'inside') { c.minDistance = 0.2; c.maxDistance = 12 }
    else { c.minDistance = 1.5; c.maxDistance = 70 }
    c.maxPolarAngle = v.zone === 'inside' ? Math.PI * 0.85 : Math.PI * 0.58
    const tl = gsap.timeline({
      onComplete: () => {
        st.tweening = false
        st.zone = v.zone
        c.enabled = true
        c.update()
      },
    })
    path.forEach((seg, i) => {
      const ease = path.length === 1 ? 'power2.inOut' : i === 0 ? 'power2.in' : i === path.length - 1 ? 'power2.out' : 'none'
      tl.to(pos, { x: seg.pos[0], y: seg.pos[1], z: seg.pos[2], duration: seg.dur, ease })
      tl.to(tgt, { x: seg.target[0], y: seg.target[1], z: seg.target[2], duration: seg.dur, ease }, '<')
    })
    st.tl = tl
  }, [view, nonce, camera, gl])

  const tmp = useRef({ fwd: new THREE.Vector3(), right: new THREE.Vector3(), doorP: new THREE.Vector3(DOOR.cx, 1.2, 0) })

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const st = state.current
    const c = controls.current
    const w = walk.current
    const pos = camera.position

    if (view === 'walk') {
      camera.rotation.set(w.pitch, w.yaw, 0, 'YXZ')
      if (w.active) {
        const k = w.keys
        const run = k.has('ShiftLeft') || k.has('ShiftRight') ? 2.2 : 1
        const f = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0)
        const r = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0)
        // keyboard turning eases in and out instead of a fixed crawl
        const turn = (k.has('ArrowLeft') || k.has('KeyQ') ? 1 : 0) - (k.has('ArrowRight') || k.has('KeyE') ? 1 : 0)
        w.turn += (turn * 2.6 * (run > 1 ? 1.4 : 1) - w.turn) * Math.min(1, dt * 9)
        w.yaw += w.turn * dt
        const { fwd, right } = tmp.current
        fwd.set(-Math.sin(w.yaw), 0, -Math.cos(w.yaw))
        right.set(-fwd.z, 0, fwd.x)
        const speed = 1.7 * run * dt
        const dx = (fwd.x * f + right.x * r) * speed
        const dz = (fwd.z * f + right.z * r) * speed
        const list = walkColliders()
        if (!blocked(pos.x + dx, pos.z, 0.28, list)) pos.x += dx
        if (!blocked(pos.x, pos.z + dz, 0.28, list)) pos.z += dz
        const moving = f !== 0 || r !== 0
        w.bob += moving ? dt * 9 * run : 0
        pos.y = EYE + (moving ? Math.sin(w.bob) * 0.025 : 0)
        runtime.cameraTarget.copy(pos).addScaledVector(fwd, 4)
      }
    } else {
      if (st.tweening) camera.lookAt(c.target)
      else if (st.zone === 'outside') pushOutOfSolids(pos)
      else pos.clamp(INSIDE.min, INSIDE.max)
      runtime.cameraTarget.copy(c.target)
    }

    // wider lens on foot and indoors, so aisles read at human scale instead of telephoto-cramped
    const lens = camera as THREE.PerspectiveCamera
    const fov = view === 'walk' || isInsideStore(pos) ? 58 : 38
    if (Math.abs(lens.fov - fov) > 0.05) {
      lens.fov += (fov - lens.fov) * Math.min(1, dt * 3)
      lens.updateProjectionMatrix()
    }

    // automatic door: open when the camera approaches from either side
    const near = Math.hypot(pos.x - DOOR.cx, pos.z) < 2.8 && pos.y < 3
    const goal = near ? 1 : 0
    runtime.doorOpen += (goal - runtime.doorOpen) * Math.min(1, dt * (goal ? 3.5 : 1.8))
  })

  return <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={0.08} rotateSpeed={0.6} zoomSpeed={0.8} panSpeed={0.7} screenSpacePanning />
}
