# ExNi v0.5c | 2026-12-22

## Long-term visual target

2026-12-22 — User clarification of D078–D080 and D088. ExNi should ultimately rival AAA games in visual quality. Evaluate complete scenes in motion, including art direction, lighting, materials, terrain, vegetation, characters, animation, water and distant detail. Current island assets are provisional. Track visual quality alongside sustained 60 FPS and frame pacing on the reference hardware. Record the hardware and quality settings for each comparison. This clarification sets the destination and leaves existing milestone gates and renderer decisions intact.

P03 branch assets/v05c-scenery starts from 3e59fe5. User approved v0.5b appearance. New settings are off by default. See [scenery controls and source credits](TERRAIN.md). Tree, grass and shrub models are procedural. The rock material is photographic. No new dependencies or collision changes.

The mixed grove uses one instanced draw per visible species per cell per pass. Near / distant triangles per instance are 668 / 28 for pine and olive, 568 / 88 for cypress, 228 / 20 for shrubs and 37 / 8 per tuft. The existing shadow and LOD switches govern the new meshes. The optional coastline adds 308 decorative rocks. Inspect species silhouettes, cover density, shoreline gaps and LOD transitions during movement.

### P03 Temple diagnostics

Headless Chromium 1248, Intel gen-12lp WebGPU, Maximus B with ground, paving and all four architectural scans, 2035 x 1228. Scenery runs add mixed trees, meadow, 600 shrubs, coastal outcrops and rock PBR. Each run uses a 5 s warmup and a 60 s capture.

[Initial pair](P03-temple-chromium.json) measured 79.41 FPS / 27.31 low for the reference and 74.91 / 26.07 with scenery. Calls fell from 434 to 361 but triangles rose from 334809 to 467955. Simplified near foliage and replaced cylindrical flower stems and solid blooms with triangles.

[Repeat pair](P03-optimized-chromium.json) ran the revised scenery first and reference second. Hardware report, browser, viewport and pose match. Only the five scenery controls differ.

| Temple | FPS | 1% low | p99 ms | Over 16.67 ms | Calls | Triangles |
|---|---:|---:|---:|---:|---:|---:|
| Optimized scenery | 78.23 | 27.55 | 33.1 | 1476 / 4695 | 361 | 362308 |
| Reference | 78.39 | 27.11 | 32.7 | 1422 / 4704 | 434 | 334809 |

Scenery triangles fell 22.6% versus the first implementation. The last pair has similar average FPS, with fewer draws and more triangles than the reference. Both configurations missed the 45 FPS low target. Stutter remains unresolved. These headless results are much lower than earlier sessions, even for the reference. Do not infer a cause without matched profiling. Check in Firefox on the same machine, with power state and background load recorded. No RTX run or isolated GPU execution timings.

## v0.5b

P02 branch assets/v05b-paving starts from 79463c8. [Material sources, controls and rebuild instructions](TERRAIN.md). All five new switches default off. No new dependency, geometry, collision or camera changes. The same shared materials serve both renderers. Building UV density still varies by instance.

### P02 Square diagnostic

[Raw results](P02-square-chromium.json) from headless Chromium 1248 on Intel gen-12lp WebGPU, Maximus B, 2035 x 1228 buffer, scale 1.5. One 60 s capture after 5 s warmup per configuration, in table order. All recorded 359 draws and 386965 triangles.

| Active scans | FPS | 1% low | p99 ms | Over 16.67 ms |
|---|---:|---:|---:|---:|
| Ground | 144.81 | 62.61 | 14.9 | 19 / 8689 |
| Ground and paving | 146.65 | 65.94 | 14.3 | 7 / 8800 |
| Ground, paving and all four architecture sets | 148.66 | 65.39 | 14.1 | 9 / 8920 |

No slowdown observed in this sequence. Order effects and variance preclude a speedup claim. GPU timings, VRAM, Firefox and RTX comparisons remain open.

## v0.5a

