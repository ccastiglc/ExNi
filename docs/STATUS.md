# ExNi v0.4b | 2026-12-22

B01-B03 ready for review on migration/v04b-webgl at 20095ae. Local main stays at 78117a1. To inspect or run the original independently use `git worktree add --detach ../exni-baseline 78117a1`. No merge, publication or acceptance tag. Local commits use Codex identity because Git had a placeholder name.

## Run privately

Use Node 24.13.0 and npm ci on a fresh checkout. Run `npm run dev` and open /island.html on the printed loopback URL. Root / remains the renderer preflight. Vite updates changed modules during development. Expect a page reload for scene code and save working presets first. Use `npm run build` then `npm run preview` for measurement.

To see existing browser data, stop the legacy server and run `npm run dev -- --port 8765 --strictPort` at http://127.0.0.1:8765/island.html in the original browser profile. Use the exact original host and port. Other origins have separate storage. Keys exni-lab-presets and exni-lab-benchmarks-v1 are shared there. Export first. Saving the same name replaces it and clearing results affects both versions on that origin. Browser history retains the latest 100 runs. Archived JSON remains independent.

## Implementation

The supplied v0.3 is directly in legacy/. Git comparison against 78117a1 found no changes to legacy, archives, specification, preflight entry files, README or lockfile. No new project dependency. npm ls --depth=0 verified three 0.188.0, Vite 8.4.5, @playwright/test 1.66.1, earcut 3.3.0 and meshoptimizer 1.3.0.

src/island.js owns scene assembly, interactive state, simulation, HUD and sampling. settings.js holds 45 controls and presets using the original three-run JSON. world.js owns deterministic math and grid partitioning. benchmark.js owns poses, timing constants and statistics. webgl.js owns renderer setup. materials.js and environment.js isolate procedural textures and GLSL for future work. Instancing, optional spatial batches, LOD, lazy rich maps and shadow culling carry forward. No graphical additions. r188 replaces removed PCFSoftShadowMap with PCFShadowMap. Check shadow differences visually. Island WebGPU remains gated.

## Verification

- Baseline and migrated npm run build passed. Fresh local clone of 20095ae passed npm ci --offline --no-audit --no-fund and npm run build. Vite still flags the preflight WebGPU chunk (759.74 kB minified). It loads separately.
- Direct node legacy/qa.cjs lacks legacy/baseline-v025.json. Unchanged QA passed in a temporary copy with the first archive under that name.
- npm test passed two Node contracts and two Playwright tests against built files. Checked r188, presets, six recorded poses, statistics, cell boundaries, nonzero draws and triangles, control count, protected A, saved B after reload and square cancellation. Browser tests took 32.8 s combined including runner overhead. No benchmark inferred.
- Playwright expected Chromium shell 1260. Used installed 1248 with SwiftShader enabled via PowerShell below. For the matching browser run `npx playwright install chromium` and omit the override.

```powershell
$env:EXNI_CHROMIUM = (Get-ChildItem "$env:LOCALAPPDATA/ms-playwright/chromium_headless_shell-1248" -Recurse -Filter chrome-headless-shell.exe).FullName
npm.cmd test
```

## Historical browser timing only

Eight unique runs. The later island export includes the earlier three. Values are average FPS / 1% low.

| Archived run | Square | Temple | Ocean |
|---|---|---|---|
| v0.25 Maximus | 77.93 / 38.43 | 99.97 / 51.46 | 100.73 / 47.18 |
| v0.3 Enhanced Maximus | 69.87 / 34.43 | 75.38 / 42.59 | 109.77 / 52.46 |

Separate 10-second preflight at 1600 instances measured WebGL 2 at 216.78 / 92.59 and WebGPU at 195.32 / 85.71. Neither recorded GPU execution time.

## B05 first WebGL 2 sample

benchmarks/exni-benchmarks-2026-12-23T00-57-12-419Z.json adds three unique r188 B runs (11 total including preflight). Each used 5 s warmup and 60 s capture. Firefox 153, Intel renderer string, viewport and fixed poses match v0.3 B. The renderer string cannot identify the exact Intel model. Camera distance was 28 instead of 20 in all three. Fixed benchmark poses bypass free-camera distance. Restore Maximus before repeats.

