import { Suspense, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer, OrbitControls, useGLTF, useProgress } from '@react-three/drei'
import * as THREE from 'three'
import type { Rig } from '../rig'

const MODEL_URL = `${import.meta.env.BASE_URL}models/shoe.glb`
/** The shoe's centre: the model sits on y = 0 and is about 0.15 tall. */
const CENTRE_Y = 0.075

/**
 * One camera stop per `.chapter` in ProductOverlay, orbiting the shoe.
 * az and el are degrees around and above the shoe, dist is metres, and shift
 * slides the shoe sideways on screen (metres along the camera's right) so it
 * clears the text panel. Phones ignore shift and pull back a little.
 */
type Stop = { az: number; el: number; dist: number; shift: number; y: number }

const STOPS: Stop[] = [
  { az: 32, el: 14, dist: 0.66, shift: -0.16, y: CENTRE_Y }, // hero
  { az: 18, el: -28, dist: 0.58, shift: 0.12, y: CENTRE_Y * 0.6 }, // 01 sole: from below
  { az: 150, el: 12, dist: 0.42, shift: -0.11, y: CENTRE_Y }, // 02 upper: close in
  { az: 215, el: 55, dist: 0.56, shift: 0.13, y: CENTRE_Y }, // 03 fit: from above
  { az: 330, el: 10, dist: 0.6, shift: -0.12, y: CENTRE_Y }, // 04 colourways
  { az: 392, el: 20, dist: 0.74, shift: -0.14, y: CENTRE_Y }, // 05 buy
]

const DEG = Math.PI / 180

// Reused every frame: no allocations inside useFrame.
const goalPos = new THREE.Vector3()
const goalTarget = new THREE.Vector3()
const right = new THREE.Vector3()
const lookTarget = new THREE.Vector3(0, CENTRE_Y, 0)
const UP = new THREE.Vector3(0, 1, 0)

export type Colourway = 'midnight' | 'beach' | 'street'

type VariantJson = {
  extensions?: { KHR_materials_variants?: { variants: { name: string }[] } }
  meshes: {
    primitives: {
      extensions?: { KHR_materials_variants?: { mappings: { material: number; variants: number[] }[] } }
    }[]
  }[]
}

/**
 * The shoe ships its three colourways with KHR_materials_variants, which
 * three.js does not apply by itself: read the mapping and swap materials.
 */
function Shoe({ colourway, reducedMotion }: { colourway: Colourway; reducedMotion: boolean }) {
  const gltf = useGLTF(MODEL_URL)
  const group = useRef<THREE.Group>(null)
  const [materials, setMaterials] = useState<Map<string, THREE.Material> | null>(null)

  const mesh = useRef<THREE.Mesh | null>(null)

  useEffect(() => {
    mesh.current = null
    gltf.scene.traverse((o) => {
      if (!mesh.current && (o as THREE.Mesh).isMesh) mesh.current = o as THREE.Mesh
    })
  }, [gltf])

  useEffect(() => {
    const json = gltf.parser.json as VariantJson
    const names = json.extensions?.KHR_materials_variants?.variants.map((v) => v.name) ?? []
    const mappings = json.meshes[0]?.primitives[0]?.extensions?.KHR_materials_variants?.mappings ?? []
    let cancelled = false
    Promise.all(
      mappings.map(async (m) => {
        const material = (await gltf.parser.getDependency('material', m.material)) as THREE.Material
        return m.variants.map((v) => [names[v], material] as const)
      }),
    ).then((pairs) => {
      if (!cancelled) setMaterials(new Map(pairs.flat()))
    })
    return () => {
      cancelled = true
    }
  }, [gltf])

  useEffect(() => {
    const material = materials?.get(colourway)
    const target = mesh.current
    if (target && material) target.material = material
  }, [materials, colourway])

  // A slow sway so the shoe feels alive between scrolls.
  useFrame(({ clock }) => {
    if (!group.current || reducedMotion) return
    const t = clock.elapsedTime
    group.current.rotation.y = Math.sin(t * 0.35) * 0.12
    group.current.position.y = Math.sin(t * 0.8) * 0.004 + 0.004
  })

  return (
    <group ref={group}>
      <primitive object={gltf.scene} />
    </group>
  )
}

