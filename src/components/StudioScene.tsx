import { useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { Item } from '../studio/items'
import type { Look, ShapeInfo } from '../demo/types'
import { shapeInfo } from '../demo/info'
import { Product } from '../demo/Product'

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

/**
 * Two framings: the whole product to the right of the text, or a close-up of
 * its detail point so the surface texture shows. Distances are in units of
 * the product's radius, so the same framing suits a pendant and a table.
 */
function CameraRig({ info, closeUp, reducedMotion, spinning }: { info: ShapeInfo; closeUp: boolean; reducedMotion: boolean; spinning: boolean }) {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)

  useFrame((_, delta) => {
    if (spinning) return
    const R = radius(info)
    const narrow = size.width < 768
    const fit = narrow ? Math.max(1, (1.6 / (size.width / size.height)) * 0.55) : 1
    const zoom = info.zoom ?? 1
    const az = (closeUp ? info.focusAz : 28) * DEG
    const el = (closeUp ? 20 : 12) * DEG
    const dist = (closeUp ? 1.3 : 4.8 * zoom) * R * fit
    const shift = narrow ? 0 : ((closeUp ? -0.45 : -1.05) * R) / (closeUp ? 1 : zoom)

    centre.set(0, info.size[1] / 2, 0)
    focus.set(...info.focus)
    goalTarget.copy(closeUp ? focus : centre)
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

    const k = reducedMotion ? 1 : 1 - Math.exp(-delta * 3.5)
    camera.position.lerp(goalPos, k)
    lookTarget.lerp(goalTarget, k)
    camera.lookAt(lookTarget)
  })

  return null
}

/**
 * A slow turntable, so every product shows all its sides without a click.
 * `home` eases it back to its rest angle (the nearest full turn), which is
 * the angle the close-up framing is aimed at.
 */
function Turntable({ reducedMotion, paused, home, children }: { reducedMotion: boolean; paused: boolean; home: boolean; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  useFrame((_, delta) => {
    const g = ref.current
    if (!g) return
    if (home) {
      const rest = Math.round(g.rotation.y / (Math.PI * 2)) * Math.PI * 2
      g.rotation.y = reducedMotion ? rest : THREE.MathUtils.lerp(g.rotation.y, rest, 1 - Math.exp(-delta * 3.5))
      return
    }
    if (reducedMotion || paused) return
    g.rotation.y += delta * 0.25
  })
  return <group ref={ref}>{children}</group>
}

type Props = {
  item: Item
  look: Look
  closeUp: boolean
  reducedMotion: boolean
  spinning: boolean
  /** False once the page scrolls past the showroom: stop rendering. */
  active: boolean
}

export default function StudioScene({ item, look, closeUp, reducedMotion, spinning, active }: Props) {
  const info = shapeInfo(item, look)
  const R = radius(info)
  const [w, h, d] = info.size
  return (
    <div className={`canvas-wrap product-canvas${spinning ? ' is-spinning' : ''}`} aria-hidden={!spinning}>
      <Canvas
        dpr={[1, 2]}
        frameloop={active || spinning ? 'always' : 'never'}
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
          <Lightformer form="ring" intensity={0.7} color="#d4af5a" position={[0, 1, -4]} scale={2} />
        </Environment>
        {/* Keyed by item so each product starts facing the same way. */}
        <Turntable key={item.id} reducedMotion={reducedMotion} paused={closeUp || spinning} home={closeUp && !spinning}>
          <Product shape={item.shape} model={item.model} look={look} />
        </Turntable>
        {info.ground && (
          <ContactShadows
            key={`${item.id}-${w}`}
            position={[0, 0, 0]}
            opacity={0.6}
            scale={3 * Math.max(w, d)}
            blur={2.2}
            far={Math.max(0.1, h * 0.6)}
            resolution={512}
            frames={1}
          />
        )}
        <CameraRig info={info} closeUp={closeUp} reducedMotion={reducedMotion} spinning={spinning} />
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
