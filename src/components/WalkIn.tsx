import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent, ReactNode, RefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Html, useGLTF, useProgress } from '@react-three/drei'
import { SparkRenderer, SplatMesh } from '@sparkjsdev/spark'
import * as THREE from 'three'
import type { WalkSource } from '../walkSource'

/* ================================================================== */
/* Configuration                                                       */
/* ================================================================== */

const EYE = 1.5

/**
 * Photoreal splat (public/models/interior.spz or .ply). Tune these once the
 * real file is in: the goal is that the floor sits at y = 0, the photo's view
 * is straight ahead (-Z), and the stops below line up with the room.
 */
const SPLAT_CONFIG = {
  /**
   * OpenCV-style files (y down, z forward; Marble used this) need a 180° turn
   * about X. Y-up files (World Labs Atlas, most capture apps) do not.
   */
  flipYZ: true,
  /** Same for interior-collider.glb, in case it uses a different convention. */
  colliderFlipYZ: true,
  /** Splats generated from one photo put that photo's camera at the origin: lift it to eye height. */
  position: [0, EYE, 0] as [number, number, number],
  rotationY: 0,
  scale: 1,
  /**
   * Where visitors may walk (metres). A splat made from one photo looks real
   * only near where the photo was taken, and without a collider nothing else
   * stops people walking into furniture, so this keeps them on the walkway.
   */
  walkBounds: { minX: -0.8, maxX: 1.0, minZ: -15.5, maxZ: 0.6 } as Bounds | null,
}

/**
 * The designer's model (public/models/interior.glb). Adjust scale, position
 * and rotation so the floor sits at y = 0 and the entrance faces -Z.
 */
const MODEL_CONFIG = {
  scale: 1,
  position: [0, 0, 0] as [number, number, number],
  rotationY: 0,
  /** True when lighting is baked into the textures: render unlit so it isn't lit twice. */
  bakedLighting: true,
}

/**
 * Draco decoder served from public/draco/ (the glTF build copied from
 * three/examples/jsm/libs/draco/gltf, three 0.187). Without this, drei loads
 * the decoder from Google's CDN whenever a model is Draco-compressed.
 * Meshopt needs nothing here: its decoder is built into three-stdlib.
 */
const DRACO_DECODER_PATH = `${import.meta.env.BASE_URL}draco/`

type Vec3 = readonly [number, number, number]
type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number }

type Hotspot = {
  id: string
  label: string
  title: string
  body: string
  /** Where the marker floats. */
  marker: Vec3
  /** Where the visitor is walked to (x, z; y is ignored). */
  stand: Vec3
  /** What they turn to face on arrival. */
  look: Vec3
}

/* Positions measured from the photo: its camera at (0, 1.5, 0) facing -Z, floor at y = 0. */
const HOTSPOTS: readonly Hotspot[] = [
  {
    id: 'lounge',
    label: 'Lounge',
    title: 'The lounge',
    body: 'Deep sofas and leather poufs under rattan lanterns. Walk-ins welcome for aperitivo from 5 pm.',
    marker: [-1.7, 1.25, -4.4],
    stand: [-0.15, EYE, -2.3],
    look: [-1.8, 0.6, -4.4],
  },
  {
    id: 'bar',
    label: 'Bar',
    title: 'The bar',
    body: 'Twelve stools at the marble counter, fourteen house cocktails and 120 wines. Aperitivo hour starts at 6 pm.',
    marker: [-2.1, 2.0, -7.3],
    stand: [-0.35, EYE, -6.2],
    look: [-2.3, 1.3, -7.3],
  },
  {
    id: 'dining',
    label: 'Dining room',
    title: 'The dining room',
    body: 'Walnut tables for up to ninety. Plates are made for sharing, starting with the whole sea bream for two.',
    marker: [2.3, 1.55, -9.3],
    stand: [0.25, EYE, -8.0],
    look: [2.3, 0.9, -9.4],
  },
  {
    id: 'terrace',
    label: 'Terrace',
    title: 'The terrace',
    body: 'Stone pines, the sculpture and the sea. Book the sunset sitting for the best tables.',
    marker: [1.0, 5.0, -19.6],
    stand: [0.3, EYE, -15.2],
    look: [1.0, 2.4, -19.6],
  },
]

