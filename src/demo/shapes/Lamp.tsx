import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { brushedTextures, frostTexture, woodTextures } from '../texture'

const GRAIN = new THREE.Vector2(0.9, 0.9)
const BRUSH = new THREE.Vector2(0.35, 0.35)
const FROST = new THREE.Vector2(0.25, 0.25)
import { col, num } from '../types'
import type { Look, ShapeProps } from '../types'
import { EDIE_H, LAMP } from '../info'

/**
 * Turned pendant lights, built on a lathe from a radius-by-height profile.
 * Three models: a hand-turned spindle with a ribbed glowing base (notta), a
 * dowel with a metal cap and LED slots (bennington), and a black glass cup over
 * a white glass capsule (edie). Each hangs from a cord with its bottom at y = 0.
 */

type Profile = THREE.Vector2[]

function sample(from: number, to: number, step: number, r: (y: number) => number): Profile {
  const pts: Profile = []
  const n = Math.max(2, Math.ceil((to - from) / step))
  for (let i = 0; i <= n; i++) {
    const y = from + ((to - from) * i) / n
    pts.push(new THREE.Vector2(r(y), y))
  }
  return pts
}

// ---- notta: a spindle of grooves, coves and beads over a ribbed glow ----

const NOTTA_H = LAMP.nottaH
const NOTTA_R = 0.031
const GLOW_TOP = 0.11
type Turn = [kind: 'cyl' | 'neck' | 'bead' | 'grooves', length: number]
const TURNS: Turn[] = [
  ['neck', 0.03],
  ['cyl', 0.05],
  ['grooves', 0.06],
  ['bead', 0.03],
  ['cyl', 0.04],
  ['neck', 0.035],
  ['grooves', 0.05],
  ['cyl', 0.035],
  ['bead', 0.03],
  ['grooves', 0.04],
  ['cyl', 0.07],
]

function turned(y: number) {
  let y0 = GLOW_TOP
  for (const [kind, len] of TURNS) {
    if (y <= y0 + len) {
      const t = (y - y0) / len
      if (kind === 'neck') return NOTTA_R - 0.011 * Math.sin(Math.PI * t)
      if (kind === 'bead') return NOTTA_R + 0.0025 * Math.sin(Math.PI * t)
      if (kind === 'grooves') {
        const d = Math.abs(((t * 5) % 1) - 0.5)
        return NOTTA_R - (d < 0.16 ? 0.0075 * (1 - d / 0.16) : 0)
      }
      return NOTTA_R
    }
    y0 += len
  }
  return NOTTA_R
}

function nottaWood(): Profile {
  const pts = sample(GLOW_TOP, NOTTA_H - 0.004, 0.0007, turned)
  pts.unshift(new THREE.Vector2(0.001, GLOW_TOP), new THREE.Vector2(NOTTA_R - 0.004, GLOW_TOP))
  pts.push(new THREE.Vector2(NOTTA_R - 0.004, NOTTA_H), new THREE.Vector2(0.001, NOTTA_H))
  return pts
}

function nottaGlow(): Profile {
  const pts = sample(0.012, GLOW_TOP + 0.002, 0.0006, (y) => 0.0262 + 0.0032 * Math.cos((2 * Math.PI * (y - 0.012)) / 0.0125))
  // A rounded bottom.
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2)
    pts.unshift(new THREE.Vector2(0.0294 * Math.sin(a) + 0.0005, 0.012 - 0.012 * Math.cos(a)))
  }
  return pts
}

// ---- bennington: a dowel, a metal cap and LED slots of varied length ----

const BEN_L = LAMP.benL
const BEN_R = LAMP.benR
const BEN_CAP = LAMP.benCap
const SLOTS: [y: number, length: number, angle: number][] = [
  [0.04, 0.15, 0],
  [0.23, 0.05, 0],
  [0.31, 0.1, 0],
  [0.47, 0.04, 0],
  [0.1, 0.07, Math.PI],
  [0.26, 0.12, Math.PI],
  [0.44, 0.05, Math.PI],
]

function benWood(): Profile {
  return [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(BEN_R - 0.0015, 0),
    new THREE.Vector2(BEN_R, 0.0015),
    new THREE.Vector2(BEN_R, BEN_L),
    new THREE.Vector2(0.001, BEN_L),
  ]
}

function benCap(): Profile {
  const r = BEN_R + 0.0004
  return [
    new THREE.Vector2(r, BEN_L - 0.002),
    new THREE.Vector2(r, BEN_L + BEN_CAP - 0.002),
    new THREE.Vector2(r - 0.002, BEN_L + BEN_CAP),
    new THREE.Vector2(0.002, BEN_L + BEN_CAP),
  ]
}

// ---- edie: black glass cup, metal collar, white glass capsule ----

const EDIE_R = LAMP.edieR
const CAP_H = LAMP.edieCap
const COLLAR = LAMP.edieCollar
const CUP_H = LAMP.edieCup

function edieCapsule(): Profile {
  const pts: Profile = []
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * (Math.PI / 2)
    pts.push(new THREE.Vector2(EDIE_R * Math.sin(a) + 0.0005, EDIE_R - EDIE_R * Math.cos(a)))
  }
  pts.push(new THREE.Vector2(EDIE_R, CAP_H - 0.035))
  for (let i = 1; i <= 12; i++) {
    const a = (i / 12) * (Math.PI / 2)
    pts.push(new THREE.Vector2(0.014 + (EDIE_R - 0.014) * Math.cos(a), CAP_H - 0.035 + 0.035 * Math.sin(a)))
  }
  pts.push(new THREE.Vector2(0.001, CAP_H))
  return pts
}

