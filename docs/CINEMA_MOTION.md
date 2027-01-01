# The House of Memory — photographic motion v2

Owner observed the main Cinema did not visibly move. On exact live baseline
`13a50eab6d37074d954bd495599485f28eb9ca68`, 72 actual mounted Chromium stage
captures (12 scenes × early/mid/late × desktop/mobile) confirm eleven
constant camera transforms; only the ballroom moved from scale 1.00464 to
1.06536 at the sampled times. Desktop early/late mean RGB difference was
exactly zero on the eleven static shots (mobile negligible subpixel noise).
This was not a renderer or network failure; it was the authored film plan.

## Shotlist
All moves use the existing bounded normalized image camera and smoothstep
ease; no simulated orbit, automatic depth inference, model or paid service.
The camera progresses throughout each original seven-second shot with
gentle ease-in/out, no speed jump at its endpoints. Three deliberate stills
provide punctuation and avoid turning the portrait into a gratuitous zoom.

| Source | Time start | Authored image-plane movement | Composition decision |
| --- | ---: | --- | --- |
| station | 0 | lateral crop 1.17, x .455 → .545 | immediate opening travel from tracks to architectural columns |
| corridor | 7 | push 1.01 → 1.28, x .50 → .52 | approach the distant light, vanishing point retained |
| ballroom | 13 | lateral crop 1.21, x .445 → .555 | traverse empty floor/windows, no pretend reconstructed room |
| room | 20 | pull 1.26 → 1.01; x .54 → .50, y .53 → .50 | reveal doorway and absence |
| window | 26 | still | pause on light and frame |
| portrait | 33 | still | preserve face and original composition |
| photo | 40 | downward push 1.08 → 1.31, y .53 → .61 | direct attention toward the photograph on table |
| mirror | 47 | reverse lateral crop 1.19, x .555 → .445 | opposite rhythm, retain doorway reflected within mirror |
| chair | 53 | lateral crop 1.16, x .45 → .55 | lead gaze from window and light to chair |
| door | 60 | push 1.02 → 1.25, x .50 → .52 | approach the open doorway |
| stairwell | 67 | upward crop 1.21, y .57 → .43 | follow ascent; keep handrail/stairs in frame |
| platform | 73 | still | release movement, wait |
| black | 80 | still | exact final two-second silence |

The 82-second film retains all 12 original images, captions, scene IDs,
durations, cuts and 1s dissolves, original NOIR default + GUIDE alternate,
audio clock, seek and mute/rate controls. The original v1 motion recipe is
explicitly retained as `originalCinemaMotion` and `originalDemoProject`,
with legacy tests pointing to that preserved reference. New unit tests
strip only camera fields and assert all other original project data exact.

The optional **3D** Cinema control applies only to the chair shot: actual
existing manually prepared masked foreground and synthetic-fill background,
bounded -0.12m to +0.12m lateral world-camera path, two actual GPU draws and
independent context lifecycle. Default remains visibly moving 2D; if opted
in and disabled/unsupported/missing layer, the same moving photo is retained,
not a fake 3D rendering. Reduced motion uses unmodified stills and does not
activate the optional renderer. This is authored geometry, not inference
or recovered unseen contents. Existing silent hybrid film remains distinct.

## Actual visual evidence
Actual early/mid/late optimized static mounted screenshots on 1280×800
and 390×844: nine moving shots pass meaningful stage RGB difference in both
the first and second halves, deterministic repeat seek transform and pixel
tolerance, no crop edges. Three static holds retain exact camera transforms.
The desktop moving early→late observed mean absolute RGB range is 26.70–45.83
(on 0–255); mobile 25.60–44.57, static approximately zero. Native NOIR clock
playback independently advances the opening movement; reduced motion uses
the static original. Optional actual prepared chair and moving fallback tested.
See [measured evidence](evidence/CINEMA-MOTION-v2.json).

Evidence contact sheet visually reviewed: deliberate preserved portrait and
window; no face cropped; architectural vanishing point, doorway, chair,
photograph and stairs remain recognizable through each path. The most
pronounced movement is the mirror reverse crop, not a rapid zoom; all
motions are seven seconds with smoothstep easing. Video comparison uses
4 scenes × 4 seconds per version sampled at 8 fps from actual mounted
browser timeline seeks and is **silent**; this is a visual comparison of
movement, not a realtime FPS or device performance measurement. Capture
script: build with `PM_STATIC_PAGES=1`, serve `node tools/serve-pages-export.mjs`,
then `PM_CHROMIUM_PATH=/path/to/chromium node tools/capture-cinema-motion.mjs output-directory`.
No physical device or GPU FPS claim.

## Motion accessibility and explicit user control
Second owner report: Cinema remained still during normal Windows playback
despite the new motion plan. Anonymous public release marker was HTTP 200
with exact `7c8939811f30f8aaf13d198cf90d2e382096b2c1`. A separate direct
local Chromium Internet navigation failed (ERR_EMPTY_RESPONSE); this was
not used as evidence of a public runtime failure. The exact mounted
optimized release reproduced both profiles with real native NOIR playback:
normal preference 0.287→2.217s, opening transform tx43.15→22.83px; system
reduced preference 0.287→2.233s, identical identity matrix both times.
This demonstrates one plausible explanation without asserting actual
owner Windows preference or stale browser-cache state.

The main Cinema now has a small, always-visible **KAMERA / MOTION**
selector in its header, outside the photograph and independent from the
transient playback controls. AUTO respects the browser accessibility
preference; its status explicitly says SYSTEM STILL if that disables
motion. **AN / ON** is an explicit choice to enable the authored motion
even when the OS asks for reduced motion; **AUS / OFF** intentionally
keeps photographs still. Actual direction/status identifies still holds
and authored photographic path; it does not invent geometry. A separate
explicit 3D option still applies only to the prepared chair. Motion
preference affects the main Cinema alone, not the separate mixed film or
local Studio projects. No forced accessibility override.

The direct public route `/lajeete/cinema/?motion=on` is an explicit
one-visit opt-in and overrides any saved preference for that visit. Valid
`auto`, `on`, `off` values only. A manual selection updates the separate
local preference key `pm.cinema.motion-preference.v1` and removes the
query without page navigation or reload. If storage is unavailable, the
choice still works in memory. Defaults and invalid query values remain
safe. Initial UI uses static pose until client preference loads so Auto
does not flash a moving frame on a reduced-motion device.

Actual fresh mounted Chromium with reduced browser preference: AUTO
keeps the native clock playing while image pixels remain still, changing
AN during playback restores motion without replacing the native audio
element/NOIR source, resetting scene, or breaking timeline; AUS restores
exact DOMMatrix identity while the same audio keeps playing. Explicit
query in 390px mobile browser with saved OFF restores all nine actual
pixel-distinct shots and keeps three deliberately still images. Manual
selection persists across reload; normal AUTO responds to OS changes;
the control remains visible while other playback controls fade. All
prior default-motion, pixel, reduced-motion, native audio, exact author
storage and camera tests remain required. Browser emulation is not a
physical Windows/iOS/Android acceptance claim.
