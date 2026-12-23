const defs = {
  Scenery: [
    [
      "grove",
      "Trees: 0 original, 1 mixed, 2 pine, 3 olive, 4 cypress",
      0,
      4,
      1,
      0,
    ],
    ["meadow", "Grass and wildflowers (0/1)", 0, 1, 1, 0],
    ["shrubs", "Mediterranean shrubs", 0, 600, 25, 0],
    ["coverDistance", "Ground cover radius (m)", 30, 180, 5, 90],
    ["coast", "Coastal outcrops (0/1)", 0, 1, 1, 0],
    ["photoRock", "Seaside rock PBR (0/1)", 0, 1, 1, 0],
    ["rockRepeat", "Rock texture repeats", 1, 5, 0.5, 2],
    ["rockNormal", "Rock normal strength", 0, 2, 0.05, 1],
  ],
  Paving: [
    ["photoPaving", "Cobblestone PBR (0/1)", 0, 1, 1, 0],
    ["pavingMeters", "Paving tile width (m)", 1, 6, 0.25, 2.5],
    ["pavingNormal", "Paving normal strength", 0, 2, 0.05, 1],
  ],
  Architecture: [
    ["photoPlaster", "White plaster PBR (0/1)", 0, 1, 1, 0],
    ["photoRoof", "Terracotta roof PBR (0/1)", 0, 1, 1, 0],
    ["photoStone", "Stone masonry PBR (0/1)", 0, 1, 1, 0],
    ["photoWood", "Weathered timber PBR (0/1)", 0, 1, 1, 0],
    ["buildingScale", "Building texture repeats (×)", 0.5, 3, 0.25, 1],
    ["buildingNormal", "Building normal strength", 0, 2, 0.05, 1],
  ],
  Terrain: [
    ["photoGround", "Dry Ground 01 PBR (0/1)", 0, 1, 1, 0],
    ["groundMeters", "Ground tile width (m)", 2, 12, 0.5, 4],
    ["groundNormal", "Ground normal strength", 0, 2, 0.05, 1],
  ],
  Movement: [
    ["speed", "Walk speed", 2, 12, 0.5, 5],
    ["sprint", "Sprint multiplier", 1, 3, 0.1, 1.7],
    ["jump", "Jump velocity", 2, 10, 0.5, 5],
    ["camera", "Camera distance", 3, 35, 0.5, 7],
    ["sensitivity", "Mouse sensitivity", 0.001, 0.009, 0.0005, 0.0025],
    ["fov", "Field of view", 45, 90, 1, 65],
  ],
  Population: [
    ["npc", "Wandering NPCs", 0, 200, 1, 35],
    ["npcSpeed", "NPC speed", 0, 3, 0.1, 1],
    ["trees", "Tree count", 0, 400, 5, 120],
  ],
  Environment: [
    ["hour", "Sun hour", 6, 19, 0.1, 15],
    ["wave", "Wave height", 0, 1.5, 0.05, 0.28],
    ["waveSpeed", "Wave speed", 0, 3, 0.1, 1],
    ["fog", "Haze density", 0, 0.012, 0.00025, 0.00125],
    ["sunlight", "Sun strength", 0.2, 4, 0.1, 2.5],
    ["ambient", "Sky fill", 0.1, 2, 0.1, 0.85],
    ["foam", "Shore foam", 0, 2, 0.05, 0.85],
    ["waterGloss", "Water highlights", 0, 2, 0.05, 1],
  ],
  Rendering: [
    ["scale", "Render scale", 0.5, 1.5, 0.1, 1],
    ["shadows", "Shadows (0/1)", 0, 1, 1, 1],
    ["shadowSize", "Shadow map pixels", 512, 2048, 512, 1024],
    ["distance", "View distance", 120, 900, 20, 500],
    ["exposure", "Exposure", 0.5, 1.8, 0.05, 1.05],
    ["detail", "Surface textures (0/1)", 0, 1, 1, 1],
    ["relief", "Surface relief", 0, 2, 0.1, 1],
    ["decor", "Architectural detail (0/1)", 0, 1, 1, 1],
    ["grass", "Grass clumps", 0, 1800, 50, 900],
    ["limbs", "Character detail (0/1)", 0, 1, 1, 1],
  ],
};
defs.Fidelity = [
  ["richMaterials", "Layered procedural materials", 0, 1, 1, 0],
  ["materialStrength", "Rich material relief multiplier", 0.2, 1.5, 0.1, 1],
  ["extraArchitecture", "Extra Roman architecture", 0, 1, 1, 0],
  ["extraLandscape", "Rocks and coastal detail", 0, 1, 1, 0],
  ["waterDetail", "Fine wave normals", 0, 1, 1, 0],
  ["waterMicro", "Water ripple strength", 0, 2, 0.1, 1],
  ["skyDetail", "Procedural cloud layer", 0, 1, 1, 0],
  ["cloudAmount", "Cloud coverage", 0, 1, 0.05, 0.35],
];
defs.Optimization = [
  ["chunks", "Spatial batches (0/1)", 0, 1, 1, 0],
  ["chunkSize", "Chunk size (m)", 24, 96, 12, 48],
  ["treeLOD", "Tree geometry LOD", 0, 1, 1, 0],
  ["lodDistance", "Tree detail radius (m)", 20, 160, 5, 65],
  ["animLOD", "Distant NPC animation LOD", 0, 1, 1, 0],
  ["animDistance", "NPC full update radius (m)", 10, 120, 5, 35],
  ["animStride", "Distant NPC update every N frames", 2, 12, 1, 4],
  ["shadowCull", "Selective distant shadows", 0, 1, 1, 0],
  ["shadowDistance", "Shadow caster radius (m)", 20, 150, 5, 55],
  ["gpuTiming", "Sample GPU time (if supported)", 0, 1, 1, 0],
];
import baseline from "../benchmarks/exni-benchmarks-2026-12-19T02-26-25-617Z.json" with { type: "json" };
const archive = baseline.results;
const defaults = Object.fromEntries(
  Object.values(defs)
    .flat()
    .map((d) => [d[0], d[5]]),
);
const legacyMax = { ...defaults, ...archive[0].parameters };
const fidelityMax = {
  ...legacyMax,
  richMaterials: 1,
  extraArchitecture: 1,
  extraLandscape: 1,
  waterDetail: 1,
  skyDetail: 1,
};
const optimizedMax = {
  ...legacyMax,
  chunks: 1,
  treeLOD: 1,
  animLOD: 1,
  shadowCull: 1,
};
const enhancedMax = {
  ...fidelityMax,
  chunks: 1,
  treeLOD: 1,
  animLOD: 1,
  shadowCull: 1,
};
export {
  defs,
  archive,
  defaults,
  legacyMax,
  fidelityMax,
  optimizedMax,
  enhancedMax,
};