function edieCup(): Profile {
  const y0 = CAP_H + COLLAR
  const pts: Profile = [new THREE.Vector2(0.001, y0)]
  for (let i = 0; i <= 20; i++) {
    const a = (i / 20) * (Math.PI / 2)
    pts.push(new THREE.Vector2(0.012 + (EDIE_R - 0.005 - 0.012) * Math.sin(a), y0 + CUP_H * (1 - Math.cos(a))))
  }
  pts.push(new THREE.Vector2(EDIE_R - 0.004, y0 + CUP_H), new THREE.Vector2(0.001, y0 + CUP_H))
  return pts
}

// ---- shared ----

const TOPS: Record<string, number> = { notta: NOTTA_H, bennington: BEN_L + BEN_CAP, edie: EDIE_H }

function Lathe({ profile, children }: { profile: Profile; children: React.ReactNode }) {
  const geometry = useMemo(() => new THREE.LatheGeometry(profile, 72), [profile])
  useEffect(() => () => geometry.dispose(), [geometry])
  return <mesh geometry={geometry}>{children}</mesh>
}

function Glow({ look, frost }: { look: Look; frost: THREE.Texture }) {
  const rough = num(look, 'glassRough', 0.35)
  return (
    <meshStandardMaterial
      color="#f6f0e6"
      emissive={col(look, 'glow', '#ffe9c8')}
      emissiveIntensity={1.15}
      roughness={rough}
      // Sandblasted glass shows a fine relief; glossy glass stays smooth.
      normalMap={rough > 0.3 ? frost : null}
      normalScale={FROST}
    />
  )
}

function Metal({ look, brushed }: { look: Look; brushed: { normal: THREE.Texture; rough: THREE.Texture } }) {
  return (
    <meshStandardMaterial
      color={col(look, 'metal', '#b8934c')}
      metalness={num(look, 'metalness', 1)}
      roughness={num(look, 'metalRough', 0.3) * 2}
      roughnessMap={brushed.rough}
      normalMap={brushed.normal}
      normalScale={BRUSH}
    />
  )
}

export function Lamp({ look, model }: ShapeProps) {
  const wood = useMemo(() => woodTextures(21), [])
  const brushed = useMemo(() => brushedTextures(23), [])
  const frost = useMemo(() => frostTexture(25), [])
  useEffect(
    () => () => [...Object.values(wood), ...Object.values(brushed), frost].forEach((t) => t.dispose()),
    [wood, brushed, frost],
  )
  const profiles = useMemo(
    () => ({
      nottaWood: nottaWood(),
      nottaGlow: nottaGlow(),
      benWood: benWood(),
      benCap: benCap(),
      edieCap: edieCapsule(),
      edieCup: edieCup(),
    }),
    [],
  )
  const top = TOPS[model] ?? NOTTA_H
  const woodMaterial = (
    <meshPhysicalMaterial
      color={col(look, 'wood', '#c9a175')}
      map={wood.map}
      normalMap={wood.normal}
      normalScale={GRAIN}
      roughnessMap={wood.rough}
      roughness={num(look, 'woodRough', 0.55) * 1.4}
      clearcoat={0.05}
      clearcoatRoughness={0.6}
    />
  )

  return (
    <group>
      {/* The cord, up out of frame, and a warm light inside the lamp. */}
      <mesh position={[0, top + 1.2, 0]}>
        <cylinderGeometry args={[0.0018, 0.0018, 2.4, 8]} />
        <meshStandardMaterial color="#141414" roughness={0.6} />
      </mesh>
      <pointLight position={[0, model === 'edie' ? 0.12 : 0.05, 0.12]} intensity={0.35} distance={1} color="#ffd9a6" />

      {model === 'notta' && (
        <>
          <Lathe profile={profiles.nottaWood}>{woodMaterial}</Lathe>
          <Lathe profile={profiles.nottaGlow}>
            <Glow look={look} frost={frost} />
          </Lathe>
        </>
      )}

      {model === 'bennington' && (
        <>
          <Lathe profile={profiles.benWood}>{woodMaterial}</Lathe>
          <Lathe profile={profiles.benCap}>
            <Metal look={look} brushed={brushed} />
          </Lathe>
          {SLOTS.map(([y, len, angle], i) => (
            <mesh
              key={i}
              position={[Math.sin(angle) * (BEN_R - 0.0012), y + len / 2, Math.cos(angle) * (BEN_R - 0.0012)]}
              rotation={[0, angle, 0]}
            >
              <boxGeometry args={[0.0055, len, 0.003]} />
              <meshStandardMaterial color="#fffaf0" emissive="#ffeccc" emissiveIntensity={1.4} roughness={0.4} />
            </mesh>
          ))}
        </>
      )}

      {model === 'edie' && (
        <>
          <Lathe profile={profiles.edieCap}>
            <Glow look={look} frost={frost} />
          </Lathe>
          <mesh position={[0, CAP_H + COLLAR / 2 - 0.001, 0]}>
            <cylinderGeometry args={[0.0145, 0.0145, COLLAR + 0.002, 32]} />
            <Metal look={look} brushed={brushed} />
          </mesh>
          <Lathe profile={profiles.edieCup}>
            <meshPhysicalMaterial
              color="#0a0a0b"
              normalMap={num(look, 'glassRough', 0.05) > 0.3 ? frost : null}
              normalScale={FROST}
              roughness={num(look, 'glassRough', 0.05)}
              clearcoat={1}
              clearcoatRoughness={num(look, 'glassRough', 0.05)}
            />
          </Lathe>
        </>
      )}
    </group>
  )
}