User provisionally approved v0.4c visuals. P01 branch assets/v05a-terrain starts from c2f5596. The [photographic terrain trial](TERRAIN.md) is off by default. Existing Maximus settings and benchmark poses remain unchanged. No paid services or new runtime packages.

### Terrain diagnostic

Encoder validation passed for all three files. npm test passed three Node contracts, the production build and six browser checks in full Chromium 1248. A separate Vite development check loaded the material successfully. The existing WebGPU bundle size warning remains.

[Matched headless Chromium 1248 Temple B runs](P01-temple-chromium.json) on Intel gen-12lp WebGPU, 2035 x 1228 buffer, scale 1.5, 5 s warmup and 60 s capture each. Only photoGround changed. Each recorded 434 calls and 334809 triangles.

| Ground | Average FPS | 1% low | p99 ms |
|---|---:|---:|---:|
| Procedural | 168.45 | 75.59 | 12.3 |
| Photographic | 173.58 | 81.50 | 11.6 |

No slowdown observed in this pair. Run order and normal variability prevent attributing an improvement to the material. No VRAM, GPU execution or RTX measurements. Check visible tiling, tint and relief in normal play before expanding to other surfaces.

### Firefox terrain validation

User approved the terrain appearance. benchmarks/exni-benchmarks-2026-12-23T03-27-33-517Z.json contains three v0.5a Firefox 153 WebGPU B captures at 2035 x 1228, scale 1.5, Dry Ground enabled. The adapter identity was masked. Free camera distance was 5.5 instead of 20. All fixed poses matched. No matched Firefox WebGPU terrain-off control in these runs.

| View | FPS | 1% low | p99 ms | Over 16.67 ms |
|---|---:|---:|---:|---:|
| Square | 119.91 | 47.97 | 20 | 326 / 7195 (4.53%) |
| Temple | 141.15 | 60.37 | 16 | 36 / 8469 (0.43%) |
| Ocean | 172.67 | 76.92 | 12 | 0 / 10361 |

Use Square as the pacing check for paving. All three meet the provisional 45 FPS low target.

## Prior WebGPU milestone

The user confirmed v0.4b functional parity. WebGL rollback point is cefd8a0. G01 is on migration/v04c-webgpu. Hardware and performance acceptance remain open.

## Renderer selection

Open /island.html for WebGL 2 or /island.html?backend=webgpu to request WebGPU. Switching reloads the page. Save presets first. Confirm the actual renderer in the sidebar. A missing API, unavailable device or initialization failure selects the existing WebGL 2 path. Runtime device loss requires a reload.

src/webgpu.js loads on demand. TSL node materials call WGSL functions for the existing sky and water formulas. Both paths share settings, geometry, placement, textures, simulation, poses and history. New records include hardware.requested and hardware.backend. Older island records are WebGL. WebGPU reports total draws and triangles. Per-pass counts and GPU execution time are unavailable there. Shadow filtering and floating-point noise may differ.

## G01 verification

Full local Chromium 1248 passed WebGPU, forced fallback, A/B persistence and fixed-view WebGL accounting checks alongside two Node contracts and the dual-entry build. The standalone headless shell failed WebGPU device creation because the DirectX compiler was unavailable. Use full Chromium with default GPU settings. The native test fails if only fallback is available. Vite flags a large dynamically loaded Three.js WebGPU chunk.

### Square diagnostic

[Raw results](G01-square-chromium.json) from one headless Chromium 1248 session using the production build. WebGL first, WebGPU second. Both used Maximus B, 1357 x 819 CSS, 2035 x 1228 buffer and 5 s warmup plus 60 s capture. Verified identical settings, pose, user agent and viewport. WebGL reported Iris Xe and WebGPU reported Intel gen-12lp.

| Backend | FPS | 1% low | p99 ms | Over 16.67 ms | Calls / triangles |
|---|---|---|---|---|---|
| WebGL 2 | 88.91 | 44.58 | 20.5 | 227 / 5335 | 358 / 386964 |
| WebGPU | 140.43 | 61.77 | 15.1 | 21 / 8426 | 359 / 386965 |

