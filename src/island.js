import * as THREE from "three";
import {
  defs,
  archive,
  defaults,
  legacyMax,
  fidelityMax,
  optimizedMax,
  enhancedMax,
} from "./settings.js";
import { rand, clamp, smooth, height, splitIndices } from "./world.js";
import { addCoast, createScenery } from "./scenery.js";
import { createRenderer } from "./webgl.js";
import { createMaterials } from "./materials.js";
import { createEnvironment as webglEnvironment } from "./environment.js";
import {
  BENCH_VERSION,
  BENCH_POSE_VERSION,
  WARMUP_MS,
  SAMPLE_MS,
  benchViews,
  benchPoses,
  summarize,
} from "./benchmark.js";
const $ = (id) => document.getElementById(id);
let A = { ...legacyMax },
  B = { ...enhancedMax },
  side = "B",
  cfg = B,
  paused = false,
  sim = 0,
  scenario = "beach";
let saved = Object.create(null);
try {
  Object.assign(
    saved,
    JSON.parse(localStorage.getItem("exni-lab-presets") || "{}") || {},
  );
} catch {}
const rng = rand(2048);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xabcad5);
scene.fog = new THREE.FogExp2(0xabcad5, cfg.fog);
const requested =
  new URLSearchParams(location.search).get("backend") === "webgpu"
    ? "webgpu"
    : "webgl";
for (const id of ["webgl", "webgpu"]) {
  $(id).onclick = () => (location.search = "?backend=" + id);
}
let gpu;
if (requested === "webgpu" && navigator.gpu) {
  try {
    gpu = await (await import("./webgpu.js")).initWebGPU();
  } catch (error) {
    console.warn("WebGPU initialization failed, using WebGL 2", error);
  }
}
const { renderer, gl, hardware, timerExt } = gpu ?? createRenderer();
const createEnvironment = gpu?.createEnvironment ?? webglEnvironment;
hardware.requested = requested;
hardware.backend = gpu ? "webgpu" : "webgl";
$(hardware.backend).classList.add("active");
$("backend").textContent =
  (gpu ? "WebGPU" : requested === "webgpu" ? "WebGL 2 fallback" : "WebGL 2") +
  " · Switching reloads the island. Save presets first.";
$("view").prepend(renderer.domElement);
$("error").remove();
$("gpuName").textContent =
  hardware.renderer +
  (hardware.unmasked ? "" : " (masked; verify about:support)");
$("gpuSupport").textContent = timerExt
  ? "Optional GPU timer supported."
  : "GPU timer unavailable; CPU and frame intervals still measured.";
const camera = new THREE.PerspectiveCamera(65, 1, 0.2, cfg.distance);
const hemi = new THREE.HemisphereLight(0xddeaff, 0x827052, 2.2);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe4bc, 2.7);
scene.add(sun, sun.target);
sun.castShadow = true;
Object.assign(sun.shadow.camera, {
  left: -55,
  right: 55,
  top: 55,
  bottom: -55,
  near: 1,
  far: 200,
});
sun.shadow.bias = -0.00025;
sun.shadow.normalBias = 0.035;
sun.shadow.radius = 2;
const { surface, textured, richSurface } = createMaterials(renderer);
const land = new THREE.PlaneGeometry(540, 540, 200, 200);
land.rotateX(-Math.PI / 2);
const pos = land.attributes.position,
  colors = [];
const c = new THREE.Color(),
  sand = new THREE.Color(0xe0c49a),
  grassC = new THREE.Color(0x89965e),
  rockC = new THREE.Color(0x9d9182);
for (let i = 0; i < pos.count; i++) {
  const x = pos.getX(i),
    z = pos.getZ(i),
    h = height(x, z),
    slope =
      Math.hypot(
        height(x + 1, z) - height(x - 1, z),
        height(x, z + 1) - height(x, z - 1),
      ) / 2;
  pos.setY(i, h);
  c.copy(grassC)
    .lerp(sand, 1 - smooth(1, 6, h))
    .lerp(rockC, smooth(0.29, 0.68, slope) * smooth(4, 10, h));
  c.multiplyScalar(
    0.91 + 0.12 * Math.sin(x * 0.22 + z * 0.17) + 0.04 * Math.cos(z * 0.71),
  );
  colors.push(c.r, c.g, c.b);
}
land.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
land.computeVertexNormals();
const legacyTerrainColor = land.getAttribute("color");
const richTerrainColor = (() => {
  const a = new Float32Array(legacyTerrainColor.array);
  const cc = new THREE.Color(),
    dry = new THREE.Color(0xb0a475),
    deep = new THREE.Color(0x61794e),
    limestone = new THREE.Color(0xb0a696);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      h = pos.getY(i),
      slope =
        Math.hypot(
          height(x + 1, z) - height(x - 1, z),
          height(x, z + 1) - height(x, z - 1),
        ) / 2;
    cc.fromArray(a, i * 3);
    const patch =
      0.5 +
      0.5 *
        Math.sin(x * 0.052 + Math.sin(z * 0.031) * 2.1) *
        Math.cos(z * 0.047 + Math.sin(x * 0.08));
    const grass = smooth(4, 10, h) * (1 - smooth(0.22, 0.55, slope));
    cc.lerp(dry, grass * smooth(0.52, 0.92, patch) * 0.62)
      .lerp(deep, grass * (1 - smooth(0.12, 0.52, patch)) * 0.55)
      .lerp(limestone, smooth(0.24, 0.7, slope) * smooth(2, 9, h) * 0.43);
    cc.toArray(a, i * 3);
  }
  return new THREE.BufferAttribute(a, 3);
})();
const landMat = surface(0xffffff, "earth", 110, 110, 0.15);
landMat.vertexColors = true;
const ground = new THREE.Mesh(land, landMat);
ground.receiveShadow = true;
scene.add(ground);
const { sky, skyUniforms, waterMat } = createEnvironment(scene, cfg);
const mat = (color) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.88 });
const plaster = surface(0xffffff, "plaster", 3, 2, 0.065),
  roof = surface(0xffffff, "tile", 4, 4, 0.09),
  stone = surface(0xffffff, "stone", 3, 2, 0.12),
  wood = surface(0xffffff, "wood", 1, 2, 0.07),
  cloth = surface(0xb95a49, "cloth", 2, 2, 0.025),
  roadMat = surface(0xffffff, "road", 1, 1, 0.13),
  green = surface(0x9da974, "leaf", 2, 2, 0.04),
  trunk = surface(0x9a8061, "wood", 1, 2, 0.07),
  dark = mat(0x35291e),
  trim = mat(0xc7b38e),
  terracotta = mat(0xaa5a36);
const rock = mat(0xffffff);
textured.push({ m: rock, t: null, bump: null, b: 0 });
const finishes = [
  [rock, "photoRock", "seaside_rock", "Seaside rock"],
  [landMat, "photoGround", "terrain", "Dry Ground 01"],
  [roadMat, "photoPaving", "cobblestone_pavement", "Paving"],
  [plaster, "photoPlaster", "white_rough_plaster", "Plaster"],
  [roof, "photoRoof", "roof_tiles", "Roof"],
  [stone, "photoStone", "stone_wall_02", "Stone"],
  [wood, "photoWood", "weathered_brown_planks", "Timber"],
].map(([material, key, folder, label]) => {
  const entry = textured.find((e) => e.m === material);
  const finish = { key, folder, label, entry };
  entry.finish = finish;
  return finish;
});

function updateSurface(entry) {
  const { m, t, bump, b, finish } = entry;
  const photo = cfg.detail && finish && cfg[finish.key] && finish.maps;
  const rich =
    t && !photo && cfg.detail && cfg.richMaterials ? richSurface(entry) : null;
  const map = cfg.detail ? (photo?.map ?? rich?.t ?? t) : null;
  if (m.map !== map) {
    m.map = map;
    m.bumpMap = cfg.detail && !photo ? (rich?.b ?? bump) : null;
    m.normalMap = photo?.normalMap ?? null;
    m.roughnessMap = photo?.roughnessMap ?? null;
    if (finish) {
      m.roughness = photo ? 1 : 0.87;
      m.color.setScalar(photo && m === landMat ? 2.8 : 1);
    }
    m.needsUpdate = true;
  }
  m.bumpScale = b * cfg.relief * (rich ? cfg.materialStrength : 1);
  if (!photo) return;
  // Terrain spans 540 m per UV. Road UVs span 3 m and share a world origin.
  const repeat =
    m === landMat
      ? 540 / cfg.groundMeters
      : m === roadMat
        ? 3 / cfg.pavingMeters
        : m === rock
          ? cfg.rockRepeat
          : null;
  for (const texture of [m.map, m.normalMap, m.roughnessMap]) {
    if (repeat) texture.repeat.setScalar(repeat);
    else texture.repeat.copy(t.repeat).multiplyScalar(cfg.buildingScale);
  }
  const strength =
    m === landMat
      ? cfg.groundNormal
      : m === roadMat
        ? cfg.pavingNormal
        : m === rock
          ? cfg.rockNormal
          : cfg.buildingNormal;
  m.normalScale.setScalar(strength * cfg.relief);
}