const START: Vec3 = [0, EYE, 0]
const RADIUS = 0.32 // how close you can get to walls and furniture
const STEP_HEIGHT = 0.4 // highest ledge you can walk up
const RAY_HEIGHTS = [0.3, 1.1] // above the floor, to catch low tables and chair backs
const WALK_SPEED = 1.6
const RUN_SPEED = 3.0
const LOOK_SPEED = 0.0032
const MAX_PITCH = 1.2
const MOBILE_BREAKPOINT = 768

/* ================================================================== */
/* Shared input state (written by the HUD, read every frame)           */
/* ================================================================== */

class Controls {
  joyX = 0
  joyY = 0
  /** Movement keys currently held, lower-cased. */
  readonly keys = new Set<string>()
  /** Set once the visitor has looked or moved, to retire the hint. */
  moved = false
  private pending: Hotspot | null = null

  setJoy(x: number, y: number) {
    this.joyX = x
    this.joyY = y
  }
  markMoved() {
    this.moved = true
  }
  /** Ask the player to walk to a hotspot on the next frame. */
  request(h: Hotspot) {
    this.pending = h
    this.moved = true
  }
  /** Take the pending hotspot request, if any. */
  take() {
    const h = this.pending
    this.pending = null
    return h
  }
}

/* Module-level scratch objects: never allocate inside useFrame. */
const raycaster = new THREE.Raycaster()
const hits: THREE.Intersection[] = []
const rayOrigin = new THREE.Vector3()
const rayDir = new THREE.Vector3()
const worldNormal = new THREE.Vector3()
const planePoint = new THREE.Vector3()
const DOWN = new THREE.Vector3(0, -1, 0)
const FLOOR_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
const pointerNdc = new THREE.Vector2()

const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

const inBounds = (b: Bounds | null, x: number, z: number) =>
  !b || (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ)

/** Keep receiving a drag outside the element; never let a failed capture break input. */
function capture(el: Element, pointerId: number) {
  try {
    el.setPointerCapture(pointerId)
  } catch {
    // Pointer already released or not capturable: the drag still works inside the element.
  }
}

/** First hit in `hits` that faces upwards, i.e. something you can stand on. */
function floorHit(): THREE.Intersection | null {
  for (const h of hits) {
    if (!h.face) continue
    worldNormal.copy(h.face.normal).transformDirection(h.object.matrixWorld)
    if (worldNormal.y > 0.6) return h
  }
  return null
}

/* ================================================================== */
/* Player: first-person movement, look, collision, click-to-walk       */
/* ================================================================== */

/**
 * Collides with meshes in `room` (a model, or a splat's collider). With no
 * meshes at all (a splat on its own) the floor is the plane y = 0 and only
 * `bounds` limits where you can go.
 */
