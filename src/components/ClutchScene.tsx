import { useEffect, useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { Rig } from '../rig'
import {
  H,
  LEATHERS,
  RING_X,
  RING_Y,
  W,
  makeBagGeometry,
  makeStrapCurve,
  makeStrapGeometry,
  makeTextures,
  surfaceZ,
} from './clutchModel'
import type { Carry, LeatherId } from './clutchModel'

const CENTRE_Y = H / 2

/**
 * One camera stop per `.chapter` in ClutchOverlay. az and el are degrees
 * around and above the bag, dist is metres, tx/ty is the point looked at, and
 * shift slides the bag sideways on screen to clear the text panel.
 */
type Stop = { az: number; el: number; dist: number; shift: number; tx: number; ty: number }

const STOPS: Stop[] = [
  { az: 26, el: 12, dist: 0.62, shift: -0.15, tx: 0, ty: CENTRE_Y }, // hero
  { az: 6, el: 4, dist: 0.34, shift: 0.085, tx: 0, ty: CENTRE_Y }, // 01 the triangles, close
  { az: 48, el: 30, dist: 0.24, shift: -0.06, tx: W / 2 - 0.02, ty: H - 0.01 }, // 02 brass hardware
  { az: 172, el: 12, dist: 0.5, shift: 0.12, tx: 0, ty: CENTRE_Y }, // 03 the back
  { az: 332, el: 14, dist: 0.56, shift: -0.13, tx: 0, ty: CENTRE_Y }, // 04 seven leathers
  { az: 380, el: 32, dist: 0.74, shift: 0.15, tx: 0, ty: 0.05 }, // 05 clutch or crossbody
  { az: 395, el: 16, dist: 0.7, shift: -0.15, tx: 0, ty: CENTRE_Y }, // 06 your page
]

const DEG = Math.PI / 180

// Reused every frame: no allocations inside useFrame.
const goalPos = new THREE.Vector3()
const goalTarget = new THREE.Vector3()
const right = new THREE.Vector3()
const lookTarget = new THREE.Vector3(0, CENTRE_Y, 0)
const UP = new THREE.Vector3(0, 1, 0)

const BRASS = { color: '#b48c4a', metalness: 1, roughness: 0.32 } as const
const LEATHER = { roughness: 0.48, clearcoat: 0.3, clearcoatRoughness: 0.45 } as const
const GRAIN = new THREE.Vector2(0.28, 0.28)

function Hardware({ colour, map, normal }: { colour: string; map: THREE.Texture; normal: THREE.Texture }) {
  return (
    <>
      {/* The main zip along the top, its slider and leather pull at the right. */}
      <mesh position={[0, H + 0.0006, 0]}>
        <boxGeometry args={[W - 0.036, 0.0022, 0.0045]} />
        <meshStandardMaterial {...BRASS} roughness={0.5} />
      </mesh>
      <mesh position={[W / 2 - 0.024, H + 0.0025, 0]}>
        <boxGeometry args={[0.012, 0.0045, 0.0085]} />
        <meshStandardMaterial {...BRASS} />
      </mesh>
      <mesh position={[W / 2 - 0.006, H + 0.008, 0]} rotation={[0, 0, 0.5]}>
        <boxGeometry args={[0.026, 0.0034, 0.0075]} />
        <meshPhysicalMaterial color={colour} map={map} normalMap={normal} normalScale={GRAIN} {...LEATHER} />
      </mesh>
      <mesh position={[W / 2 + 0.0055, H + 0.0145, 0]} rotation={[0, 0, 0.5]}>
        <boxGeometry args={[0.005, 0.005, 0.0085]} />
        <meshStandardMaterial {...BRASS} />
      </mesh>

      {/* The zipped pocket on the back. */}
      <BackZip />

      {/* Leather tabs and brass rings on both sides, for the strap. */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * (W / 2 - 0.001), RING_Y + 0.006, 0]}>
            <boxGeometry args={[0.012, 0.016, 0.009]} />
            <meshPhysicalMaterial color={colour} map={map} normalMap={normal} normalScale={GRAIN} {...LEATHER} />
          </mesh>
          <mesh position={[s * RING_X, RING_Y, 0]}>
            <torusGeometry args={[0.0062, 0.0013, 10, 28]} />
            <meshStandardMaterial {...BRASS} />
          </mesh>
        </group>
      ))}
    </>
  )
}