function updateFinishes() {
  const messages = [];
  for (const f of finishes) {
    if (!cfg[f.key]) {
      f.failed = false;
      continue;
    }
    if (!cfg.detail) {
      messages.push("Enable surface textures for photographic materials.");
      break;
    }
    if (!f.maps && !f.loading && !f.failed) {
      f.loading = true;
      import("./terrain.js")
        .then(({ loadMaps }) => loadMaps(renderer, f.folder))
        .then(
          (maps) => {
            f.maps = maps;
          },
          (error) => {
            f.failed = true;
            console.error("Material load failed", f.folder, error);
          },
        )
        .finally(() => {
          f.loading = false;
          updateSurface(f.entry);
          if (f.entry.m === rock) bindRockMaterial();
          updateFinishes();
        });
    }
    messages.push(
      f.label +
        (f.maps
          ? " PBR active"
          : f.failed
            ? " unavailable, toggle to retry"
            : " loading..."),
    );
  }
  $("terrainStatus").textContent = messages.join(" / ");
}
const box = new THREE.BoxGeometry(1, 1, 1);
const batches = new Map();
const details = [];
let detailBatch = false;
let featureBatch = "";
const colliders = [];
const obj = new THREE.Object3D();
function batch(g, m, x, y, z, sx, sy, sz, ry = 0, rz = 0) {
  let key = g.uuid + m.uuid + (detailBatch ? "detail" : "base") + featureBatch;
  if (!batches.has(key))
    batches.set(key, {
      g,
      m,
      items: [],
      detail: detailBatch,
      feature: featureBatch,
    });
  batches.get(key).items.push([x, y, z, sx, sy, sz, ry, rz]);
}
function mesh(g, m, x, y, z, sx = 1, sy = 1, sz = 1) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.scale.set(sx, sy, sz);
  o.castShadow = o.receiveShadow = true;
  scene.add(o);
  return o;
}
const roofG = new THREE.BufferGeometry();
roofG.setAttribute(
  "position",
  new THREE.Float32BufferAttribute(
    [
      -1, 0, -1, 1, 0, -1, 0, 1, -1, -1, 0, 1, 0, 1, 1, 1, 0, 1, -1, 0, -1, 0,
      1, -1, 0, 1, 1, -1, 0, -1, 0, 1, 1, -1, 0, 1, 0, 1, -1, 1, 0, -1, 1, 0, 1,
      0, 1, -1, 1, 0, 1, 0, 1, 1,
    ],
    3,
  ),
);
const roofUV = [];
const rp = roofG.attributes.position;
for (let i = 0; i < rp.count; i++) {
  const face = Math.floor(i / 3);
  roofUV.push(
    (rp.getX(i) + 1) / 2,
    face < 2 ? rp.getY(i) : (rp.getZ(i) + 1) / 2,
  );
}
roofG.setAttribute("uv", new THREE.Float32BufferAttribute(roofUV, 2));
roofG.computeVertexNormals();
roof.side = THREE.DoubleSide;
// Architectural kit: foundations, lintels, recessed-looking doorways, shutters, cornices and timber eaves.
const houses = [];
function house(x, z, w, d, h) {
  houses.push({ x, z, w, d, h });
  let y = height(x, z) - 0.45;
  batch(box, plaster, x, y + h / 2, z, w, h + 1, d);
  batch(box, stone, x, y + 0.4, z, w + 0.2, 1.05, d + 0.2);
  batch(box, roof, x, y + h + 0.46, z, w + 0.65, 0.24, d + 0.65);
  batch(roofG, roof, x, y + h + 0.5, z, w * 0.55, h * 0.32, d * 0.55);
  batch(box, dark, x, y + 1.45, z + d / 2 + 0.055, 1.55, 2.9, 0.1);
  batch(box, wood, x, y + 1.38, z + d / 2 + 0.12, 1.2, 2.62, 0.13);
  detailBatch = true;
  for (const sg of [-1, 1]) {
    batch(
      box,
      stone,
      x + sg * 0.86,
      y + 1.45,
      z + d / 2 + 0.18,
      0.23,
      3.03,
      0.3,
    );
    batch(
      box,
      stone,
      x + sg * w * 0.29,
      y + h * 0.64,
      z + d / 2 + 0.14,
      1.4,
      1.5,
      0.27,
    );
    batch(
      box,
      dark,
      x + sg * w * 0.29,
      y + h * 0.64,
      z + d / 2 + 0.3,
      1.05,
      1.13,
      0.12,
    );
    for (let k = 0; k < 5; k++)
      batch(
        box,
        wood,
        x + sg * w * 0.29,
        y + h * 0.64 - 0.42 + k * 0.21,
        z + d / 2 + 0.39,
        1.02,
        0.07,
        0.1,
      );
    batch(
      box,
      stone,
      x + sg * w * 0.29,
      y + h * 0.64 - 0.77,
      z + d / 2 + 0.27,
      1.6,
      0.17,
      0.48,
    );
    batch(
      box,
      trim,
      x + sg * (w * 0.5 - 0.14),
      y + h * 0.48,
      z + d / 2 + 0.15,
      0.3,
      h,
      0.3,
    );
  }
  batch(box, stone, x, y + 3.02, z + d / 2 + 0.2, 2.05, 0.28, 0.4);
  batch(box, trim, x, y + h - 0.09, z + d / 2 + 0.17, w + 0.15, 0.24, 0.36);
  for (let k = 0; k < Math.floor(w / 0.85); k++)
    batch(
      box,
      wood,
      x - w / 2 + 0.4 + k * 0.85,
      y + h + 0.16,
      z + d / 2 + 0.22,
      0.14,
      0.24,
      0.65,
    );
  detailBatch = false;
  colliders.push({ x, z, w: w / 2 + 0.5, d: d / 2 + 0.5 });
}
for (let iz = 0; iz < 4; iz++)
  for (let ix = 0; ix < 6; ix++) {
    if (iz === 1 || iz === 2) {
      if (ix === 2 || ix === 3) continue;
    }
    house(
      -47 + ix * 19,
      -28 + iz * 21,
      10 + rng() * 3,
      10 + rng() * 3,
      5 + rng() * 3,
    );
  }
