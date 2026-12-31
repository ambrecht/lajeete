# GENESIS 3.3 — bounded spatial performance

This work does not introduce another renderer or scientific reconstruction. It keeps existing source, calibration, clock, authored geometry, optical projection and all fallback semantics. Actual performance must be interpreted per workload and machine; software-rendering timings are not physical GPU frame presentation.

## Rendering budget

`engine/spatial-budget.ts` is pure. A physical output raster is deterministically limited by CSS dimensions, device pixel ratio, declared quality and both max pixel count and max dimension. Reference (default): 1–1.5 device ratio within 2,073,600 pixels and 1920 maximum side. At ordinary preview dimensions this is the prior raster exactly. Economy (opt-in in depth comparison): scale at most 0.5 CSS pixel ratio, 230,400 pixels and max side640; visible softer/aliased image may result, but same texture, mesh, lens, exact camera and timeline. Large surfaces are bounded instead of creating arbitrary framebuffers. CSS aspect controls projection; integer buffer rounding does not change it. No silent FPS-based quality reduction, no artificial frame rate claims.

Actual Three adapters use one `setDrawingBufferSize` per changed physical size; repeated identical observer calls do not clear or reallocate unchanged buffers. Dirty state includes true projection aspect, camera position/quaternion/lens, and synthetic fill visibility. The same pose (including reduced-motion center) retains last actual frame while numerical time changes. `renderCount`, `bufferAllocations`, `frameReused` expose actual adapter submissions/allocations, not browser presented frames. Resource disposal and context loss remain checked even when reusing pose. No additional playback clock.

Depth comparison now gates per-pane playback rendering by viewport intersection/document visibility. Offscreen draw stops but shared Transport time advances. A visible pane catches up to current time; paused scrubbing redraws both even offscreen and final/paused state is exact. Initial activation still uploads both bounded sources so fallback and readiness remain reliable. Hybrid existing scene timing/opacity and original movie/audio are unaffected; its existing scene-owned adapter benefits from common dirty/buffer guards but no speculative preloading of invisible scenes was added.

## Resource bounds

The bundled source dimensions are validated before texture creation: 960×720 original/foreground +1088×848 prepared background, two textures per renderer, mipmap generation off. Approximate RGBA8 level-zero source pixels are 6,455,296 bytes per renderer (two active adapters ~12.3 MiB combined); not actual GPU memory, excludes decoded image copies, driver, depth/AA framebuffer buffers and overhead. Framebuffer raster max dimensions/count above, actual memory depends on driver. Depth has 43,200 vertices, ≤65,536 representable 16-bit index capacity (guarded); exact 84,728 faces, 834 omitted. `Uint16Array` indices are 508,368 bytes versus prior 1,016,736 bytes (50% reduction). Positions and UVs remain 864,000 bytes; total retained depth geometry typed arrays now 1,372,368 bytes versus prior 1,880,736, independent of quality. No vertex or face simplification; no source texture downsampling.

## Reproduction

Run frozen install, `pnpm build`, then `PM_CHROMIUM_PATH=/path/to/chromium PM_PERF_RUNS=3 PM_PERF_ECONOMY=1 PM_PERF_HYBRID=1 node tools/measure-spatial-performance.mjs`. Baseline on prior exact source uses same script, omit economy. Compare only equal reference raster and workload, 1440×900 DPR1 software Chromium, 7.3s measured callback window; hybrid is separate ~25.4s case. Endpoint diagnostics record actual shared camera time, accounting, visibility and final position; initial startup and host scheduling can vary. Repeat and report all observations, not just best run. Physical GPU, mobile hardware, A/V output and real present-frame measurements remain necessary for product acceptance.

## Observed 31 Dec 2026 measurements

Recovered cloud after an executor reset; fresh exact prior `0432aa5f` built and measured before candidate. AMD EPYC 7763-labelled VM, 9 logical CPUs exposed, ~10 GiB VM memory, Node24.24.0, Chromium158.0.8127.0 / ANGLE SwiftShader, 1440×900 DPR1, no physical GPU. Same script, sequential workloads; no independent host load isolation. Runtime candidate local commit `78badcf` is exact code measured; subsequent documentation and screenshot-test changes do not alter runtime. Raw measured [before](evidence/GENESIS33-before.json) and [after](evidence/GENESIS33-after.json), with elapsed times and diagnostic records by run.

| Dual visible comparison | Reference before | Reference after | Economy after (lower raster) |
|---|---:|---:|---:|
| Actual per-pane raster | 432×324 | 432×324 | 216×162 |
| Sample 1 rAF p95 ms / callbacks | 150.1 / 97 | 116.7 / 111 | 83.4 / 145 |
| Sample 2 | 150.0 / 95 | 166.7 / 100 | 100.0 / 138 |
| Sample 3 | 166.6 / 90 | 116.7 / 116 | 83.4 / 142 |
| Median of run p95 | 150.1 ms | 116.7 ms | 83.4 ms |
| Final time / maximum sampled camera difference | 7 s / 0 s | 7 s / 0 s | 7 s / 0 s |
| Actual buffer allocation count per pane (new instrumentation) | not counted | 1 | 1 |

Reference comparison observed median of p95 values ~22% lower, but one candidate run was slower; no stable threshold or physical FPS claim. Economy ~29% lower than reference candidate median p95 at explicitly reduced raster, 75% fewer pixels, not a same-quality result. Both remain above provisional spatial target 33.3 ms. Callback maxima remain variable (reference before 333–1300ms; after 867–1200ms). Initial discarded cloud had p95 233.3/233.3/216.6ms under same nominal prior workload, illustrating scheduler/host variation; its raw files were lost on environment replacement, so not used in comparison.

Separate hybrid 25.4s study: before p95 66.7 ms (866 callbacks) → after 49.9 ms (1144 callbacks); first loading→ready observations ~333→167ms, second ~17→233ms. Both reach exact final 25s, retained geometries/textures zero twice, startup still variable. Do not equate hybrid & dual comparison workloads. Nothing here proves actual audio output synchronization or physical display performance. Future production budgets require repeated physical hardware tests.

## Actual visual contract
67 optimized Chromium screenshots, including fill/gaps/reference and new visibly softer economy at all five sizes. Compared exact integer CSS pane crops (bounds from actual route) to byte-verified G3.2 prior captures: all **20 actual GPU reference pane crops pixel-identical** (depth and planes, both states, 5 sizes). Static source crops differ by at most 1/255 channel on ≤5 pixels in some resized snapshots across executor environments, unchanged source. Original 82s movie full-frame desktop/mobile and previous hybrid desktop active pixel-identical; hybrid mobile dissolve differs only 536 pixels at max one 8-bit RGB level, same geometry and transition, visually imperceptible. Previous multiplane changed only already added note navigation text. New controls and height are intentional, not included in image-pane comparison. Detailed [pixel evidence](evidence/GENESIS33-depth-pixels.json).

Initial exact branch CI 53035803006: 128/129 cross-engine cases passed, actual Chromium and WebKit depth draws confirmed, Firefox runner actual fallback. One test assertion incorrectly treated Economy as half of already DPR-capped Reference: Desktop Safari DPR 2 uses 1.5× reference (648 px), Economy independently uses 0.5× CSS width (216 px), not 324 px. Runtime behaved correctly. Correct test to assert both exact independent CSS/DPR budgets; unchanged geometry, allocation and Reference-restoration pixel assertions. Fresh exact full CI required.