function BackZip() {
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(W * 0.8, 0.0042, 48, 1)
    const pos = g.attributes.position as THREE.BufferAttribute
    const y = H * (1 - 0.27)
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      pos.setXYZ(i, -x, y + pos.getY(i), surfaceZ(x, y, -1) - 0.0006)
    }
    g.computeVertexNormals()
    return g
  }, [])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <>
      <mesh geometry={geometry}>
        <meshStandardMaterial {...BRASS} roughness={0.55} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[W * 0.36, H * 0.73, surfaceZ(W * 0.36, H * 0.73, -1) - 0.003]}>
        <boxGeometry args={[0.009, 0.006, 0.004]} />
        <meshStandardMaterial {...BRASS} />
      </mesh>
    </>
  )
}

function Strap({ colour, map, normal }: { colour: string; map: THREE.Texture; normal: THREE.Texture }) {
  const { geometry, buckle } = useMemo(() => {
    const curve = makeStrapCurve()
    const p = curve.getPointAt(0.56)
    const t = curve.getTangentAt(0.56)
    return { geometry: makeStrapGeometry(curve), buckle: { pos: p, yaw: Math.atan2(t.x, t.z) } }
  }, [])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <>
      <mesh geometry={geometry}>
        <meshPhysicalMaterial color={colour} map={map} normalMap={normal} normalScale={GRAIN} {...LEATHER} />
      </mesh>
      <group position={[buckle.pos.x, 0.003, buckle.pos.z]} rotation={[0, buckle.yaw, 0]}>
        {/* A rectangular brass buckle lying flat on the strap. */}
        {[
          [0, 0, 0.011, 0.024, 0.0025],
          [0, 0, -0.011, 0.024, 0.0025],
          [0.0115, 0, 0, 0.0025, 0.024],
          [-0.0115, 0, 0, 0.0025, 0.024],
        ].map(([x, y, z, sx, sz], i) => (
          <mesh key={i} position={[x, y, z]}>
            <boxGeometry args={[sx, 0.0026, sz]} />
            <meshStandardMaterial {...BRASS} />
          </mesh>
        ))}
      </group>
    </>
  )
}

function Clutch({ leather, carry, reducedMotion }: { leather: LeatherId; carry: Carry; reducedMotion: boolean }) {
  const group = useRef<THREE.Group>(null)
  const geometry = useMemo(() => makeBagGeometry(), [])
  const t = useMemo(() => makeTextures(), [])
  const colour = LEATHERS.find((l) => l.id === leather)?.albedo ?? LEATHERS[0].albedo

  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => Object.values(t).forEach((x) => x.dispose()), [t])

  // A slow sway so the bag feels alive between scrolls.
  useFrame(({ clock }) => {
    if (!group.current || reducedMotion) return
    group.current.rotation.y = Math.sin(clock.elapsedTime * 0.35) * 0.1
  })

  return (
    <group ref={group}>
      <mesh geometry={geometry}>
        <meshPhysicalMaterial attach="material-0" color={colour} map={t.plain} normalMap={t.plainNormal} normalScale={GRAIN} {...LEATHER} roughnessMap={t.plainRough} roughness={1} />
        <meshPhysicalMaterial attach="material-1" color={colour} map={t.plain} normalMap={t.plainNormal} normalScale={GRAIN} {...LEATHER} roughnessMap={t.plainRough} roughness={1} />
        <meshPhysicalMaterial attach="material-2" color={colour} map={t.top} normalMap={t.plainNormal} normalScale={GRAIN} {...LEATHER} roughnessMap={t.plainRough} roughness={1} />
        <meshPhysicalMaterial attach="material-3" color={colour} map={t.plain} normalMap={t.plainNormal} normalScale={GRAIN} {...LEATHER} roughnessMap={t.plainRough} roughness={1} />
        <meshPhysicalMaterial attach="material-4" color={colour} map={t.front} normalMap={t.frontNormal} normalScale={GRAIN} {...LEATHER} roughnessMap={t.frontRough} roughness={1} />
        <meshPhysicalMaterial attach="material-5" color={colour} map={t.back} normalMap={t.backNormal} normalScale={GRAIN} {...LEATHER} roughnessMap={t.backRough} roughness={1} />
      </mesh>
      <Hardware colour={colour} map={t.plain} normal={t.plainNormal} />
      {carry === 'crossbody' && <Strap colour={colour} map={t.plain} normal={t.plainNormal} />}
    </group>
  )
}

