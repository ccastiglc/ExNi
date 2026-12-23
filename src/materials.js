import * as THREE from "three";
import { rand, clamp } from "./world.js";
export function createMaterials(renderer) {
  // Deterministic textures generated locally: no asset network requests.
  const texRng = rand(5018),
    textured = [];
  function tex(kind, repeatX = 1, repeatY = 1) {
    const n = 512,
      can = document.createElement("canvas");
    can.width = can.height = n;
    const ctx = can.getContext("2d");
    const im = ctx.createImageData(n, n);
    const pal = {
      earth: [221, 214, 193],
      plaster: [215, 201, 177],
      stone: [173, 159, 137],
      tile: [155, 75, 45],
      wood: [112, 81, 49],
      road: [166, 154, 129],
      cloth: [210, 202, 178],
      leaf: [191, 201, 155],
    }[kind];
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        let a = (y * n + x) * 4;
        let v =
          16 * Math.sin(x * 0.037 + Math.sin(y * 0.05) * 2) +
          9 * Math.cos(y * 0.085 + x * 0.061) +
          18 * (texRng() - 0.5);
        if (kind === "wood")
          v += 19 * Math.sin(x * 0.21 + 3 * Math.sin(y * 0.012));
        if (kind === "cloth")
          v += 8 * Math.sin(x * 1.57) + 8 * Math.sin(y * 1.57);
        if (kind === "tile") {
          let row = Math.floor(y / 64),
            u = (x + (row % 2) * 32) % 64,
            vv = y % 64;
          v += u < 3 || vv < 4 ? -48 : 15 * Math.sin((Math.PI * u) / 64);
        }
        if (kind === "stone" || kind === "road") {
          let h = kind === "road" ? 32 : 64,
            w = kind === "road" ? 56 : 128;
          let row = Math.floor(y / h),
            u = (x + ((row % 2) * w) / 2) % w,
            vv = y % h;
          v += u < 3 || vv < 3 ? -45 : 6 * Math.sin(u * 0.1);
        }
        for (let j = 0; j < 3; j++) im.data[a + j] = clamp(pal[j] + v, 0, 255);
        im.data[a + 3] = 255;
      }
    ctx.putImageData(im, 0, 0);
    let t = new THREE.CanvasTexture(can);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
    t.anisotropy = Math.min(8, renderer.isWebGPURenderer
      ? renderer.getMaxAnisotropy() : renderer.capabilities.getMaxAnisotropy());
    let bump = new THREE.CanvasTexture(can);
    bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
    bump.repeat.copy(t.repeat);
    return { t, bump };
  }
  function surface(color, kind, rx = 1, ry = 1, b = 0.08) {
    const { t, bump } = tex(kind, rx, ry);
    const m = new THREE.MeshStandardMaterial({
      color,
      map: t,
      bumpMap: bump,
      bumpScale: b,
      roughness: 0.87,
    });
    textured.push({ m, t, bump, b });
    return m;
  }
  // Generate a second texture set lazily. Tileable multiscale noise and masonry/roof details.
  function richSurface(entry) {
    if (entry.rich) return entry.rich;
    const original = entry.t.image,
      n = 512,
      can = document.createElement("canvas"),
      normal = document.createElement("canvas");
    can.width = can.height = normal.width = normal.height = n;
    const ctx = can.getContext("2d"),
      bc = normal.getContext("2d");
    ctx.drawImage(original, 0, 0, n, n);
    const src = ctx.getImageData(0, 0, n, n),
      bump = bc.createImageData(n, n),
      r = rand(7781);
    const grids = [8, 32, 128].map((k) => ({
      k,
      a: Float32Array.from({ length: k * k }, () => r() * 2 - 1),
    }));
    function noise(x, y, grid) {
      const { k, a } = grid,
        u = (x * k) / n,
        v = (y * k) / n,
        ix = Math.floor(u),
        iy = Math.floor(v);
      let f = u - ix,
        g = v - iy;
      f = f * f * (3 - 2 * f);
      g = g * g * (3 - 2 * g);
      const x1 = (ix + 1) % k,
        y1 = (iy + 1) % k;
      return (
        (a[iy * k + ix] * (1 - f) + a[iy * k + x1] * f) * (1 - g) +
        (a[y1 * k + ix] * (1 - f) + a[y1 * k + x1] * f) * g
      );
    }
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const i = (y * n + x) * 4,
          coarse = noise(x, y, grids[0]),
          medium = noise(x, y, grids[1]),
          fine = noise(x, y, grids[2]),
          grain = r() * 2 - 1;
        const v = coarse * 17 + medium * 11 + fine * 8 + grain * 3;
        for (let k = 0; k < 3; k++)
          src.data[i + k] = clamp(src.data[i + k] + v, 0, 255);
        const l = clamp(
          (src.data[i] + src.data[i + 1] + src.data[i + 2]) / 3 +
            medium * 15 +
            fine * 16,
          0,
          255,
        );
        bump.data[i] = bump.data[i + 1] = bump.data[i + 2] = l;
        bump.data[i + 3] = 255;
      }
    ctx.putImageData(src, 0, 0);
    bc.putImageData(bump, 0, 0);
    const t = new THREE.CanvasTexture(can),
      b = new THREE.CanvasTexture(normal);
    for (const q of [t, b]) {
      q.wrapS = q.wrapT = THREE.RepeatWrapping;
      q.repeat.copy(entry.t.repeat);
      q.anisotropy = entry.t.anisotropy;
    }
    t.colorSpace = THREE.SRGBColorSpace;
    return (entry.rich = { t, b });
  }
  return { surface, textured, richSurface };
}