// Market plaza and road segments lie on the terrain, not a single floating plane.
function road(x1, z1, x2, z2, w) {
  const n = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 4);
  const dx = x2 - x1,
    dz = z2 - z1,
    L = Math.hypot(dx, dz);
  const verts = [],
    uv = [];
  for (let i = 0; i < n; i++) {
    for (const [j, k] of [
      [i, -1],
      [i, 1],
      [i + 1, 1],
      [i, -1],
      [i + 1, 1],
      [i + 1, -1],
    ]) {
      const x = x1 + (dx * j) / n + ((dz / L) * w * k) / 2,
        z = z1 + (dz * j) / n - ((dx / L) * w * k) / 2;
      verts.push(x, height(x, z) + 0.12, z);
      uv.push(x / 3, z / 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  roadMat.side = THREE.DoubleSide;
  const m = new THREE.Mesh(g, roadMat);
  m.receiveShadow = true;
  scene.add(m);
}
road(0, -54, 0, 170, 8);
road(-70, 2, 83, 2, 8);
road(0, 40, 155, 100, 5);
road(-10, -40, -82, -88, 5);
for (let i = 0; i < 8; i++) {
  const x = -21 + (i % 4) * 14,
    z = 19 + Math.floor(i / 4) * 12,
    y = height(x, z);
  batch(box, wood, x, y + 0.8, z, 4, 1.6, 2.8);
  batch(box, cloth, x, y + 3, z, 5, 0.15, 3.8);
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      batch(box, wood, x + a * 2.1, y + 1.5, z + b * 1.5, 0.15, 3, 0.15);
}
// Temple with a pediment and reusable column mesh.
const tx = -85,
  tz = -80,
  ty = height(tx, tz);
const cylinder = new THREE.CylinderGeometry(0.5, 0.57, 1, 10);
batch(box, stone, tx, ty - 0.3, tz, 26, 2, 18);
batch(box, plaster, tx, ty + 4, tz - 1, 15, 8, 11);
for (let i = 0; i < 7; i++)
  batch(cylinder, stone, tx - 11 + i * 3.65, ty + 4.4, tz + 7.3, 1.5, 8, 1.5);
batch(box, stone, tx, ty + 8.6, tz, 25, 1, 16);
batch(roofG, roof, tx, ty + 9, tz, 13, 3, 8.5);
colliders.push({ x: tx, z: tz, w: 9, d: 6 });
house(91, 54, 20, 15, 8);
// Jetty and simple moored vessels are visual placeholders only.
for (let i = 0; i < 10; i++) batch(box, wood, 160 + i * 5, 1.6, 103, 5, 0.4, 7);
for (let i = 0; i < 5; i++)
  batch(cylinder, wood, 165 + i * 10, 0.1, 103, 0.5, 4, 0.5);
for (let i = 0; i < 3; i++) {
  let x = 177 + i * 11,
    z = 116 + i * 7;
  batch(box, wood, x, 0.25, z, 4, 1, 11);
  batch(cylinder, wood, x, 4, z, 0.2, 8, 0.2);
  batch(box, cloth, x, 5, z, 5, 4, 0.08);
}
// Pots, crates and columns near the market. Geometry shared by all placements.
const amphoraG = new THREE.LatheGeometry(
  [
    new THREE.Vector2(0.05, 0),
    new THREE.Vector2(0.2, 0.08),
    new THREE.Vector2(0.36, 0.42),
    new THREE.Vector2(0.31, 0.7),
    new THREE.Vector2(0.13, 0.85),
    new THREE.Vector2(0.13, 1),
    new THREE.Vector2(0.18, 1.04),
  ],
  12,
);
detailBatch = true;
for (let i = 0; i < 30; i++) {
  const x = -24 + (i % 8) * 6.5,
    z = 22 + Math.floor(i / 8) * 8.5,
    y = height(x, z);
  batch(amphoraG, terracotta, x, y, z, 1, 1, 1);
  if (i % 3 === 0) batch(box, wood, x + 1.2, y + 0.35, z, 0.8, 0.7, 0.8);
}
for (let i = 0; i < 7; i++) {
  let x = tx - 11 + i * 3.65;
  batch(box, stone, x, ty + 0.85, tz + 7.3, 2.1, 0.5, 2.1);
  batch(box, stone, x, ty + 8.16, tz + 7.3, 2.0, 0.4, 2.0);
} // Open colonnade and a stone arcade on the plaza edge.
const az = -15,
  ax = -4,
  ay = height(ax, az);
for (let i = 0; i < 5; i++) {
  const x = ax - 12 + i * 6;
  batch(cylinder, stone, x, ay + 2.25, az, 0.85, 4.5, 0.85);
  batch(box, stone, x, ay + 0.18, az, 1.3, 0.36, 1.3);
  batch(box, stone, x, ay + 4.43, az, 1.35, 0.36, 1.35);
}
batch(box, stone, ax, ay + 7.55, az, 26, 0.7, 0.8);
for (let k = 0; k < 4; k++) {
  const x = ax - 9 + k * 6;
  for (let j = 0; j < 11; j++) {
    let a = ((j + 0.5) * Math.PI) / 11;
    batch(
      box,
      stone,
      x + Math.cos(a) * 2.65,
      ay + 4.4 + Math.sin(a) * 2.65,
      az,
      0.77,
      0.65,
      0.9,
      0,
      a - Math.PI / 2,
    );
  }
}
detailBatch = false;
// Extra architecture is separate from the legacy geometry and deterministic.
featureBatch = "extraArchitecture";
const awningMat = mat(0xc1a477),
  bronze = mat(0x526b54),
  waterStone = mat(0x437a80),
  extraRng = rand(90321);
for (const { x, z, w, d, h } of houses) {
  const y = height(x, z) - 0.45;
  batch(box, terracotta, x, y + h + 0.5 + h * 0.32, z, 0.32, 0.28, d * 1.12);
  for (const sign of [-1, 1]) {
    const sx = x + sign * (w / 2 + 0.07);
    for (const off of [-0.26, 0.26]) {
      const wz = z + d * off;
      batch(box, stone, sx, y + h * 0.64, wz, 0.24, 1.5, 1.35);
      batch(box, dark, sx + sign * 0.15, y + h * 0.64, wz, 0.12, 1.12, 0.95);
      batch(box, wood, sx + sign * 0.22, y + h * 0.64, wz, 0.09, 0.12, 1.03);
      batch(
        box,
        stone,
        sx + sign * 0.18,
        y + h * 0.64 - 0.78,
        wz,
        0.45,
        0.15,
        1.55,
      );
    }
    batch(box, trim, sx, y + h - 0.13, z, 0.3, 0.22, d + 0.15);
  }
  // Striped fabric awnings on selected shop fronts.
  if (extraRng() < 0.55) {
    for (let k = 0; k < 8; k++)
      batch(
        box,
        k % 2 ? awningMat : cloth,
        x - 2.1 + (k + 0.5) * 0.525,
        y + 3.25,
        z + d / 2 + 1.08,
        0.53,
        0.075,
        2.2,
        0,
        0,
      );
    for (const sign of [-1, 1])
      batch(
        cylinder,
        wood,
        x + sign * 2.05,
        y + 1.58,
        z + d / 2 + 2.08,
        0.12,
        3.15,
        0.12,
      );
  }
}
// Temple steps and a decorative basin on the market edge, out of the central road.
for (let i = 0; i < 5; i++)
  batch(
    box,
    stone,
    tx,
    ty + 0.1 - i * 0.16,
    tz + 9 + i * 0.65,
    24 + i * 0.3,
    0.32,
    1.3,
  );
const fountainX = 10,
  fountainZ = -11,
  fy = height(fountainX, fountainZ),
  basinG = new THREE.CylinderGeometry(1, 1, 1, 24);
batch(basinG, stone, fountainX, fy + 0.18, fountainZ, 2.3, 0.36, 2.3);
batch(basinG, waterStone, fountainX, fy + 0.43, fountainZ, 1.9, 0.12, 1.9);
batch(cylinder, bronze, fountainX, fy + 0.9, fountainZ, 0.25, 1.0, 0.25);
batch(basinG, stone, fountainX, fy + 1.42, fountainZ, 0.7, 0.12, 0.7);
for (let i = 0; i < 12; i++) {
  const a = (i * Math.PI) / 6;
  batch(
    box,
    stone,
    fountainX + 2.02 * Math.sin(a),
    fy + 0.48,
    fountainZ + 2.02 * Math.cos(a),
    1.07,
    0.48,
    0.35,
    a,
  );
}
colliders.push({
  x: fountainX,
  z: fountainZ,
  w: 2.3,
  d: 2.3,
  feature: "extraArchitecture",
  h: 1.5,
});
featureBatch = "extraLandscape";
const boulderG = new THREE.IcosahedronGeometry(1, 1);
for (let i = 0; i < 170; i++) {
  let x = (extraRng() - 0.5) * 430,
    z = (extraRng() - 0.5) * 430,
    h = height(x, z);
  if (
    h < 0.1 ||
    h > 18 ||
    Math.abs(x) < 10 ||
    Math.abs(z - 2) < 8 ||
    Math.hypot(x - 145, z - 83) < 12
  )
    continue;
  let k = 0.25 + extraRng() * 1.3;
  batch(
    boulderG,
    stone,
    x,
    h + k * 0.13,
    z,
    k * 1.2,
    k * 0.64,
    k * 0.88,
    extraRng() * 6.28,
    extraRng() * 0.4,
  );
}
featureBatch = "coast";
addCoast(batch, boulderG, stone);
featureBatch = "";
const staticMeshes = [];
let staticChunks = [],
  activeChunkSize = 0;
function makeBatch(g, m, items) {
  const ins = new THREE.InstancedMesh(g, m, items.length);
  items.forEach(([x, y, z, sx, sy, sz, ry, rz], i) => {
    obj.position.set(x, y, z);
    obj.rotation.set(0, ry, rz);
    obj.scale.set(sx, sy, sz);
    obj.updateMatrix();
    ins.setMatrixAt(i, obj.matrix);
  });
  ins.castShadow = ins.receiveShadow = true;
  ins.computeBoundingSphere();
  scene.add(ins);
  return ins;
}
for (const record of batches.values()) {
  const { g, m, items, detail } = record;
  const ins = makeBatch(g, m, items);
  if (detail) details.push(ins);
  staticMeshes.push({ mesh: ins, record });
}
function clearChunks(list) {
  for (const e of list) {
    scene.remove(e.mesh);
    e.mesh.dispose();
  }
  list.length = 0;
}
function rebuildStatic(size) {
  clearChunks(staticChunks);
  for (const record of batches.values()) {
    const { g, m, items } = record;
    for (const ids of splitIndices(items, size, (p) => [p[0], p[2]])) {
      const mesh = makeBatch(
        g,
        m,
        ids.map((i) => items[i]),
      );
      staticChunks.push({ mesh, record });
    }
  }
  activeChunkSize = size;
}
function featureVisible(record) {
  return (
    (!record.detail || !!cfg.decor) &&
    (!record.feature || !!cfg[record.feature])
  );
}

const maxTrees = 400,
  treeCanopy = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 2),
    green,
    maxTrees,
  ),
  treeTrunk = new THREE.InstancedMesh(cylinder, trunk, maxTrees);
