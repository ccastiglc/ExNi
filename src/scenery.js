import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { height, rand, splitIndices } from "./world.js";

// One vertex-colored mesh per species and detail level, including trunks.
export function plant(kind, near) {
  const random = rand(319 + kind);
  const parts = [];
  function paint(g, hex, variation = 0) {
    const p = g.attributes.position;
    const colors = new T.Float32BufferAttribute(
      new Float32Array(p.count * 3),
      3,
    );
    const c = new T.Color(hex);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      // Position-based noise keeps duplicated face vertices watertight.
      const n = Math.sin(x * 14 + z * 12 + y * 9);
      const scale = 1 + variation * n;
      p.setXYZ(i, x * scale, y * scale, z * scale);
      const light = 0.86 + y * 0.22 + variation * n;
      colors.setXYZ(i, c.r * light, c.g * light, c.b * light);
    }
    g.setAttribute("color", colors);
    g.deleteAttribute("uv");
    g.computeVertexNormals();
    parts.push(g);
    return g;
  }
  function branch(x, y, z, dx, dy, dz, radius) {
    const axis = new T.Vector3(dx, dy, dz);
    const g = paint(
      new T.CylinderGeometry(
        radius * 0.55,
        radius,
        axis.length(),
        near ? 6 : 4,
        1,
        true,
      ).toNonIndexed(),
      0x74523a,
    );
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        axis.normalize(),
      ),
    );
    g.translate(x + dx / 2, y + dy / 2, z + dz / 2);
  }
  function crown(x, y, z, w, h, color, detail = 0) {
    paint(new T.IcosahedronGeometry(1, detail), color, 0.15)
      .scale(w, h, w * 0.91)
      .rotateY(random() * 6.28)
      .translate(x, y, z);
    if (!near) return;
    // Radial sprays break up the silhouette without alpha blending or another draw.
    const sprays = [],
      shades = [],
      tint = new T.Color(color);
    const count = kind === 3 ? 74 : kind === 4 ? 9 : 22;
    for (let i = 0; i < count; i++) {
      const a = i * 2.4,
        u = Math.cos(a),
        v = Math.sin(a);
      const t = random() * 1.8 - 0.9,
        r = w * Math.sqrt(1 - t * t);
      const cx = x + u * r * 0.75,
        cz = z + v * r * 0.75,
        cy = y + t * h;
      const b = w * (0.05 + random() * 0.12);
      const lift = kind === 3 ? h * 0.15 : h * (random() * 0.54 - 0.12);
      const tip = r * (1.02 + random() * 0.29);
      const base = 0.55 + t * 0.15;
      for (const sign of [-1, 1]) {
        sprays.push(
          cx + v * b * sign,
          cy,
          cz - u * b * sign,
          x + u * tip,
          cy + lift,
          z + v * tip,
          cx - v * b * sign,
          cy + 0.09 * h,
          cz + u * b * sign,
        );
        for (const light of [base, 1.42 + t * 0.26, 0.85])
          shades.push(tint.r * light, tint.g * light, tint.b * light);
      }
    }
    const spray = new T.BufferGeometry();
    spray.setAttribute("position", new T.Float32BufferAttribute(sprays, 3));
    spray.setAttribute("color", new T.Float32BufferAttribute(shades, 3));
    spray.computeVertexNormals();
    parts.push(spray);
  }
  if (kind === 1 || kind === 2) {
    const pine = kind === 1;
    const top = pine ? 3.65 : 1.75,
      spread = pine ? 1.32 : 1.03;
    const leaf = pine ? 0x476331 : 0x808953;
    branch(0, -0.22, 0, 0.12, top * 0.94, 0, pine ? 0.145 : 0.23);
    crown(
      0,
      top,
      0,
      near ? 1.2 : spread + 0.9,
      pine ? 0.72 : 0.96,
      leaf,
      near ? 1 : 0,
    );
    if (near)
      for (let j = 0; j < 7; j++) {
        const a = j * 2.4;
        const x = spread * Math.cos(a),
          z = spread * Math.sin(a);
        const y = top - random() * 0.52;
        branch(0.06, top * 0.51, 0, x - 0.06, y - top * 0.51, z, 0.078);
        crown(
          x,
          y,
          z,
          0.75 + random() * 0.36,
          pine ? 0.57 : 0.82,
          j % 2 ? leaf : pine ? 0x587336 : 0x939c6b,
          0,
        );
      }
  } else if (kind === 3) {
    branch(0, -0.2, 0, 0, 1.7, 0, 0.14);
    crown(0, 2.65, 0, 0.67, near ? 2.24 : 2.65, 0x304f29, near ? 2 : 1);
    if (near) crown(0, 4.04, 0, 0.36, 1.37, 0x405f32, 1);
  } else if (kind === 4) {
    for (let j = 0; j < (near ? 6 : 1); j++) {
      const a = j * 2.4;
      crown(
        j ? Math.cos(a) * 0.43 : 0,
        0.29,
        j ? Math.sin(a) * 0.43 : 0,
        near ? 0.47 : 0.8,
        0.32 + random() * 0.35,
        j % 2 ? 0x74833e : 0x566633,
      );
    }
  } else {
    const vertices = [],
      colors = [];
    const root = new T.Color(0x535629),
      tip = new T.Color(0xd9c174);
    for (let j = 0; j < (near ? 28 : 8); j++) {
      const a = random() * Math.PI * 2,
        u = Math.cos(a),
        v = Math.sin(a);
      const r = random() * 0.78,
        x = r * u,
        z = r * v,
        h = 0.22 + random() * 0.48;
      const w = near ? 0.036 : 0.09;
      vertices.push(
        x - w * v,
        -0.08,
        z + w * u,
        x + w * v,
        -0.08,
        z - w * u,
        x + u * h * 0.52,
        h,
        z + v * h * 0.52,
      );
      colors.push(...root.toArray(), ...root.toArray(), ...tip.toArray());
    }
    // One double-sided stem and two crossed petals per bloom.
    if (near)
      for (let j = 0; j < 3; j++) {
        const x = random() - 0.5,
          z = random() - 0.5;
        const petal = new T.Color(j ? 0xffcb46 : 0xfff0ce);
        vertices.push(
          x - 0.012,
          0,
          z,
          x + 0.012,
          0,
          z,
          x,
          0.56,
          z,
          x - 0.06,
          0.58,
          z,
          x + 0.06,
          0.58,
          z,
          x,
          0.53,
          z,
          x,
          0.58,
          z - 0.06,
          x,
          0.58,
          z + 0.06,
          x,
          0.53,
          z,
        );
        colors.push(...root.toArray(), ...root.toArray(), ...tip.toArray());
        for (let i = 0; i < 6; i++) colors.push(petal.r, petal.g, petal.b);
      }
    const blades = new T.BufferGeometry();
    blades.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    blades.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    blades.computeVertexNormals();
    parts.push(blades);
  }
  return mergeGeometries(parts);
}

