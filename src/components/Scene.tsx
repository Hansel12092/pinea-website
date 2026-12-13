import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { Canvas, useFrame, useLoader } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import type { Rig } from '../rig'

/* ================================================================== */
/* Photo room                                                          */
/*                                                                     */
/* The interior photo is projected onto a dense mesh shaped by a depth */
/* map from Depth Anything V2, calibrated to metres against the stone  */
/* walkway by scripts/make-depth.mjs. Seen from the                    */
/* original camera position it reproduces the photo exactly; moving    */
/* the camera gives real parallax.                                     */
/* ================================================================== */

const PHOTO_URL = `${import.meta.env.BASE_URL}images/interior.webp`
/** Float32: [cols, rows, ...depth in metres], rows top to bottom. */
const DEPTH_URL = `${import.meta.env.BASE_URL}images/interior-depth.bin`
/**
 * The clean plate behind the photo (scripts/make-layers.mjs): near objects
 * painted out and pushed back to the depth of what is behind them. It shows
 * through where the photo surface tears at depth jumps.
 */
const PLATE_URL = `${import.meta.env.BASE_URL}images/interior-plate.webp`
const PLATE_DEPTH_URL = `${import.meta.env.BASE_URL}images/interior-plate-depth.bin`

/**
 * Disparity ratio between neighbouring grid points above which the photo
 * surface is torn instead of stretched (a near object's outline).
 */
const TEAR = 1.07
/** The plate sits this much further away so it never pokes through the photo. */
const PLATE_PUSH = 1.006

// Photo geometry, in pixels. Level camera, horizon at the image centre.
const IMG_W = 1920
const IMG_H = 1152
const U0 = IMG_W / 2
const V0 = IMG_H / 2
/** Focal length in pixels (about 74 degrees horizontal field of view). */
const F = 1294

/**
 * Light smoothing across depth edges, in disparity space. Without it the
 * silhouettes of lanterns and chairs tear; with too much they smear.
 */
function smoothDisparity(data: Float32Array, cols: number, rows: number) {
  const tmp = new Float32Array(data.length)
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const l = data[y * cols + Math.max(0, x - 1)]
      const r = data[y * cols + Math.min(cols - 1, x + 1)]
      tmp[y * cols + x] = (l + 2 * data[y * cols + x] + r) / 4
    }
  }
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const t = tmp[Math.max(0, y - 1) * cols + x]
      const b = tmp[Math.min(rows - 1, y + 1) * cols + x]
      data[y * cols + x] = (t + 2 * tmp[y * cols + x] + b) / 4
    }
  }
}

function buildRoomGeometry(buffer: ArrayBuffer, tear: boolean, push = 1) {
  const raw = new Float32Array(buffer)
  const cols = raw[0]
  const rows = raw[1]

  const disparity = new Float32Array(cols * rows)
  for (let k = 0; k < disparity.length; k++) disparity[k] = 1 / raw[2 + k]
  smoothDisparity(disparity, cols, rows)

  // PlaneGeometry already has the right grid order (rows top to bottom)
  // and UVs; only the positions are replaced by back-projected points.
  const geometry = new THREE.PlaneGeometry(1, 1, cols - 1, rows - 1)
  const pos = geometry.getAttribute('position') as THREE.BufferAttribute
  for (let j = 0; j < rows; j++) {
    const v = (j / (rows - 1)) * IMG_H
    for (let i = 0; i < cols; i++) {
      const u = (i / (cols - 1)) * IMG_W
      const idx = j * cols + i
      const z = (1 / disparity[idx]) * push
      pos.setXYZ(idx, ((u - U0) / F) * z, (-(v - V0) / F) * z, -z)
    }
  }
  pos.needsUpdate = true

  // Rebuild the triangle list, leaving out triangles that span a depth jump
  // so near objects come apart from what is behind them instead of smearing.
  if (tear) {
    const kept: number[] = []
    const split = (a: number, b: number, c: number) => {
      const da = disparity[a]
      const db = disparity[b]
      const dc = disparity[c]
      return Math.max(da, db, dc) / Math.min(da, db, dc) > TEAR
    }
    for (let j = 0; j < rows - 1; j++) {
      for (let i = 0; i < cols - 1; i++) {
        const a = j * cols + i
        const b = (j + 1) * cols + i
        const c = (j + 1) * cols + i + 1
        const d = j * cols + i + 1
        if (!split(a, b, d)) kept.push(a, b, d)
        if (!split(b, c, d)) kept.push(b, c, d)
      }
    }
    geometry.setIndex(kept)
  }
  geometry.computeBoundingSphere()
  return geometry
}