const treeCrown2 = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 1),
    green,
    maxTrees,
  ),
  treeCrown3 = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 1),
    green,
    maxTrees,
  );
let made = 0;
while (made < maxTrees) {
  let x = (rng() - 0.5) * 420,
    z = (rng() - 0.5) * 420,
    h = height(x, z);
  if (
    h < 5 ||
    (Math.abs(x) < 75 && Math.abs(z) < 65) ||
    Math.hypot(x - tx, z - tz) < 25 ||
    Math.abs(x) < 8 ||
    Math.abs(z - 2) < 6
  )
    continue;
  let s = 1 + rng() * 1.8;
  obj.position.set(x, h + s * 1.8, z);
  obj.rotation.set(0, rng() * 6.28, 0);
  obj.scale.set(s * 1.7, s, s * 1.4);
  obj.updateMatrix();
  treeCanopy.setMatrixAt(made, obj.matrix);
  const tint = new THREE.Color().setHSL(
    0.21 + rng() * 0.08,
    0.19 + rng() * 0.13,
    0.64 + rng() * 0.15,
  );
  treeCanopy.setColorAt(made, tint);
  obj.position.set(x + s * 0.9, h + s * 1.65, z + s * 0.4);
  obj.scale.set(s, s * 0.78, s * 0.9);
  obj.updateMatrix();
  treeCrown2.setMatrixAt(made, obj.matrix);
  treeCrown2.setColorAt(made, tint);
  obj.position.set(x - s * 0.9, h + s * 1.65, z - s * 0.2);
  obj.updateMatrix();
  treeCrown3.setMatrixAt(made, obj.matrix);
  treeCrown3.setColorAt(made, tint);
  obj.position.set(x, h + s * 0.75, z);
  obj.scale.set(0.25, s * 1.5, 0.25);
  obj.updateMatrix();
  treeTrunk.setMatrixAt(made++, obj.matrix);
}
for (const o of [treeCanopy, treeTrunk, treeCrown2, treeCrown3]) {
  o.castShadow = o.receiveShadow = true;
  scene.add(o);
}
const bladeG = new THREE.BufferGeometry();
bladeG.setAttribute(
  "position",
  new THREE.Float32BufferAttribute(
    [
      -0.12, 0, 0, 0.12, 0, 0, -0.05, 0.65, 0, 0, 0, -0.1, 0, 0, 0.1, 0.07,
      0.52, 0, -0.2, 0, -0.08, -0.08, 0, 0.1, -0.29, 0.42, 0.04,
    ],
    3,
  ),
);
bladeG.computeVertexNormals();
const bladeMat = mat(0x859051);
bladeMat.side = THREE.DoubleSide;
const grasses = new THREE.InstancedMesh(bladeG, bladeMat, 1800);
for (let i = 0; i < 1800; ) {
  let x = (rng() - 0.5) * 410,
    z = (rng() - 0.5) * 410,
    h = height(x, z);
  if (
    h < 5 ||
    Math.abs(x) < 6 ||
    Math.abs(z - 2) < 6 ||
    (Math.abs(x) < 70 && Math.abs(z) < 70)
  )
    continue;
  let k = 0.4 + rng() * 0.7;
  obj.position.set(x, h, z);
  obj.rotation.set(0, rng() * 6.28, 0);
  obj.scale.set(k, k, k);
  obj.updateMatrix();
  grasses.setMatrixAt(i++, obj.matrix);
}
grasses.receiveShadow = true;
scene.add(grasses);
const scenery = createScenery(scene, treeTrunk, grasses);
// Copy existing deterministic vegetation transforms into spatial instance batches.
// No procedural placements change, and prefix counts preserve the old density settings.
const originalVegetation = [
  treeCanopy,
  treeTrunk,
  treeCrown2,
  treeCrown3,
  grasses,
];
for (const m of originalVegetation) m.computeBoundingSphere();
const lowerTreeGeometry = new THREE.IcosahedronGeometry(1, 1),
  lowestTreeGeometry = new THREE.IcosahedronGeometry(1, 0);
let vegetationChunks = [],
  vegetationSize = 0;
const tempMatrix = new THREE.Matrix4(),
  tempColor = new THREE.Color(),
  tempPosition = new THREE.Vector3();
function buildVegetation(size) {
  clearChunks(vegetationChunks);
  for (let kind = 0; kind < originalVegetation.length; kind++) {
    const old = originalVegetation[kind],
      n = old.instanceMatrix.count;
    const ids = Array.from({ length: n }, (_, i) => i);
    const cells = splitIndices(ids, size, (_, i) => {
      old.getMatrixAt(i, tempMatrix);
      tempPosition.setFromMatrixPosition(tempMatrix);
      return [tempPosition.x, tempPosition.z];
    });
    for (const cell of cells) {
      const mesh = new THREE.InstancedMesh(
        old.geometry,
        old.material,
        cell.length,
      );
      for (let j = 0; j < cell.length; j++) {
        old.getMatrixAt(cell[j], tempMatrix);
        mesh.setMatrixAt(j, tempMatrix);
        if (old.instanceColor) {
          old.getColorAt(cell[j], tempColor);
          mesh.setColorAt(j, tempColor);
        }
      }
      mesh.castShadow = old.castShadow;
      mesh.receiveShadow = old.receiveShadow;
      mesh.computeBoundingSphere();
      scene.add(mesh);
      vegetationChunks.push({
        mesh,
        kind,
        indices: cell,
        original: old.geometry,
      });
    }
  }
  vegetationSize = size;
}
let activeCells = 0,
  spatialDirty = true;
const lastSpatialPosition = new THREE.Vector3(Infinity, Infinity, Infinity);
function surfaceDistance(mesh) {
  const s = mesh.boundingSphere;
  return s ? Math.max(0, camera.position.distanceTo(s.center) - s.radius) : 0;
}
function bindRockMaterial() {
  for (const list of [staticMeshes, staticChunks])
    for (const e of list)
      if (e.record.g === boulderG) e.mesh.material = rock.map ? rock : stone;
}
function configureSpatial() {
  spatialDirty = true;
  scenery.configure(cfg);
  const split = !!(cfg.chunks || cfg.shadowCull),
    splitVeg = !!(split || cfg.treeLOD);
  if (split && activeChunkSize !== cfg.chunkSize) rebuildStatic(cfg.chunkSize);
  if (!split && staticChunks.length) {
    clearChunks(staticChunks);
    activeChunkSize = 0;
  }
  if (splitVeg && vegetationSize !== cfg.chunkSize)
    buildVegetation(cfg.chunkSize);
  if (!splitVeg && vegetationChunks.length) {
    clearChunks(vegetationChunks);
    vegetationSize = 0;
  }
  bindRockMaterial();
  for (const e of staticMeshes) {
    e.mesh.visible = !split && featureVisible(e.record);
    e.mesh.castShadow = true;
  }
  for (const e of staticChunks)
    e.mesh.visible = split && featureVisible(e.record);
  const replaced = (kind) => (kind === 4 ? cfg.meadow : cfg.grove);
  originalVegetation.forEach(
    (m, kind) => (m.visible = !splitVeg && !replaced(kind)),
  );
  for (const e of vegetationChunks) {
    const limit = e.kind === 4 ? cfg.grass : cfg.trees;
    let n = 0;
    while (n < e.indices.length && e.indices[n] < limit) n++;
    e.mesh.count = n;
    e.mesh.visible = splitVeg && n > 0 && !replaced(e.kind);
  }
}
function updateSpatial() {
  if (
    !spatialDirty &&
    camera.position.distanceToSquared(lastSpatialPosition) < 1
  )
    return;
  spatialDirty = false;
  lastSpatialPosition.copy(camera.position);
  activeCells = scenery.update(cfg, surfaceDistance);
  for (const e of staticChunks) {
    if (!e.mesh.visible) continue;
    const d = surfaceDistance(e.mesh);
    e.mesh.castShadow = !cfg.shadowCull || d <= cfg.shadowDistance;
    activeCells++;
  }
  for (const e of vegetationChunks) {
    if (!e.mesh.visible) continue;
    const d = surfaceDistance(e.mesh);
    const far = cfg.treeLOD && d > cfg.lodDistance;
    const g =
      far && e.kind === 0
        ? d > cfg.lodDistance * 2
          ? lowestTreeGeometry
          : lowerTreeGeometry
        : e.original;
    if (e.mesh.geometry !== g) e.mesh.geometry = g;
    e.mesh.castShadow =
      e.kind !== 4 && (!cfg.shadowCull || d <= cfg.shadowDistance);
    activeCells++;
  }
}
const npcBodies = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.26, 0.38, 0.85, 10),
    mat(0xa87953),
    200,
  ),
  npcHeads = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.24, 8, 6),
    mat(0xc6a182),
    200,
  );