function Player({
  controls,
  room,
  roomVersion,
  bounds,
  reducedMotion,
}: {
  controls: Controls
  room: RefObject<THREE.Group | null>
  roomVersion: number
  bounds: Bounds | null
  reducedMotion: boolean
}) {
  const gl = useThree((s) => s.gl)
  const get = useThree((s) => s.get)

  const pos = useRef(new THREE.Vector3(START[0], START[1], START[2]))
  const ground = useRef(0)
  const yaw = useRef(0)
  const pitch = useRef(-0.05)
  const yawGoal = useRef<number | null>(null)
  const pitchGoal = useRef<number | null>(null)
  /** View to turn to on arriving at a hotspot. */
  const arrival = useRef<{ yaw: number; pitch: number } | null>(null)
  const walkTarget = useRef(new THREE.Vector3())
  const walking = useRef(false)
  const solids = useRef<THREE.Object3D[]>([])
  const floors = useRef<THREE.Object3D[]>([])

  // Collect what to collide with and walk on whenever the room changes.
  // A model or collider may provide COLLISION and FLOOR nodes; otherwise
  // every mesh counts.
  useEffect(() => {
    const root = room.current
    if (!root) return
    let collision: THREE.Object3D | null = null
    let floor: THREE.Object3D | null = null
    const meshes: THREE.Object3D[] = []
    root.updateMatrixWorld(true)
    root.traverse((o) => {
      if (o.name === 'COLLISION') collision = o
      if (o.name === 'FLOOR') floor = o
      if ((o as THREE.Mesh).isMesh && !o.userData.noCollide) meshes.push(o)
    })
    if (collision) (collision as THREE.Object3D).visible = false
    solids.current = collision ? [collision] : meshes
    floors.current = floor ? [floor] : meshes
  }, [room, roomVersion])

  // Drag to look; a short tap or click on the floor walks there.
  useEffect(() => {
    const el = gl.domElement
    let drag: { id: number; sx: number; sy: number; x: number; y: number; t: number; moved: boolean } | null = null

    /** Where the ray meets the floor: the room's floors, or y = 0 when there are none. */
    const pickFloor = (): THREE.Vector3 | null => {
      if (floors.current.length === 0) return raycaster.ray.intersectPlane(FLOOR_PLANE, planePoint)
      hits.length = 0
      raycaster.intersectObjects(floors.current, true, hits)
      const hit = floorHit()
      return hit ? planePoint.copy(hit.point) : null
    }

    const walkToPointer = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect()
      pointerNdc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
      raycaster.setFromCamera(pointerNdc, get().camera)
      raycaster.far = 30
      const point = pickFloor()
      if (!point || point.distanceTo(raycaster.ray.origin) > 30) return
      if (bounds) {
        point.x = THREE.MathUtils.clamp(point.x, bounds.minX, bounds.maxX)
        point.z = THREE.MathUtils.clamp(point.z, bounds.minZ, bounds.maxZ)
      }
      controls.markMoved()
      if (reducedMotion) {
        pos.current.x = point.x
        pos.current.z = point.z
        ground.current = floors.current.length ? point.y : 0
        walking.current = false
      } else {
        walkTarget.current.copy(point)
        walking.current = true
      }
    }

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), moved: false }
      capture(el, e.pointerId)
    }
    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return
      const dx = e.clientX - drag.x
      const dy = e.clientY - drag.y
      if (dx !== 0 || dy !== 0) {
        // "Grab the room": drag right and the view turns left.
        yaw.current += dx * LOOK_SPEED
        pitch.current = THREE.MathUtils.clamp(pitch.current + dy * LOOK_SPEED, -MAX_PITCH, MAX_PITCH)
        yawGoal.current = null
        pitchGoal.current = null
        controls.markMoved()
      }
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) drag.moved = true
      drag.x = e.clientX
      drag.y = e.clientY
    }
    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return
      if (!drag.moved && performance.now() - drag.t < 350) walkToPointer(e)
      drag = null
    }

    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointercancel', onUp)
    return () => {
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onUp)
    }
  }, [gl, get, controls, reducedMotion, bounds])

  /** Move by (dx, dz) if it stays in bounds, nothing is in the way, and there is floor to stand on. */
  const tryMove = (dx: number, dz: number) => {
    const len = Math.hypot(dx, dz)
    if (len < 1e-6) return true
    const nx = pos.current.x + dx
    const nz = pos.current.z + dz
    if (!inBounds(bounds, nx, nz)) return false

    if (solids.current.length) {
      rayDir.set(dx / len, 0, dz / len)
      for (const h of RAY_HEIGHTS) {
        rayOrigin.set(pos.current.x, ground.current + h, pos.current.z)
        raycaster.set(rayOrigin, rayDir)
        raycaster.far = len + RADIUS
        hits.length = 0
        raycaster.intersectObjects(solids.current, true, hits)
        if (hits.length > 0) return false
      }
    }

    if (floors.current.length) {
      rayOrigin.set(nx, ground.current + STEP_HEIGHT + 0.6, nz)
      raycaster.set(rayOrigin, DOWN)
      raycaster.far = STEP_HEIGHT + 0.6 + 1.5
      hits.length = 0
      raycaster.intersectObjects(floors.current, true, hits)
      const hit = floorHit()
      if (!hit || hit.point.y > ground.current + STEP_HEIGHT) return false
      ground.current = hit.point.y
    }
    pos.current.x = nx
    pos.current.z = nz
    return true
  }

  useFrame((state, delta) => {
    const c = controls
    const camera = state.camera as THREE.PerspectiveCamera
    const dt = Math.min(delta, 0.05)

    const fov = state.size.width < MOBILE_BREAKPOINT ? 72 : 62
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }

    // Walk to a hotspot.
    const goTo = c.take()
    if (goTo) {
      const { stand, look } = goTo
      const targetYaw = Math.atan2(-(look[0] - stand[0]), -(look[2] - stand[2]))
      const targetPitch = Math.atan2(look[1] - EYE, Math.hypot(look[0] - stand[0], look[2] - stand[2]))
      if (reducedMotion) {
        pos.current.x = stand[0]
        pos.current.z = stand[2]
        yaw.current = targetYaw
        pitch.current = targetPitch
        walking.current = false
      } else {
        walkTarget.current.set(stand[0], 0, stand[2])
        walking.current = true
        arrival.current = { yaw: targetYaw, pitch: targetPitch }
        yawGoal.current = null
        pitchGoal.current = null
      }
    }

    // Keyboard and joystick.
    const k = c.keys
    let fwd = 0
    let strafe = 0
    if (k.has('w') || k.has('arrowup')) fwd += 1
    if (k.has('s') || k.has('arrowdown')) fwd -= 1
    if (k.has('a') || k.has('arrowleft')) strafe -= 1
    if (k.has('d') || k.has('arrowright')) strafe += 1
    fwd -= c.joyY
    strafe += c.joyX
    const manual = Math.abs(fwd) + Math.abs(strafe) > 0.05
    if (manual) {
      walking.current = false
      arrival.current = null
      yawGoal.current = null
      pitchGoal.current = null
      c.markMoved()
    }

    const speed = k.has('shift') ? RUN_SPEED : WALK_SPEED
    let mx = 0
    let mz = 0
    if (manual) {
      const n = Math.max(1, Math.hypot(fwd, strafe))
      const sin = Math.sin(yaw.current)
      const cos = Math.cos(yaw.current)
      mx = ((-sin * fwd + cos * strafe) / n) * speed * dt
      mz = ((-cos * fwd - sin * strafe) / n) * speed * dt
    } else if (walking.current) {
      const dx = walkTarget.current.x - pos.current.x
      const dz = walkTarget.current.z - pos.current.z
      const d = Math.hypot(dx, dz)
      if (d < 0.06) {
        walking.current = false
      } else {
        // Ease in near the end so arrivals don't jolt.
        const step = Math.min(d, speed * dt * Math.min(1, 0.35 + d / 0.8))
        mx = (dx / d) * step
        mz = (dz / d) * step
        // Face the way you're walking, then turn to the hotspot near the end.
        if (arrival.current && d < 1.2) {
          yawGoal.current = arrival.current.yaw
          pitchGoal.current = arrival.current.pitch
          arrival.current = null
        } else if (yawGoal.current === null && d > 0.5) {
          const heading = Math.atan2(-dx, -dz)
          const k = 1 - Math.exp(-dt * 3)
          yaw.current += wrapAngle(heading - yaw.current) * k
          pitch.current += (-0.05 - pitch.current) * k
        }
      }
    }

    // Slide along obstacles rather than stopping dead.
    if (mx !== 0 || mz !== 0) {
      if (!tryMove(mx, mz) && !tryMove(mx, 0) && !tryMove(0, mz)) walking.current = false
    }
    // Stopped short (blocked) or already there: still turn to the hotspot.
    if (!walking.current && arrival.current) {
      yawGoal.current = arrival.current.yaw
      pitchGoal.current = arrival.current.pitch
      arrival.current = null
    }

    // Turn to face a hotspot.
    const turn = 1 - Math.exp(-dt * 3.5)
    if (yawGoal.current !== null) {
      const diff = wrapAngle(yawGoal.current - yaw.current)
      yaw.current += diff * turn
      if (Math.abs(diff) < 0.002) yawGoal.current = null
    }
    if (pitchGoal.current !== null) {
      const diff = pitchGoal.current - pitch.current
      pitch.current += diff * turn
      if (Math.abs(diff) < 0.002) pitchGoal.current = null
    }

    // Ease the eye height over steps.
    const eyeY = ground.current + EYE
    pos.current.y += (eyeY - pos.current.y) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 10))

    camera.position.copy(pos.current)
    camera.rotation.set(pitch.current, yaw.current, 0, 'YXZ')
  })

  return null
}