| View | Average FPS vs v0.3 B | 1% low FPS vs v0.3 B | Worst ms | Calls old to new |
|---|---|---|---|---|
| Square | 77.89 (+11.5%) | 46.81 (+36.0%) | 36 | 205 to 358 |
| Temple | 82.22 (+9.1%) | 51.23 (+20.3%) | 27 | 371 to 433 |
| Ocean | 124.04 (+13.0%) | 73.60 (+40.3%) | 20 | 15 to 40 |

One observation per view. No A, p99 or GPU timing in this export. Verify draw accounting across revisions before attributing higher counts to scene changes. Prioritize square frame spikes.

## B05 partial A comparison

benchmarks/exni-benchmarks-2026-12-23T01-05-46-770Z.json repeats the three B records and adds two A runs (13 unique records including preflight). Both match legacy Maximus settings, fixed poses and viewport. Square A measured 87.48 FPS / 50.24 low, 23 ms worst, 64 calls. Ocean A measured 114.26 FPS / 66.28 low, 19 ms worst, 46 calls. Temple A is missing. Each pair has one observation per side.

## B05 first complete comparison

The 01-10-40 export repeats the previous five runs. benchmarks/exni-benchmarks-2026-12-23T01-17-40-059Z.json adds Temple A (14 unique runs including preflight). Legacy Maximus settings and pose verified. Browser, renderer string, viewport, FOV and warmup match Temple B. A recorded 91.50 FPS / 45.72 low, 36 ms worst, 63 calls over 60.003 s. B averaged 10.1% less FPS with a 12.1% higher 1% low. Each view now has one run per side. Repeatability remains unverified.

## B05a draw accounting and frame diagnostics

[r160 WebGLRenderer](https://github.com/mrdoob/three.js/blob/r160/src/renderers/WebGLRenderer.js#L1147-L1153) reset counters after shadows. Installed r188 resets before shadows (WebGLRenderer.js lines 1755-1761). Local Chromium 1248 production smoke test at 1357 x 819 CSS, scale 1.5, enhanced B reproduced all three totals. Main + shadow calls were Square 205 + 153, Temple 371 + 62 and Ocean 15 + 25. Main counts match v0.3 exactly. No evidence of a main-pass draw regression. This check measures counts only.

HUD and exports retain total counts. The first opaque sky draw (order -100) samples shadow counts before main rendering. Recheck this assumption if pass order changes. Future completed summaries split calls and triangles, report nearest-rank p95Ms and p99Ms, count intervals over 1000/60 ms and partition the worst interval into update, submission and time outside the measured tick. Outside time includes browser scheduling and previous frame bookkeeping. Submission can include driver waits. Neither measures isolated GPU execution.

Node contracts (2), production build and Playwright (2) passed. New timing fields tested with synthetic intervals. No full hardware export with those fields yet. Prior summaries lack spike attribution. Repeat Square B first with GPU timing off, then optionally compare a diagnostic capture with supported timer queries. Keep raw exports separate.

## Open gate B04-B05

No target-hardware or sustained performance claim. Verify Firefox, controls and screenshots against v0.3. Run Iris Xe with 32 GB RAM first, then RTX 3070 Ti. Confirm adapter independently. Record commit, OS, driver, browser, thermals, power, zoom and cold/warm load. Keep 1357 x 819 CSS view and 2035 x 1228 buffer, scale 1.5, fixed poses v1, FOV 65, placement seed 2048. Restore Maximus v0.3 A/B. Repeat each view three times per side, 5 s warmup and 60 s foreground capture without resizing. Export separately. Keep optional GPU queries off for comparison. Profile separately for p95/p99, spikes, RAM/VRAM and GPU time when available.

Target sustained 60 FPS (16.67 ms), minimal stutter. Investigate 1% lows below 45 or p99 above 33.3 ms as provisional spec thresholds. Compare matched calls, triangles, CPU update and submission, tails and memory before changing one variable. Full captures, manual input and visual comparisons, soak, rollback drill and user acceptance remain open.
