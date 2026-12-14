import { useEffect, useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { woodTextures } from '../texture'
import type { Surface } from '../texture'

const GRAIN = new THREE.Vector2(0.8, 0.8)
import { col } from '../types'
import type { ShapeProps } from '../types'
import { TABLE, tableLength } from '../info'

/** A solid wood dining table on four turned bobbin legs. */
const { width: WIDTH, height: HEIGHT, top: TOP, inset: INSET } = TABLE

/** A bobbin leg: a square-ish block under the top, then stacked beads, then a foot. */
function legProfile() {
  const H = HEIGHT - TOP
  const pts: THREE.Vector2[] = [new THREE.Vector2(0.001, 0)]
  const steps = 400
  for (let i = 0; i <= steps; i++) {
    const y = (H * i) / steps
    let r: number
    if (y < 0.05) r = 0.022 + 0.004 * (y / 0.05)
    else if (y > H - 0.11) r = 0.03
    else {
      const t = (y - 0.05) / (H - 0.16)
      r = 0.019 + 0.018 * Math.sqrt(Math.abs(Math.sin(Math.PI * 9 * t)))
    }
    pts.push(new THREE.Vector2(r, y))
  }
  pts.push(new THREE.Vector2(0.001, H))
  return pts
}

export function Table({ look }: ShapeProps) {
  const L = tableLength(look)
  const top = useMemo(() => woodTextures(31, true, 2), [])
  const leg = useMemo(() => woodTextures(37), [])
  const legGeometry = useMemo(() => new THREE.LatheGeometry(legProfile(), 48), [])
  useEffect(() => () => [...Object.values(top), ...Object.values(leg)].forEach((t) => t.dispose()), [top, leg])
  useEffect(() => () => legGeometry.dispose(), [legGeometry])

  const colour = col(look, 'wood', '#b8946c')
  const material = (s: Surface) => (
    <meshPhysicalMaterial
      color={colour}
      map={s.map}
      normalMap={s.normal}
      normalScale={GRAIN}
      roughnessMap={s.rough}
      roughness={1}
      clearcoat={0.1}
      clearcoatRoughness={0.5}
    />
  )
  const apron = 0.075
  const legs: [number, number][] = [
    [L / 2 - INSET, WIDTH / 2 - INSET],
    [-(L / 2 - INSET), WIDTH / 2 - INSET],
    [L / 2 - INSET, -(WIDTH / 2 - INSET)],
    [-(L / 2 - INSET), -(WIDTH / 2 - INSET)],
  ]

  return (
    <group>
      <RoundedBox args={[L, TOP, WIDTH]} radius={0.008} smoothness={3} position={[0, HEIGHT - TOP / 2, 0]}>
        {material(top)}
      </RoundedBox>
      {/* The apron under the top, set in from the edge. */}
      {[1, -1].map((s) => (
        <mesh key={`l${s}`} position={[0, HEIGHT - TOP - apron / 2, s * (WIDTH / 2 - INSET)]}>
          <boxGeometry args={[L - 2 * INSET, apron, 0.022]} />
          {material(top)}
        </mesh>
      ))}
      {[1, -1].map((s) => (
        <mesh key={`w${s}`} position={[s * (L / 2 - INSET), HEIGHT - TOP - apron / 2, 0]}>
          <boxGeometry args={[0.022, apron, WIDTH - 2 * INSET]} />
          {material(top)}
        </mesh>
      ))}
      {legs.map(([x, z], i) => (
        <mesh key={i} geometry={legGeometry} position={[x, 0, z]}>
          {material(leg)}
        </mesh>
      ))}
    </group>
  )
}
