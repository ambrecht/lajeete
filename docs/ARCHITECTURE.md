# Architecture — GENESIS 1

Next App Router provides three statically generated routes. React client components render a validated immutable demonstration. No backend, account, database, network API or third-party renderer is required. Local bundled media are served from `public/demo`; server availability is still required, so this is not yet a PWA/offline deployment.

| Layer | Location | Responsibility |
|---|---|---|
| Project Core | src/domain/project.ts | Zod strict v1 schema, validation, scene/asset references |
| Demo data | src/domain/demo.ts, demo-shots.json | Original story, project configuration, single source captions |
| Timeline | src/engine/timeline.ts | Pure deterministic clip schedule and overlap projection |
| Transport | src/engine/transport.ts | Elapsed monotonic time, play/pause/seek/end/rate/sync |
| Renderer | src/components/PhotoStage.tsx | Photographs, black/title frames, simultaneous overlap layers, safe missing-media view |
| Camera | sceneScale in timeline.ts | Minimal optional deterministic 2D zoom; not spatial movement |
| Audio coordinator | src/components/Cinema.tsx | User-initiated HTMLAudioElement; audio currentTime authority, monotonic silent fallback |
| Views | app, src/components | landing, cinema, partial reader |
| Production guide track | tools/make-guide-audio.py | Deterministic generated nonmusical sound effects and offline guide speech |

## Boundaries

DOM, Audio and React are outside the timeline. Keep model serialization stable. Future SceneRenderer adapters should consume pure presentation frames and declare capabilities (spatial movements vs crop). Next migration should extract shared audio coordinator only when independently tested interfaces are possible; avoid speculative manager layers. Studio persistence, editing, import, clip validation beyond bundled demo restrictions, GPU and external providers are backlog, not hidden implementations.

## Clock and rendering

The UI samples audio currentTime at requestAnimationFrame; if unavailable it samples a monotonic performance.now clock. No chained timeouts control timing. Render passes update two absolute layers at most. A continuous opaque outgoing base with incoming opacity is a true alpha dissolve, not two transparent layers against black. Preload adjacent photo only; browser caching remains browser-dependent. Reduced motion disables image zoom. Controls fade after inactivity with logical geometry unchanged and pointer/focus reveal.

## Security

Schema restricts assets to bundled /demo paths including extensions; prevents external/traversal paths and duplicate IDs. No untrusted project import exposed. No secrets or external network needed by runtime. Imported archive size validation, decompression safety and licence checks must precede public Studio import.

## GENESIS 2 extension

`domain/camera.ts` validates versioned image and mathematical world camera programs, `engine/camera.ts` implements pure easing/crop/keyframe/SLERP/FOV. Timeline's sceneCameraPose projects scene-local time. PhotoStage maps image pose to CSS only. Camera Lab holds local experimental keyframes and downloads JSON; it never mutates the immutable film. No WebGL/depth/spatial assets or provider dependency enters ordinary playback. See ADR 0002 and CAMERA_ENGINE.

## GENESIS 3 isolated renderer experiment

New `renderers/contracts.ts` declares lifecycle/capabilities and diagnostics. Actual `renderers/multiplane.ts` uses pinned Three WebGL2 and two calibrated prepared textures. Pure `engine/spatial-demo.ts` declares program/geometry. Dynamic user-activated `/camera-lab/multiplane` uses separate Transport for independent experiments; photo project schema/Cinema stays unchanged. Manual layer preparation/provenance and offline artifact scripts are reproducible. See SPATIAL_RENDERER and ADR 0003. This is not yet a hybrid project timeline.

## GENESIS 3.1 mixed timeline adapter
Additive validated `multiplane` scene with versioned bounded chair recipe and exact prepared-layer/fallback asset refs. `engine/scene-dispatch.ts` resolves scene descriptors at timeline-local time without React/GPU dependency. PhotoStage conditional adapter mounts an actual dynamically loaded scene-owned renderer only for enabled spatial layers; fallback preserves the same time and transition opacity. Separate silent 25s study `/cinema/spatial-study`; original film/project/media unchanged. See HYBRID_TIMELINE.

## GENESIS 3.2 authored depth study
`domain/depth-recipe.ts` declares a versioned positive bundled raw depth asset, `engine/depth-mesh.ts` pure decoder/pinhole back-projection/triangle omission, `renderers/depth-projection.ts` genuine Three WebGL2 adapter. The isolated laboratory shares prior camera calibration with two actual renderers and a matched still; opt-in load, independent fallback, release and reduced-motion controls. No depth timeline dispatch, neural inference, external runtime or protected media. See DEPTH_PROJECTION.

## GENESIS 3.3 scoped spatial rendering budget
Pure `engine/spatial-budget.ts` tracks physical buffer bounds and exact visual pose dirtiness. Actual spatial renderer adapters share it; unchanged buffers and duplicate poses do not resubmit GPU work. Depth Lab viewport visibility gates playback draws only, shared transport remains authoritative. Explicit Economy reduces raster only, not mesh/source or camera. No ordinary Cinema dependency or timeline changes; diagnostics and measured limits in SPATIAL_PERFORMANCE.

## GENESIS 3.4 actual authored Gaussian experiment
`domain/gaussian-recipe.ts` fixes exact original/generated Gaussian asset and bounds; `engine/gaussian-ply.ts` validates bounded uncompressed SH-DC-only Gaussian PLY before actual Spark decode. `renderers/gaussian.ts` uses pinned Spark2.5/Three r188, manual awaited update/sort and shared spatial raster/dirtiness; `useGaussian` serializes and coalesces with independent cancellation and static fallback. No extra clock, inference, provider network, local import upload or ordinary Cinema dependency. One authored ballroom static/A/D comparison, prior B/C still separate chair studies. See GAUSSIAN_SPLATS.

## GENESIS 3.5 native Video Camera E
`domain/video-recipe.ts` exact bundled authored media and limits; `engine/video-import.ts` pure bounded local container/metadata/time checks. `probe-local-video.ts` actual isolated native metadata probe before source replacement, revokes object URL. `useVideoComparison` owns native HTML video lifecycle/currentTime as sole playback clock, frame timestamps distinct, actual decoding, alternate asset fallback, release. `VideoLab` static/A/E same original ballroom, existing D same image; B/C previous chair source explicitly different. No external API, uploaded local files, persistence or new dependency. See VIDEO_CAMERA.
