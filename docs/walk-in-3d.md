# Walk-in: adding the 3D room

The "Walk inside" button only appears when a 3D file of the room is in
`public/models/`. With no file, the site works as before (the button is hidden
and the hero shows "See the menu").

| File in `public/models/` | What visitors get |
| --- | --- |
| `interior.spz` or `interior.ply` | Photoreal Gaussian splat (preferred) |
| `interior-collider.glb` (optional, with a splat) | Walls and floors for the splat |
| `interior.glb` | The designer's 3D model (see `designer-3d-export-request.md`) |

If both a splat and `interior.glb` are present, the splat wins.

Splats are rendered with Spark (`@sparkjsdev/spark`, MIT, by World Labs), which
also reads `.splat`, `.ksplat` and `.sog`; rename the loader list in
`src/walkSource.ts` if you use one of those.

## Getting a photoreal splat

A splat built from one photo looks real looking the way the photo was taken
and smears or stripes when you turn sideways, because the photo has no
information there. Good results need many views of the room.

1. **The real restaurant (best).** Walk through it filming slowly on a phone,
   then turn the video into a splat with a capture app or tool that exports
   `.ply` or `.spz`. This gives true walk-around realism.
2. **From the render, via World Labs Atlas.** Atlas
   (https://atlas.worldlabs.ai, docs at https://docs.atlas.worldlabs.ai) can
   start from one image: it estimates depth, generates extra views of the
   room (its docs suggest 8 to 16 for a single room), then builds an SPZ
   splat. It is an API for developers; its docs list about $5 (5,000 credits)
   for the final splat step. Check its current sign-up, pricing and
   commercial-use terms before relying on it.
3. **From the designer.** Ask for a set of renders from many positions around
   the room (or 360° panoramas); those can be turned into a splat like a
   phone capture.

World Labs Marble is not an option: it stopped taking new accounts and shuts
down on 8 January 2027.

## Lining it up

Settings are at the top of `src/components/WalkIn.tsx`, in `SPLAT_CONFIG`:

- `flipYZ`: `true` for OpenCV-style files (y down, z forward), `false` for
  Y-up files (Atlas says its world is Y-up; most capture apps are too). If the
  room is upside down, flip this. `colliderFlipYZ` does the same for the
  collider.
- `position`, `rotationY`, `scale`: make the floor sit at y = 0, the entrance
  face -Z, and sizes come out in metres (a door is about 2.1 m). Splats made
  from one photo put that photo's camera at the origin, hence the default
  lift to eye height (1.5 m).
- `walkBounds`: the area visitors may walk in, in metres. Without a collider
  nothing else stops people walking through furniture, so keep it to clear
  floor where the splat looks good. Set it to `null` to remove it.

Then move the four stops in `HOTSPOTS` (marker, where you stand, where you
look) so they sit on the bar, lounge, dining room and terrace.

## What was tested

The full splat path was tested with a splat generated from the interior photo
and its depth map (553k splats, OpenCV convention): it loads with a progress
bar, `flipYZ: true` puts it upright, the stops land on the right places,
walking stays inside `walkBounds`, click-to-walk works on the virtual floor,
and it ran at about 60 fps on a desktop. That test file was not kept: made
from one photo, it striped badly when turning, as described above. A collider
file with a splat has not been tested with a real export.