export function addCoast(batch, rock, material) {
  const random = rand(902);
  for (let i = 0; i < 80; i++) {
    const a = random() * Math.PI * 2;
    const radius =
      (221 + 10 * Math.sin(a * 3) + 7 * Math.cos(a * 5)) *
      (0.89 + random() * 0.058);
    const x = Math.cos(a) * radius,
      z = Math.sin(a) * radius;
    if (Math.abs(x) < 14 || Math.hypot(x - 145, z - 83) < 36) continue;
    for (let j = 0; j < 4; j++) {
      const px = x + random() * 6,
        pz = z + random() * 6;
      const s = (j ? 0.6 : 1.6) + random() * 1.5;
      batch(
        rock,
        material,
        px,
        height(px, pz) - 0.2,
        pz,
        s,
        s * 0.69,
        s * 0.78,
        a,
        random() * 0.7,
      );
    }
  }
}

export function createScenery(scene, trunks, grass) {
  const leaf = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.91,
  });
  const blades = leaf.clone();
  blades.side = T.DoubleSide;
  const geometry = new Map();
  const cells = [];
  let layout;
  function shape(kind, near) {
    const key = kind * 2 + Number(near);
    if (!geometry.has(key)) geometry.set(key, plant(kind, near));
    return geometry.get(key);
  }
  function configure(cfg) {
    const key = [
      cfg.grove,
      cfg.meadow,
      !!cfg.shrubs,
      cfg.chunkSize,
      cfg.chunks,
    ].join();
    if (layout !== key) {
      for (const { mesh } of cells) {
        scene.remove(mesh);
        mesh.dispose();
      }
      cells.length = 0;
      layout = key;
      const groups = [[], [], [], [], [], []];
      const m = new T.Matrix4();
      function place(source, count, kind) {
        for (let i = 0; i < count; i++) {
          source.getMatrixAt(i, m);
          const e = m.elements;
          const tree = source === trunks;
          const k = tree ? kind || 1 + (i % 3) : kind;
          const s = tree ? e[5] / 1.5 : e[5];
          const rotation = Math.atan2(e[8], e[10]);
          groups[k].push({
            i,
            x: e[12],
            y: tree ? e[13] - e[5] / 2 : e[13],
            z: e[14],
            s,
            rotation,
          });
          if (k === 5)
            for (let j = 1; j <= 3; j++) {
              const a = rotation + j * 2.4;
              const x = e[12] + Math.cos(a) * s * j,
                z = e[14] + Math.sin(a) * s * j;
              groups[k].push({
                i,
                x,
                y: height(x, z),
                z,
                s: s * 0.8,
                rotation: a,
              });
            }
        }
      }
      if (cfg.grove) place(trunks, trunks.instanceMatrix.count, cfg.grove - 1);
      if (cfg.shrubs) place(grass, 600, 4);
      if (cfg.meadow) place(grass, grass.instanceMatrix.count, 5);
      const obj = new T.Object3D(),
        color = new T.Color();
      for (const [kind, items] of groups.entries()) {
        const size = cfg.chunks ? cfg.chunkSize : 96;
        for (const ids of splitIndices(items, size, (p) => [p.x, p.z])) {
          const mesh = new T.InstancedMesh(
            shape(kind, true),
            kind === 5 ? blades : leaf,
            ids.length,
          );
          ids.forEach((id, j) => {
            const p = items[id];
            obj.position.set(p.x, p.y, p.z);
            obj.rotation.y = p.rotation;
            obj.scale.setScalar(p.s);
            obj.updateMatrix();
            mesh.setMatrixAt(j, obj.matrix);
            mesh.setColorAt(j, color.setScalar(0.76 + ((p.i * 37) % 53) / 100));
          });
          mesh.computeBoundingSphere();
          const bounds = mesh.boundingSphere.clone();
          mesh.geometry = shape(kind, false);
          mesh.computeBoundingSphere();
          mesh.boundingSphere.union(bounds);
          mesh.receiveShadow = true;
          scene.add(mesh);
          cells.push({ mesh, kind, indices: ids.map((id) => items[id].i) });
        }
      }
    }
    for (const { mesh, kind, indices } of cells) {
      const limit =
        kind === 5 ? cfg.grass : kind === 4 ? cfg.shrubs : cfg.trees;
      let n = 0;
      while (n < indices.length && indices[n] < limit) n++;
      mesh.count = n;
    }
  }
  function update(cfg, distance) {
    let active = 0;
    for (const { mesh, kind } of cells) {
      const d = distance(mesh);
      mesh.visible = mesh.count > 0 && (kind < 4 || d <= cfg.coverDistance);
      if (!mesh.visible) continue;
      mesh.geometry = shape(kind, !cfg.treeLOD || d <= cfg.lodDistance);
      mesh.castShadow =
        kind !== 5 && (!cfg.shadowCull || d <= cfg.shadowDistance);
      active++;
    }
    return active;
  }
  return { configure, update };
}
