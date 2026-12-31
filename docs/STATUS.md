# Status — 31 Dec 2026 | GENESIS 2.0

## Stable GENESIS 1.0

Verified `main` runtime commit `6a3b269b7cde1bd2e86195b7c98ab753ab35d173`; GitHub Actions exact run [53025922035](https://github.com/ambrecht/lajeete/actions/runs/53025922035) SUCCESS: frozen install, typecheck, 28/28 unit, optimized build, installed matching Chromium/Firefox/WebKit, 30/30 cross-engine tests (10 per engine), 6/6 screenshot cases, artifact [18353928211](https://github.com/ambrecht/lajeete/actions/runs/53025922035/artifacts/18353928211) expiring 31 March 2027. Local Chromium 158 also 10/10; first 21 screenshot package verified. Root coordinated protected preview; stable URL remains on this exact source unless root independently verifies and authorizes alias switch. Current GENESIS 2 branch must not change main or production.

Original demo: validated 82-second film, 12 new generated photos (703941 bytes total, 960×720 grayscale, individual provenance and hashes), final black scene, original provisional guide narration and non-musical environmental SFX (MP3 82.076735s including padding, 985278 bytes, decoded mean -20.8 dB and peak -4.8 dB), exact cuts/dissolves; first core play/pause/seek/navigation/captions/mute/speed/loop/fullscreen request, responsive Cinema, limited manual Reader, safe missing-media and silent-audio fallback. No protected reference film media/music.

## GENESIS 2 development branch

`genesis/camera-engine-01` from exact stable main, local candidate: strict independent image-2d/world-3d camera schema, pure deterministic interpolation and easing, crop-safe normalized 2D centers, eight genuine image-plane presets; mathematical world quaternion and lens/focus interpolation (no spatial output). Cinema migrated existing ballroom 1→1.07 smoothstep to camera program; unchanged previous motion fallback and all original media. `/camera-lab` static comparison and actual digital crop, editable two keyframes, easing, duration, seek/play/pause, JSON export, reduced-motion and explicit planned spatial techniques. Does not mutate film or import custom programs yet.

### Actual candidate evidence before branch push

- Node 24.24.0, pnpm 11.25.0, existing exact dependency lock unchanged. Strict TypeScript and 49/49 unit (21 new) PASS, optimized Next 16.5.3 webpack build PASS routes /, /cinema, /reader, /camera-lab.
- Actual local Chromium 158.0.8127.0 E2E (separate npm-installed test browser, runtime has no such dependency), 18/18 E2E PASS (all prior 10 cinema tests + 8 camera-lab cases including controls reachable on desktop without scrolling). 6/6 real screenshot capture cases with 31 PNG over five profiles. Cross-engine GENESIS 2 remains pending remote run.
- First post-camera screenshot comparison against genesis1 baseline: entire desktop 1440×900 and mobile 390×844 ready-Cinema PNG pixel-identical; validated existing original photos remain unchanged.
- Local first-milestone one-run performance sample (1440×900, headless Chromium 158, 15.016s): rAF callback interval median/p95 16.7ms, max 33.3ms (900 intervals); sampled UI-slider vs HTMLAudioElement timeline abs median 15.39ms/p95 19.41ms/max 36.58ms (901 samples, 10ms slider quantization). Not actual physical audio-output sync, GPU-render FPS, latency guarantee, or device acceptance.
- Firefox/WebKit matching local binaries were blocked by Playwright CDN 403; initial remote CI independently verified them; new branch remote verification pending. No physical Android/iOS, GPU, actual AV output synchronization, resource/performance target, full accessibility or publication security audit claims.

Next after exact CI: GENESIS 3 spatial foundation **starting with capability-probed renderer interface and one manual multiplane experiment** from original owned/generated asset with explicit masks, no model/provider call without licence and permission. If P0 tests fail, fix current defects first. Keep stable deployment/main unchanged until coordination. See ROADMAP/BACKLOG.
