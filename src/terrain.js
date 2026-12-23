import { LoadingManager, RepeatWrapping, SRGBColorSpace } from "three";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import js from "three/examples/jsm/libs/basis/basis_transcoder.js?url";
import wasm from "three/examples/jsm/libs/basis/basis_transcoder.wasm?url";
const files = import.meta.glob("../assets/*/*.ktx2", {
  eager: true,
  query: "?url",
  import: "default",
});

let loader;
function createLoader(renderer) {
  const manager = new LoadingManager();
  manager.setURLModifier((url) =>
    url === "basis/basis_transcoder.js"
      ? js
      : url === "basis/basis_transcoder.wasm"
        ? wasm
        : url,
  );
  return new KTX2Loader(manager)
    .setTranscoderPath("basis/")
    .setWorkerLimit(1)
    .detectSupport(renderer);
}

export async function loadMaps(renderer, folder) {
  loader ??= createLoader(renderer);
  const maps = [];
  try {
    for (const name of ["diff", "nor_gl", "rough"]) {
      const url = files[`../assets/${folder}/${name}.ktx2`];
      if (!url) throw new Error(`Missing ${folder}/${name}`);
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
    return { map, normalMap, roughnessMap };
  } catch (error) {
    for (const texture of maps) texture.dispose();
    throw error;
  }
}