/* ================================================================== */
/* Rooms                                                               */
/* ================================================================== */

/**
 * A .glb room. `unlit` swaps materials for unlit ones (baked lighting);
 * `hidden` keeps it invisible but still solid (a splat's collider).
 */
function GlbRoom({ url, unlit, hidden, onReady }: { url: string; unlit: boolean; hidden: boolean; onReady: () => void }) {
  const gltf = useGLTF(url, DRACO_DECODER_PATH)

  // Work on a clone so the cached original stays untouched.
  const { scene, created } = useMemo(() => {
    const clone = gltf.scene.clone(true)
    const created: THREE.Material[] = []
    if (hidden) {
      // Hidden meshes still block rays, so the collider stays solid.
      clone.traverse((o) => {
        o.visible = false
      })
    } else if (unlit) {
      clone.traverse((o) => {
        const mesh = o as THREE.Mesh
        if (!mesh.isMesh) return
        const src = mesh.material as THREE.MeshStandardMaterial
        const basic = new THREE.MeshBasicMaterial({
          map: src.map ?? null,
          color: src.map ? 0xffffff : src.color,
          transparent: src.transparent,
          opacity: src.opacity,
          alphaTest: src.alphaTest,
          side: src.side,
        })
        created.push(basic)
        mesh.material = basic
      })
    }
    return { scene: clone, created }
  }, [gltf, unlit, hidden])

  useEffect(() => () => created.forEach((m) => m.dispose()), [created])
  useEffect(() => {
    onReady()
  }, [scene, onReady])

  return <primitive object={scene} />
}