const npcs = Array.from({ length: 200 }, () => ({
  axis: rng() < 0.5,
  offset: (rng() - 0.5) * 4.4,
  phase: rng() * 6.28,
  range: 17 + rng() * 31,
}));
const npcLimbs = new THREE.InstancedMesh(
  new THREE.CapsuleGeometry(0.075, 0.42, 2, 5),
  mat(0xb78b64),
  800,
);
const npcHair = new THREE.InstancedMesh(
  new THREE.SphereGeometry(0.232, 8, 6),
  mat(0x392a20),
  200,
);
const palette = [0xb0956b, 0x8f5c3d, 0x8e9a88, 0x9a775f, 0xb6ab92, 0x885049];
for (let i = 0; i < 200; i++) {
  npcBodies.setColorAt(i, new THREE.Color(palette[i % palette.length]));
}
for (const o of [npcBodies, npcHeads, npcLimbs, npcHair]) {
  o.castShadow = true;
  o.frustumCulled = false;
  scene.add(o);
}
const player = new THREE.Group();
const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.37, 0.9, 14),
    mat(0x8c3330),
  ),
  head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 8), mat(0xd1a982));
body.position.y = 1.12;
head.position.y = 1.82;
head.scale.set(0.86, 1, 0.89);
const skin = mat(0xc39a78),
  hair = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8), mat(0x473124));
hair.position.set(0, 1.92, -0.035);
hair.scale.set(0.91, 0.6, 0.92);
const playerLimbs = [];
for (let i = 0; i < 4; i++) {
  const arm = i < 2,
    sg = i % 2 ? 1 : -1,
    limb = new THREE.Mesh(
      new THREE.CapsuleGeometry(arm ? 0.09 : 0.105, arm ? 0.44 : 0.57, 3, 8),
      skin,
    );
  limb.position.set(sg * (arm ? 0.34 : 0.14), arm ? 1.02 : 0.37, 0);
  limb.castShadow = true;
  playerLimbs.push(limb);
  player.add(limb);
}
const belt = new THREE.Mesh(
  new THREE.CylinderGeometry(0.33, 0.33, 0.09, 14),
  wood,
);
belt.position.y = 1.05;
player.add(body, head, hair, belt);
scene.add(player);
body.castShadow = head.castShadow = true;
let yaw = 0,
  pitch = 0.23,
  vy = 0,
  air = 0;
const keys = new Set();
let jumpRequest = false;
const places = { beach: [0, 174], market: [0, 10], harbor: [145, 83] };
function reset(which = scenario) {
  if (benchView) exitBenchmark();
  scenario = which;
  const [x, z] = places[which];
  player.position.set(x, height(x, z), z);
  yaw = 0;
  pitch = 0.23;
  vy = air = sim = 0;
  jumpRequest = false;
  keys.clear();
  $("location").textContent =
    which.toUpperCase() + " / procedural material lab";
}
let lastSize = "";
function resize() {
  let w = $("view").clientWidth,
    h = $("view").clientHeight;
  const sizeKey = `${w}/${h}/${cfg.scale}`;
  if (sizeKey === lastSize) return;
  lastSize = sizeKey;
  renderer.setPixelRatio(cfg.scale);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", () => {
  stopBenchmark("Viewport resized");
  resize();
});
function apply() {
  stopBenchmark("Parameters changed");
  rollingReset();
  if (benchView) {
    showSummary(null);
    $("benchProgress").value = 0;
    $("benchStatus").textContent =
      "Settings updated · repeat for a new benchmark";
  }
  cfg = side === "A" ? A : B;
  updateFinishes();
  treeCanopy.count =
    treeTrunk.count =
    treeCrown2.count =
    treeCrown3.count =
      cfg.trees;
  grasses.count = cfg.grass;
  details.forEach((m) => (m.visible = !!cfg.decor));
  npcLimbs.count = cfg.limbs ? cfg.npc * 4 : 0;
  npcHair.count = cfg.limbs ? cfg.npc : 0;
  playerLimbs.forEach((m) => (m.visible = !!cfg.limbs));
  hair.visible = belt.visible = !!cfg.limbs;
  renderer.toneMappingExposure = cfg.exposure;
  for (const entry of textured) updateSurface(entry);
  if (
    land.getAttribute("color") !==
    (cfg.richMaterials ? richTerrainColor : legacyTerrainColor)
  )
    land.setAttribute(
      "color",
      cfg.richMaterials ? richTerrainColor : legacyTerrainColor,
    );
  skyUniforms.clouds.value = cfg.skyDetail;
  skyUniforms.coverage.value = cfg.cloudAmount;
  waterMat.uniforms.micro.value = cfg.waterDetail;
  waterMat.uniforms.microStrength.value = cfg.waterMicro;
  configureSpatial();
  npcForce = true;
  camera.fov = cfg.fov;
  waterMat.uniforms.foam.value = cfg.foam;
  waterMat.uniforms.gloss.value = cfg.waterGloss;
  waterMat.uniforms.haze.value = cfg.fog;
  npcBodies.count = npcHeads.count = cfg.npc;
  renderer.shadowMap.enabled = !!cfg.shadows;
  sun.castShadow = !!cfg.shadows;
  if (sun.shadow.mapSize.x !== cfg.shadowSize) {
    sun.shadow.mapSize.set(cfg.shadowSize, cfg.shadowSize);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  }
  scene.fog.density = cfg.fog;
  camera.far = cfg.distance;
  camera.updateProjectionMatrix();
  waterMat.uniforms.amp.value = cfg.wave;
  waterMat.uniforms.spd.value = cfg.waveSpeed;
  resize();
  for (const [k, v] of Object.entries(cfg)) {
    const el = $("p-" + k);
    if (el) {
      el.value = v;
      $("o-" + k).textContent = Number(v.toFixed(4));
    }
  }
  $("a").classList.toggle("active", side === "A");
  $("b").classList.toggle("active", side === "B");
  if (benchView) poseCamera();
  $("diff").textContent =
    Object.keys(defaults)
      .filter((k) => A[k] !== B[k])
      .map((k) => `${k}: ${A[k]} → ${B[k]}`)
      .join("\n") || "No differences";
  last = performance.now();
  count = sum = 0;
}
for (const [group, ds] of Object.entries(defs)) {
  const d = document.createElement("details");
  d.open = true;
  const s = document.createElement("summary");
  s.textContent = group;
  d.append(s);
  for (const [k, label, min, max, step] of ds) {
    let l = document.createElement("label");
    l.innerHTML = `<span>${label}</span><output id="o-${k}"></output><input id="p-${k}" type="range" min="${min}" max="${max}" step="${step}">`;
    d.append(l);
    l.querySelector("input").addEventListener("input", (e) => {
      if (side === "A") {
        B = { ...A };
        side = "B";
      }
      B[k] = Number(e.target.value);
      apply();
    });
  }
  $("controls").append(d);
}
$("a").onclick = () => {
  side = "A";
  apply();
};
$("b").onclick = () => {
  side = "B";
  apply();
};
$("baseline").onclick = () => {
  A = { ...cfg };
  apply();
};
$("reset").onclick = () => {
  B = { ...A };
  side = "B";
  apply();
};
function options() {
  const sel = $("presets");
  sel.replaceChildren(new Option("Saved presets", ""));
  for (const name of Object.keys(saved)) sel.add(new Option(name, name));
}
$("save").onclick = () => {
  const name = $("name").value.trim();
  if (!name) return;
  $("notice").textContent = "";
  if (["__proto__", "constructor", "prototype"].includes(name)) return;
  saved[name] = { ...cfg };
  try {
    localStorage.setItem("exni-lab-presets", JSON.stringify(saved));
    $("notice").textContent = "Preset saved locally.";
  } catch {
    $("notice").textContent =
      "Preset kept in this session only (storage unavailable).";
  }
  options();
  $("presets").value = name;
};
$("load").onclick = () => {
  const p = saved[$("presets").value];
  if (!p) return;
  B = { ...defaults };
  for (const [key, , min, max, step] of Object.values(defs).flat()) {
    if (typeof p[key] === "number" && Number.isFinite(p[key]))
      B[key] = clamp(
        Number.isInteger(step) ? Math.round(p[key]) : p[key],
        min,
        max,
      );
  }
  side = "B";
  apply();
};
$("export").onclick = () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify({ schema: 1, parameters: B }, null, 2)], {
      type: "application/json",
    }),
  );
  link.download = "exni-preset.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
