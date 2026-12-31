# Compatibility matrix

Development environment observed Node 24.24.0, pnpm 11.25.0, FFmpeg 7.1.6. Pinned exact runtime Next 16.5.3 (npm metadata Node >=20.9, peer React 19 supported), React/DOM 19.3.1, Zod 4.6.7. TypeScript 5.9.3 intentionally avoids untested major upgrade; Vitest 5.1.2, Playwright 1.66.1, types in package.json. Actual installation resolved via pnpm-lock.yaml; tested evidence in STATUS. No 3D, GPU, Dexie, AI or GSAP dependency needed in Cinematic Core. Later Three/Spark compatibility remains research candidate, not installed.