/** A Gaussian splat rendered with Spark (World Labs' open-source three.js splat renderer). */
function SplatWorld({
  url,
  onReady,
  onProgress,
  onError,
}: {
  url: string
  onReady: () => void
  onProgress: (fraction: number) => void
  onError: () => void
}) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const holder = useRef<THREE.Group>(null)

  useEffect(() => {
    const parent = holder.current
    if (!parent) return
    const spark = new SparkRenderer({ renderer: gl })
    scene.add(spark)
    const splat = new SplatMesh({
      url,
      onProgress: (e) => {
        if (e.lengthComputable && e.total > 0) onProgress(e.loaded / e.total)
      },
    })
    parent.add(splat)
    let alive = true
    splat.initialized.then(
      () => alive && onReady(),
      () => alive && onError(),
    )
    return () => {
      alive = false
      parent.remove(splat)
      splat.dispose()
      scene.remove(spark)
      spark.dispose()
    }
  }, [gl, scene, url, onReady, onProgress, onError])

  return <group ref={holder} />
}

/** Places a splat (and its collider) per SPLAT_CONFIG. */
function SplatFrame({ flip, children }: { flip: boolean; children: ReactNode }) {
  return (
    <group position={SPLAT_CONFIG.position} rotation-y={SPLAT_CONFIG.rotationY} scale={SPLAT_CONFIG.scale}>
      <group rotation-x={flip ? Math.PI : 0}>{children}</group>
    </group>
  )
}

/* ================================================================== */
/* HUD pieces                                                          */
/* ================================================================== */

