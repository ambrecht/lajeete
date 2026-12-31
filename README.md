# PHOTOGRAPHIA MORTALIS STUDIO
### The Spatial Photographic Cinema Engine

Independent creative software for photographic cinema, spatial image reconstruction and interactive literature. GENESIS 2.0 development adds a deterministic **2D Camera Lab** to the cinematic core, not a full editor or spatial renderer. The original demonstration **The House of Memory** follows a person through deserted urban rooms in Berlin. Its photographs are synthetic, its narration is original provisional synthetic speech, and its sound is original non-musical environmental noise. No media or music from the reference film *La Jetée* is included.

## Run locally

Requires Node 24 (exact development version 24.24.0) and pnpm 11.25.0.

```sh
pnpm install --frozen-lockfile
pnpm dev
# http://localhost:3000
```

- `/`: project entry
- `/cinema`: 82-second film, play/pause, seek, scene navigation, captions, sound mute, speed, repeat, fullscreen
- `/reader`: limited manual photo-roman preview, independent viewing time
- `/camera-lab`: actual static vs image-plane 2D crop, eight presets, editable keyframes, program JSON export; spatial experiments clearly planned.
- Studio, Archive: roadmap, not presented as implemented.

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
