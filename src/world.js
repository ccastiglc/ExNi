import * as THREE from "three";
function rand(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = THREE.MathUtils.clamp;
const smooth = (a, b, x) => {
  let t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
function height(x, z) {
  const theta = Math.atan2(z, x),
    r =
      Math.hypot(x, z) /
      (221 + 10 * Math.sin(theta * 3) + 7 * Math.cos(theta * 5));
  const hill = 26 * Math.exp(-((x + 85) ** 2 + (z + 75) ** 2) / 4400);
  const edge = smooth(0.62, 1.04, r);
  const detail =
    Math.sin(x * 0.044) * Math.cos(z * 0.037) * 1.5 +
    Math.sin(x * 0.13 + z * 0.06) * 0.38;
  return -4 + 22 * (1 - edge) + hill + detail * (1 - smooth(0.7, 1, r));
}
function splitIndices(items, size, locate) {
  const cells = new Map();
  for (let i = 0; i < items.length; i++) {
    const [x, z] = locate(items[i], i);
    const k = Math.floor(x / size) + "," + Math.floor(z / size);
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(i);
  }
  return [...cells.values()];
}
export { rand, clamp, smooth, height, splitIndices };