for (const p of Object.keys(places)) $(p).onclick = () => reset(p);
$("repeat").onclick = () => reset();
$("pause").onclick = () => {
  stopBenchmark("Simulation pause changed");
  paused = !paused;
  $("pause").textContent = paused ? "Resume simulation" : "Pause simulation";
};
options();
$("max-legacy").onclick = () => {
  A = { ...legacyMax };
  B = { ...legacyMax };
  side = "B";
  apply();
  $("notice").textContent = "Maximus legacy loaded into A and B.";
};
$("max-enhanced").onclick = () => {
  A = { ...legacyMax };
  B = { ...enhancedMax };
  side = "B";
  apply();
  $("notice").textContent =
    "A = v0.25 settings; B = v0.3 fidelity + optimization.";
};
$("fidelity-only").onclick = () => {
  B = { ...fidelityMax };
  side = "B";
  apply();
  $("notice").textContent = "B = additional fidelity only; A unchanged.";
};
$("optimization-only").onclick = () => {
  B = { ...optimizedMax };
  side = "B";
  apply();
  $("notice").textContent = "B = optimization only; A unchanged.";
};
$("clear-day").onclick = () => {
  B = { ...enhancedMax, fog: 0.002 };
  side = "B";
  apply();
  $("notice").textContent =
    "Clear-day variant: haze differs from archived Maximus.";
};
window.addEventListener("keydown", (e) => {
  if (benchView) return;
  if (
    !document.pointerLockElement &&
    ["INPUT", "SELECT", "BUTTON", "TEXTAREA"].includes(
      document.activeElement?.tagName,
    )
  )
    return;
  if (
    [
      "Space",
      "KeyW",
      "KeyA",
      "KeyS",
      "KeyD",
      "ShiftLeft",
      "ShiftRight",
    ].includes(e.code)
  ) {
    e.preventDefault();
    keys.add(e.code);
    if (e.code === "Space" && !e.repeat) jumpRequest = true;
  }
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
window.addEventListener("blur", () => keys.clear());
const canvas = renderer.domElement;
let dragging = false;
canvas.addEventListener("pointerdown", (e) => {
  if (benchView) return;
  document.activeElement?.blur();
  if (e.button === 0 && canvas.requestPointerLock) {
    try {
      const result = canvas.requestPointerLock();
      result?.catch?.(() => {});
    } catch {}
  }
  dragging = true;
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {}
});
canvas.addEventListener("pointerup", () => (dragging = false));
canvas.addEventListener("pointercancel", () => (dragging = false));
document.addEventListener("pointerlockchange", () => {
  keys.clear();
  dragging = false;
  $("cameraHint").textContent =
    document.pointerLockElement === canvas
      ? "Mouse look active · Esc releases cursor"
      : "Click world for mouse look · Esc releases · wheel zoom";
});
document.addEventListener("mousemove", (e) => {
  if (benchView) return;
  if (document.pointerLockElement === canvas || dragging) {
    yaw -= e.movementX * cfg.sensitivity;
    pitch = clamp(pitch + e.movementY * cfg.sensitivity, 0.02, 1.18);
  }
});
canvas.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    if (benchView) return;
    if (side === "A") {
      B = { ...A };
      side = "B";
    }
    B.camera = clamp(B.camera + Math.sign(e.deltaY) * 0.5, 3, 35);
    apply();
  },
  { passive: false },
);
function walkable(x, z) {
  return (
    height(x, z) > 0.6 &&
    !colliders.some(
      (b) =>
        (!b.feature || cfg[b.feature]) &&
        Math.abs(x - b.x) < b.w &&
        Math.abs(z - b.z) < b.d,
    )
  );
}
// The opaque sky draws first (renderOrder -100), after the r188 shadow pass.
let shadowCalls = 0,
  shadowTris = 0;
if (!gpu)
  sky.onBeforeRender = () => {
    shadowCalls = renderer.info.render.calls;
    shadowTris = renderer.info.render.triangles;
  };
let benchView = null,
  benchRun = null,
  benchSummary = null,
  benchResults = [];
