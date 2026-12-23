# ExNi Island Lab v0.3 — fidelity and optimization experiment

Private disposable browser testbed, not the production Unreal game. No new external assets, engine, dependencies or API keys. Uses the same pinned Three.js 0.160.1 (revision 160) as v0.25. The legacy benchmark JSON supplied by the user is included as `baseline-v025.json`; it records 3 observations with Maximus in Firefox. The user separately confirmed the Intel Iris Xe renderer. v0.3 automatically records renderer identity when WebGL exposes it.

## Start on Windows
1. Stop the v0.25 server (Ctrl+C). Keep that folder unchanged for comparison.
2. Extract this ZIP to a separate folder. Double-click `START.cmd` or run `node server.cjs` there.
3. Open http://127.0.0.1:8765/ in Firefox and press Ctrl+F5. Check the sidebar version (0.3). Initial procedural textures may take a moment to generate.
4. Click the world for mouse look; Esc releases mouse; scroll wheel zooms. WASD moves, Shift sprints, Space jumps. Drag orbit fallback is still available.

The same CDN library loads automatically if `vendor/three.module.js` is absent. To use a local copy, copy that file from your older version or run this once in PowerShell:

```powershell
New-Item -ItemType Directory -Force vendor | Out-Null
Invoke-WebRequest 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js' -OutFile 'vendor/three.module.js'
```

No other network access is needed. Keep the server on localhost. Continue using Iris Xe for now; do not change GPU preferences. Verify WebGL renderer with Firefox about:support if the renderer field is masked.

## Presets and test order

- Initial A = exact archived v0.25 Maximus parameters, with new features off. B = those same parameters with fidelity and optimization features on. A is protected from edits; switching A/B is immediate apart from resource rebuilds/shader compilation on certain changes.
- `Maximus legacy A/B`: resets both to archived Maximus; `Maximus v0.3 A/B`: restores original A and enhanced B. These buttons overwrite the live A/B snapshots, not saved named presets.
- `Fidelity only B`: turns on the new visual features while leaving all optimization switches off. `Optimization only B`: turns on the new optimizations with the original visual parameters. Both preserve A. `Clear-day B`: enhanced B but reduces fog from .012 to .002 for a clearer visual preview; not a matched legacy benchmark.
- Existing locally saved presets can be loaded. Old preset fields are kept within valid bounds; new switches absent from old presets default off. Save new B presets under distinct names. Export B retains all new fields.

Recommended first: test v0.3 A on all 3 views to measure instrumentation/revision overhead relative to the archived v0.25 run. Then test enhanced B on the same 3 views. If time allows, run fidelity-only B and optimization-only B separately. Keep the viewport 1357 x 819 CSS px / 2035 x 1228 render pixels, browser zoom, power state, GPU and other settings unchanged. No need to run all variations in one sitting. Export completed results before clearing. You may also try clear-day B for visuals, but label that test separately. Some visual changes are invisible in the heavy Maximus haze.

## New fidelity controls
- Rich materials: deterministic layered tileable noise, separate fine-grain bump textures, varied terrain grass/dry ground/limestone colors. Relief multiplier tunable. Original maps and color buffer remain selectable; 512-pixel procedural textures are not photorealistic assets.
- Extra architecture: roof ridges, side windows, stone trim, striped awnings, temple steps and a market-edge fountain. Fountain has approximate collision. Other props and rocks are decorative. Existing building layout, terrain height and benchmark poses do not change.
- Extra landscape: scattered rock geometry. Fine wave normals add local water surface detail; not true reflection/refraction or fluid simulation. Procedural clouds have adjustable coverage.

## Optimization controls
- Spatial batches: partition static architecture and vegetation into grid cells, using per-batch frustum culling rather than a single island-wide batch for each geometry/material. Adjustable chunk size. Does not stream from disk; all terrain and source assets remain resident. More batches can increase CPU draw-call overhead; this is a test, not a guaranteed improvement.
- Tree LOD: switch main canopy geometry by distance to each batch's bounding sphere (coarse and very coarse levels); retains the smaller crown lobes. Tunable distance. No interpolation/crossfade yet.
- Animation LOD: distant NPC proxy transforms update at a staggered N-frame interval, preserving the original motion equation. Near NPCs update every frame. Distant motion may look less smooth. This does not reduce gameplay AI or implement navigation, and matrix uploads are still full-batch.
- Selective shadow casters: limit static and vegetation batches by camera distance; NPC shadows are controlled as one town-wide batch. Geometry and shadow receiver state are separate. Tree LOD and shadow culling need spatial batches internally, even if the general spatial-batches toggle is off; disable all three to restore global legacy batches. Spatial decisions are refreshed on tuning changes or camera movement of at least ~1 m. Shadow map generation still runs normally.
- Geometry and material batching changes may incur one-time rebuilds on tuning; not reflected in the timed sample after warm-up except ongoing effects. No production streaming, physics, AI or multiplayer yet.

## Diagnostics / benchmark contract
- All three benchmark poses, terrain height equation, FOV 65, 5-second warmup, 60-second sample and summary math are preserved. Only new feature toggles and measurement fields added. Select a view to teleport, reset simulation and start capture. Keep tab focused; changing parameters, viewport or visibility cancels capture. A/B results remain separate. Free camera exits. Results stored locally under the existing key and exported as JSON schema 1 with version 0.3 and additional hardware/CPU/GPU fields.
- Archive: square 77.93 FPS / 38.43 1% low; temple 99.97 / 51.46; ocean 100.73 / 47.18. The result table shows change vs archive only when old parameters, viewport dimensions, pose version and identified Iris Xe match. This doesn't control thermal state, background workload, browser timer precision, or driver changes. New options may differ deliberately. A is a compatibility mode in v0.3, not literally the v0.25 binary; new instrumentation/shader branches can introduce overhead. Actual v0.25 remains the original control.
- Live metrics: FPS, frame interval, draw calls, triangles; rolling 10/30/60 s FPS (approximately one-second buckets, shorter history until filled), session average since last parameter change or manual reset, CPU update wall-clock and CPU render submission wall-clock. Submission time may include driver stalls; neither is isolated CPU utilization. Enabled spatial batch count is not the number actually drawn. Benchmark summary contains average CPU update/submission time; existing interval/draw/triangle and 1% low stats preserved.
- Optional GPU timing: disabled by default for comparability. Enable only for diagnostics, using EXT_disjoint_timer_query_webgl2 if available; asynchronous queries sampled every 12th frame, up to 6 outstanding, disjoint results rejected. If unsupported or blocked, GPU time remains blank. Actual GPU timing only for completed samples; not VRAM or device utilization. Browser scheduling and timer quantization can skew measured 1% lows; renderer counts do not include all GPU cost. No claims of sustained performance until measured.

## Verification / limitations
`node qa.cjs` checks syntax, exact archived parameters and pose coordinates, benchmark summary calculations and HTML control IDs. Local server smoke test also performed. Actual WebGL/shader rendering and visual/camera framing are not verified in the build environment (CDN DNS unavailable). Use Firefox F12 Console to report any runtime errors. This release is an experimental incremental prototype, not an assertion of photorealism or improved performance. Keep v0.25 available for rollback.
