# 3D model request for the website walk-in

Send the message below to the designer or studio who made the interior render.
The technical list after it is for them, and for checking what comes back.

---

## Message to send

> Hi, we'd like to put a walk-through of the restaurant interior on our website,
> built from the 3D scene you used for the render. Could you export it as a
> single **glTF binary (.glb)** file, with the lighting **baked into the
> textures** so it looks like the render without real-time lighting? The
> technical details are below. If baking isn't possible, please send the
> source scene (.blend, .max with assets, or .skp) and we'll sort out the export.
> Thanks!

---

## Technical requirements

**Format**
- One `.glb` file (glTF 2.0 binary), textures embedded.
- Units in **metres**, **Y-up**, floor at Y = 0.
- Origin roughly where the render camera stood, facing the terrace along −Z.
  (If that's awkward, any origin is fine; tell us where the render camera was.)

**Look**
- Lighting and shadows **baked** into base-colour (or lightmap) textures.
  Browsers can't run the render engine's lighting, so unbaked scenes look flat.
- Materials as glTF PBR (metallic/roughness). No engine-specific shaders.
- Glass as simple transparent material; skip refraction and caustics.

**Size, so it loads on phones**
- Target under **40 MB** for the whole file (hard limit around 80 MB).
- Under about **1.5 million triangles** in total. Decimate plants, bottles,
  rattan lamps and cushions first; they cost the most and matter least.
- Textures at most 2048 px (4096 only for the floor and ceiling if needed),
  WebP or KTX2 if your exporter supports it, otherwise JPEG.
- Draco or Meshopt compression is welcome.

**Walking**
- Include the whole walkable area: lounge, bar, dining room and terrace.
- Optional but helpful: a simple, invisible collision mesh named `COLLISION`
  (walls, bar, furniture blocks) and a floor mesh named `FLOOR`.
- The view out beyond the terrace can be a simple backdrop (an image or low
  detail trees); it doesn't need full geometry.

**Please also tell us**
- Which software and renderer the render was made with.
- The render camera's position, height and focal length.

---

## When the file arrives

Put it at `public/models/interior.glb` in the project. The site picks it up
automatically and the "Walk inside" button appears. Scale, position and the info
stops may need small adjustments in `src/components/WalkIn.tsx`
(`MODEL_CONFIG` and `HOTSPOTS`).

Compressed files need no extra setup. The Draco decoder is bundled in
`public/draco/` (copied from `three/examples/jsm/libs/draco/gltf/`, three
0.187), so nothing loads from Google's CDN; keep that folder when deploying.
If three is upgraded, copy the three files from that folder again.
Meshopt's decoder is built into the loader and needs no files.

Checked with a test model: an uncompressed and a Draco-compressed .glb both
loaded in the walk-in, textures included. On the uncompressed one,
`FLOOR`, `COLLISION`, a 0.15 m step and wall and table stops were also tested.

If a splat (`interior.spz` or `interior.ply`) is also in `public/models/`, the
walk-in shows the splat instead; see `docs/walk-in-3d.md`.
