import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { acetateTexture } from '../texture'
import { col, list, num } from '../types'
import type { ShapeProps } from '../types'
import { EYEWEAR } from '../info'

/**
 * Chunky rectangular sunglasses in thick acetate: an extruded front with a
 * keyhole-free bridge notch, slightly wrapped, two temples and tinted lenses.
 * The frame rests on its temple tips and lower rim, front facing +z.
 */
const { fw: FW, depth: DEPTH, temple: TEMPLE, lift: LIFT } = EYEWEAR
const LENS_W = 0.045
const LENS_H = 0.039
const LENS_X = 0.035

function roundedRect(path: THREE.Path | THREE.Shape, cx: number, cy: number, w: number, h: number, r: number) {
  const x0 = cx - w / 2
  const y0 = cy - h / 2
  path.moveTo(x0 + r, y0)
  path.lineTo(x0 + w - r, y0)
  path.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r)
  path.lineTo(x0 + w, y0 + h - r)
  path.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h)
  path.lineTo(x0 + r, y0 + h)
  path.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r)
  path.lineTo(x0, y0 + r)
  path.quadraticCurveTo(x0, y0, x0 + r, y0)
}

function frontShape() {
  // The outline follows each lens with a thick rim, dips at the bridge on top
  // and is cut away for the nose below.
  const s = new THREE.Shape()
  const rim = 0.009
  const xo = LENS_X + LENS_W / 2 + rim
  const yt = 0.003 + LENS_H / 2 + rim
  const yb = 0.003 - LENS_H / 2 - rim
  const r = 0.016
  s.moveTo(-xo + r, yt)
  s.lineTo(-0.012, yt)
  s.quadraticCurveTo(0, yt - 0.006, 0.012, yt)
  s.lineTo(xo - r, yt)
  s.quadraticCurveTo(xo, yt, xo, yt - r)
  s.lineTo(xo, yb + r)
  s.quadraticCurveTo(xo, yb, xo - r, yb)
  s.lineTo(0.02, yb)
  s.bezierCurveTo(0.012, yb, 0.008, yb + 0.022, 0, yb + 0.022)
  s.bezierCurveTo(-0.008, yb + 0.022, -0.012, yb, -0.02, yb)
  s.lineTo(-xo + r, yb)
  s.quadraticCurveTo(-xo, yb, -xo, yb + r)
  s.lineTo(-xo, yt - r)
  s.quadraticCurveTo(-xo, yt, -xo + r, yt)
  for (const side of [-1, 1]) {
    const hole = new THREE.Path()
    roundedRect(hole, side * LENS_X, 0.003, LENS_W, LENS_H, 0.012)
    s.holes.push(hole)
  }
  return s
}

/** Bend the front back towards the temples, as a real frame wraps the face. */
function wrap(g: THREE.BufferGeometry) {
  const pos = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    pos.setZ(i, pos.getZ(i) - 0.9 * x * x)
  }
  g.computeVertexNormals()
}

function templeShape() {
  // Side profile: x runs back from the hinge, y up.
  const s = new THREE.Shape()
  s.moveTo(0, 0.006)
  s.lineTo(0.118, 0.004)
  s.quadraticCurveTo(0.138, 0.002, TEMPLE, -0.028)
  s.lineTo(TEMPLE - 0.006, -0.03)
  s.quadraticCurveTo(0.132, -0.004, 0.116, -0.003)
  s.lineTo(0, -0.006)
  s.closePath()
  return s
}

export function Eyewear({ look }: ShapeProps) {
  const geometry = useMemo(() => {
    const front = new THREE.ExtrudeGeometry(frontShape(), {
      depth: DEPTH,
      bevelEnabled: true,
      bevelSize: 0.0028,
      bevelThickness: 0.003,
      bevelSegments: 5,
      curveSegments: 18,
    })
    front.translate(0, 0, -DEPTH / 2)
    wrap(front)
    const lenses = [-1, 1].map((side) => {
      const s = new THREE.Shape()
      roundedRect(s, side * LENS_X, 0.003, LENS_W + 0.001, LENS_H + 0.001, 0.012)
      const g = new THREE.ShapeGeometry(s, 18)
      wrap(g)
      return g
    })
    const temple = new THREE.ExtrudeGeometry(templeShape(), {
      depth: 0.005,
      bevelEnabled: true,
      bevelSize: 0.001,
      bevelThickness: 0.001,
      bevelSegments: 2,
      curveSegments: 12,
    })
    return { front, lenses, temple }
  }, [])
  useEffect(
    () => () => {
      geometry.front.dispose()
      geometry.temple.dispose()
      geometry.lenses.forEach((g) => g.dispose())
    },
    [geometry],
  )

  const palette = list(look, 'acetate', ['#4e403e', '#95838a', '#cbc0b7'])
  const key = palette.join(',')
  const map = useMemo(() => acetateTexture(key.split(','), 71), [key])
  useEffect(() => () => map.dispose(), [map])

  const acetate = <meshPhysicalMaterial map={map} roughness={0.18} clearcoat={1} clearcoatRoughness={0.08} />
  const mirror = num(look, 'mirror', 0)
  const hingeZ = -0.9 * (FW / 2) ** 2 - DEPTH / 2

  return (
    <group position={[0, LIFT, 0.04]}>
      <mesh geometry={geometry.front}>{acetate}</mesh>
      {geometry.lenses.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshPhysicalMaterial
            color={col(look, 'lens', '#4a3426')}
            metalness={mirror}
            roughness={0.04}
            transparent
            opacity={0.86}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
      {/* Temples, opened and running back from hinges at the outer corners. */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          geometry={geometry.temple}
          position={[side * (FW / 2 - 0.004) - (side > 0 ? 0.005 : 0), 0.008, hingeZ]}
          rotation={[0, Math.PI / 2, 0]}
        >
          {acetate}
        </mesh>
      ))}
      {/* Silver pins at the hinges. */}
      {[-1, 1].map((side) => (
        <mesh key={`p${side}`} position={[side * (FW / 2 - 0.006), 0.012, hingeZ + DEPTH + 0.0012]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.0016, 0.0016, 0.001, 12]} />
          <meshStandardMaterial color="#d8d8d8" metalness={1} roughness={0.25} />
        </mesh>
      ))}
    </group>
  )
}