function CameraRig({ rig, reducedMotion, spinning }: { rig: RefObject<Rig>; reducedMotion: boolean; spinning: boolean }) {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)

  useFrame((_, delta) => {
    if (spinning) return
    const narrow = size.width < 768
    // Phones: pull back until the whole bag fits the narrow width, and lift it above the text.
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

    goalTarget.set(THREE.MathUtils.lerp(a.tx, b.tx, f), THREE.MathUtils.lerp(a.ty, b.ty, f), 0)
    goalPos.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist).add(goalTarget)
    right.subVectors(goalTarget, goalPos).cross(UP).normalize().multiplyScalar(shift)
    goalPos.add(right)
    goalTarget.add(right)
    if (narrow) {
      // Aim below the bag so it sits in the top third, clear of the text.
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

type Props = {
  rig: RefObject<Rig>
  reducedMotion: boolean
  leather: LeatherId
  carry: Carry
  spinning: boolean
}

export default function ClutchScene({ rig, reducedMotion, leather, carry, spinning }: Props) {
  return (
    <div className={`canvas-wrap product-canvas${spinning ? ' is-spinning' : ''}`} aria-hidden={!spinning}>
      <Canvas
        dpr={[1, 2]}
        camera={{ fov: 35, near: 0.01, far: 20, position: [0.3, 0.15, 0.55] }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', toneMapping: THREE.NeutralToneMapping }}
      >
        <ambientLight intensity={0.3} />
        <directionalLight position={[1.2, 2.4, 1.6]} intensity={1.7} />
        {/* Studio lighting from soft panels: no HDR file to download. */}
        <Environment resolution={256}>
          <Lightformer form="rect" intensity={2.2} position={[0, 4, 0]} rotation-x={Math.PI / 2} scale={[6, 6, 1]} />
          <Lightformer form="rect" intensity={1.5} position={[-4, 1, 2]} rotation-y={Math.PI / 2} scale={[4, 2, 1]} />
          <Lightformer form="rect" intensity={1.2} position={[4, 1.5, -1]} rotation-y={-Math.PI / 2} scale={[4, 2, 1]} />
          <Lightformer form="rect" intensity={0.9} position={[0, 1, 4]} scale={[4, 2, 1]} />
          <Lightformer form="ring" intensity={0.7} color="#d4af5a" position={[0, 1, -4]} scale={2} />
        </Environment>
        <Clutch leather={leather} carry={carry} reducedMotion={reducedMotion} />
        <ContactShadows key={carry} position={[0, 0, 0]} opacity={0.6} scale={0.8} blur={2.2} far={0.25} resolution={512} frames={1} />
        <CameraRig rig={rig} reducedMotion={reducedMotion} spinning={spinning} />
        {spinning && (
          <OrbitControls
            makeDefault
            target={[0, CENTRE_Y, 0]}
            enableDamping={!reducedMotion}
            enablePan={false}
            minDistance={0.16}
            maxDistance={1.6}
          />
        )}
      </Canvas>
    </div>
  )
}

