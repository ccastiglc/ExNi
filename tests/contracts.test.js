import test from "node:test";
import assert from "node:assert/strict";
import { REVISION } from "three";
import {
  archive,
  defs,
  legacyMax,
  enhancedMax,
  fidelityMax,
  optimizedMax,
} from "../src/settings.js";
import { benchPoses, summarize } from "../src/benchmark.js";
import { splitIndices } from "../src/world.js";
import history from "../benchmarks/exni-benchmarks-2026-12-19T03-01-48-897Z.json" with { type: "json" };

test("r188 controls, Maximus and fixed camera contracts", () => {
  assert.equal(REVISION, "188");
  assert.deepEqual(history.results.slice(0, 3), archive);
  assert.equal(history.results.length, 6);
  assert.deepEqual(
    Object.values(defs)
      .flat()
      .map(([id]) => id)
      .sort(),
    Object.keys(enhancedMax).sort(),
  );
  for (const r of history.results) {
    assert.deepEqual(benchPoses[r.view], r.pose);
    if (r.version === "0.3") assert.deepEqual(enhancedMax, r.parameters);
    else
      for (const preset of [legacyMax, enhancedMax, fidelityMax, optimizedMax])
        for (const [key, value] of Object.entries(r.parameters))
          assert.equal(preset[key], value, key);
  }
  assert.equal(fidelityMax.chunks, 0);
  assert.equal(optimizedMax.richMaterials, 0);
  assert.equal(optimizedMax.chunks, 1);
});
test("negative cells, interval and sample accounting", () => {
  assert.deepEqual(
    splitIndices(
      [
        [0, 0],
        [47, 0],
        [49, 0],
        [-1, 0],
      ],
      48,
      (p) => p,
    ),
    [[0, 1], [2], [3]],
  );
  const r = summarize(
    {
      frames: [10, 10, 20, 10],
      sum: 50,
      max: 20,
      min: 10,
      calls: 8,
      tris: 400,
      maxCalls: 2,
      maxTris: 100,
      cpuSamples: 4,
      cpuUpdate: 8,
      cpuSubmit: 12,
      gpuSamples: 2,
      gpuSum: 10,
    },
    true,
  );
  assert.deepEqual(
    [r.fps, r.ms, r.low, r.cpuUpdateMs, r.gpuMs],
    [80, 12.5, 50, 2, 5],
  );
});
