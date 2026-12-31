# Spatial prototype — GENESIS 3.0 / Experiment B

**Actual WebGL2 two-plane parallax, isolated in Camera Lab.** This is an experimental manually authored reconstruction of a fictional AI-generated still (not a recovered real room) and not a hybrid Cinema release. The ordinary film, original asset files, audio/transport and 2D Lab remain independent and functional. No ML model, SHARP, depth estimation, Spark, Gaussian splat, paid provider or world-generation API is executed.

## Input and preparation

Source `public/demo/images/09-chair.jpg` is the original synthetic chair frame (960×720, grayscale). `tools/prepare-chair-planes.py` records manually traced polygon mask, 4× supersampling, one-pixel foreground erosion to reduce fringe, source and prepared layer SHA256, exact dimensions, reproducible software/seed, and synthetic-fill limits in `public/demo/spatial/PROVENANCE.json`.

- Transparent chair RGBA 960×720 and grayscale mask. No automatic segmentation or recovered depth.
- Background: a small 19,677-pixel removed region is locally synthesized with harmonic wall interpolation blended into horizontal floor/baseboard interpolation across authored rows 565–585. Small deterministic grain; original pixels outside hole preserved before padding. 64px reflected padding gives 1088×848 background. This **is interpolation, not actual occluded content**. Shadows remain baked into the background; silhouette edges and hidden details may still show artifacts during movement.
- Original unchanged and still used by Cinema, Reader, and static comparison. No external photos or protected media.

## Projection calibration

Authored illustrative world units in meters (not measured room dimensions). Camera calibration position z=5, background z=0, foreground z=1.8. Source width at background with 50mm focal length and 36mm sensor = 5 × 36/50 = 3.6 units; near plane dimensions scaled by its distance ratio (3.2/5). Padded background uses the same source-pixel density. At calibration pose the original unpadded layers align in the reference image. Preview uses 54mm for an explicit small 1.08× matched reference crop on both static and spatial panes, keeping the intended lateral camera range inside the original background. World camera program length 7s: x=0,−0.12,0,+0.12,0 at 0/1.75/3.5/5.25/7 seconds, fixed orientation, camera z=5, cubic smoothstep.

Two independent texture planes, true perspective camera and relative movement. Relative center-plane projection differs about +0.04 to −0.04 normalized device coordinates at extremes (actual Three camera transform; not a direct pixel-motion measurement); captured frames differ and repeat seek is pixel-identical on tested software Chromium. Fixed shadows and fill artifacts constrain the visual excursion. No unrestricted orbit, hidden geometry, depth-of-field or optical focus simulation.

## Lifecycle

`src/renderers/contracts.ts`: explicit SceneRenderer capability declaration and load / renderAt / resize / dispose diagnostics. `src/renderers/multiplane.ts` actual Three WebGLRenderer; explicit **same canvas WebGL2 probe and context**, only two texture/geometry resources, local image decode and dimension validation, async abort/dispose guard, camera sampled from pure world program. Three dynamically imported only upon user activation in `/camera-lab/multiplane`; ordinary Cinema and 2D Lab never initialize it. Draws are requested by deterministic time or resize. Device pixel ratio capped at 1.5. Context loss, image decode failure or missing WebGL2 shows static original matched crop and clear status instead of a fake 3D success. Retry uses a fresh canvas; explicit release removes geometry/material/texture, renderer context, listeners, and canvas; tested renderer accounting reaches zero. Reduced motion keeps centered camera while time/pose numerics remain available.

## Real preview

`/camera-lab/multiplane`: side-by-side static source and actual render, activation, real time/seek/play/pause, clear actual context status, world x/depth/draw count numerics, source cutout/background and honest limits. No autoplay, no network provider, no editing of original Cinema. Unsupported Chromium/Firefox/WebKit can show static fallback; reported tests distinguish actual renderer and fallback. Physical GPU/phone performance and scene reconstruction fidelity remain unverified.

## Offline artifact

`pnpm offline:spatial` builds one self-contained HTML via pinned build-only esbuild@0.28.2, embedding the exact renderer source, original photo and prepared textures, and full Three/Zod MIT license text. No external scripts, CDNs, fetch or API at runtime; restrictive HTML CSP disallows network connections. Open the artifact in a modern browser locally, choose Activate spatial renderer; if WebGL2 unavailable, static fallback. `pnpm verify:offline` validates file:// with browser offline context, zero HTTP requests, real draws, exact seek repeat, resource release and forced feature fallback. Generated artifacts are ignored rather than embedded in public Git.

Next: renderer abstraction integration into validated hybrid project scenes only after controlled fallback/asset lifecycle gates; Depth/Spark research remains separate. True sparse/depth reconstruction and large GPU resource benchmarks are not accomplished here.

GENESIS 3.1 extends the isolated experiment with a separate mixed-timeline study using versioned prepared asset refs and scene-owned adapter dispatch; no generalized scene reconstruction. See HYBRID_TIMELINE. The original film remains photo-only and untouched.