function Joystick({ controls }: { controls: Controls }) {
  const base = useRef<HTMLDivElement>(null)
  const [knob, setKnob] = useState({ x: 0, y: 0 })
  const RANGE = 44

  const update = (e: ReactPointerEvent) => {
    const el = base.current
    if (!el) return
    const r = el.getBoundingClientRect()
    let x = e.clientX - (r.left + r.width / 2)
    let y = e.clientY - (r.top + r.height / 2)
    const d = Math.hypot(x, y)
    if (d > RANGE) {
      x = (x / d) * RANGE
      y = (y / d) * RANGE
    }
    setKnob({ x, y })
    controls.setJoy(x / RANGE, y / RANGE)
  }
  const reset = () => {
    setKnob({ x: 0, y: 0 })
    controls.setJoy(0, 0)
  }

  return (
    <div
      ref={base}
      className="joystick"
      aria-hidden="true"
      onPointerDown={(e) => {
        update(e)
        capture(e.currentTarget, e.pointerId)
      }}
      onPointerMove={(e) => {
        if (e.buttons || e.pointerType === 'touch') update(e)
      }}
      onPointerUp={reset}
      onPointerCancel={reset}
    >
      <span style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
    </div>
  )
}

function LoadingVeil({ progress }: { progress: number }) {
  return (
    <div className="walk-loading" role="status">
      <p>Loading the room</p>
      <div className="walk-loading__bar">
        <span style={{ width: `${Math.round(progress * 100)}%` }} />
      </div>
    </div>
  )
}

/** Loading veil for .glb rooms, driven by three's loading manager. */
function ModelLoadingVeil() {
  const { active, progress } = useProgress()
  return active ? <LoadingVeil progress={progress / 100} /> : null
}

/* ================================================================== */
/* Walk-in                                                             */
/* ================================================================== */

type WalkInProps = {
  source: WalkSource
  reducedMotion: boolean
  onExit: () => void
  onReserve: () => void
}

