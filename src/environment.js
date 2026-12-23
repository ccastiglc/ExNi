import * as THREE from "three";
export function createEnvironment(scene, cfg) {
  // Analytic sky and water. Water reflects the procedural sky, not scene geometry.
  const skyUniforms = {
    sunDir: { value: new THREE.Vector3(0, 1, 0) },
    clouds: { value: 0 },
    coverage: { value: 0.35 },
    clock: { value: 0 },
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(100, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthTest: false,
      depthWrite: false,
      uniforms: skyUniforms,
      vertexShader: `varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 dir;uniform vec3 sunDir;uniform float clouds;uniform float coverage;uniform float clock;float hash2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash2(i),hash2(i+vec2(1.,0.)),f.x),mix(hash2(i+vec2(0.,1.)),hash2(i+vec2(1.,1.)),f.x),f.y);}void main(){vec3 d=normalize(dir);float h=max(0.,d.y);vec3 c=mix(vec3(.69,.79,.82),vec3(.095,.34,.66),pow(h,.55));float a=max(0.,dot(d,sunDir));c+=vec3(1.,.64,.31)*pow(a,22.)*.25+vec3(1.,.93,.75)*pow(a,1400.)*3.;if(clouds>.5&&d.y>.02){vec2 p=d.xz/max(.16,d.y)*2.+vec2(clock*.004,0.);float n=noise2(p)*.55+noise2(p*2.03)*.27+noise2(p*4.13)*.12+noise2(p*8.21)*.06;float cloud=smoothstep(1.-coverage-.14,1.-coverage+.13,n)*smoothstep(.02,.18,d.y);c=mix(c,mix(vec3(.56,.64,.69),vec3(1.,.96,.87),smoothstep(.4,.8,n)),cloud*.85);}gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  scene.add(sky);
  const waterGeo = new THREE.PlaneGeometry(1500, 1500, 180, 180);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.ShaderMaterial({
    uniforms: {
      t: { value: 0 },
      amp: { value: cfg.wave },
      spd: { value: cfg.waveSpeed },
      sunDir: skyUniforms.sunDir,
      foam: { value: cfg.foam },
      gloss: { value: cfg.waterGloss },
      haze: { value: cfg.fog },
      micro: { value: 0 },
      microStrength: { value: 1 },
    },
    vertexShader: `uniform float t;uniform float amp;uniform float spd;varying vec3 w;void main(){vec3 p=position;float a=atan(p.z,p.x);float r=length(p.xz)/(221.+10.*sin(a*3.)+7.*cos(a*5.));float fade=smoothstep(.94,1.11,r);p.y+=amp*fade*(sin(p.x*.11+t*spd*1.5)+.45*cos(p.z*.21+t*spd));w=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec3 w;uniform float t;uniform float spd;uniform float amp;uniform float foam;uniform float gloss;uniform float haze;uniform float micro;uniform float microStrength;uniform vec3 sunDir;void main(){vec2 q=w.xz;float a=atan(q.y,q.x);float r=length(q)/(221.+10.*sin(a*3.)+7.*cos(a*5.));float h=-4.+22.*(1.-smoothstep(.62,1.04,r))+26.*exp(-dot(q+vec2(85.,75.),q+vec2(85.,75.))/4400.)+(sin(q.x*.044)*cos(q.y*.037)*1.5+sin(q.x*.13+q.y*.06)*.38)*(1.-smoothstep(.7,1.,r));float d=max(0.,w.y-h);float shallow=1.-smoothstep(0.,6.,d);vec3 n=normalize(vec3(-amp*.11*cos(q.x*.11+t*spd*1.5)-.05*cos(q.x*1.6+q.y*.6+t*2.),1.,amp*.095*sin(q.y*.21+t*spd)+.05*sin(q.y*1.4-q.x*.7+t*1.7)));if(micro>.5){float atten=1.-smoothstep(35.,170.,length(cameraPosition-w));vec2 detail=vec2(cos(dot(q,vec2(2.2,1.7))+t*2.4)+.45*sin(dot(q,vec2(4.2,-2.1))-t*1.8),sin(dot(q,vec2(-1.4,2.9))+t*1.7)+.4*cos(dot(q,vec2(3.4,3.1))+t*2.));n=normalize(n+vec3(detail.x,0.,detail.y)*.075*microStrength*atten);}vec3 v=normalize(cameraPosition-w);float f=.035+.965*pow(1.-max(0.,dot(n,v)),5.);vec3 refl=reflect(-v,n);vec3 reflected=mix(vec3(.61,.75,.81),vec3(.10,.35,.60),max(0.,refl.y));vec3 c=mix(vec3(.012,.12,.20),vec3(.065,.40,.37),shallow);c=mix(c,reflected,f);float spec=pow(max(0.,dot(n,normalize(v+sunDir))),96.);c+=vec3(1.,.82,.53)*spec*gloss*1.5;float line=(1.-smoothstep(.15,1.6,d))*smoothstep(.05,.65,sin(q.x*.47+q.y*.53+t*1.6)+.55*cos(q.y*.8-q.x*.3-t));c=mix(c,vec3(.87,.92,.86),clamp(line*foam,0.,.85));float fog=1.-exp(-haze*haze*dot(cameraPosition-w,cameraPosition-w));c=mix(c,vec3(.56,.69,.75),fog);gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  });
  scene.add(new THREE.Mesh(waterGeo, waterMat));
  return { sky, skyUniforms, waterMat };
}
