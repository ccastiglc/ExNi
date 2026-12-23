import { height } from "./world.js"; // v0.25: measurement only. Fixed world poses are part of the benchmark contract.
const BENCH_VERSION = "0.5c",
  BENCH_POSE_VERSION = 1,
  WARMUP_MS = 5000,
  SAMPLE_MS = 60000;
const benchViews = {
  square: {
    label: "Main square",
    player: [0, 2],
    camera: [0, 12, 3.2],
    target: [0, 2, 1.55],
  },
  temple: {
    label: "Temple → village",
    player: [-85, -61],
    camera: [-94, -66, 5.5],
    target: [0, 2, 2.0],
  },
  ocean: {
    label: "Ocean view",
    player: [0, 200],
    camera: [0, 191, 4.0],
    target: [0, 260, 2.0],
    targetSea: true,
  },
};
function coordinates(v) {
  const p = v.player,
    c = v.camera,
    t = v.target;
  return {
    player: [p[0], height(...p), p[1]],
    camera: [c[0], height(c[0], c[1]) + c[2], c[1]],
    target: [t[0], (v.targetSea ? 0 : height(t[0], t[1])) + t[2], t[1]],
  };
}
const benchPoses = Object.fromEntries(
  Object.entries(benchViews).map(([k, v]) => [k, coordinates(v)]),
);
function summarize(r, complete = false) {
  const n = r.frames.length;
  if (!n || !r.sum) return null;
  let low = null;
  let tails;
  if (complete) {
    const sorted = r.frames.slice().sort((a, b) => b - a);
    const worst = sorted.slice(0, Math.ceil(n * 0.01));
    low = 1000 / (worst.reduce((a, b) => a + b, 0) / worst.length);
    tails = {
      p95Ms: sorted[Math.floor(n * 0.05)],
      p99Ms: sorted[Math.floor(n * 0.01)],
      overBudgetFrames: sorted.reduce((count, ms) => count + (ms > 1000 / 60), 0),
      worstFrame: r.worstFrame,
    };
  }
  return {
    frames: n,
    durationSeconds: r.sum / 1000,
    fps: (n * 1000) / r.sum,
    ms: r.sum / n,
    low,
    ...tails,
    mainCalls: (r.calls - r.shadowCalls) / n,
    shadowCalls: r.shadowCalls / n,
    mainTris: (r.tris - r.shadowTris) / n,
    shadowTris: r.shadowTris / n,
    peak: r.max,
    fastestInterval: r.min,
    slowestInstantFps: 1000 / r.max,
    fastestInstantFps: 1000 / r.min,
    calls: r.calls / n,
    tris: r.tris / n,
    maxCalls: r.maxCalls,
    maxTris: r.maxTris,
    cpuUpdateMs: r.cpuSamples ? r.cpuUpdate / r.cpuSamples : null,
    cpuSubmitMs: r.cpuSamples ? r.cpuSubmit / r.cpuSamples : null,
    gpuMs: r.gpuSamples ? r.gpuSum / r.gpuSamples : null,
    gpuSamples: r.gpuSamples || 0,
  };
}
export {
  BENCH_VERSION,
  BENCH_POSE_VERSION,
  WARMUP_MS,
  SAMPLE_MS,
  benchViews,
  benchPoses,
  summarize,
};
