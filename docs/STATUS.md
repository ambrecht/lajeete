# Status — 31 Dec 2026 | GENESIS 0.0 + 1.0

**Implemented and locally tested:** isolated Next.js app, validated strict v1 model, pure timeline and transport, original 82s short film The House of Memory (12 new generated photos + final black scene), cuts/dissolves, one subtle 2D smoothstep zoom, original provisional synthetic speech/ambient audio, play/pause/restart/seek, scene navigation, captions/mute/speed/loop/fullscreen request, responsive cinema, limited manual photo-roman view, missing-image and silent-audio fallback. No AI provider or GPU in runtime. This is not yet a full Studio or a public production release.

## Actual verification

- Environment: cloud Linux, Node 24.24.0, pnpm 11.25.0; dependencies exact in lockfile; installation succeeded.
- Strict TypeScript: PASS; Vitest: 28 tests in 2 files PASS. Next.js 16.5.3 optimized webpack production build PASS, / /cinema /reader statically generated.
- System Chromium wrapper lacked binary, and matching Playwright browser CDN download returned HTTP 403. Isolated test-only npm @sparticuz/chromium 158.0.1 provided Chromium 158.0.8127.0. This is not a runtime dependency. Actual optimized browser: **10/10 Playwright E2E PASS** (entry links, sound clock play/pause/seek, dissolve/hard-cut exact state, caption/scene/replay, reader keyboard, mobile portrait no horizontal overflow, missing image fallback, silent audio fallback, reduced motion, all twelve original JPEGs decoded).
- Real failure caught/fixed in local browser: SSR image error could arrive before React hydrated, now detects complete+zero naturalWidth at mount as well as native onError.
- Design evidence: **21 valid PNGs**, 6/6 capture cases at 1920×1080, 1440×900, 1280×720, 768×1024, 390×844; landing, ready Cinema, selected scene, reader, missing-image. Reviewed representative desktop/mobile film and reader visually, 4:3 preserved. No fake planned screens.
- All 12 generated 960×720 grayscale images independently decoded (703941 bytes total); individual prompts and hashes in public/demo/images/PROVENANCE.json. Original audio MP3 82.076735s including padding, 985278 bytes, decoded mean -20.8 dB and peak -4.8 dB. No protected reference film media/music.
- Firefox/WebKit matching browsers blocked locally by CDN 403; actual remote CI results must be checked before passing them. Physical Android/iOS, GPU, actual AV output synchronization, resource/performance targets, full accessibility and publication security review not yet run.
- GitHub Actions workflow prepared; actual remote CI status is not claimed in this pre-push source snapshot.
- Owner approved public source repository ambrecht/lajeete. No private data or unrelated repo. Hosting preview is separately controlled and not yet deployed here.

Next: GENESIS 2 typed camera model, keyframes, interpolation tests, actual Camera Lab Static/Ken Burns, subject to addressing any new P0 reliability failure; see BACKLOG and ROADMAP. Maintain current source tree and use non-destructive commits.
