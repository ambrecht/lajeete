# GENESIS 3.4.1 — canonical z-sort reuse experiment: REJECTED

**No runtime optimization shipped.** Branch `genesis/spark-perf-01` intentionally retains the exact validated runtime from GENESIS 3.4 commit `560cbeddd113281635b9000406c0648d37706e3c` ([full CI 53039566978](https://github.com/ambrecht/lajeete/actions/runs/53039566978), 78 unit, 159 cross-engine, 8 screenshot cases, actual Spark Chromium/WebKit, Firefox runner static fallback). This branch records a meaningful negative result, not a feature. Do not select or expose the rejected prototype in production. E video import then Studio/local author workflow take priority.

## Why it was plausible and what was tested

With fixed view direction d=(0,0,-1), a pure lateral translation C' = C+(x,0,0) leaves each fixed Gaussian center's z-order `d·(P−C') = d·(P−C)`. This is not a general radial sort invariant and says nothing about camera-relative finite precision. Official Spark [SparkRenderer](https://sparkjs.dev/docs/spark-renderer/), [on-demand rendering](https://sparkjs.dev/docs/on-demand-rendering/) and [system design](https://sparkjs.dev/docs/system-design/) describe manual update, z-depth sorting when sortRadial false, camera-relative packed accumulators and separate renderer draws. Installed exact 2.5.0 `onBeforeRender` computes the accumulator-to-current-camera transform, so the isolated prototype uses only public `spark.update({scene,camera})` at a canonical neutral pose then `THREE.WebGLRenderer.render(scene,camera)` at the actual pose, never private ordering mutations. Its guard rejected rotation, changed y/z/lens/sensor/focus, >.12m truck, radial sort, LoD, view-directional SH, non-static source and all imported PLY; raster/area change invalidates canonical data. Full resort was always the prototype default.

The source image, PLY, scene, textures, projection, renderer version and draw count were held fixed. Actual settled screenshots captured in one optimized Chromium158/ANGLE SwiftShader browser, 1440×900 DPR1, Reference physical raster432×324 and Economy216×162 (both screenshot CSS 432×324). Exact matched timestamps 0,1.75,2.4,3.5,5.25,7 and out-of-order repeat1.75. Reference mode manually awaited Spark update at each changed pose; prototype canonical sorted once per raster. PNG byte equality checked, then decoded pixel differences measured. Exact equivalence was required; no tolerance was adopted after results. The center frames (0,3.5,7) were all byte-identical. Every nonzero lateral pose differed, reproducibly.

| Physical raster | Time s | changed CSS pixels | max per RGB channel (8-bit) | mean absolute channel difference |
|---|---:|---:|---:|---:|
|432×324 Reference|1.75|11903|3|.08652|
|432×324 Reference|2.40|17929|4|.13819|
|432×324 Reference|5.25|10293|4|.07701|
|216×162 Economy|1.75|11823|3|.08616|
|216×162 Economy|2.40|17018|5|.13018|
|216×162 Economy|5.25|9887|3|.07249|

Repeated 1.75 reproduced the same mismatch. Likely cause is Spark's documented camera-relative packed position encoding/rounding when accumulator origin differs, not the mathematical depth sort itself; exact internal causal attribution was not proved. No visible geometry replacement, but fails required exact pixel invariant. Full actual raw [pixel evidence](evidence/gaussian-sort-rejected/pixel-comparison.json).

## Measured performance, not accepted runtime

Exact frozen base measured before cloud reset (2 runs each nominal 1440×900/DPR1): Reference 12/14 actual draw submissions by7.3s, requested→rendered lag p95 1.295/1.164s; Economy 14/13 and lag1.148/1.369s. All converged exact7s. [Frozen baseline](evidence/gaussian-sort-rejected/frozen-baseline.json). After executor replacement, paired full-resort vs rejected prototype measured in same recovered environment one run each:

| Mode/quality | draw submissions (incl initial) in 7.3s window | manual Spark update requests | p95 requested/rendered lag | p95 UI rAF callbacks |
|---|---:|---:|---:|---:|
|Full resort Reference|6|6|2.504s|16.8ms|
|Rejected reuse Reference|44|1|.004s|516.7ms|
|Full resort Economy|11|11|1.277s|16.8ms|
|Rejected reuse Economy|46|1|.005s|566.7ms|

Actual displayed/rendered diagnostic sample and callback cadence, no physical result, no percent improvements claimed since host/load variation was substantial. Reuse lowers manual asynchronous sort lag but changes draw scheduling, stalls UI callbacks in this software run and violates exact pixels. Neither establishes smooth real-time viewing; synthetic headless callbacks cannot measure actual display presentation. Full matched [raw sample](evidence/gaussian-sort-rejected/experiment-matched.json). User-facing correct full-resort behavior, fallback, reduced motion, local import, release and deterministic seek remain exactly the verified baseline.

## Reproduction (experimental, NOT application source)

Create a disposable branch from exact `560cbed...`, optionally apply [non-runtime rejected patch](evidence/gaussian-sort-rejected/prototype.patch.txt), frozen install and optimized `pnpm build`. Copy the supplied [pixel comparison script](evidence/gaussian-sort-rejected/compare-pixels.mjs.txt) and [measurement script](evidence/gaussian-sort-rejected/measure.mjs.txt) into `artifacts/spark-perf` with `.mjs` names; create `artifacts/spark-perf/pixels`, use an appropriate compatible Chromium (isolated `/tmp/chromium` in measured host). Run `node artifacts/spark-perf/compare-pixels.mjs` then `node artifacts/spark-perf/measure.mjs`. First script provides exact PNGs and equality; decoded pixel statistics in evidence were produced from PNGs with Pillow RGB `ImageChops.difference`, counting any nonzero channel, max channel difference and per-channel mean. Do not merge this patch into runtime or override the exact gate. Future renderer research may consider high-precision encoding or a different accumulator architecture separately, not delay E/Studio.
