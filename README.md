# PHOTOGRAPHIA MORTALIS STUDIO
### The Photographic Montage & Cinema Engine

Independent creative software for photographic cinema, spatial image experiments and interactive literature. GENESIS 7.0 adds The Empty Ballroom, a silent 30-second comparison of one moving digital negative versus four distinct synthetic photographic views; see [PHOTOGRAPHIC_CONTINUITY](docs/PHOTOGRAPHIC_CONTINUITY.md). GENESIS 6.0 adds a non-destructive optical darkroom with four print tones, optional static grain, edge falloff and a softened dissolve curve, shared across the same three edits. See [OPTICAL_DARKROOM](docs/OPTICAL_DARKROOM.md). GENESIS 5.0 adds three comparable 60-second cuts of the same original imagery and narration, photographic holds, authored multi-keyframe reveals, variable cut rhythm, and a synchronized director curve laboratory. See [MONTAGE_GRAMMAR](docs/MONTAGE_GRAMMAR.md). GENESIS 4.3 adds a time-scaled editing timeline and sectioned inspector, local scene-sound editing, photo and authored spatial Studio, native Video Camera E, Spark Gaussian, bounded depth and mixed Cinema studies. Not generalized spatial reconstruction. The original demonstration **The House of Memory** now features nine visibly moving photographic shots, three deliberate stills, and an optional actual prepared chair spatial shot. It follows a person through deserted urban rooms in Berlin. Its photographs are synthetic, its default NOIR narration is original synthetic stock-voice speech with no music or ambience. The original GUIDE with non-musical environmental noise remains selectable. No media or music from the reference film *La Jetée* is included.

## Run locally

Requires Node 24 (exact development version 24.24.0) and pnpm 11.25.0.

```sh
pnpm install --frozen-lockfile
pnpm dev
# http://localhost:3000
```

- `/`: project entry
- `/cinema/continuity`: silent 30-second A/B study of one negative vs independently generated separate views; shared optical darkroom and clickable photographic contact sheet.
- `/cinema/montage`: 60-second A/B/C comparison; switch editions without restarting the shared native narration clock, deliberate stillness, timed rostrum motion and one authored spatial chair event; compare Silver, Noir, Matte and unfiltered Original at the same instant.
- `/camera-lab/motion-curves`: synchronized reference and editable director curves with keyframe graph, duration, magnification, scrub and exact camera JSON export.
- `/cinema`: original 82-second film, play/pause, seek, scene navigation, captions, sound mute, speed, repeat, fullscreen
- `/reader`: limited manual photo-roman preview, independent viewing time
- `/camera-lab`: actual static vs image-plane 2D crop, eight presets, editable keyframes, program JSON export; links to actual isolated spatial experiments.
- `/camera-lab/multiplane`: actual two-plane perspective parallax, manually prepared original frame, capability probe, resource release and static fallback.
- `/camera-lab/depth-projection`: actual 43,200-vertex mesh from an authored positive uint16 distance grid; matched static/two-plane/depth cameras, exposed gaps, optional synthetic fill and explicit Reference/Economy preview quality. See [DEPTH_PROJECTION](docs/DEPTH_PROJECTION.md).
- `/camera-lab/gaussian`: actual Spark Gaussian renderer; same original ballroom vs matched static/2D crop, authored five-plane PLY, compatible local PLY import, bounded camera and explicit fallback. See [GAUSSIAN_SPLATS](docs/GAUSSIAN_SPLATS.md).
- `/camera-lab/video`: actual native prepared ballroom MP4/WebM E, local compatible video import with metadata validation, single media clock, seek and fallback; not a generative-video model. See [VIDEO_CAMERA](docs/VIDEO_CAMERA.md).
- `/cinema/spatial-study`: separate 25-second silent mixed film, explicit spatial opt-in, photo/spatial cuts and dissolves, exact scene-local rendering/fallback.
- `/studio`: local photographic authoring, camera keyframes, authored spatial scenes, scene sound, explicit local save and portable project ZIP. Multiple-project Archive and rendered movie export remain roadmap.

## Verify

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install --with-deps chromium firefox webkit
PM_ALL_BROWSERS=1 pnpm test:e2e
```

For a known compatible installed Chromium, `PM_CHROMIUM_PATH=/usr/bin/chromium pnpm test:e2e` is supported. Browser tests start the optimized app on a separate local port 3081.

Read [STATUS](docs/STATUS.md) for precise achieved gates, [AGENTS.md](AGENTS.md) for handover rules, and [ARCHITECTURE](docs/ARCHITECTURE.md) before editing. [TECHNOLOGY_RADAR](docs/TECHNOLOGY_RADAR.md) is research, not experimental evidence.

## Offline spatial demonstration

`pnpm offline:spatial` builds a single self-contained HTML in artifacts/offline; open locally without network or account. `pnpm verify:offline` exercises real WebGL2 and fallback from a disconnected file:// browser. See [SPATIAL_RENDERER](docs/SPATIAL_RENDERER.md). No model/provider calls or external runtime dependencies.

See [SPATIAL_PERFORMANCE](docs/SPATIAL_PERFORMANCE.md) for reproducible, workload-specific measurements and explicit raster/geometry limits.

### Studio — local author round-trip

Open `/studio`: import JPEG/PNG/WebP originals and one project-wide MP3/WAV/Ogg track, edit scene order/duration/two-keyframe 2D camera and cuts/dissolves, preview, explicitly save in versioned IndexedDB, export/import complete portable ZIP with original bytes. No network upload, no login. Local browser storage is not a backup or per-path privacy boundary; export ZIP regularly. Rendered movie export remains pending. See [Studio contract](docs/STUDIO_LOCAL.md).

### Studio authored spatial editing

In Studio choose **Authored two planes** for your selected local photo, adjust foreground rectangle/depth and two bounded lateral world-camera keys, explicitly activate the actual WebGL2 preview. The same timeline and portable project ZIP now preserve the versioned recipe without altering original media; old v1 projects migrate to v2 in memory. Black gaps honestly show missing content. No AI or recovered geometry, no upload. See [authored spatial contract](docs/STUDIO_SPATIAL.md).

### Studio scene sound

Import original local audio, assign one clip per scene, edit source-in/start offset/duration/gain and retain an optional global track. Sound follows the existing dissolve-aware timeline with a single native Web Audio clock; old global-only projects retain native media playback. V3 project metadata migrates v1/v2 without mutating original bytes; same atomic local storage and portable ZIP. [Scene sound contract](docs/STUDIO_SCENE_AUDIO.md).

### Studio time-scaled timeline

Use the photo and sound lanes, click/drag the shared time ruler or keyboard seek, and focus individual Scene/Camera/Sound inspector sections. Undo/redo applies to in-memory metadata edits; Save and portable V3 ZIP remain explicit and preserve original files. [Timeline contract](docs/STUDIO_TIMELINE.md).