function CameraRig({ rig, reducedMotion, spinning }: { rig: RefObject<Rig>; reducedMotion: boolean; spinning: boolean }) {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)

  useFrame((_, delta) => {
    if (spinning) return
    const narrow = size.width < 768
    // Phones: pull back until the whole shoe fits the narrow width, and lift it above the text.
    const fit = narrow ? Math.max(1, (1.6 / (size.width / size.height)) * 0.55) : 1
    const last = STOPS.length - 1
    const raw = THREE.MathUtils.clamp(rig.current.progress, 0, last)
    // Reduced motion: no scrubbing, the camera rests at the nearest stop.
    const p = reducedMotion ? Math.round(raw) : raw
    const i = Math.min(Math.floor(p), last - 1)
    const f = THREE.MathUtils.smoothstep(p - i, 0, 1)
    const a = STOPS[i]
    const b = STOPS[i + 1]
    const az = THREE.MathUtils.lerp(a.az, b.az, f) * DEG
    const el = THREE.MathUtils.lerp(a.el, b.el, f) * DEG
    const dist = THREE.MathUtils.lerp(a.dist, b.dist, f) * fit
    const shift = narrow ? 0 : THREE.MathUtils.lerp(a.shift, b.shift, f)
    const y = THREE.MathUtils.lerp(a.y, b.y, f)

    goalTarget.set(0, y, 0)
    goalPos.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist).add(goalTarget)
    // Slide camera and target together so the shoe sits beside the panel.
    right.subVectors(goalTarget, goalPos).cross(UP).normalize().multiplyScalar(shift)
    goalPos.add(right)
    goalTarget.add(right)
    if (narrow) {
      goalPos.y -= 0.045 * fit
      goalTarget.y -= 0.045 * fit
    }

    const k = reducedMotion ? 1 : 1 - Math.exp(-delta * 4)
    camera.position.lerp(goalPos, k)
    lookTarget.lerp(goalTarget, k)
    camera.lookAt(lookTarget)
  })

  return null
}

function Loading() {
  const { active, progress } = useProgress()
  if (!active) return null
  return (
    <div className="product-loading" role="status">
      Loading the 3D model · {Math.round(progress)}%
    </div>
  )
}

type Props = {
  rig: RefObject<Rig>
  reducedMotion: boolean
  colourway: Colourway
  spinning: boolean
}

export default function ProductScene({ rig, reducedMotion, colourway, spinning }: Props) {
  return (
    <>
      <div className={`canvas-wrap product-canvas${spinning ? ' is-spinning' : ''}`} aria-hidden={!spinning}>
        <Canvas
          dpr={[1, 2]}
          camera={{ fov: 35, near: 0.01, far: 20, position: [0.4, 0.2, 0.5] }}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        >
          <ambientLight intensity={0.25} />
          <directionalLight position={[1.5, 2.5, 1]} intensity={1.6} />
          {/* Studio lighting from soft panels: no HDR file to download. */}
          <Environment resolution={256}>
            <Lightformer form="rect" intensity={2.2} position={[0, 4, 0]} rotation-x={Math.PI / 2} scale={[6, 6, 1]} />
            <Lightformer form="rect" intensity={1.4} position={[-4, 1, 1]} rotation-y={Math.PI / 2} scale={[4, 2, 1]} />
            <Lightformer form="rect" intensity={1.1} position={[4, 1.5, -1]} rotation-y={-Math.PI / 2} scale={[4, 2, 1]} />
            <Lightformer form="ring" intensity={0.8} color="#c8f25a" position={[0, 1, -4]} scale={2} />
          </Environment>
          <Suspense fallback={null}>
            <Shoe colourway={colourway} reducedMotion={reducedMotion} />
            <ContactShadows position={[0, 0, 0]} opacity={0.55} scale={0.9} blur={2.4} far={0.3} resolution={512} frames={1} />
          </Suspense>
          <CameraRig rig={rig} reducedMotion={reducedMotion} spinning={spinning} />
          {spinning && (
            <OrbitControls
              makeDefault
              target={[0, CENTRE_Y, 0]}
              enableDamping={!reducedMotion}
              enablePan={false}
              minDistance={0.2}
              maxDistance={2.4}
            />
          )}
        </Canvas>
      </div>
      <Loading />
    </>
  )
}

useGLTF.preload(MODEL_URL)
