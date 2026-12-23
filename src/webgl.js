import * as THREE from "three";
export function createRenderer() {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const gl = renderer.getContext();
  const debugRenderer = gl.getExtension("WEBGL_debug_renderer_info");
  const hardware = {
    renderer: debugRenderer
      ? gl.getParameter(debugRenderer.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER),
    vendor: debugRenderer
      ? gl.getParameter(debugRenderer.UNMASKED_VENDOR_WEBGL)
      : gl.getParameter(gl.VENDOR),
    unmasked: !!debugRenderer,
    webgl: renderer.capabilities.isWebGL2 ? 2 : 1,
  };
  const timerExt = renderer.capabilities.isWebGL2
    ? gl.getExtension("EXT_disjoint_timer_query_webgl2")
    : null;
  return { renderer, gl, hardware, timerExt };
}
