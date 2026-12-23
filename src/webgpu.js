import * as T from "three/webgpu";
import { cameraPosition, positionGeometry, positionWorld, uniform, varying, wgslFn } from "three/tsl";

export async function initWebGPU() {
  const renderer = new T.WebGPURenderer({ antialias: true, powerPreference: "high-performance" });
  await renderer.init();
  // Use the original GLSL path whenever Three selects its own WebGL fallback.
  if (!renderer.backend.isWebGPUBackend) {
    renderer.dispose();
    return null;
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const info = renderer.backend.device.adapterInfo;
  return {
    renderer, createEnvironment,
    hardware: {
      renderer: info?.description || info?.architecture || "WebGPU adapter",
      vendor: info?.vendor || null,
      unmasked: !!info?.description,
    },
  };
}

const hash = wgslFn(`fn skyHash(p: vec2f) -> f32 {
  return fract(sin(dot(p,vec2f(127.1,311.7)))*43758.5453);
}`);
const noise = wgslFn(`fn skyNoise(p: vec2f) -> f32 {
  let i = floor(p);
  let u = fract(p);
  let f = u*u*(3.0-2.0*u);
  return mix(mix(skyHash(i),skyHash(i+vec2f(1,0)),f.x),
             mix(skyHash(i+vec2f(0,1)),skyHash(i+vec2f(1)),f.x),f.y);
}`, [hash]);
const skyColor = wgslFn(`fn skyColor(dir: vec3f, sun: vec3f, clouds: f32, coverage: f32, clock: f32) -> vec3f {
  let d = normalize(dir);
  var c = mix(vec3f(.69,.79,.82),vec3f(.095,.34,.66),pow(max(0.,d.y),.55));
  let a = max(0.,dot(d,sun));
  c += vec3f(1.,.64,.31)*pow(a,22.)*.25 + vec3f(1.,.93,.75)*pow(a,1400.)*3.;
  if (clouds > .5 && d.y > .02) {
    let p = d.xz/max(.16,d.y)*2. + vec2f(clock*.004,0.);
    let n = skyNoise(p)*.55 + skyNoise(p*2.03)*.27 + skyNoise(p*4.13)*.12 + skyNoise(p*8.21)*.06;
    let cloud = smoothstep(.86-coverage,1.13-coverage,n)*smoothstep(.02,.18,d.y);
    c = mix(c,mix(vec3f(.56,.64,.69),vec3f(1.,.96,.87),smoothstep(.4,.8,n)),cloud*.85);
  }
  return c;
}`, [noise]);

const radius = wgslFn(`fn coastRadius(q: vec2f) -> f32 {
  let angle = atan2(q.y,q.x);
  return length(q)/(221.+10.*sin(angle*3.)+7.*cos(angle*5.));
}`);
const waves = wgslFn(`fn waves(p: vec3f, t: f32, amp: f32, spd: f32) -> vec3f {
  let fade = smoothstep(.94,1.11,coastRadius(p.xz));
  let offset = amp*fade*(sin(p.x*.11+t*spd*1.5)+.45*cos(p.z*.21+t*spd));
  return p+vec3f(0.,offset,0.);
}`, [radius]);
const waterColor = wgslFn(`fn waterColor(w: vec3f, eye: vec3f, sun: vec3f, t: f32, amp: f32, spd: f32,
  foam: f32, gloss: f32, haze: f32, micro: f32, strength: f32) -> vec3f {
  let q = w.xz;
  let r = coastRadius(q);
  let hill = q+vec2f(85.,75.);
  let h = -4.+22.*(1.-smoothstep(.62,1.04,r))+26.*exp(-dot(hill,hill)/4400.)
    +(sin(q.x*.044)*cos(q.y*.037)*1.5+sin(q.x*.13+q.y*.06)*.38)*(1.-smoothstep(.7,1.,r));
  let d = max(0.,w.y-h);
  let shallow = 1.-smoothstep(0.,6.,d);
  var n = normalize(vec3f(-amp*.11*cos(q.x*.11+t*spd*1.5)-.05*cos(q.x*1.6+q.y*.6+t*2.),
    1.,amp*.095*sin(q.y*.21+t*spd)+.05*sin(q.y*1.4-q.x*.7+t*1.7)));
  if (micro > .5) {
    let atten = 1.-smoothstep(35.,170.,length(eye-w));
    let detail = vec2f(cos(dot(q,vec2f(2.2,1.7))+t*2.4)+.45*sin(dot(q,vec2f(4.2,-2.1))-t*1.8),
      sin(dot(q,vec2f(-1.4,2.9))+t*1.7)+.4*cos(dot(q,vec2f(3.4,3.1))+t*2.));
    n = normalize(n+vec3f(detail.x,0.,detail.y)*.075*strength*atten);
  }
  let v = normalize(eye-w);
  let f = .035+.965*pow(max(0.,1.-max(0.,dot(n,v))),5.);
  let reflected = mix(vec3f(.61,.75,.81),vec3f(.10,.35,.60),max(0.,reflect(-v,n).y));
  var c = mix(mix(vec3f(.012,.12,.20),vec3f(.065,.40,.37),shallow),reflected,f);
  c += vec3f(1.,.82,.53)*pow(max(0.,dot(n,normalize(v+sun))),96.)*gloss*1.5;
  let line = (1.-smoothstep(.15,1.6,d))*smoothstep(.05,.65,sin(q.x*.47+q.y*.53+t*1.6)+.55*cos(q.y*.8-q.x*.3-t));
  c = mix(c,vec3f(.87,.92,.86),clamp(line*foam,0.,.85));
  return mix(c,vec3f(.56,.69,.75),1.-exp(-haze*haze*dot(eye-w,eye-w)));
}`, [radius]);

function createEnvironment(scene, cfg) {
  const sunDir = uniform(new T.Vector3(0,1,0)), clock = uniform(0);
  const skyUniforms = {sunDir, clock, clouds: uniform(0), coverage: uniform(.35)};
  const skyMat = new T.MeshBasicNodeMaterial({
    side: T.BackSide, depthTest: false, depthWrite: false, fog: false,
  });
  skyMat.colorNode = skyColor(varying(positionGeometry),sunDir,skyUniforms.clouds,skyUniforms.coverage,clock);
  const sky = new T.Mesh(new T.SphereGeometry(100,32,16),skyMat);
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  const waterMat = new T.MeshBasicNodeMaterial({fog:false});
  const u = waterMat.uniforms = {
    t: clock, amp: uniform(cfg.wave), spd: uniform(cfg.waveSpeed),
    foam: uniform(cfg.foam), gloss: uniform(cfg.waterGloss), haze: uniform(cfg.fog),
    micro: uniform(0), microStrength: uniform(1),
  };
  waterMat.positionNode = waves(positionGeometry,clock,u.amp,u.spd);
  waterMat.colorNode = waterColor(positionWorld,cameraPosition,sunDir,clock,u.amp,u.spd,
    u.foam,u.gloss,u.haze,u.micro,u.microStrength);
  const plane = new T.PlaneGeometry(1500,1500,180,180).rotateX(-Math.PI/2);
  scene.add(sky,new T.Mesh(plane,waterMat));
  return {sky, skyUniforms, waterMat};
}
