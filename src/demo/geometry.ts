import * as THREE from 'three'

/**
 * A subdivided box with rounded edges, then reshaped vertex by vertex. Keeps
 * BoxGeometry's per-face material groups and UVs: [right, left, top, bottom,
 * front, back]. `shape` gets each rounded vertex (centred on the origin) and
 * edits it in place. Normals are averaged across face seams so none show.
 */
export function softBox(
  w: number,
  h: number,
  d: number,
  radius: number,
  segments: readonly [number, number, number],
  shape: (v: THREE.Vector3) => void,
) {
  const g = new THREE.BoxGeometry(w, h, d, ...segments)
  const pos = g.attributes.position as THREE.BufferAttribute
  const v = new THREE.Vector3()
  const inner = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    inner.set(
      THREE.MathUtils.clamp(v.x, -w / 2 + radius, w / 2 - radius),
      THREE.MathUtils.clamp(v.y, -h / 2 + radius, h / 2 - radius),
      THREE.MathUtils.clamp(v.z, -d / 2 + radius, d / 2 - radius),
    )
    v.sub(inner)
    if (v.lengthSq() > 0) v.setLength(radius)
    v.add(inner)
    shape(v)
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeVertexNormals()
  smoothSeams(g)
  return g
}

export function smoothSeams(g: THREE.BufferGeometry) {
  const pos = g.attributes.position as THREE.BufferAttribute
  const normals = g.attributes.normal as THREE.BufferAttribute
  const sums = new Map<string, THREE.Vector3>()
  const key = (i: number) =>
    `${Math.round(pos.getX(i) * 1e5)},${Math.round(pos.getY(i) * 1e5)},${Math.round(pos.getZ(i) * 1e5)}`
  for (let i = 0; i < pos.count; i++) {
    const k = key(i)
    const n = sums.get(k) ?? new THREE.Vector3()
    n.x += normals.getX(i)
    n.y += normals.getY(i)
    n.z += normals.getZ(i)
    sums.set(k, n)
  }
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    const n = sums.get(key(i))
    if (!n) continue
    v.copy(n).normalize()
    normals.setXYZ(i, v.x, v.y, v.z)
  }
}

/**
 * A flat strap along a curve. `face` is the direction the strap's broad side
 * faces; its width runs across both the curve and that direction.
 */
export function ribbon(curve: THREE.Curve<THREE.Vector3>, face: THREE.Vector3, width: number, thick: number, segments = 160) {
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const p = new THREE.Vector3()
  const t = new THREE.Vector3()
  const side = new THREE.Vector3()
  const up = new THREE.Vector3()
  const length = curve.getLength()
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]
  for (let i = 0; i <= segments; i++) {
    const u = i / segments
    curve.getPointAt(u, p)
    curve.getTangentAt(u, t)
    side.crossVectors(t, face)
    if (side.lengthSq() < 1e-8) side.set(1, 0, 0)
    side.normalize()
    up.crossVectors(side, t).normalize()
    for (const [a, b] of corners) {
      positions.push(
        p.x + side.x * a * (width / 2) + up.x * b * (thick / 2),
        p.y + side.y * a * (width / 2) + up.y * b * (thick / 2),
        p.z + side.z * a * (width / 2) + up.z * b * (thick / 2),
      )
      uvs.push((u * length) / 0.1, (a + 1) / 2)
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let c = 0; c < 4; c++) {
      const a = i * 4 + c
      const b = i * 4 + ((c + 1) % 4)
      indices.push(a, a + 4, b, b, a + 4, b + 4)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

/**
 * A closed surface swept through cross-sections: `point(u, v, out)` places
 * the vertex at u (0..1 around) and v (0..1 along). Used for the boot.
 */
export function sweep(
  uSeg: number,
  vSeg: number,
  point: (u: number, v: number, out: THREE.Vector3) => void,
  closedU = true,
) {
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const p = new THREE.Vector3()
  const cols = uSeg + 1
  for (let j = 0; j <= vSeg; j++) {
    for (let i = 0; i <= uSeg; i++) {
      const u = i / uSeg
      const v = j / vSeg
      point(closedU && i === uSeg ? 0 : u, v, p)
      positions.push(p.x, p.y, p.z)
      uvs.push(u, v)
    }
  }
  for (let j = 0; j < vSeg; j++) {
    for (let i = 0; i < uSeg; i++) {
      const a = j * cols + i
      const b = a + 1
      const c = a + cols
      const d = c + 1
      // Wound so normals face out of a surface whose u runs anticlockwise seen along v.
      indices.push(a, c, b, b, c, d)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  smoothSeams(g)
  return g
}
