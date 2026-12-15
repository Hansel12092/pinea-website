import { Suspense, useEffect, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { canvas, normalFromHeight, pebble, rng, roughFromHeight, toTexture } from '../texture'
import { BOOT } from '../info'

/**
 * The Gambler from the brand's own photos: a mesh reconstructed from the side,
 * front and back shots, with those photos (plus the top-down toe shot)
 * projected on as its colour. A fine calf grain in the normal map carries the
 * close-up stops; the photo already holds the stitching and inlays.
 */
const URL = `${import.meta.env.BASE_URL}models/gambler.glb`
// The scan is 1 unit tall, toe on +z; the hand-built boot is BOOT.shaftTop tall, toe on +x.
const SCALE = BOOT.shaftTop
const GRAIN = new THREE.Vector2(0.12, 0.12)

function Scan() {
  const gltf = useGLTF(URL)
  const grain = useMemo(() => {
    const h = canvas(512, 512)
    pebble(h.ctx, 512, 512, rng(41), 2)
    const normal = toTexture(normalFromHeight(h.c, 3), false, true)
    const rough = toTexture(roughFromHeight(h.c, 0.62, 0.8), false, true)
    for (const t of [normal, rough]) t.repeat.set(14, 14)
    return { normal, rough }
  }, [])
  useEffect(() => () => Object.values(grain).forEach((t) => t.dispose()), [grain])

  const scene = useMemo(() => {
    const root = gltf.scene.clone(true)
    root.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const src = mesh.material as THREE.MeshStandardMaterial
      mesh.material = new THREE.MeshStandardMaterial({
        map: src.map,
        normalMap: grain.normal,
        normalScale: GRAIN,
        roughnessMap: grain.rough,
        roughness: 1,
        metalness: 0,
        envMapIntensity: 0.35,
      })
    })
    return root
  }, [gltf, grain])
  useEffect(
    () => () =>
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh
        if (mesh.isMesh) (mesh.material as THREE.Material).dispose()
      }),
    [scene],
  )

  return <primitive object={scene} scale={SCALE} rotation-y={Math.PI / 2} />
}

export function BootScan() {
  return (
    <Suspense fallback={null}>
      <Scan />
    </Suspense>
  )
}
