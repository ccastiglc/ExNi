# Development register - 2026-12-22

States are ready, active, blocked, review or accepted. Claim an owner and paths before parallel edits. Lead owns integration, shared config and this register. Evidence and rollback are in STATUS.md.

| ID / decisions | State / owner | Depends on | Scope and acceptance |
|---|---|---|---|
| B01 D092/098/103 | Review / Codex | Supplied workspace | Local baseline 78117a1, ignore rules, inventory, mandatory instructions and task handoff. Verify frozen paths. |
| B02 D086/089/099 | Review / Codex | B01 | island.html, src except main.js, Vite and package scripts. Build both pages, render seeded island with local r188 WebGL 2 and existing GLSL. |
| B03 D097/098/100 | Review / Codex | B02 | tests and Playwright config. Compare archive, controls, pose math, spatial partition, frame stats, drawing, A/B, reload and cancellation. |
| B04 D098/105 | Ready / unassigned | B02-03 | QA worktree. Compare v0.3 and port in Firefox at matched settings. Check all groups, preset export and old loads, malformed data, pause, replay, collision, movement, mouse lock, camera, resize and lost focus. Review shadow and shader captures at each pose. |
| B05 D086/097/105 | Ready / unassigned | B02-03 | Performance worktree. Run STATUS protocol on both GPUs. Record tails, draw counts, memory, startup and stutter causes. Validate clean checkout, restart and rollback. Lead and user review B04-05 before parity sign-off. |
| B05a D097/100 | Review / Codex | B03 | src/island.js, src/benchmark.js, island.html, tests. Shadow counts verified at all three B poses. Interval tails tested on deterministic samples. See STATUS.md for remaining hardware capture. |
| G01 D089/099 | Review / Codex | User confirmed WebGL functional parity | Separate WebGPU renderer and TSL/WGSL environment. Native path, fallback and matched Square capture verified. See STATUS.md. |
| G02 D089/097 | Ready / unassigned | G01 | Compare paused WebGL and WebGPU captures, investigate distant haze and shadow differences, test Firefox and repeat matched runs before visual acceptance. |
| P01 D086/096 | Review / Codex | User authorized terrain trial | User approved appearance. Firefox WebGPU captures verified for all three views. See TERRAIN.md and STATUS.md for pipeline, tests and matched Temple captures. |
| P02 D086/096 | Review / Codex | P01 visual approval | Five opt-in material sets. User approved appearance. See STATUS.md for Square captures. |
| P03 D086/096/098 | Review / Codex | P02 visual approval | Opt-in scenery, rock KTX2 and LOD. Encoder validation, build, five Node contracts and ten Chromium tests passed. Temple results in STATUS.md. Visual review and frame pacing investigation remain open. |
| W01 D098 | Blocked / unassigned | Parity | Extend settings and tests for versioned group presets, import, rename, duplicate, delete, dirty state and apply labels. Keep legacy schemas readable. |

Use a separate branch per task. Record changed paths, tests, risks, license or migration effects and rollback before handoff. No milestone is accepted by this register.