The WebGPU Square capture shows stronger haze on distant buildings. Geometry and framing appeared consistent. NPC and cloud motion were not synchronized. Review lighting and fog before declaring visual parity. One headless pair cannot establish sustained performance or predict Firefox. No GPU execution samples or RTX measurements.

## Prior WebGL milestone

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
- For v0.4b, Playwright expected Chromium shell 1260. Used installed 1248 with SwiftShader enabled. For v0.4c use full Chromium. Run `npx playwright install chromium` and omit the override for a matching installation. Local override used for G01 follows.

```powershell
$env:EXNI_CHROMIUM = (Get-ChildItem "$env:LOCALAPPDATA/ms-playwright/chromium-1248" -Recurse -Filter chrome.exe).FullName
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

## B05a first hardware diagnostics

benchmarks/exni-benchmarks-2026-12-23T02-35-47-732Z.json adds three enhanced B runs with exact preset, poses and viewport. Each captured 60 s. Main and shadow calls match the Chromium check.

| View | FPS / 1% low | p95 / p99 ms | Intervals over 16.67 ms | Worst ms (update + submit + outside) |
|---|---|---|---|---|
| Square | 71.01 / 39.31 | 19 / 23 | 896 of 4261 (21.03%) | 39 (0 + 2 + 37) |
| Temple | 76.74 / 44.09 | 18 / 21 | 575 of 4605 (12.49%) | 29 (1 + 6 + 22) |
| Ocean | 124.79 / 72.67 | 11 / 13 | 1 of 7488 (0.013%) | 17 (0 + 3 + 14) |

Square and Temple fall below the provisional 45 FPS low. Outside-tick time dominates each worst interval. GPU samples unavailable in this export. Test Square B at render scale 1.0 versus 1.5 with other settings fixed to assess resolution sensitivity. Keep this diagnostic separate from parity runs.

## B05a reduced viewport diagnostic

benchmarks/exni-benchmarks-2026-12-23T02-41-39-953Z.json adds Square B at scale 1.0. The CSS view also shrank to 491 x 425 from 1357 x 819. Main calls fell from 205 to 179. The run measured 170.40 FPS, 74.48 low, p99 12 ms and 3 of 10225 intervals over budget. Exclude from scale-only comparisons because framing and visible geometry changed. Repeat at 1357 x 819 CSS and buffer.

## B05a matched Square B scale comparison

benchmarks/exni-benchmarks-2026-12-23T02-47-04-334Z.json matches the 02-35-47 Square B run at 1357 x 819 CSS, fixed pose, browser and reported renderer. Only scale changed (1.5 to 1.0). Both recorded 358 calls and 386964 triangles. Average FPS rose from 71.01 to 113.39, 1% low from 39.31 to 62.61, p99 fell from 23 to 15 ms and over-budget intervals from 21.03% to 0.26% (18/6804). Worst interval fell from 39 to 20 ms. One pair supports scale 1.0 for smoothness on this setup. GPU execution time remains unknown. Keep Maximus unchanged.

## Open gate B04-B05

No target-hardware or sustained performance claim. Verify Firefox, controls and screenshots against v0.3. Run Iris Xe with 32 GB RAM first, then RTX 3070 Ti. Confirm adapter independently. Record commit, OS, driver, browser, thermals, power, zoom and cold/warm load. Keep 1357 x 819 CSS view and 2035 x 1228 buffer, scale 1.5, fixed poses v1, FOV 65, placement seed 2048. Restore Maximus v0.3 A/B. Repeat each view three times per side, 5 s warmup and 60 s foreground capture without resizing. Export separately. Keep optional GPU queries off for comparison. Profile separately for p95/p99, spikes, RAM/VRAM and GPU time when available.

Target sustained 60 FPS (16.67 ms), minimal stutter. Investigate 1% lows below 45 or p99 above 33.3 ms as provisional spec thresholds. Compare matched calls, triangles, CPU update and submission, tails and memory before changing one variable. Full captures, manual input and visual comparisons, soak, rollback drill and user acceptance remain open.