function PhotoRoom() {
  const texture = useTexture(PHOTO_URL, (t) => {
    t.anisotropy = 8
  })
  const depth = useLoader(THREE.FileLoader, DEPTH_URL, (loader) => {
    loader.setResponseType('arraybuffer')
  }) as ArrayBuffer
  const plateTexture = useTexture(PLATE_URL, (t) => {
    t.anisotropy = 8
  })
  const plateDepth = useLoader(THREE.FileLoader, PLATE_DEPTH_URL, (loader) => {
    loader.setResponseType('arraybuffer')
  }) as ArrayBuffer
  const geometry = useMemo(() => buildRoomGeometry(depth, true), [depth])
  const plateGeometry = useMemo(() => buildRoomGeometry(plateDepth, false, PLATE_PUSH), [plateDepth])

  useEffect(
    () => () => {
      geometry.dispose()
      texture.dispose()
      plateGeometry.dispose()
      plateTexture.dispose()
    },
    [geometry, texture, plateGeometry, plateTexture],
  )

  return (
    <>
      <mesh geometry={geometry} frustumCulled={false}>
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
      <mesh geometry={plateGeometry} frustumCulled={false}>
        <meshBasicMaterial map={plateTexture} toneMapped={false} polygonOffset polygonOffsetFactor={2} polygonOffsetUnits={2} />
      </mesh>
    </>
  )
}

/* ================================================================== */
/* Camera path, one keyframe per overlay chapter                       */
/* ================================================================== */

type Keyframe = {
  pos: readonly [number, number, number]
  target: readonly [number, number, number]
  /**
   * Narrows the field of view to push in further than the camera can move.
   * Zooming never shows anything the photo lacks, so it doesn't streak like
   * moving does; past about 1.8 the photo just gets soft.
   */
  zoom: number
  /** Look-at x on narrow screens, when the default framing doesn't suit this chapter. */
  mobileTargetX?: number
}

const KEYFRAMES: readonly Keyframe[] = [
  // Hero: exactly the photographer's viewpoint
  { pos: [0, 0, 0], target: [0, 0, -20], zoom: 1 },
  // Bar: step in and swing left, so the stools slide past the counter
  { pos: [-0.8, -0.15, -1.6], target: [-2.2, -0.4, -20], zoom: 1 },
  // Menu: cross the walkway to the dining tables on the right
  { pos: [0.55, -0.12, -1.9], target: [2.4, -0.7, -20], zoom: 1 },
  // Terrace: walk down the middle towards the opening and the sculpture.
  // Aimed right of the sphere so it sits in the left half, clear of the text panel.
  { pos: [0.1, 0.05, -3.6], target: [2.6, 0.45, -20], zoom: 1.1, mobileTargetX: 2.4 },
  // Reserve: arrive at the terrace, the sphere and the sea
  { pos: [0.15, 0.05, -3.2], target: [0.8, 0.4, -20], zoom: 1.45 },
]

const MOBILE_BREAKPOINT = 768
/** On narrow screens, turn slightly right so the sphere sculpture (right of centre) stays whole. */
const MOBILE_LOOK_X = 2.2
/** Share of the desktop camera travel used on narrow screens. */
const MOBILE_TRAVEL = 0.55
/** Zoom past the photo edges so camera moves never reveal its border. */
const OVERSCAN = 1.12
const HALF_TAN_V = V0 / F
const HALF_TAN_H = U0 / F
/** Share of the extra zoom used on narrow screens, where the photo is already enlarged. */
const MOBILE_ZOOM = 0.5
/** Pointer look-around range in metres (desktop only). */
const POINTER_RANGE = 0.4
/** Phone tilt look-around range in metres. */
const TILT_RANGE = 0.3
/** Degrees of tilt from where the phone was first held that reach full range. */
const TILT_DEGREES = 18

/* Module-level scratch objects: never allocate inside useFrame. */
const goalPos = new THREE.Vector3()
const goalTarget = new THREE.Vector3()
const curPos = new THREE.Vector3(...KEYFRAMES[0].pos)
const curTarget = new THREE.Vector3(...KEYFRAMES[0].target)
let curZoom = KEYFRAMES[0].zoom

const lerp = THREE.MathUtils.lerp
const smootherstep = (x: number) => x * x * x * (x * (x * 6 - 15) + 10)

/**
 * Phone tilt as -1..1 on each axis, measured from how the phone was held
 * when tilt started. Written by the deviceorientation listener.
 */
class Tilt {
  x = 0
  y = 0
  active = false
  private beta0: number | null = null
  private gamma0 = 0

