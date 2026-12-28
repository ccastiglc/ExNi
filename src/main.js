const $ = (id) => document.getElementById(id);
const requested = new URLSearchParams(location.search).get('backend') === 'webgpu' ? 'webgpu' : 'webgl';
let renderer, actual, frame = 0, session, result, last = 0, lastUI = 0, rolling = [], adapterInfo = null, rendererInfo = null;
let activeCount = 400, scale = 1.5;
const cancel = (reason) => { if (!session) return; session = null; $('run').disabled = false; $('status').textContent = `Test canceled: ${reason}`; };
function resize() { if (!renderer) return; cancel('viewport changed'); const w = $('scene').clientWidth, h = $('scene').clientHeight; camera.aspect = w / Math.max(1,h); camera.updateProjectionMatrix(); renderer.setPixelRatio(scale); renderer.setSize(w,h); }
let camera;
try {
  const T = requested === 'webgpu' ? await import('three/webgpu') : await import('three');
  if (requested === 'webgpu') {
    const adapter = await navigator.gpu?.requestAdapter({powerPreference:'low-power'});
    if (adapter) { const i = adapter.info; adapterInfo = {vendor:i?.vendor || null, architecture:i?.architecture || null, device:i?.device || null, description:i?.description || null, timestampQuery:adapter.features.has('timestamp-query'), maxTextureSize:adapter.limits.maxTextureDimension2D}; }
    renderer = new T.WebGPURenderer({antialias:true,powerPreference:'low-power'});
    await renderer.init();
    actual = renderer.backend?.isWebGPUBackend ? 'WebGPU' : renderer.backend?.isWebGLBackend ? 'WebGL 2 fallback' : 'Unknown backend';
  } else {
    renderer = new T.WebGLRenderer({antialias:true,powerPreference:'low-power'});
    actual = 'WebGL 2';
    const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    rendererInfo = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  }
  $('scene').append(renderer.domElement);
  const scene = new T.Scene(); scene.background = new T.Color(0xa7c5d4);
  camera = new T.PerspectiveCamera(55,1,.1,300); camera.position.set(37,29,42); camera.lookAt(0,0,0);
  scene.add(new T.HemisphereLight(0xf0f6ff,0x827052,2));
  const sun = new T.DirectionalLight(0xffe5bf,3); sun.position.set(-20,30,15); scene.add(sun);
  const ground = new T.Mesh(new T.PlaneGeometry(80,80),new T.MeshStandardMaterial({color:0xbaa887,roughness:0.9})); ground.rotation.x=-Math.PI/2; scene.add(ground);
  const instances = new T.InstancedMesh(new T.BoxGeometry(.85,1,.85),new T.MeshStandardMaterial({color:0xffffff,roughness:.75}),1600);
  const obj = new T.Object3D(); const color = new T.Color(); const heights = [];
  for(let i=0;i<1600;i++){ heights[i]=1+((i*73)%101)/30; color.setHSL(.07+((i*17)%29)/300,.35,.45+((i*31)%17)/100); instances.setColorAt(i,color); }
  instances.frustumCulled=false; instances.count=activeCount; scene.add(instances);
  const ring = new T.Mesh(new T.TorusGeometry(3,.55,16,64),new T.MeshStandardMaterial({color:0x557c89,metalness:.3,roughness:.35})); ring.position.set(0,6,0); scene.add(ring);
  function setControls(count,s) {cancel('settings changed'); activeCount=count; scale=s; instances.count=count; $('count').value=count; $('scale').value=s; $('countVal').textContent=count; $('scaleVal').textContent=s.toFixed(1); rolling=[]; resize();}
  $('count').oninput=()=>setControls(Number($('count').value),scale); $('scale').oninput=()=>setControls(activeCount,Number($('scale').value)); $('reset').onclick=()=>setControls(400,1.5);
  $('run').onclick=()=>{result=null; $('export').disabled=true; $('run').disabled=true; session={start:performance.now(),first:null,last:null,intervals:[]}; $('status').textContent='Warming up (3 seconds)…';};
  $('export').onclick=()=>{ if(!result)return; const url=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'})); const a=document.createElement('a'); a.href=url; a.download=`exni-preflight-${requested}.json`; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000); };
  window.addEventListener('resize',resize); window.addEventListener('blur',()=>cancel('window lost focus')); document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel('tab hidden');});
  resize(); $('status').textContent=`Requested: ${requested} · Actual: ${actual}`; $('result').textContent=JSON.stringify({revision:T.REVISION,actual,rendererInfo,adapterInfo},null,2); $('run').disabled=false; $('reset').disabled=false;
  function animate(now){
    const dt=last?now-last:0; last=now; frame++;
    if(dt>0){rolling.push([now,dt]); while(rolling.length&&rolling[0][0]<now-3000)rolling.shift();}
    const t=now*.001;
    for(let i=0;i<activeCount;i++){const x=(i%40-19.5)*1.55,z=(Math.floor(i/40)-19.5)*1.55,h=heights[i]; obj.position.set(x,h*.5+.18*Math.sin(t+i*.17),z);obj.scale.set(1,h,1);obj.rotation.y=.13*Math.sin(t*.7+i);obj.updateMatrix();instances.setMatrixAt(i,obj.matrix);}
    instances.instanceMatrix.needsUpdate=true; ring.rotation.set(t*.4,t*.7,0); renderer.render(scene,camera);
    if(now-lastUI>500){ lastUI=now; const sum=rolling.reduce((a,b)=>a+b[1],0); $('live').textContent=sum?`${(1000*rolling.length/sum).toFixed(1)} FPS · last 3s`: '—'; }
    if(!session)return;
    if(now-session.start<3000)return;
    if(session.first===null){session.first=now;session.last=now;return;}
    session.intervals.push(now-session.last);session.last=now;
    const elapsed=now-session.first;
    $('status').textContent=`Measuring ${(elapsed/1000).toFixed(1)} / 10 s · ${actual}`;
    if(elapsed>=10000){const a=session.intervals,slow=[...a].sort((x,y)=>y-x).slice(0,Math.max(1,Math.ceil(a.length*.01)));result={test:'v04-renderer-preflight',revision:T.REVISION,requested,actual,rendererInfo,adapterInfo,userAgent:navigator.userAgent,instanceCount:activeCount,scale,viewport:{width:renderer.domElement.width,height:renderer.domElement.height},durationSeconds:elapsed/1000,frames:a.length,averageFps:1000*a.length/elapsed,averageIntervalMs:elapsed/a.length,onePercentLowFps:1000/(slow.reduce((s,v)=>s+v,0)/slow.length),worstIntervalMs:slow[0],gpuExecutionMs:null};session=null;$('result').textContent=JSON.stringify(result,null,2);$('status').textContent=`Complete · ${actual}`;$('run').disabled=false;$('export').disabled=false;}
  }
  renderer.setAnimationLoop(animate);
} catch (error) { $('status').textContent='Initialization failed'; $('result').textContent=String(error?.stack||error); console.error(error); }
