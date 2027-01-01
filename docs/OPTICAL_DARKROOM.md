# GENESIS 6 — Photographic Darkroom
Continuation from the tested GENESIS 5.0 release 2e847bff28aab3abc5e33018ff823c84474d625d (docs-only continuation e4f5248fdec9644dba95529a514e2584a5e9a195).

## Purpose
Treat digital photographs as negatives carried through an editable optical print, not as moving video footage. At /cinema/montage/, the same 60-second A/B/C comparison remains, with one common non-destructive optical treatment and native narration clock. Compare the same original negative at the same instant, without changing its crop, duration, audio, authored camera keyframes, shot identity or project data. The separate 82-second Cinema and local Studio are unchanged.

## Controls
PRINT / BILD is available during play and pause. Silver (the modest default) uses monochrome, contrast 1.09 and brightness .98. Noir uses contrast 1.26 and brightness .91; Matte uses contrast .86 and brightness 1.03. Original is unfiltered. These are browser-level artistic approximations rather than a calibrated photographic print, HDR or physical film-density simulation. Original takes no filter. Tone affects raster images and WebGL canvas output, never captions or UI.
OPTICS opens an independent, keyboard accessible inspector:
- Fine static grain: fixed tiled local SVG noise, seed 27; screen-space, not animated, with soft-light compositing. No external asset, extra animation clock or frame-to-frame flicker.
- Gentle edge falloff: radial vignette, neutral monochrome.
- Soft dissolve curve: optional smoothstep alpha on the incoming visual layer only during an existing overlap. Original linear alpha remains default. At a quarter of the overlap, alpha .25 becomes .15625; midpoint and endpoints unchanged. The film timeline, primary shot, captions, and audio remain authoritative and unchanged.
- Original · all effects off: sets neutral tone and disables the other three independently switchable treatments, restoring unfiltered presentation (no CSS tone or overlays). Escape/Close closes the inspector without changing the state.

No effects are persisted in the project archive. The look applies equally across edits while switching, and restarts at Silver on subsequent visits. The original film route has no look controls and no optical styling. Rendered pixels are compared in the browser, not inferred from DOM metadata alone.

## Verification and limits
Pure tests cover bypass, bounds, symmetry, monotonic curve and unchanged timeline. Browser tests compare actual pixels, bypass restoration with at most 1 RGB8 level on under 0.2% of pixels, accommodating compositor rounding, stable grain on a still, independently enabled vignette, deterministic overlap and preserved native clock; mobile panel and original Cinema isolation. Existing A/B/C timing and WebGL fallback tests remain. Additional desktop/mobile screenshots are included in the existing design-review automation.
No new photographs or reconstructed views: the continuity of successive *separate* exposures still requires a consistently photographed series, preferably user-provided. No AI, reference-film media, dependency, network service, paid infrastructure or archive schema change. Further Studio keyframe and optical authoring should be a separate portable project-model milestone.