  update(beta: number | null, gamma: number | null) {
    if (beta === null || gamma === null) return
    if (this.beta0 === null) {
      this.beta0 = beta
      this.gamma0 = gamma
    }
    this.active = true
    this.x = THREE.MathUtils.clamp((gamma - this.gamma0) / TILT_DEGREES, -1, 1)
    this.y = THREE.MathUtils.clamp((beta - this.beta0) / TILT_DEGREES, -1, 1)
  }
}

type OrientationPermission = { requestPermission?: () => Promise<'granted' | 'denied'> }

function CameraRig({ rig, reducedMotion, tilt }: { rig: RefObject<Rig>; reducedMotion: boolean; tilt: Tilt }) {
  const pointer = useRef({ x: 0, y: 0 })
  const look = useRef({ x: 0, y: 0 })

  useEffect(() => {
    if (reducedMotion) return
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [reducedMotion])

  useFrame((state, delta) => {
    const camera = state.camera as THREE.PerspectiveCamera
    const { width: w, height: h } = state.size
    const aspect = w / h
    const isMobile = w < MOBILE_BREAKPOINT

    const dt = Math.min(delta, 0.1)
    const last = KEYFRAMES.length - 1

    // Reduced motion: cut between keyframes instead of scrubbing.
    const raw = THREE.MathUtils.clamp(rig.current?.progress ?? 0, 0, last)
    const p = reducedMotion ? Math.round(raw) : raw
    const i = Math.min(Math.floor(p), last - 1)
    const f = smootherstep(p - i)
    const a = KEYFRAMES[i]
    const b = KEYFRAMES[i + 1]

    goalPos.set(lerp(a.pos[0], b.pos[0], f), lerp(a.pos[1], b.pos[1], f), lerp(a.pos[2], b.pos[2], f))
    goalTarget.set(
      lerp(a.target[0], b.target[0], f),
      lerp(a.target[1], b.target[1], f),
      lerp(a.target[2], b.target[2], f),
    )

    // On narrow screens only a slice of the photo is visible, so keep the
    // camera on the centre line where the walkway and sculpture are.
    // The narrow crop also magnifies depth-edge stretching, so travel less.
    if (isMobile) {
      goalPos.multiplyScalar(MOBILE_TRAVEL)
      goalPos.x *= 0.3
      goalTarget.x = lerp(
        a.mobileTargetX ?? a.target[0] * 0.3 + MOBILE_LOOK_X,
        b.mobileTargetX ?? b.target[0] * 0.3 + MOBILE_LOOK_X,
        f,
      )
    }

    let goalZoom = lerp(a.zoom, b.zoom, f)
    if (isMobile) goalZoom = 1 + (goalZoom - 1) * MOBILE_ZOOM

    const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 3)
    curPos.lerp(goalPos, k)
    curTarget.lerp(goalTarget, k)
    curZoom = lerp(curZoom, goalZoom, k)

    // "Cover" the viewport with the photo, like background-size: cover,
    // then narrow the view for the push-in.
    const tanV = Math.min(HALF_TAN_V, HALF_TAN_H / aspect) / OVERSCAN / curZoom
    const fov = THREE.MathUtils.radToDeg(2 * Math.atan(tanV))
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }

    // Look-around: the mouse on desktop, tilting the phone on mobile.
    // The layered room holds up to a few tens of centimetres of movement.
    const lookK = 1 - Math.exp(-dt * 2.5)
    const useTilt = isMobile && tilt.active
    let px = 0
    let py = 0
    if (!reducedMotion) {
      if (useTilt) {
        px = tilt.x
        py = tilt.y
      } else if (!isMobile) {
        px = pointer.current.x
        py = pointer.current.y
      }
    }
    look.current.x = lerp(look.current.x, px, lookK)
    look.current.y = lerp(look.current.y, py, lookK)
    const range = useTilt ? TILT_RANGE : POINTER_RANGE

    camera.position.set(
      curPos.x + look.current.x * range,
      curPos.y - look.current.y * range * 0.5,
      curPos.z,
    )
    camera.lookAt(curTarget)
  })

  return null
}

/* ================================================================== */
/* Dust in the light                                                   */
/*                                                                     */
/* Specks placed in real 3D space down the room, so they slide past     */
/* each other as the camera moves and hide behind tables and walls.    */
/* ================================================================== */

const DUST_COUNT = 900