try {
  const previous = JSON.parse(
    localStorage.getItem("exni-lab-benchmarks-v1") || "[]",
  );
  if (Array.isArray(previous))
    benchResults = previous
      .filter((r) => r && r.version && r.summary && r.view)
      .slice(-100);
} catch {}
function poseCamera() {
  const pose = benchPoses[benchView];
  camera.position.set(...pose.camera);
  camera.lookAt(...pose.target);
  if (camera.fov !== 65) {
    camera.fov = 65;
    camera.updateProjectionMatrix();
  }
}
function configSignature() {
  return JSON.stringify([
    side,
    cfg,
    $("view").clientWidth,
    $("view").clientHeight,
    renderer.domElement.width,
    renderer.domElement.height,
    window.devicePixelRatio,
    paused,
  ]);
}
function fmt(n, d = 1) {
  return Number.isFinite(n)
    ? n.toLocaleString("en-US", {
        minimumFractionDigits: d,
        maximumFractionDigits: d,
      })
    : "—";
}
function showSummary(s) {
  $("avgFps").textContent = s ? fmt(s.fps) : "—";
  $("avgMs").textContent = s ? fmt(s.ms) + " ms" : "—";
  $("lowFps").textContent = s && s.low !== null ? fmt(s.low) : "—";
  $("peakMs").textContent = s ? fmt(s.peak) + " ms" : "—";
  $("avgCalls").textContent = s
    ? fmt(s.calls, 1) + " / " + fmt(s.maxCalls, 0)
    : "—";
  $("avgTris").textContent = s
    ? fmt(s.tris, 0) + " / " + fmt(s.maxTris, 0)
    : "—";
}
function saveResults() {
  try {
    localStorage.setItem(
      "exni-lab-benchmarks-v1",
      JSON.stringify(benchResults),
    );
    return true;
  } catch {
    return false;
  }
}
function resultsTable() {
  const root = $("benchResults");
  root.replaceChildren();
  if (!benchResults.length) {
    root.textContent = "No completed benchmarks yet.";
    return;
  }
  const table = document.createElement("table"),
    head = table.createTHead().insertRow();
  for (const value of ["View / side / ver", "Avg FPS", "1% low", "vs .25"]) {
    const th = document.createElement("th");
    th.textContent = value;
    head.append(th);
  }
  const body = table.createTBody();
  for (const r of benchResults.slice(-12).reverse()) {
    const row = body.insertRow();
    row.title = r.timestamp + " · " + r.version;
    const ref = archive.find((a) => a.view === r.view);
    const matched =
      ref &&
      Object.entries(ref.parameters).every(
        ([k, v]) => Math.abs((r.parameters?.[k] ?? Infinity) - v) < 1e-8,
      ) &&
      ["cssWidth", "cssHeight", "bufferWidth", "bufferHeight"].every(
        (k) => ref.viewport[k] === r.viewport?.[k],
      ) &&
      r.poseVersion === ref.poseVersion;
    const gpuMatch =
      r.hardware?.unmasked && /Iris.*Xe/i.test(r.hardware.renderer);
    const delta =
      ["0.3", "0.4b", "0.4c", "0.5a", "0.5b", BENCH_VERSION].includes(
        r.version,
      ) &&
      matched &&
      gpuMatch &&
      r.hardware.backend !== "webgpu" &&
      !["grove", "meadow", "shrubs", "coast"].some(
        (key) => r.parameters[key],
      ) &&
      !finishes.some((f) => r.parameters[f.key])
        ? ((r.summary.fps / ref.summary.fps - 1) * 100).toFixed(1) + "%"
        : "—";
    for (const value of [
      `${r.label} / ${r.side} / ${r.version} ${r.hardware?.backend ?? "webgl"}`,
      fmt(r.summary.fps),
      fmt(r.summary.low),
      delta,
    ])
      row.insertCell().textContent = value;
  }
  root.append(table);
}
function stopBenchmark(reason) {
  if (!benchRun) return;
  benchRun = null;
  $("benchProgress").value = 0;
  $("benchStatus").textContent = reason + " · repeat to capture a valid sample";
  showSummary(null);
}
function exitBenchmark() {
  stopBenchmark("Cancelled");
  benchView = null;
  keys.clear();
  jumpRequest = false;
  camera.fov = cfg.fov;
  camera.updateProjectionMatrix();
  $("bench-run").disabled = true;
  $("benchPose").textContent =
    "Select a viewpoint to snap the player and camera.";
  $("benchStatus").textContent = "Free camera · ready";
  for (const k of Object.keys(benchViews))
    $("bench-" + k).classList.remove("active");
  $("location").textContent = "FREE ROAM / procedural material lab";
}
function beginBenchmark(k) {
  if (document.hidden) return;
  if (finishes.some((f) => cfg[f.key] && (!cfg.detail || !f.maps))) {
    $("benchStatus").textContent =
      "Photographic material inactive. Check material controls.";
    return;
  }
  stopBenchmark("Replaced");
  benchView = k;
  paused = false;
  $("pause").textContent = "Pause simulation";
  keys.clear();
  jumpRequest = false;
  sim = air = vy = 0;
  npcForce = true;
  const p = benchPoses[k];
  player.position.set(...p.player);
  const dx = p.target[0] - p.player[0],
    dz = p.target[2] - p.player[2];
  yaw = Math.atan2(-dx, -dz);
  pitch = 0.23;
  player.rotation.y = Math.atan2(dx, dz);
  if (document.pointerLockElement) document.exitPointerLock();
  poseCamera();
  $("location").textContent =
    benchViews[k].label.toUpperCase() + " / fixed benchmark";
  $("benchPose").textContent =
    `Player X/Z: ${p.player[0]}, ${p.player[2]} m · camera X/Y/Z: ${p.camera.map((n) => n.toFixed(1)).join(", ")} m · fixed FOV 65°`;
  for (const key of Object.keys(benchViews))
    $("bench-" + key).classList.toggle("active", key === k);
  $("bench-run").disabled = false;
  showSummary(null);
  $("benchProgress").value = 0;
  $("benchStatus").textContent = "Warming up · 5 s";
  benchRun = {
    signature: configSignature(),
    start: performance.now(),
    last: null,
    frames: [],
    sum: 0,
    min: Infinity,
    max: 0,
    calls: 0,
    tris: 0,
    maxCalls: 0,
    maxTris: 0,
    shadowCalls: 0,
    shadowTris: 0,
    parameters: { ...cfg },
    side,
    pose: p,
    cpuUpdate: 0,
    cpuSubmit: 0,
    cpuSamples: 0,
    gpuSum: 0,
    gpuSamples: 0,
    viewport: {
      cssWidth: $("view").clientWidth,
      cssHeight: $("view").clientHeight,
      bufferWidth: renderer.domElement.width,
      bufferHeight: renderer.domElement.height,
      dpr: window.devicePixelRatio,
    },
  };
}
let benchUIAt = 0;
function captureBenchmark(now) {
  const r = benchRun;
  if (!r) return;
  if (
    document.hidden ||
    (now - benchUIAt >= 250 && r.signature !== configSignature())
  ) {
    stopBenchmark("Settings, visibility or viewport changed");
    return;
  }
  if (now - r.start < WARMUP_MS) {
    if (now - benchUIAt >= 250) {
      $("benchStatus").textContent =
        "Warming up · " +
        Math.ceil((WARMUP_MS - (now - r.start)) / 1000) +
        " s";
      benchUIAt = now;
    }
    return;
  }
  if (r.last === null) {
    r.last = now;
    return;
  }
  const interval = now - r.last;
  r.last = now;
  if (interval <= 0) return;
  r.frames.push(interval);
  r.sum += interval;
  r.min = Math.min(r.min, interval);
  if (interval > r.max) {
    r.max = interval;
    r.worstFrame = {
      elapsedMs: r.sum,
      updateMs: lastCpuUpdate,
      submitMs: lastCpuSubmit,
      outsideTickMs: interval - lastCpuUpdate - lastCpuSubmit,
    };
  }
  const { drawCalls, calls: glCalls, triangles } = renderer.info.render;
  const calls = drawCalls ?? glCalls;
  r.calls += calls;
  r.tris += triangles;
  r.shadowCalls += shadowCalls;
  r.shadowTris += shadowTris;
  r.maxCalls = Math.max(r.maxCalls, calls);
  r.maxTris = Math.max(r.maxTris, triangles);
  if (now - benchUIAt >= 500) {
    benchUIAt = now;
    $("benchProgress").value = Math.min(60, r.sum / 1000);
    $("benchStatus").textContent =
      `Capturing ${fmt(r.sum / 1000)} / 60 s · ${r.frames.length} frames`;
    showSummary(summarize(r));
  }
  if (r.sum >= SAMPLE_MS) {
    const summary = summarize(r, true);
    if (gpu)
      summary.mainCalls =
        summary.shadowCalls =
        summary.mainTris =
        summary.shadowTris =
          null;
    const record = {
      version: BENCH_VERSION,
      poseVersion: BENCH_POSE_VERSION,
      threeVersion: THREE.REVISION,
      timestamp: new Date().toISOString(),
      view: benchView,
      label: benchViews[benchView].label,
      side: r.side,
      parameters: r.parameters,
      effectiveFov: 65,
      pose: r.pose,
      viewport: r.viewport,
      summary,
      hardware,
      rendererPixelRatio: renderer.getPixelRatio(),
      userAgent: navigator.userAgent,
      warmupSeconds: 5,
    };
    benchResults.push(record);
    benchResults = benchResults.slice(-100);
    const persisted = saveResults();
    benchRun = null;
    showSummary(summary);
    $("benchProgress").value = 60;
    $("benchStatus").textContent =
      "Complete · " +
      fmt(summary.fps) +
      " FPS average · " +
      (persisted ? "saved locally" : "export to retain");
    resultsTable();
  }
}
for (const k of Object.keys(benchViews))
  $("bench-" + k).onclick = () => beginBenchmark(k);
