# Quality strategy

Unit: Zod schema, boundaries, clamping, project overlap, independent seek, zoom, monotonic transport/pause/rate. Browser: built routes, decoded audio/photographs, real user entry/play/pause/scrub/navigation/caption/error cases, viewport constraints. Chromium local executable supported; Firefox/WebKit can be installed from Playwright separately. Never confuse emulated mobile viewports or Chromium release with physical-device verification.

For future milestones add integration through renderer lifecycle and GPU/context loss, import/export malicious ZIP and missing files, clock/output calibration, resource leak test at 100k/500k/1M splats, benchmark reference devices and network. Target 60 FPS photo/simple (p95 <=16.7ms), 30 FPS spatial (p95 <=33.3ms) and measured audio-device output deviation <=50ms remain targets only. CI workflow committed but only meaningful once repository exists and it actually runs.

Screenshots generated only from real optimized routes. Mark missing views as planned, never fabricated captures.

Capture screenshots from the actual optimized server: PM_SCREENSHOTS=1 pnpm test:e2e (optionally with PM_CHROMIUM_PATH). Captures landing, Cinema ready and another real scene, Reader, at all five sizes, plus missing-media fallback. Unimplemented views are not faked; the package records these limits.

GENESIS 2 adds pure schema validation, bounded crop samples across all eight presets, exact time/easing/legacy compatibility, quaternion normalization/SLERP/FOV. Actual Camera Lab browser checks same decoded asset, deterministic seek, editable/exported program, playback/pause/duration, reduced motion, mobile overflow, planned capabilities, missing-image fallback and desktop controls. Camera Lab static and cropped states captured for each specified viewport. Do not conflate mathematics with rendered world camera evidence.