const DUST_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  attribute float aSeed;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    float t = uTime * 0.12 + aSeed * 6.2831;
    p.x += sin(t * 0.9 + aSeed * 3.1) * 0.12;
    p.y += sin(t * 0.7) * 0.18 + mod(uTime * 0.03 + aSeed * 3.0, 3.0) * 0.12;
    p.z += cos(t * 0.8) * 0.12;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float size = mix(3.0, 7.0, fract(aSeed * 13.7));
    gl_PointSize = min(size * (12.0 / -mv.z), 20.0) * uPixelRatio;
    // Twinkle as specks turn through the light; fade out very close up.
    float twinkle = 0.55 + 0.45 * sin(t * 2.3 + aSeed * 40.0);
    vAlpha = twinkle * smoothstep(0.8, 2.2, -mv.z);
  }
`

const DUST_FRAGMENT = /* glsl */ `
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    // Bright core with a soft halo, like a speck catching the sun.
    float a = (1.0 - smoothstep(0.0, 0.5, d)) * 0.6 + (1.0 - smoothstep(0.0, 0.18, d)) * 0.6;
    gl_FragColor = vec4(1.0, 0.88, 0.7, a * vAlpha);
  }
`

class DustField {
  readonly geometry = new THREE.BufferGeometry()
  readonly material = new THREE.ShaderMaterial({
    vertexShader: DUST_VERTEX,
    fragmentShader: DUST_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })

  constructor() {
    const positions = new Float32Array(DUST_COUNT * 3)
    const seeds = new Float32Array(DUST_COUNT)
    // Fixed pseudo-random sequence so the layout is the same on every load.
    let r = 1234567
    const rand = () => {
      r = (r * 16807) % 2147483647
      return r / 2147483647
    }
    for (let i = 0; i < DUST_COUNT; i++) {
      const z = -0.8 - Math.pow(rand(), 0.8) * 11
      // Wider further in, where the room opens towards the terrace light.
      const spread = 1.2 + (-z / 11) * 2.2
      positions[i * 3] = (rand() - 0.5) * 2 * spread * (0.4 + rand() * 0.6)
      positions[i * 3 + 1] = -1.2 + rand() * 3.4
      positions[i * 3 + 2] = z
      seeds[i] = rand()
    }
    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    this.geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1))
  }

  tick(delta: number, pixelRatio: number, moving: boolean) {
    this.material.uniforms.uPixelRatio.value = pixelRatio
    if (moving) this.material.uniforms.uTime.value += Math.min(delta, 0.1)
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }
}

function Dust({ reducedMotion }: { reducedMotion: boolean }) {
  const [dust] = useState(() => new DustField())
  useEffect(() => () => dust.dispose(), [dust])
  useFrame((state, delta) => dust.tick(delta, state.gl.getPixelRatio(), !reducedMotion))
  return <points geometry={dust.geometry} material={dust.material} frustumCulled={false} />
}

/* ================================================================== */
/* Canvas                                                              */
/* ================================================================== */

type SceneProps = {
  rig: RefObject<Rig>
  reducedMotion: boolean
  /** False pauses rendering, e.g. while the walk-in is open on top. */
  active?: boolean
}

export default function Scene({ rig, reducedMotion, active = true }: SceneProps) {
  const [tilt] = useState(() => new Tilt())
  // iPhones only send tilt after the visitor allows it from a tap.
  const [askTilt, setAskTilt] = useState(
    () =>
      typeof DeviceOrientationEvent !== 'undefined' &&
      window.matchMedia('(pointer: coarse)').matches &&
      typeof (DeviceOrientationEvent as unknown as OrientationPermission).requestPermission === 'function',
  )

  useEffect(() => {
    if (reducedMotion || typeof DeviceOrientationEvent === 'undefined') return
    if (!window.matchMedia('(pointer: coarse)').matches) return
    const onTilt = (e: DeviceOrientationEvent) => tilt.update(e.beta, e.gamma)
    window.addEventListener('deviceorientation', onTilt)
    return () => window.removeEventListener('deviceorientation', onTilt)
  }, [reducedMotion, tilt])

  const enableTilt = () => {
    const request = (DeviceOrientationEvent as unknown as OrientationPermission).requestPermission
    request?.()
      .catch(() => 'denied')
      .finally(() => setAskTilt(false))
  }

  return (
    <>
      {askTilt && !reducedMotion && (
        <button type="button" className="tilt-btn" onClick={enableTilt}>
          Tilt to look around
        </button>
      )}
      <div className="canvas-wrap" aria-hidden="true">
      <Canvas
        frameloop={active ? 'always' : 'never'}
        dpr={[1, 2]}
        camera={{ fov: 45, near: 0.05, far: 100, position: [0, 0, 0] }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={['#12100d']} />
        <Suspense fallback={null}>
          <PhotoRoom />
        </Suspense>
        <Dust reducedMotion={reducedMotion} />
        <CameraRig rig={rig} reducedMotion={reducedMotion} tilt={tilt} />
      </Canvas>
      </div>
    </>
  )
}