$("bench-run").onclick = () => {
  if (benchView) beginBenchmark(benchView);
};
$("bench-free").onclick = exitBenchmark;
$("bench-export").onclick = () => {
  if (!benchResults.length) {
    $("benchStatus").textContent = "No completed results to export";
    return;
  }
  const url = URL.createObjectURL(
    new Blob([JSON.stringify({ schema: 1, results: benchResults }, null, 2)], {
      type: "application/json",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download =
    "exni-benchmarks-" +
    new Date().toISOString().replace(/[:.]/g, "-") +
    ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$("bench-clear").onclick = () => {
  if (
    !confirm(
      "Clear all completed benchmark results? Export them first if needed.",
    )
  )
    return;
  benchResults = [];
  saveResults();
  resultsTable();
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopBenchmark("Tab hidden");
});
window.addEventListener("blur", () => stopBenchmark("Window lost focus"));
resultsTable();

let npcForce = true,
  frameIndex = 0;
let gpuPending = [],
  lastGpuMs = null,
  lastCpuUpdate = 0,
  lastCpuSubmit = 0;
let gpuError = false;
function pollGpu() {
  if (!timerExt || gpuError) return;
  try {
    if (gl.getParameter(timerExt.GPU_DISJOINT_EXT)) {
      for (const item of gpuPending) gl.deleteQuery(item.q);
      gpuPending = [];
      lastGpuMs = null;
      return;
    }
    while (
      gpuPending.length &&
      gl.getQueryParameter(gpuPending[0].q, gl.QUERY_RESULT_AVAILABLE)
    ) {
      const item = gpuPending.shift(),
        ms = gl.getQueryParameter(item.q, gl.QUERY_RESULT) / 1e6;
      gl.deleteQuery(item.q);
      if (!Number.isFinite(ms)) continue;
      lastGpuMs = ms;
      if (item.run && item.run === benchRun) {
        item.run.gpuSum += ms;
        item.run.gpuSamples++;
      }
    }
  } catch {
    gpuError = true;
    lastGpuMs = null;
  }
}
function beginGpu() {
  if (
    !cfg.gpuTiming ||
    !timerExt ||
    gpuError ||
    gpuPending.length >= 6 ||
    frameIndex % 12 !== 0
  )
    return null;
  let q;
  try {
    q = gl.createQuery();
    if (!q) return null;
    gl.beginQuery(timerExt.TIME_ELAPSED_EXT, q);
    return { q, run: benchRun?.last != null ? benchRun : null };
  } catch {
    if (q) gl.deleteQuery(q);
    gpuError = true;
    return null;
  }
}
function endGpu(item) {
  if (!item) return;
  try {
    gl.endQuery(timerExt.TIME_ELAPSED_EXT);
    gpuPending.push(item);
  } catch {
    gl.deleteQuery(item.q);
    gpuError = true;
  }
}
let rolling = [],
  sessionFrames = 0,
  sessionMs = 0,
  rollingStart = performance.now(),
  rollingFrames = 0,
  rollingMs = 0;
function rollingReset() {
  rolling = [];
  sessionFrames = sessionMs = rollingFrames = rollingMs = 0;
  rollingStart = performance.now();
  for (const id of ["roll10", "roll30", "roll60", "sessionAvg"])
    $(id).textContent = "—";
}
$("metrics-reset").onclick = () => {
  if (!benchRun) rollingReset();
};
function rollingUpdate(now, raw) {
  if (raw <= 0 || document.hidden) return;
  sessionFrames++;
  sessionMs += raw;
  rollingFrames++;
  rollingMs += raw;
  if (now - rollingStart < 1000) return;
  rolling.push({ frames: rollingFrames, ms: rollingMs, t: now });
  rolling = rolling.filter((x) => now - x.t < 60000);
  rollingStart = now;
  rollingFrames = rollingMs = 0;
  for (const seconds of [10, 30, 60]) {
    const a = rolling.filter((x) => now - x.t < seconds * 1000),
      n = a.reduce((v, x) => v + x.frames, 0),
      ms = a.reduce((v, x) => v + x.ms, 0);
    $("roll" + seconds).textContent = ms ? fmt((n * 1000) / ms) : "—";
  }
  $("sessionAvg").textContent = sessionMs
    ? fmt((sessionFrames * 1000) / sessionMs)
    : "—";
}
let last = performance.now(),
  count = 0,
  sum = 0;
const forward = new THREE.Vector3(),
  right = new THREE.Vector3(),
  move = new THREE.Vector3();
reset();
apply();
function tick(now) {
  if (!gpu) requestAnimationFrame(tick);
  const tickStart = performance.now();
  frameIndex++;
  if (cfg.gpuTiming || gpuPending.length) pollGpu();
  const raw = now - last;
  last = now;
  const dt = Math.min(raw / 1000, 0.05);
  if (!paused) {
    sim += dt;
    forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    right.set(Math.cos(yaw), 0, -Math.sin(yaw));
    move.set(0, 0, 0);
    if (keys.has("KeyW")) move.add(forward);
    if (keys.has("KeyS")) move.sub(forward);
    if (keys.has("KeyD")) move.add(right);
    if (keys.has("KeyA")) move.sub(right);
    if (move.lengthSq() > 0) {
      move
        .normalize()
        .multiplyScalar(
          cfg.speed *
            (keys.has("ShiftLeft") || keys.has("ShiftRight") ? cfg.sprint : 1) *
            dt,
        );
      let x = player.position.x,
        z = player.position.z;
      if (walkable(x + move.x, z)) player.position.x += move.x;
      if (walkable(player.position.x, z + move.z)) player.position.z += move.z;
      player.rotation.y = Math.atan2(move.x, move.z);
    }
    if (jumpRequest && air <= 0) vy = cfg.jump;
    jumpRequest = false;
    vy -= 9.81 * dt;
    air = Math.max(0, air + vy * dt);
    if (air === 0) vy = 0;
    player.position.y = height(player.position.x, player.position.z) + air;
  }
  for (let i = 0; i < cfg.npc; i++) {
    const n = npcs[i],
      a = sim * cfg.npcSpeed * 0.045 + n.phase,
      along = Math.sin(a) * n.range;
    let x = n.axis ? n.offset : along,
      z = n.axis ? along : 2 + n.offset;
    if (
      cfg.animLOD &&
      !npcForce &&
      Math.hypot(x - camera.position.x, z - camera.position.z) >
        cfg.animDistance &&
      (frameIndex + i) % cfg.animStride !== 0
    )
      continue;
    let h = height(x, z);
    const ang = n.axis
      ? Math.cos(a) > 0
        ? 0
        : Math.PI
      : Math.cos(a) > 0
        ? Math.PI / 2
        : -Math.PI / 2;
    obj.position.set(x, h + 1.08, z);
    obj.rotation.set(0, ang, 0);
    obj.scale.set(1, 1, 1);
    obj.updateMatrix();
    npcBodies.setMatrixAt(i, obj.matrix);
    obj.position.y = h + 1.75;
    obj.scale.set(0.83, 1, 0.88);
    obj.updateMatrix();
    npcHeads.setMatrixAt(i, obj.matrix);
    if (cfg.limbs) {
      obj.position.y = h + 1.83;
      obj.scale.set(0.86, 0.6, 0.88);
      obj.updateMatrix();
      npcHair.setMatrixAt(i, obj.matrix);
      for (let k = 0; k < 4; k++) {
        const arm = k < 2,
          sg = k % 2 ? 1 : -1,
          off = sg * (arm ? 0.32 : 0.14),
          swing =
            Math.sin(sim * cfg.npcSpeed * 5 + n.phase) *
            0.42 *
            sg *
            (arm ? -1 : 1);
        obj.position.set(
          x + off * Math.cos(ang),
          h + (arm ? 1.04 : 0.38),
          z - off * Math.sin(ang),
        );
        obj.rotation.set(swing, ang, arm ? sg * 0.17 : 0, "YXZ");
        obj.scale.set(arm ? 1 : 1.3, arm ? 1 : 1.2, arm ? 1 : 1.3);
        obj.updateMatrix();
        npcLimbs.setMatrixAt(i * 4 + k, obj.matrix);
      }
    }
  }
  npcForce = false;
  for (const m of [npcBodies, npcHeads, npcLimbs, npcHair])
    m.instanceMatrix.needsUpdate = true;
  const moving =
    keys.has("KeyW") ||
    keys.has("KeyA") ||
    keys.has("KeyS") ||
    keys.has("KeyD");
  for (let k = 0; k < 4; k++)
    playerLimbs[k].rotation.x = moving
      ? Math.sin(sim * 9) * (k % 2 ? 1 : -1) * (k < 2 ? -0.48 : 0.55)
      : 0;
  const ang = ((cfg.hour - 6) / 13) * Math.PI;
  sun.target.position.set(player.position.x, 0, player.position.z);
  sun.position.set(
    player.position.x + Math.cos(ang) * 90,
    Math.max(8, Math.sin(ang) * 100),
    player.position.z + 40,
  );
  sun.intensity = cfg.sunlight * (0.55 + 0.45 * Math.sin(ang));
  hemi.intensity = cfg.ambient;
  skyUniforms.sunDir.value
    .copy(sun.position)
    .sub(sun.target.position)
    .normalize();
  waterMat.uniforms.t.value = sim;
  skyUniforms.clock.value = sim;
  if (benchView) {
    poseCamera();
  } else {
    let dist = cfg.camera;
    const dx = Math.sin(yaw) * Math.cos(pitch),
      dz = Math.cos(yaw) * Math.cos(pitch),
      dy = Math.sin(pitch);
    for (let d = 1.2; d < dist; d += 0.65) {
      const x = player.position.x + dx * d,
        z = player.position.z + dz * d,
        y = player.position.y + 1.8 + dy * d;
      if (
        colliders.some(
          (b) =>
            (!b.feature || cfg[b.feature]) &&
            Math.abs(x - b.x) < b.w &&
            Math.abs(z - b.z) < b.d &&
            y < height(b.x, b.z) + (b.h ?? 9),
        )
      ) {
        dist = Math.max(1.2, d - 0.5);
        break;
      }
    }
    camera.position.set(
      player.position.x + dx * dist,
      player.position.y + dy * dist + 1.8,
      player.position.z + dz * dist,
    );
    camera.position.y = Math.max(
      camera.position.y,
      height(camera.position.x, camera.position.z) + 0.65,
    );
    camera.lookAt(
      player.position.x,
      player.position.y + 1.55,
      player.position.z,
    );
  }
  sky.position.copy(camera.position);
  updateSpatial();
  const castNpc =
    !cfg.shadowCull ||
    Math.hypot(camera.position.x, camera.position.z) < cfg.shadowDistance + 50;
  for (const m of [npcBodies, npcHeads, npcLimbs, npcHair])
    m.castShadow = castNpc;
  const renderStart = performance.now();
  const q = beginGpu();
  renderer.render(scene, camera);
  endGpu(q);
  const done = performance.now();
  lastCpuUpdate = renderStart - tickStart;
  lastCpuSubmit = done - renderStart;
  if (benchRun?.last != null) {
    benchRun.cpuUpdate += lastCpuUpdate;
    benchRun.cpuSubmit += lastCpuSubmit;
    benchRun.cpuSamples++;
  }
  captureBenchmark(done);
  rollingUpdate(now, raw);
  count++;
  sum += raw;
  if (sum >= 500) {
    $("fps").textContent = ((count * 1000) / sum).toFixed(1);
    $("ms").textContent = (sum / count).toFixed(1) + " ms";
    $("calls").textContent = (
      renderer.info.render.drawCalls ?? renderer.info.render.calls
    ).toLocaleString();
    $("passes").textContent = gpu
      ? "Unavailable"
      : renderer.info.render.calls - shadowCalls + " / " + shadowCalls;
    $("tris").textContent = renderer.info.render.triangles.toLocaleString();
    $("cpuUpdate").textContent = fmt(lastCpuUpdate, 2) + " ms";
    $("cpuSubmit").textContent = fmt(lastCpuSubmit, 2) + " ms";
    $("gpuMs").textContent =
      cfg.gpuTiming && lastGpuMs !== null ? fmt(lastGpuMs, 2) + " ms" : "—";
    $("chunkCount").textContent = activeCells.toLocaleString();
    count = sum = 0;
  }
}
if (gpu) renderer.setAnimationLoop(tick);
else requestAnimationFrame(tick);
