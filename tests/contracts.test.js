import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
import surfaces from "../tools/surfaces.json" with { type: "json" };

test("KTX2 dimensions, mip count, supercompression and transfer function", () => {
  for (const folder of ["terrain", ...Object.keys(surfaces)])
    for (const map of ["diff", "nor_gl", "rough"]) {
      const data = readFileSync(
        new URL(`../assets/${folder}/${map}.ktx2`, import.meta.url),
      );
      assert.equal(data.toString("hex", 0, 12), "ab4b5458203230bb0d0a1a0a");
      assert.deepEqual(
        [20, 24, 40, 44].map((offset) => data.readUInt32LE(offset)),
        [1024, 1024, 11, map === "nor_gl" ? 2 : 1],
      );
      const descriptor = data.readUInt32LE(48);
      assert.equal(data[descriptor + 14], map === "diff" ? 2 : 1);
    }
});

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
    if (r.version === "0.3")
      assert.deepEqual(enhancedMax, {
        ...r.parameters,
        photoGround: 0,
        groundMeters: 4,
        groundNormal: 1,
        photoPaving: 0,
        pavingMeters: 2.5,
        pavingNormal: 1,
        photoPlaster: 0,
        photoRoof: 0,
        photoStone: 0,
        photoWood: 0,
        buildingScale: 1,
        buildingNormal: 1,
      });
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
      shadowCalls: 4,
      shadowTris: 100,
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
  assert.deepEqual(
    [r.mainCalls, r.shadowCalls, r.mainTris, r.shadowTris],
    [1, 1, 75, 25],
  );
  assert.equal(r.overBudgetFrames, 1);
  const frames = Array.from({ length: 100 }, (_, i) => i + 1);
  const tails = summarize({ frames, sum: 5050 }, true);
  assert.deepEqual([tails.p95Ms, tails.p99Ms, tails.low], [95, 99, 10]);
});
