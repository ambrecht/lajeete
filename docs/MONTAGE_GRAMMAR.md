# GENESIS 5.0 — Photographic Montage & Cinematic Grammar
Owner-directed restart, 2027-01-01. The prior closure is preserved in the handover branch. Public release.json and the Pages ref independently agreed on exact de6195172b154e48a5d89a94b052d0604399fd4c before work. The previous website copy said GENESIS 3.1 and “2D + multiplane” despite real A–E rendering and Studio on that release. It is not evidence that these engines were undeployed.

## Regie, not another renderer
The brief prioritises movement created *between* photographs. Keep the 82-second original Cinema entry intact and make a new 60-second comparison the primary landing action. The identical corpus is the project's original generated imagery; no film images, narration, score, or protected sequence of the reference film is fetched or reconstructed. The unchanged native project narration is excerpted from 0–60 seconds; NOIR remains default, GUIDE optional. Caption cues use A's actual timeline, not a new visual cut. Frames, captions, and playback come from the same authoritative time.

| Version | Actual implementation |
|---|---|
| A Current | Exact first nine shots, former regular digitally moving camera (7 moving, 2 static). 60s. |
| B Photographic montage | Fourteen authored settings, 12 stationary (some constant crops), 2 individual movements, 0.5s and 1s dissolves. Duration/tension and deliberate scale cuts rather than continuous zoom. |
| C Spatial cinema | Same B montage until final chair, which has an actual authored prepared two-plane lateral micro-dolly. Four world keys with stationary beginning and ending. WebGL2 only when available and motion allowed; otherwise an explicit static fallback. No AI or metric reconstruction. |

The film has no newly generated shots. Cropped views of the same original photograph are optical-equivalent editorial reframings, not independent camera positions. Future real successive photos should be sourced from owner-provided or original consistent images. Genuine neural depth/splat generation and photoreal hidden geometry are not claimed. A/B/C switch at the same time while the same HTMLAudioElement/native playback clock remains active. All three are constrained to the same 60s duration, enforced at module load and by unit tests.

## B/C editorial timing (clip start, including overlap)
| Seconds | Treatment |
|---:|---|
| 0 | Arrival, wide still |
| 5 | Station detail cut |
| 7 | Corridor: 2.1 s hold, timed push, 1.05 s terminal hold; 1s dissolve |
| 13 | Ballroom, 5s photographic hold |
| 18 | Ballroom detail, 0.5s dissolve |
| 20 | Room wide |
| 25 | Room detail, 1s dissolve |
| 26 | Window, seven-second hold |
| 33 | Portrait, seven-second hold |
| 40 / 43 / 45 | Photograph wide / mid / detail, cut-based approach |
| 47 | Mirror, authored five keys with asymmetric acceleration/deceleration, terminal hold, 1s dissolve |
| 53 | Chair: B long hold, C rare spatial move |
| 60 | End; no timing drift or audio source replacement |

The domain compiler uses existing camera schema v1 with multiple time/pose/easing keyframes. holdMoveHold repeats the start/end pose and gives movement an exact bounded interval, rather than adding a second animation clock. directorCamera validates arbitrary keyframes through the original schema. The deterministic camera engine already supports linear, smoothstep, ease-in, ease-out and hold. The user brief proposes Theatre.js/GSAP: no dependency is required to implement this initial director grammar and exact seek. Do not start a parallel ticking animation engine. A future visual authoring editor may optionally use another tool only if it can export deterministic camera programs and preserve the one-clock contract.

## Curve laboratory
/camera-lab/motion-curves/: same original ballroom frame in both views; select linear, former smoothstep, hold–move–hold or delayed revelation, with actual editable duration/magnification and time scrub/play. SVG curve is sampled from the **same camera program** used by the pictures. Actual keyframe times are clickable; download produces schema-v1 camera JSON (not yet a Studio import feature). Mobile layout, keyboard focus, media failure and reduced motion handled. No external API.

## Interaction
/cinema/montage/ defaults to B. A/B/C switches remain visible while playing; click a shot cell to seek to its fully arrived frame (past incoming dissolve). Motion preference shared with existing Cinema; ?motion=on one-visit explicit opt-in. Reduced/Off freezes each new shot at its deliberately authored framing, cuts/dissolves and narration continue. Original Cinema reduced-mode semantics remain unchanged.

## Next bounded work
- Actual owner feedback: compare A/B/C and curves on Windows/Firefox, specifically hold vs motion and whether C's rare lateral event feels photographic. Physical-device acceptance stays separate.
- Improve visual camera authoring in Studio using this compatible keyframe programme (current editor remains two-keyframe, no schema rewrite). Evaluate whether Theatre.js offers useful offline editing; don't integrate solely for dependency novelty.
- Optical compositor: optional individually defeatable grain/tonal/dissolve controls, measured exact reference frames; do not make filters compulsory.
- Evaluate Depth Anything / SHARP and real imported splats with explicit licence/asset provenance and local computation only; no cloud jobs, paid service or fabricated reconstruction claims. SuperSplat import / real successive-photo sequences / movie export remain backlog.
- The existing local-first Studio, portable archive, native per-scene audio and A–E lab remain independent. No extra dependency or hosting cost.

## Verification
Unit checks cover identical audio and 60s duration, irregular rhythm, 12 stills/two moves, four-key hold endpoints, deterministic arbitrary seeks and crop bounds, reduced-motion framing, exact bounded spatial keys. Browser checks cover true native audio/transport while switching A/B/C, caption cue continuity, actual still pixels and changed crop, delayed/terminal holds, when supported actual WebGL2 and changing rendered pixels, forced no-WebGL fallback, accessible mobile and actual editor JSON. Screenshots of A/B/C and curve controls at desktop and mobile are included in CI design review. No physical device/FPS claim. The managed browser wrapper lacked its executable after environment restart; initial launch errors are not passing tests. Subsequent actual browser and CI outcomes are recorded separately.
