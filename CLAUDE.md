# Project Rules & Architecture

## Tech Stack
- **Framework:** React + TypeScript + Vite
- **3D Engine:** Three.js (`@react-three/fiber`, `@react-three/drei`)
- **Animation:** GSAP (`gsap` with `ScrollTrigger`)
- **Linter:** Oxlint (`npm run lint`); type check with `npm run typecheck`; both via `npm run check`

## Directory & Component Structure
- `src/components/Scene.tsx` — Fixed full-screen `<Canvas>`, lighting, camera rig, and 3D models.
- `src/components/Overlay.tsx` — Scrollable HTML/CSS storytelling sections layered above the canvas.
- `src/App.tsx` — Main layout uniting `<Scene />`, `<Overlay />`, and the GSAP `ScrollTrigger` timeline.
- `public/models/` — Static `.glb` / `.gltf` 3D assets (if used).

## 3D Canvas & Performance Guardrails
- **Fixed Full-Screen Canvas:** Keep `<Canvas>` fixed at `100vw` by `100vh` (`position: fixed; inset: 0; z-index: 0;`).
- **Pixel Ratio Cap:** Always set `dpr={[1, 2]}` on `<Canvas>` to prevent overheating and frame drops on high-DPI mobile screens.
- **No Allocations in `useFrame`:** Never instantiate `new THREE.Vector3()`, `new THREE.Color()`, or `new THREE.Euler()` inside `useFrame` loops. Reuse refs or module-level constants.
- **Asset Cleanup:** Dispose of custom geometries, materials, and textures on component unmount. Wrap external `.glb` loaders in `<Suspense fallback={null}>`.
- **Lighting:** Prefer `<Environment>` presets and simple directional/ambient lights over real-time shadow maps unless explicitly requested.

## Spinnable Product Demos
- **Surface Texture:** Every product shoppers can spin needs visible material texture up close: leather pebble grain, wood grain and pores, brushed or turned metal, stitching and seams in the normal map. Use the helpers in `src/demo/texture.ts`, and check the close-up camera stop before shipping. Flat, smooth colour is not finished.

## Scroll & UI Overlay Rules
- **Pointer Events:** Set `pointer-events: none` on full-screen overlay containers so users can interact with the 3D scene if enabled, and set `pointer-events: auto` only on buttons, links, and interactive inputs.
- **GSAP Cleanup:** Always register `ScrollTrigger` inside `useEffect` and wrap animations in `gsap.context()` with `ctx.revert()` on cleanup.
- **Responsive Camera:** Adjust camera `fov` or `z` distance for mobile viewports (`< 768px`) so central 3D objects are never cropped horizontally.
- **Accessibility:** Respect `prefers-reduced-motion` by disabling automatic camera/scroll scrubbing and idle floating animations when enabled.

## Verification & Workflow Rules
- **Incremental Changes:** Modify only the specific file or component requested. Do not rewrite unrelated files.
- **Lint & Type Check:** Run `npm run check` (Oxlint + `tsc -b`) after every code change and fix all Oxlint warnings and TypeScript errors before completing a task. `npm run lint` alone does not type-check.
