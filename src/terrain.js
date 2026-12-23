import {
  LoadingManager,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
} from "three";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import js from "three/examples/jsm/libs/basis/basis_transcoder.js?url";
import wasm from "three/examples/jsm/libs/basis/basis_transcoder.wasm?url";
import color from "../assets/terrain/diff.ktx2?url";
import normal from "../assets/terrain/nor_gl.ktx2?url";
import rough from "../assets/terrain/rough.ktx2?url";

export async function loadTerrain(renderer) {
  const manager = new LoadingManager();
  manager.setURLModifier((url) =>
    url === "basis/basis_transcoder.js"
      ? js
      : url === "basis/basis_transcoder.wasm"
        ? wasm
        : url,
  );
  const loader = new KTX2Loader(manager)
    .setTranscoderPath("basis/")
    .setWorkerLimit(1)
    .detectSupport(renderer);
  const maps = [];
  try {
    for (const url of [color, normal, rough]) {
      const texture = await loader.loadAsync(url);
      maps.push(texture);
      if (
        texture.image.width !== 1024 ||
        texture.image.height !== 1024 ||
        texture.mipmaps.length !== 11
      )
        throw new Error("Expected a 1K texture with a full mip chain");
      texture.wrapS = texture.wrapT = RepeatWrapping;
      texture.anisotropy = 4;
    }
    const [map, normalMap, roughnessMap] = maps;
    map.colorSpace = SRGBColorSpace;
    const material = new MeshStandardMaterial({
      map,
      normalMap,
      roughnessMap,
      vertexColors: true,
    });
    // Retain the island's grass, sand and rock tints over the darker scanned albedo.
    material.color.setScalar(2.8);
    return material;
  } catch (error) {
    for (const texture of maps) texture.dispose();
    throw error;
  } finally {
    loader.dispose();
  }
}
