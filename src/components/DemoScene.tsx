import { useRef } from 'react'
import type { RefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { Rig } from '../rig'
import type { Lead } from '../demo/leads'
import type { Look, ShapeInfo } from '../demo/types'
import { shapeInfo } from '../demo/info'
import { Lamp } from '../demo/shapes/Lamp'
import { Table } from '../demo/shapes/Table'
import { Tote } from '../demo/shapes/Tote'
import { Boot } from '../demo/shapes/Boot'
import { Eyewear } from '../demo/shapes/Eyewear'

function Product({ lead, look }: { lead: Lead; look: Look }) {
  const props = { look, model: lead.model ?? '' }
  switch (lead.shape) {
    case 'lamp':
      return <Lamp {...props} />
    case 'table':
      return <Table {...props} />
    case 'tote':
      return <Tote {...props} />
    case 'boot':
      return <Boot {...props} />
    case 'eyewear':
      return <Eyewear {...props} />
  }
}

/**
 * One camera stop per `.chapter` in DemoOverlay. Distances and sideways
 * shifts are in units of the product's radius, so the same stops frame a
 * pair of glasses and a dining table. `focus` 1 looks at the shape's detail
 * point instead of its centre.
 */
type Stop = { az: number; el: number; dist: number; shift: number; focus: number }

const STOPS: Stop[] = [
  { az: 28, el: 12, dist: 4.2, shift: -1.1, focus: 0 }, // hero
  { az: 8, el: 6, dist: 2.3, shift: 0.55, focus: 0 }, // 01 story
  { az: 0, el: 22, dist: 1.3, shift: -0.4, focus: 1 }, // 02 detail (az from the shape)
  { az: 172, el: 14, dist: 3.2, shift: 0.9, focus: 0 }, // 03 every angle
  { az: 332, el: 16, dist: 3.4, shift: -0.95, focus: 0 }, // 04 options
  { az: 395, el: 18, dist: 3.6, shift: 1.0, focus: 0 }, // 05 your page
]

const DEG = Math.PI / 180

// Reused every frame: no allocations inside useFrame.
const goalPos = new THREE.Vector3()
const goalTarget = new THREE.Vector3()
const centre = new THREE.Vector3()
const focus = new THREE.Vector3()
const right = new THREE.Vector3()
const lookTarget = new THREE.Vector3()
const UP = new THREE.Vector3(0, 1, 0)

function radius(info: ShapeInfo) {
  const [w, h, d] = info.size
  return 0.5 * Math.hypot(w, h, d)
}

function CameraRig({ rig, info, reducedMotion, spinning }: { rig: RefObject<Rig>; info: ShapeInfo; reducedMotion: boolean; spinning: boolean }) {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)

  useFrame((_, delta) => {
    if (spinning) return
    const R = radius(info)
    const narrow = size.width < 768
    const fit = narrow ? Math.max(1, (1.6 / (size.width / size.height)) * 0.55) : 1
    const last = STOPS.length - 1
    const raw = THREE.MathUtils.clamp(rig.current.progress, 0, last)
    // Reduced motion: no scrubbing, the camera rests at the nearest stop.
    const p = reducedMotion ? Math.round(raw) : raw
    const i = Math.min(Math.floor(p), last - 1)
    const f = THREE.MathUtils.smoothstep(p - i, 0, 1)
    const a = STOPS[i]
    const b = STOPS[i + 1]
    const azA = a.focus ? info.focusAz : a.az
    const azB = b.focus ? info.focusAz : b.az
    const az = THREE.MathUtils.lerp(azA, azB, f) * DEG
    const el = THREE.MathUtils.lerp(a.el, b.el, f) * DEG
    const zoom = info.zoom ?? 1
    // Close-ups (the detail stop) stay close; framing shots pull back for wide shapes.
    const dist = THREE.MathUtils.lerp(a.dist * (a.focus ? 1 : zoom), b.dist * (b.focus ? 1 : zoom), f) * R * fit
    const shift = narrow ? 0 : (THREE.MathUtils.lerp(a.shift, b.shift, f) * R) / zoom

    centre.set(0, info.size[1] / 2, 0)
    focus.set(...info.focus)
    goalTarget.lerpVectors(centre, focus, THREE.MathUtils.lerp(a.focus, b.focus, f))
    goalPos.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist).add(goalTarget)
    right.subVectors(goalTarget, goalPos).cross(UP).normalize().multiplyScalar(shift)
    goalPos.add(right)
    goalTarget.add(right)
    if (narrow) {
      // Aim below the product so it sits in the top third, clear of the text.
      const lift = 0.15 * dist
      goalPos.y -= lift
      goalTarget.y -= lift
    }

    const k = reducedMotion ? 1 : 1 - Math.exp(-delta * 4)
    camera.position.lerp(goalPos, k)
    lookTarget.lerp(goalTarget, k)
    camera.lookAt(lookTarget)
  })

  return null
}

/** A slow turn so the product feels alive between scrolls. */
function Sway({ reducedMotion, children }: { reducedMotion: boolean; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (!ref.current || reducedMotion) return
    ref.current.rotation.y = Math.sin(clock.elapsedTime * 0.35) * 0.1
  })
  return <group ref={ref}>{children}</group>
}

type Props = {
  rig: RefObject<Rig>
  reducedMotion: boolean
  lead: Lead
  look: Look
  spinning: boolean
}

export default function DemoScene({ rig, reducedMotion, lead, look, spinning }: Props) {
  const info = shapeInfo(lead, look)
  const R = radius(info)
  const [w, h, d] = info.size
  return (
    <div className={`canvas-wrap product-canvas${spinning ? ' is-spinning' : ''}`} aria-hidden={!spinning}>
      <Canvas
        dpr={[1, 2]}
        camera={{ fov: 35, near: 0.005, far: 60, position: [R * 2, h, R * 3] }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', toneMapping: THREE.NeutralToneMapping }}
      >
        <ambientLight intensity={0.3} />
        <directionalLight position={[1.2, 2.4, 1.6]} intensity={1.6} />
        {/* Studio lighting from soft panels: no HDR file to download. */}
        <Environment resolution={256}>
          <Lightformer form="rect" intensity={2.2} position={[0, 4, 0]} rotation-x={Math.PI / 2} scale={[6, 6, 1]} />
          <Lightformer form="rect" intensity={1.5} position={[-4, 1, 2]} rotation-y={Math.PI / 2} scale={[4, 2, 1]} />
          <Lightformer form="rect" intensity={1.2} position={[4, 1.5, -1]} rotation-y={-Math.PI / 2} scale={[4, 2, 1]} />
          <Lightformer form="rect" intensity={0.9} position={[0, 1, 4]} scale={[4, 2, 1]} />
          <Lightformer form="ring" intensity={0.7} color="#e3cfd4" position={[0, 1, -4]} scale={2} />
        </Environment>
        <Sway reducedMotion={reducedMotion}>
          <Product lead={lead} look={look} />
        </Sway>
        {info.ground && (
          <ContactShadows
            key={`${w}`}
            position={[0, 0, 0]}
            opacity={0.6}
            scale={3 * Math.max(w, d)}
            blur={2.2}
            far={Math.max(0.1, h * 0.6)}
            resolution={512}
            frames={1}
          />
        )}
        <CameraRig rig={rig} info={info} reducedMotion={reducedMotion} spinning={spinning} />
        {spinning && (
          <OrbitControls
            makeDefault
            target={[0, h / 2, 0]}
            enableDamping={!reducedMotion}
            enablePan={false}
            minDistance={R * 0.6}
            maxDistance={R * 8}
          />
        )}
      </Canvas>
    </div>
  )
}