export default function WalkIn({ source, reducedMotion, onExit, onReserve }: WalkInProps) {
  const [controls] = useState(() => new Controls())
  const room = useRef<THREE.Group>(null)
  const [roomVersion, setRoomVersion] = useState(0)
  const [splatReady, setSplatReady] = useState(false)
  const [splatProgress, setSplatProgress] = useState(0)
  const [failed, setFailed] = useState(false)
  const [active, setActive] = useState<Hotspot | null>(null)
  const [showHint, setShowHint] = useState(true)
  const exitRef = useRef<HTMLButtonElement>(null)
  const [touch] = useState(() => window.matchMedia('(pointer: coarse)').matches)

  const isSplat = source.kind === 'splat'
  const ready = isSplat ? splatReady : roomVersion > 0

  const onRoomReady = useCallback(() => setRoomVersion((v) => v + 1), [])
  const onSplatReady = useCallback(() => setSplatReady(true), [])
  const onSplatError = useCallback(() => setFailed(true), [])

  const visit = useCallback(
    (h: Hotspot) => {
      setActive(h)
      controls.request(h)
    },
    [controls],
  )

  // Keyboard: movement keys, Escape closes the card, then leaves.
  useEffect(() => {
    const keys = controls.keys
    const isField = (t: EventTarget | null) =>
      t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement
    const onDown = (e: KeyboardEvent) => {
      if (isField(e.target)) return
      const key = e.key.toLowerCase()
      if (key === 'escape') {
        if (active) setActive(null)
        else onExit()
        return
      }
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(key)) {
        keys.add(key)
        if (key.startsWith('arrow')) e.preventDefault()
      }
    }
    const onUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase())
    const clear = () => keys.clear()
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
      window.removeEventListener('blur', clear)
    }
  }, [active, onExit, controls])

  // Hide the controls hint after the first move.
  useEffect(() => {
    if (!showHint) return
    const id = window.setInterval(() => {
      if (controls.moved) setShowHint(false)
    }, 300)
    return () => window.clearInterval(id)
  }, [showHint, controls])

  useEffect(() => {
    exitRef.current?.focus()
  }, [])

  const background = isSplat ? '#12100d' : '#dfe7ea'

  return (
    <div className="walk" role="dialog" aria-modal="true" aria-label="Walk through Pinea">
      <div className="walk-canvas">
        <Canvas
          dpr={[1, 2]}
          // Spark recommends no MSAA for splats: it costs time and doesn't help.
          gl={{ antialias: !isSplat }}
          camera={{ fov: 62, near: 0.05, far: 400, position: [START[0], START[1], START[2]] }}
        >
          <color attach="background" args={[background]} />

          {isSplat ? (
            <>
              <SplatFrame flip={SPLAT_CONFIG.flipYZ}>
                <SplatWorld
                  url={source.url}
                  onReady={onSplatReady}
                  onProgress={setSplatProgress}
                  onError={onSplatError}
                />
              </SplatFrame>
              <group ref={room}>
                {source.collider && (
                  <SplatFrame flip={SPLAT_CONFIG.colliderFlipYZ}>
                    <Suspense fallback={null}>
                      <GlbRoom url={source.collider} unlit={false} hidden onReady={onRoomReady} />
                    </Suspense>
                  </SplatFrame>
                )}
              </group>
            </>
          ) : (
            <>
              <fog attach="fog" args={[background, 25, 90]} />
              <hemisphereLight args={['#fff4e6', '#5a4a3a', 1.1]} />
              <directionalLight position={[3, 9, -20]} intensity={2} color="#ffe8c8" />
              <ambientLight intensity={0.25} />
              <group ref={room}>
                <group
                  position={MODEL_CONFIG.position}
                  rotation-y={MODEL_CONFIG.rotationY}
                  scale={MODEL_CONFIG.scale}
                >
                  <Suspense fallback={null}>
                    <GlbRoom url={source.url} unlit={MODEL_CONFIG.bakedLighting} hidden={false} onReady={onRoomReady} />
                  </Suspense>
                </group>
              </group>
            </>
          )}

          {ready &&
            HOTSPOTS.map((h) => (
              <Html key={h.id} position={h.marker as [number, number, number]} center zIndexRange={[30, 0]}>
                <button
                  type="button"
                  className={`hotspot${active?.id === h.id ? ' is-active' : ''}`}
                  onClick={() => visit(h)}
                >
                  <i aria-hidden="true" />
                  {h.label}
                </button>
              </Html>
            ))}

          <Player
            controls={controls}
            room={room}
            roomVersion={roomVersion}
            bounds={isSplat ? SPLAT_CONFIG.walkBounds : null}
            reducedMotion={reducedMotion}
          />
        </Canvas>
      </div>

      <div className="walk-hud">
        <header className="walk-bar">
          <span className="walk-brand">Pinea</span>
          <div className="walk-bar__actions">
            <button type="button" className="btn btn--primary btn--small" onClick={onReserve}>
              Reserve a table
            </button>
            <button ref={exitRef} type="button" className="btn btn--small" onClick={onExit}>
              Exit
            </button>
          </div>
        </header>

        {showHint && ready && (
          <p className="walk-hint">
            {touch
              ? 'Drag to look around · Use the pad to walk · Tap the floor to go there'
              : 'Drag to look around · W A S D or arrow keys to walk · Click the floor to go there'}
          </p>
        )}

        {active && (
          <aside className="walk-card" aria-live="polite">
            <p className="eyebrow">{active.label}</p>
            <h2>{active.title}</h2>
            <p>{active.body}</p>
            <div className="walk-card__actions">
              <button type="button" className="btn btn--primary btn--small" onClick={onReserve}>
                Reserve a table
              </button>
              <button type="button" className="btn btn--small" onClick={() => setActive(null)}>
                Close
              </button>
            </div>
          </aside>
        )}

        <nav className="walk-stops" aria-label="Go to">
          {HOTSPOTS.map((h) => (
            <button
              key={h.id}
              type="button"
              className={active?.id === h.id ? 'is-active' : undefined}
              onClick={() => visit(h)}
            >
              {h.label}
            </button>
          ))}
        </nav>

        {touch && <Joystick controls={controls} />}
        {isSplat && !splatReady && !failed && <LoadingVeil progress={splatProgress} />}
        {!isSplat && <ModelLoadingVeil />}
        {failed && (
          <div className="walk-loading" role="alert">
            <p>The 3D room couldn’t be loaded.</p>
            <button type="button" className="btn btn--small" onClick={onExit}>
              Back to the site
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
