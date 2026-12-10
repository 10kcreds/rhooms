/* kit/voyage.js — the galaxy view of the room (from fps-lab.html, 9 Nov 2026)
   No ships: the rhoom is all there is. Around it, the galaxy as far as you have heard it (kit/world3.js):
   every charted place a point of light, the scan's boom and its five answers, pings from the dark.
   Set off and the view swoops into the rhoom and you watch from its window (the Sojourner lens);
   the destination's point grows into its world (kit/worlds.js) as the distance closes.
   The journey itself (where you are, the trip, the scan's results) lives in the room's Journey (window.RH_J);
   this only draws it and drives the camera.
   The room hands in its renderer, scene, camera and a few hooks (X). Everything out there is additive light,
   drawn in a layer of its own with its own glow and laid over the room; the planets in another. */
/* VIEW LAB copy (kit/voyage-view.js, made by backups/mkviewkit.py): the cockpit. Edit the generator, not this file. */
window.RhoomsVoyage=function(THREE,X){
'use strict';
const V3=THREE.Vector3, TAU=Math.PI*2, Y=new V3(0,1,0);
const QS=new URLSearchParams(location.search);
const $=id=>document.getElementById(id);
const renderer=X.renderer, camera=X.camera, glc=X.glc, roomScene=X.scene;
const RJ=window.RH_J, WN=window.RhoomsWorldNames;
const K=window.RhoomsShips(THREE);
const {clamp,ss,lerp,radial,GLOW,SOFT,U,NEON,AMBER}=K;
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);

/* the voyage layer and the planets' layer, each with its own glow (as the labs draw them) */
const scene=new THREE.Scene(), pScene=new THREE.Scene();
const BLOOM={base:0.35,flare:1.3};
const FXC=(()=>{ const F=window.RH_FX; if(!F) return null;
  try{
    const mk=(sc,haze)=>{ const c=new F.EffectComposer(renderer); c.renderToScreen=false; c.addPass(new F.RenderPass(sc,camera));
      const b=new F.UnrealBloomPass(new THREE.Vector2(256,256),BLOOM.base,0.6,0.95); c.addPass(b);
      c.addPass(new F.UnrealBloomPass(new THREE.Vector2(256,256),haze,0.85,0.0)); c.addPass(new F.ShaderPass(F.CopyShader)); return{c,b}; };
    return{ship:mk(scene,0.16),planet:mk(pScene,0.1),w:0,h:0};
  }catch(e){ return null; } })();
const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms:{map:{value:null},uK:{value:1}},
  vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,1.0,1.0); }',
  fragmentShader:'uniform sampler2D map; uniform float uK; varying vec2 vUv; void main(){ gl_FragColor=vec4(texture2D(map,vUv).rgb*uK,1.0); }',
  transparent:true,blending:THREE.AdditiveBlending,depthTest:false,depthWrite:false}));
quad.frustumCulled=false; const quadS=new THREE.Scene(); quadS.add(quad); const quadC=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
let flareK=0, pFlareK=0;
/* the sky rides with the camera, so the view can pull a long way out */
const skyG=new THREE.Group(); roomScene.add(skyG);
const cloudBase=(X.clouds||[]).map(c=>c.position.clone());

/* ?snap makes fades and camera moves instant (headless screenshots barely run frames) */
const SNAP=QS.has('snap');
const rate=(dt,k)=>SNAP?1:Math.min(1,dt*k);
let busyUntil=0; const busy=(s=4)=>{ busyUntil=Math.max(busyUntil,performance.now()/1000+s); };
/* ---------- the cockpit (view lab, 28 Nov 2026) ----------
   At rest you sit in the rhoom, looking out over its floor through the open wall ahead. The rhoom is turned and slid
   so the eye always sits at the origin, where everything far is drawn from: turning, nothing out there shifts, only
   the room moves round you. Picking a place turns the whole rhoom to face it (once the map is closed); setting off
   leans you into the window. Planets are sized by the angle they fill, from the distance still to go. */
const CK={on:!QS.has('orbit'), seat:+(QS.get('seat')||1.0), eyeY:+(QS.get('eye')||1.55), pitch:+(QS.get('pitch')||0), fovRest:+(QS.get('fov')||(QS.get('plan')==='0'?58:40)), fovWin:46, plan:QS.get('plan')!=='0',
  size:+(QS.get('size')||0.75), giant:+(QS.get('giant')||2.4), win:+(QS.get('win')||0.075), winT:0.03, par:0.1, w:1.1, shape:+(QS.get('frame')||0)};
window.RH_CK=CK; let Plan=null; const planOn=()=>!!(Plan&&CK.on&&CK.plan);
let ckHueT=0, ckY=Math.PI*0.25, ckP=0, ckV=0, ckWheel=0, ckWas=false; const ckPar={x:0,y:0,tx:0,ty:0};
addEventListener('pointermove',e=>{ if(e.pointerType==='touch') return; ckPar.tx=e.clientX/innerWidth*2-1; ckPar.ty=e.clientY/innerHeight*2-1; },{passive:true});
document.documentElement.addEventListener('pointerleave',()=>{ ckPar.tx=0; ckPar.ty=0; });
let fpK=0, lastTouch=-99, tunnelFar=600, unitScale=1, roomOut=1, turnTo=null, down0=null;
const clock=s=>{ s=Math.max(0,Math.ceil(s)); const h=Math.floor(s/3600), m=Math.floor(s%3600/60), x=s%60;
  return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(x).padStart(2,'0'); };
const lenTxt=m=>m<60?m+' MIN':Math.floor(m/60)+' H'+(m%60?' '+m%60+' MIN':'');
const WorldKit=window.RhoomsWorlds(THREE);
/* a place's name, kind and colours, from its seed (the same look the journey gives it) */
const NAMER={gen:seed=>WN.look(seed)};
/* rare places are titans: twenty times a planet, and you stop close under one, so it fills the sky */
const GIANT=20, giant=sig=>!!(sig&&sig.rare);
const roomFlash=c=>{ try{ X.flash&&X.flash('#'+c.getHexString()); }catch(e){} };

/* ---------- the journey, as this view reads it (the room's Journey owns it) ---------- */
const J={
  get mode(){ const m=RJ.mode; return m==='focus'?'trip':m; },
  get sig(){ return RJ.sig||[]; }, get chosen(){ return RJ.chosen; },
  get dest(){ return RJ.dest; }, get from(){ return RJ.from; }, get total(){ return RJ.total||0; },
  /* how far along, in focus seconds: read off the clock, so the planet grows smoothly */
  get t(){ const S=RJ.nav; if(!S||S.mode!=='focus'||!S.total) return 0;
    const left=S.run?Math.max(0,(S.end-Date.now())/1000):S.left; return (RJ.total||0)*clamp(1-left/S.total,0,1); },
  mystery:false, S:1, spd:1, night:false, link:'beams'
};
const NAV={get s(){ return RJ.nav; }, save(){ RJ.save(); }, seen(){ return new Set((RJ.nav&&RJ.nav.visited)||[]); }};
const herePos=()=>RJ.here();
const choose=i=>{ if(RJ.guest) return; RJ.choose(i); busy(); Snd.tick(RJ.chosen>=0); };
const scanBusy=on=>['pomScan','mapScan'].forEach(id=>{ const b=$(id); if(b) b.classList.toggle('busy',on); });

/* the lens is a full-screen pass of its own: the room's frame is finished first, so it is copied and drawn back through it */
function lensPass(def){ const mat=new THREE.ShaderMaterial({uniforms:def.uniforms,vertexShader:def.vertexShader,fragmentShader:def.fragmentShader,depthTest:false,depthWrite:false});
  return{mat,uniforms:def.uniforms,enabled:false}; }
/* ---- pulse (fps-lab) ---- */
/* ---------- the pulse ----------
   One slow breath, like a pulsar: the unit's lines swell, light fills it from
   within, then blooms out into the dark and lights the sky round it; it draws
   back in, and as it collapses onto the lines it sends a ping to the ship. */
const HALO_T=radial([[0,'rgba(255,255,255,1)'],[0.1,'rgba(255,255,255,0.7)'],[0.26,'rgba(255,255,255,0.3)'],[0.5,'rgba(255,255,255,0.09)'],[0.75,'rgba(255,255,255,0.02)'],[1,'rgba(255,255,255,0)']],256);
const bell=(t,c,w)=>Math.exp(-((t-c)/w)*((t-c)/w));
const P_T=0.95, P_C=0.62;                 /* the whole breath, and the moment it collapses */
const glowPool=[];
function glowSpr(){ const s=glowPool.pop()||(()=>{ const q=new THREE.Sprite(new THREE.SpriteMaterial({map:HALO_T,transparent:true,
    blending:THREE.AdditiveBlending,depthWrite:false,depthTest:false,toneMapped:false})); q.renderOrder=5; scene.add(q); return q; })();
  s.visible=false; return s; }
const freeSpr=s=>{ if(s){ s.visible=false; glowPool.push(s); } };
let pulsing=0;
function ping(u,n,send,big){
  if(u.pulse) return;
  const c=NEON[Math.floor(Math.random()*NEON.length)].clone();
  u.m.uniforms.uC.value.copy(c);
  u.pulse={t:0,c,send:!!send,big:big||1,n};
  if(!u.halo){ u.halo=glowSpr(); u.core=glowSpr(); }
}
/* the light the pulses throw onto the screen itself */
const lights=[];
function breathe(u,dt){
  const q=u.pulse; if(!q) return 0;
  q.t+=dt; const t=q.t, B=q.big;
  const lines=0.8*ss(0,0.22,t)*(1-ss(0.36,0.56,t))+1.3*bell(t,P_C,0.045)+0.45*ss(P_C,P_C+0.02,t)*(1-ss(P_C,P_T,t));
  const core=bell(t,0.22,0.12);
  const p=clamp((t-0.12)/(P_C-0.12),0,1), sw=Math.max(0,p<0.65?Math.sin(Math.PI/2*p/0.65):Math.cos(Math.PI/2*Math.min(1,(p-0.65)/0.35)));
  const US=u.us||unitScale, Ih=Math.pow(sw,1.3), Rh=US*B*(0.6+5*Math.pow(sw,0.75));
  u.halo.visible=u.core.visible=!u.hidden;
  u.halo.position.copy(u.pos); u.core.position.copy(u.pos);
  u.halo.scale.setScalar(Rh*2.2); u.halo.material.color.copy(q.c).multiplyScalar(0.3*Ih*Math.sqrt(B));
  const snap=bell(t,P_C,0.04);
  u.core.scale.setScalar(US*B*(1.4+2.6*core+1.2*snap));
  u.core.material.color.copy(q.c).multiplyScalar(0.85*core+1.1*snap).addScalar(0.35*snap);
  lights.push({p:u.pos,c:q.c,R:Rh,I:Ih*B,K:core*0.8+snap});
  if(!q.fired&&t>=P_C){ q.fired=true;
    Sparks.emit(u.pos,q.c,q.n,US*(3.5+u.k*2));
    if(q.send) Pulse.comet(u.pos,u.to||homeWorld(),q.c,u.arc,!!u.to);
    Motion.rip(u.pos,q.c,0.55*Math.min(1.6,q.big)); }
  if(t>=P_T){ u.pulse=null; u.halo.visible=u.core.visible=false; }
  return lines;
}

/* the ping to the ship: a comet arcs to your berth; when it lands the berth
   blooms and its colour rolls across the hull */
const Pulse=(()=>{
  const comets=[], lands=[], TR=34, A=new V3(), B=new V3(), pool=[];
  let wave=null;
  const bez=(q,k,out)=>{ const u=1-k; return out.set(0,0,0).addScaledVector(q.a,u*u).addScaledVector(q.m,2*u*k).addScaledVector(q.b,k*k); };
  return{
    active(){ return comets.length>0||lands.length>0||!!wave; },
    comet(from,to,c,arc,quiet){ arc=arc??1;
      let o=pool.pop();
      if(!o){ const g=new THREE.BufferGeometry(), pos=new Float32Array(TR*6), col=new Float32Array(TR*6);
        g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('color',new THREE.BufferAttribute(col,3));
        const l=new THREE.LineSegments(g,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}));
        l.frustumCulled=false; scene.add(l); o={l,g,pos,col}; }
      o.col.fill(0); o.l.visible=true; const {l,g,pos,col}=o;
      const d=from.distanceTo(to), side=new V3(Math.random()-0.5,0,Math.random()-0.5).multiplyScalar(d*0.5*arc);
      const mid=from.clone().add(to).multiplyScalar(0.5).add(new V3(0,d*0.3*arc,0)).add(side);
      comets.push({l,g,pos,col,a:from.clone(),m:mid,b:to,c:c.clone(),t:0,dur:0.55+Math.min(0.6,d*0.012),head:glowSpr(),quiet:!!quiet}); },
    update(dt){
      for(let i=comets.length-1;i>=0;i--){ const q=comets[i]; q.t+=dt/q.dur;
        if(q.t>=1){ if(!q.quiet){ lands.push({p:q.b.clone(),c:q.c,t:0,s:glowSpr()}); Sparks.emit(q.b,q.c,16,unitScale*3);
          wave={o:q.b.clone(),c:q.c.clone(),t:0}; }
          q.l.visible=false; pool.push({l:q.l,g:q.g,pos:q.pos,col:q.col}); freeSpr(q.head); comets.splice(i,1); continue; }
        const k=q.t<0.5?2*q.t*q.t:1-Math.pow(-2*q.t+2,2)/2;
        for(let j=0;j<TR;j++){ bez(q,Math.max(0,k-j*0.014),A); bez(q,Math.max(0,k-(j+1)*0.014),B);
          q.pos.set([A.x,A.y,A.z,B.x,B.y,B.z],j*6);
          const fo=Math.min(1,q.t*5), f=Math.pow(1-j/TR,1.8)*fo, f2=Math.pow(1-(j+1)/TR,1.8)*fo, w=j<3?f:0;
          q.col.set([q.c.r*f*2.2+w,q.c.g*f*2.2+w,q.c.b*f*2.2+w,q.c.r*f2*2.2,q.c.g*f2*2.2,q.c.b*f2*2.2],j*6); }
        q.g.attributes.position.needsUpdate=true; q.g.attributes.color.needsUpdate=true;
        bez(q,k,A); q.head.visible=true; q.head.position.copy(A); q.head.scale.setScalar(unitScale*1.6);
        q.head.material.color.copy(q.c).multiplyScalar(0.9*Math.min(1,q.t*5)).addScalar(0.2);
        if(!q.quiet) lights.push({p:q.head.position,c:q.c,R:unitScale*2.5,I:0.35,K:0.3}); }
      for(let i=lands.length-1;i>=0;i--){ const L=lands[i]; L.t+=dt; const k=L.t/1.4;
        if(k>=1){ freeSpr(L.s); lands.splice(i,1); continue; }
        const e=Math.sin(Math.PI*Math.min(1,k*1.6))*(1-k);
        L.s.visible=true; L.s.position.copy(L.p); L.s.scale.setScalar(unitScale*(2+9*Math.sqrt(k)));
        L.s.material.color.copy(L.c).multiplyScalar(1.1*e).addScalar(0.15*e);
        lights.push({p:L.p,c:L.c,R:unitScale*(3+8*Math.sqrt(k)),I:e,K:e*0.6}); }
      if(wave){ wave.t+=dt; const k=wave.t/2.8;
        if(k>=1){ U.uWA.value=0; U.uWT.value=-1; wave=null; }
        else{ U.uWT.value=wave.t; U.uWO.value.copy(wave.o); U.uWC.value.copy(wave.c); U.uWR.value=0.5+wave.t*Math.max(4,RSZ*0.8); U.uWA.value=0.95*Math.pow(1-k,1.3)*Math.min(1,wave.t*4); } }
    } };
})();

/* the screen's own light: each pulse paints a soft pool of its colour onto a
   blurred overlay, so the dark round the ship (and the room you sit in) takes it */
const lc=$('light'), lctx=lc.getContext('2d');
const PV=new V3(), PR=new V3();
const wash={k:0,t:9,c:new THREE.Color(),home:false};
function drawLights(){
  { const w=Math.max(1,Math.round(innerWidth/3)), h=Math.max(1,Math.round(innerHeight/3)); if(lc.width!==w||lc.height!==h){ lc.width=w; lc.height=h; } }
  lctx.globalCompositeOperation='source-over'; lctx.clearRect(0,0,lc.width,lc.height);
  lctx.globalCompositeOperation='lighter';
  const W=lc.width, H=lc.height, rt=new V3(1,0,0).applyQuaternion(camera.quaternion);
  lights.forEach(L=>{
    PV.copy(L.p).project(camera); if(PV.z>1) return;
    PR.copy(L.p).addScaledVector(rt,L.R).project(camera);
    const x=(PV.x*0.5+0.5)*W, y=(-PV.y*0.5+0.5)*H, rp=Math.max(6,Math.hypot((PR.x-PV.x)*0.5*W,(PR.y-PV.y)*0.5*H));
    if(!(isFinite(x)&&isFinite(y)&&isFinite(rp)&&isFinite(L.I)&&isFinite(L.K))) return;
    const r=Math.round(L.c.r*255), g=Math.round(L.c.g*255), b=Math.round(L.c.b*255), C=a=>'rgba('+r+','+g+','+b+','+Math.min(1,a).toFixed(3)+')';
    const big=lctx.createRadialGradient(x,y,0,x,y,rp*2.4);
    big.addColorStop(0,C(0.3*L.I)); big.addColorStop(0.35,C(0.12*L.I)); big.addColorStop(1,C(0));
    lctx.fillStyle=big; lctx.fillRect(x-rp*2.4,y-rp*2.4,rp*4.8,rp*4.8);
    if(L.K>0.01){ const sm=lctx.createRadialGradient(x,y,0,x,y,rp*0.6); sm.addColorStop(0,C(0.55*L.K)); sm.addColorStop(1,C(0));
      lctx.fillStyle=sm; lctx.fillRect(x-rp*0.6,y-rp*0.6,rp*1.2,rp*1.2); }
    lctx.fillStyle=C(0.03*L.I); lctx.fillRect(0,0,W,H);     /* and the whole sky takes a breath of it */
  });
  lights.length=0;
  if(wash.k>0&&wash.t<4.5){ const t=wash.t, a=wash.k*(t<0.35?t/0.35:Math.exp(-(t-0.35)/1.15));
    let x=slotCur.onScreen?slotCur.sx/innerWidth*W:W*0.7, y=slotCur.onScreen?slotCur.sy/innerHeight*H:H*0.35; const R=Math.hypot(W,H);
    if(wash.home){ PV.copy(RHOME).project(camera); if(CK.on||PV.z>1){ x=W*0.5; y=H*1.1; } else { x=(PV.x*0.5+0.5)*W; y=(-PV.y*0.5+0.5)*H; } }
    const r=Math.round(wash.c.r*255), g=Math.round(wash.c.g*255), b=Math.round(wash.c.b*255), C=q=>'rgba('+r+','+g+','+b+','+Math.min(1,q).toFixed(3)+')';
    const gr=lctx.createRadialGradient(x,y,0,x,y,R); gr.addColorStop(0,C(0.42*a)); gr.addColorStop(0.35,C(0.16*a)); gr.addColorStop(1,C(0.04*a));
    lctx.fillStyle=gr; lctx.fillRect(0,0,W,H); }
}

/* sparks: short streaks thrown off a ping, slowed by drag, gone in under a second */
const Sparks=(()=>{
  const N=1200, pos=new Float32Array(N*6), col=new Float32Array(N*6), P=[];
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('color',new THREE.BufferAttribute(col,3));
  const l=new THREE.LineSegments(g,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}));
  l.frustumCulled=false; scene.add(l);
  return{
    emit(at,c,n,sp){ for(let i=0;i<n;i++){ const d=new V3(Math.random()*2-1,Math.random()*2-1,Math.random()*2-1); if(d.lengthSq()<1e-4) continue;
        P.push({p:at.clone(),v:d.normalize().multiplyScalar(sp*(0.35+Math.random()*0.9)),life:0,max:0.3+Math.random()*0.5,c:c.clone()}); }
      if(P.length>N) P.splice(0,P.length-N); },
    update(dt){ let k=0;
      for(let i=P.length-1;i>=0;i--){ const s=P[i]; s.life+=dt; if(s.life>=s.max){ P.splice(i,1); continue; }
        s.v.multiplyScalar(Math.exp(-3.4*dt)); s.p.addScaledVector(s.v,dt);
        const f=1-s.life/s.max, b=f*f*1.6, w=f*f*0.35;
        pos[k*6]=s.p.x; pos[k*6+1]=s.p.y; pos[k*6+2]=s.p.z;
        pos[k*6+3]=s.p.x-s.v.x*0.07; pos[k*6+4]=s.p.y-s.v.y*0.07; pos[k*6+5]=s.p.z-s.v.z*0.07;
        col[k*6]=s.c.r*b+w; col[k*6+1]=s.c.g*b+w; col[k*6+2]=s.c.b*b+w; col[k*6+3]=col[k*6+4]=col[k*6+5]=0; k++; }
      g.setDrawRange(0,k*2); g.attributes.position.needsUpdate=true; g.attributes.color.needsUpdate=true; } };
})();

/* the rhoom's console light is home: pings land there, beams leave from there */
const RHOME=new V3(0,1.35,0), RSZ=4;
function homeWorld(){ return RHOME.clone(); }

/* ---- planets (fps-lab) ---- */
/* ---------- a planet on show: drawn into its own image, shown as a billboard.
   Far away the image is small, so it is soft; it sharpens as you close in. ---------- */
function Slot(){
  const kit=WorldKit(), pcam=new THREE.PerspectiveCamera(30,1,0.01,400);
  const rt=new THREE.WebGLRenderTarget(64,64,{type:THREE.HalfFloatType});
  /* the image holds colour already weighted by its own alpha, so it is added as it is */
  const ADD={blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor};
  const sp=new THREE.Sprite(new THREE.SpriteMaterial(Object.assign({map:rt.texture,transparent:true,depthWrite:false,depthTest:false,opacity:1},ADD)));
  /* and its shadow in the main scene: where the world is solid, the stars and dust behind it go dark */
  const oc=new THREE.Sprite(new THREE.SpriteMaterial({map:rt.texture,color:0x000000,transparent:true,depthWrite:false,opacity:0}));
  oc.visible=false; oc.renderOrder=5; roomScene.add(oc);
  const oc2=oc.clone(); scene.add(oc2);   /* and in the voyage layer, so the points behind it go dark too */
  const ofq=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,
    uniforms:{map:{value:rt.texture},uA:{value:0}},
    vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }',
    fragmentShader:'uniform sampler2D map; uniform float uA; varying vec2 vUv; void main(){ gl_FragColor=vec4(0.0,0.0,0.0,texture2D(map,vUv).a*uA); }'}));
  ofq.frustumCulled=false; ofq.visible=false; ofq.renderOrder=5; roomScene.add(ofq);
  const ofq2=ofq.clone(); scene.add(ofq2);
  sp.visible=false; sp.renderOrder=-2; pScene.add(sp);
  /* a planet bigger than the view is drawn straight at screen size instead (only the part you see),
     so a giant stays sharp; it blends exactly like the sprite */
  const fq=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({transparent:true,...ADD,depthWrite:false,depthTest:false,
    uniforms:{map:{value:rt.texture},uA:{value:0}},
    vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }',
    fragmentShader:'uniform sampler2D map; uniform float uA; varying vec2 vUv; void main(){ vec4 c=texture2D(map,vUv); gl_FragColor=vec4(c.rgb*uA,c.a*uA);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}));
  fq.frustumCulled=false; fq.visible=false; fq.renderOrder=-2; pScene.add(fq);
  return{kit,pcam,rt,sp,fq,oc,ofq,oc2,ofq2,scr:false,rw:64,rh:64,P:null,sig:null,a:0,goal:0,Dw:100,res:64,flash:0,dir:new V3(),pw:new V3(),alpha:0,leaving:false,sx:0,sy:0,rpx:0,onScreen:false};
}
function slotDrop(S){ if(!S.P) return; S.kit.scene.remove(S.P.root);
  S.P.root.traverse(c=>{ if(c.geometry) c.geometry.dispose(); if(c.material) c.material.dispose(); }); S.P=null; S.sig=null; S.sp.visible=false; S.fq.visible=false; S.oc.visible=false; S.ofq.visible=false; }
const hitch=()=>{ window.RH_HITCH=performance.now(); };
function slotShow(S,sig){
  hitch();
  if(S.sig===sig&&S.P){ S.goal=1; return; }
  slotDrop(S); S.sig=sig; const D=S.kit.gen(sig.seed); D.rare=sig.rare||0; S.P=S.kit.build(D,sig.seed); S.P.a=1; S.P.goal=1;
  viewDir(herePos(),sig,S.dir);
  S.a=SNAP?1:0; S.goal=1; S.leaving=false; S.flash=0; S.reveal=sig.unknown?0:1; S.posR=null; S.park=null;
}
let slotCur=Slot(), slotNext=Slot();
const planetR=sig=>Math.max(4,RSZ*1.3)*(giant(sig)?GIANT:1);
/* a break: well clear of a planet; a giant you stop close under, so it fills the sky */
const nearD0=sig=>planetR(sig)*(giant(sig)?2.5:7)+RSZ*2+6;
/* the cockpit: half the angle a world fills on arrival, from its share of the resting view's height */
const arrA=sig=>Math.min(1.2,(giant(sig)?CK.giant:CK.size)*(CK.plan?0.245:(1-2*CK.win)*CK.fovRest*Math.PI/360));   /* at the table: a share of ~14 degrees */
const nearD=sig=>CK.on?planetR(sig)/Math.sin(arrA(sig)):nearD0(sig);
const farK=m=>lerp(10,60,clamp(Math.log(m/10)/Math.log(18),0,1));
/* how far off a planet sits, in its own near distances, for the minutes still to go: 60 at three hours, 1 on arrival.
   The same distance left always looks the same size, however long the trip was */
const awayK=m=>Math.exp(Math.log(60)*clamp(Math.log(1+Math.max(0,m)/2)/Math.log(91),0,1));
const _v=new V3(), _w=new V3();
function slotRender(S,t,dt){
  if(!S.P){ S.sp.visible=false; S.fq.visible=false; S.oc.visible=false; S.ofq.visible=false; S.onScreen=false; return; }
  S.a+=(S.goal-S.a)*Math.min(1,dt*(S.goal?0.9:S.leaving?0.42:1.4));
  if(S.goal===0&&S.a<0.004){ slotDrop(S); return; }
  S.flash=Math.max(0,S.flash-dt*1.6);
  S.kit.T.value=t; S.kit.step(S.P,dt,t);
  const Rw=planetR(S.sig), Dn=nearD(S.sig);
  S.pw.copy(S.dir).multiplyScalar(S.Dw);
  _v.subVectors(S.pw,camera.position); const d=_v.length();
  /* far off, a planet sits exactly where its point of light is (so the point becomes the world, no jump);
     close in, where it really is. Its size always comes from how far it really is */
  if(S.posR!=null){ _v.copy(S.dir).multiplyScalar(S.posR).sub(camera.position); }
  const dv=_v.length(); _v.divideScalar(dv);
  if(d<=Rw*1.05){ S.sp.visible=false; S.fq.visible=false; S.oc.visible=false; S.ofq.visible=false; S.onScreen=false; return; }
  /* sunlight from the viewer's upper left, a little behind: the side you come at is the lit one */
  { const e=camera.matrixWorld.elements; S.kit.KEY.value.set(-0.70*e[0]+0.55*e[4]-0.85*_v.x,-0.70*e[1]+0.55*e[5]-0.85*_v.y,-0.70*e[2]+0.55*e[6]-0.85*_v.z).normalize();
    S.kit.RIM.value.set(0.65*e[0]-0.25*e[4]+0.70*_v.x,0.65*e[1]-0.25*e[5]+0.70*_v.y,0.65*e[2]-0.25*e[6]+0.70*_v.z).normalize(); }
  const alpha=Math.asin(Math.min(0.95,Rw/d)), half=Math.min(1.45,Math.atan(Math.tan(alpha)*3.1)); S.alpha=alpha;
  const far01=clamp(Math.log(S.Dw/Dn)/Math.log(60),0,1), sharp=1-0.84*far01;
  const tv=Math.tan(camera.fov*Math.PI/360);
  /* bigger than the view (with a little hysteresis): draw it at screen size */
  { const was=S.scr; S.scr=Math.tan(half)>tv*(S.scr?0.8:0.95); if(was!==S.scr) hitch(); }
  let fresh=false;
  if(S.scr){
    const q=Math.min(1,Math.sqrt(2.6e6*(window.RH_PLANET_K||1)/(glc.width*glc.height))), w=Math.round(glc.width*q), h=Math.round(glc.height*q);
    if(w!==S.rw||h!==S.rh){ S.rw=w; S.rh=h; S.rt.setSize(w,h); fresh=true; } S.res=0;
    S.pcam.fov=camera.fov; S.pcam.aspect=camera.aspect; S.pcam.updateProjectionMatrix();
    S.pcam.position.subVectors(camera.position,S.pw).divideScalar(Rw); S.pcam.quaternion.copy(camera.quaternion);
    S.kit.PX.value=h*0.5/tv;
    renderer.setRenderTarget(S.rt); renderer.setClearColor(0x000000,0); renderer.clear(); renderer.render(S.kit.scene,S.pcam); renderer.setRenderTarget(null);
  } else {
  /* the little camera sees the planet from exactly where we do, in the planet's own units */
  const d0=1/Math.sin(alpha);
  S.pcam.fov=2*half*180/Math.PI; S.pcam.aspect=1; S.pcam.updateProjectionMatrix();
  S.pcam.position.copy(_v).multiplyScalar(-d0); S.pcam.up.copy(camera.up); S.pcam.lookAt(0,0,0);
  /* resolution: as many pixels as it covers on screen, times how sharp it is at this distance */
  const fpx=Math.tan(half)/tv*glc.height;
  const want=Math.round(clamp(fpx*sharp,48,2048*Math.sqrt(window.RH_PLANET_K||1))/4)*4;
  if(S.rw!==S.rh||Math.abs(want-S.res)/S.res>0.12){ S.res=want; S.rw=S.rh=want; S.rt.setSize(want,want); fresh=true; }
  S.fr=(S.fr||0)+1; const every=far01>0.6?3:far01>0.3?2:1;
  S.kit.PX.value=S.res*0.5/Math.tan(half);
  if(fresh||S.fr%every===0||SNAP){ renderer.setRenderTarget(S.rt); renderer.setClearColor(0x000000,0); renderer.clear(); renderer.render(S.kit.scene,S.pcam); renderer.setRenderTarget(null); }
  }
  const Ds=Math.min(dv,360);   /* (its shadow sprite in the main scene sits here too) */   /* fixed, so the planets look the same however far the camera draws */
  S.sp.position.copy(camera.position).addScaledVector(_v,Ds); S.sp.scale.setScalar(2*Ds*Math.tan(half));
  S.Rs=Rw*Ds/d;   /* its radius where it is drawn */
  /* calmer than the planet lab, and dimmer with distance, so far ones read as far and not as suns */
  /* a solid world: full strength once it is there, a touch brighter as a beam lands */
  const op=S.a*(S.reveal??1), lit=op*(1+0.35*S.flash);
  S.sp.material.color.setScalar(lit); S.sp.visible=!S.scr; S.fq.material.uniforms.uA.value=lit; S.fq.visible=S.scr;
  S.oc.position.copy(S.sp.position); S.oc.scale.copy(S.sp.scale); S.oc.material.opacity=op; S.oc.visible=!S.scr&&op>0.003;
  S.ofq.material.uniforms.uA.value=op; S.ofq.visible=S.scr&&op>0.003;
  /* where it is on screen, for the line and the label */
  _w.copy(S.sp.position).project(camera);
  S.onScreen=_w.z<1; S.sx=(_w.x*0.5+0.5)*innerWidth; S.sy=(-_w.y*0.5+0.5)*innerHeight;
  S.rpx=Math.tan(alpha)/Math.tan(camera.fov*Math.PI/360)*innerHeight*0.5;
}


/* ---- beams (fps-lab) ---- */
/* ---------- the link during a break: beams of light, out to the planet's heart and back ----------
   Like the reference: the tube never moves; a wavefront runs along it (a soft head, a tail
   behind), and a noise texture streams along the tube all the time, so it reads as flow. */
const SNOISE=`vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;} vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
  vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);} vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
  float snoise(vec3 v){ const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
    vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx); vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g;
    vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy); vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
    i=mod289(i); vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
    float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx; vec4 j=p-49.0*floor(p*ns.z*ns.z);
    vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_); vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
    vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw); vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
    vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
    vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
    vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3))); p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
    vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
    return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3))); }`;
const Beams=(()=>{
  const g=new THREE.Group(); scene.add(g);
  const U={uTime:{value:0},uPh:{value:0},uP:{value:0},uA:{value:0},uOut:{value:AMBER.clone()},uBack:{value:new THREE.Color(0x2CEBC4)},uRad:{value:0.05}};
  const mat=new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:SNOISE+`uniform float uTime; uniform float uRad; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ vUv=uv; vec3 p=position;
        /* a slow living wobble along the tube */
        p+=normal*snoise(p*0.18+vec3(0.0,uTime*0.5,0.0))*uRad*1.4;
        vec4 mv=modelViewMatrix*vec4(p,1.0); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz);
        gl_Position=projectionMatrix*mv; }`,
    fragmentShader:SNOISE+`uniform float uTime,uPh,uP,uA; uniform vec3 uOut,uBack; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){
        float x=vUv.x;                                   /* 0 at the ship, 1 at the planet's heart */
        float edge=pow(1.0-abs(vUv.y-0.5)*2.0,2.0);
        float fr=pow(1.0-abs(dot(normalize(vN),normalize(vV))),2.0);
        float dir=uPh<2.5?1.0:-1.0;                      /* the texture flows the way the light goes */
        float flow=snoise(vec3(x*20.0-uTime*2.0*dir,vUv.y*10.0,uTime))*0.5+0.5;
        float axial=0.65+0.35*sin(x*34.0-uTime*8.0*dir);
        vec3 c=mix(uOut,uBack,0.5)*0.05*(0.35+fr)*smoothstep(0.0,0.08,x)*(0.4+0.6*smoothstep(1.0,0.75,x));
        if(uPh>0.5&&uPh<1.5){                              /* out: the room's amber travels to the planet */
          float f=uP*uP*(3.0-2.0*uP);
          float head=1.0-smoothstep(0.0,0.07,abs(x-f));
          float trail=step(x,f)*exp(-(f-x)*5.0);
          float launch=(1.0-smoothstep(0.0,0.12,x))*(1.0-smoothstep(0.0,0.3,uP));
          float merge=smoothstep(0.8,1.0,x)*smoothstep(0.65,1.0,uP);
          c+=uOut*(max(head*1.7,trail*0.6)+launch+merge*0.9)*flow*axial*2.4;
        } else if(uPh>1.5&&uPh<2.5){                       /* merge: the heart of it holds the light a moment */
          c+=mix(uOut,uBack,uP)*smoothstep(0.7,1.0,x)*sin(uP*3.14159)*flow*2.4;
        } else if(uPh>2.5&&uPh<3.5){                       /* back: the planet answers in its own colour, faster */
          float f=1.0-uP*uP*(3.0-2.0*uP);
          float head=1.0-smoothstep(0.0,0.08,abs(x-f));
          float trail=step(f,x)*exp(-(x-f)*4.0);
          float launch=smoothstep(0.85,1.0,x)*(1.0-smoothstep(0.0,0.3,uP));
          float home=(1.0-smoothstep(0.0,0.15,x))*smoothstep(0.65,1.0,uP);
          c+=uBack*(max(head*2.0,trail*0.7)+launch*0.8+home*1.1)*flow*axial*2.8;
        } else if(uPh>3.5){                                /* settle: a last breath along the whole length */
          c+=uBack*edge*(1.0-uP)*0.35*flow;
        }
        gl_FragColor=vec4(c*uA,1.0); }`});
  let tubes=[], ph=0, p=0, wait=2, built=null;
  const DUR=[0,3.0,0.5,1.3,1.6];                 /* out, merge, back (faster), settle */
  function build(from,to,Rw,size){
    tubes.forEach(m=>{ g.remove(m); m.geometry.dispose(); }); tubes=[];
    const ax=new V3().subVectors(to,from), L=ax.length(); ax.normalize();
    const s1=new V3().crossVectors(ax,Y).normalize(), s2=new V3().crossVectors(ax,s1).normalize();
    const rad=Math.max(0.035,size*0.009); U.uRad.value=rad;
    for(let i=0;i<5;i++){ const a=i/5*TAU+Math.random()*0.5, pts=[];
      for(let k=0;k<=8;k++){ const u=k/8, bulge=Math.sin(u*Math.PI)*(0.5+Math.random()*0.15)*Math.min(L*0.16,Rw*0.9);
        const w=(Math.random()-0.5)*0.25;
        pts.push(from.clone().lerp(to,u).addScaledVector(s1,Math.cos(a+w*u)*bulge).addScaledVector(s2,Math.sin(a+w*u)*bulge)); }
      const m=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),120,rad*(0.75+Math.random()*0.5),6,false),mat);
      m.frustumCulled=false; g.add(m); tubes.push(m); }
    built={from:from.clone(),to:to.clone()};
  }
  return{U,
    active(){ return U.uA.value>0.01&&(ph>0||wait<0.5); },
    reset(){ ph=0; p=0; wait=1.2; },
    force(a,b){ ph=a; p=b; wait=0; },
    update(dt,t,on,S,home){
      U.uTime.value=t;
      U.uA.value+=((on?1:0)-U.uA.value)*rate(dt,1.2);
      g.visible=U.uA.value>0.003;
      if(!on||!S||!S.P){ if(!on) ph=0; return 0; }
      if(!built||built.from.distanceTo(home)>0.05||built.to.distanceTo(S.pw)>0.05) build(home,S.pw,planetR(S.sig),RSZ);
      U.uBack.value.set(S.P.D.cols[1]);
      let flare=0;
      if(ph===0){ wait-=dt; if(wait<=0){ ph=1; p=0; } }
      else{ p+=SNAP?0:dt/DUR[ph];
        if(ph===2) { S.flash=Math.max(S.flash,Math.sin(Math.min(1,p)*Math.PI)); flare=S.flash*0.6; }
        if(ph===3&&p>0.75) { homeGlow.k=Math.max(homeGlow.k,(p-0.75)/0.25); homeGlow.col.set(S.P.D.cols[1]); }
        if(p>=1){ p=0; ph++; if(ph>4){ ph=0; wait=8+Math.random()*6; } } }
      U.uPh.value=ph; U.uP.value=Math.min(1,p);
      return flare;
    }};
})();
/* the cocoon lights in the planet's colour when the answer reaches it */
const homeGlow=(()=>{ const s=new THREE.Sprite(new THREE.SpriteMaterial({map:GLOW,color:0xffffff,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:0}));
  scene.add(s); return{s,k:0,col:new THREE.Color()}; })();


/* ---- sky (fps-lab) ---- */
/* ---------- the sky, after the user's "Celestial Transmutation" (fps-lab, 9 Nov) ----------
   A sphere round everything, riding with the camera: deep midnight, with soft blue and violet nebulae
   gathered along the galaxy's plane (the horizon) and drifting very slowly. Its own soft stars can stand in
   for the halo stars. SKY button / ?sky= : nebula (nebula + the halo stars), soft (nebula + its soft stars), old. */
const Sky=(()=>{
  const ACES='vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }';
  const U={uTime:{value:0},uK:{value:1.7}};
  const neb=new THREE.Mesh(new THREE.SphereGeometry(420,64,40),new THREE.ShaderMaterial({uniforms:U,side:THREE.BackSide,depthWrite:false,depthTest:false,
    vertexShader:'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader:SNOISE+ACES+`uniform float uTime,uK; varying vec3 vD;
      void main(){ vec3 d=normalize(vD);
        float broad=snoise(d*1.7+vec3(0.0,uTime*0.006,0.0));
        float fil=snoise(d*4.0-vec3(uTime*0.004,0.0,0.0));
        float cloud=smoothstep(0.12,0.88,broad*0.7+fil*0.3);
        float horizon=pow(max(1.0-abs(d.y),0.0),4.0);
        vec3 c=vec3(0.0015,0.002,0.009);
        c+=mix(vec3(0.016,0.040,0.115),vec3(0.050,0.020,0.10),(fil*0.5+0.5)*0.45)*cloud*horizon*0.7;   /* mostly blue, a little violet in the filaments */
        c=pow(aces(c*uK),vec3(1.0/2.2));
        c=mix(vec3(4.0,5.0,10.0)/255.0,c,0.5);   /* halfway back toward the old, darker sky */
        c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-0.5)/255.0;   /* dither: no banding in the dark */
        gl_FragColor=vec4(c,1.0); }`}));
  neb.renderOrder=-20; neb.frustumCulled=false; skyG.add(neb);
  /* its stars: soft round cores in a faint glow, cool to warm, each twinkling at its own pace */
  const N=5200, g=new THREE.BufferGeometry(), pos=new Float32Array(N*3), sz=new Float32Array(N), sd=new Float32Array(N);
  for(let i=0;i<N;i++){ const r=lerp(160,390,Math.pow(Math.random(),0.62)), y=Math.random()*2-1, th=Math.random()*TAU, rr=Math.sqrt(1-y*y);
    pos[i*3]=Math.cos(th)*rr*r; pos[i*3+1]=y*r; pos[i*3+2]=Math.sin(th)*rr*r; sz[i]=0.65+Math.pow(Math.random(),5)*4.4; sd[i]=Math.random(); }
  g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('aSize',new THREE.BufferAttribute(sz,1)); g.setAttribute('aSeed',new THREE.BufferAttribute(sd,1));
  const SU={uTime:U.uTime,uPR:{value:renderer.getPixelRatio()}};
  const soft=new THREE.Points(g,new THREE.ShaderMaterial({uniforms:SU,transparent:true,depthWrite:false,depthTest:false,
    blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,
    vertexShader:`uniform float uTime,uPR; attribute float aSize,aSeed; varying float vA; varying vec3 vC;
      void main(){ vec3 p=position;   /* still: they twinkle, they never drift */
        vec4 mv=modelViewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mv;
        gl_PointSize=max(1.5,aSize*uPR*(270.0/max(1.0,-mv.z)));
        float tw=0.55+0.45*sin(uTime*(0.8+aSeed*2.0)+aSeed*31.0);
        vA=(0.18+aSeed*0.58)*tw; vC=mix(vec3(0.48,0.65,1.0),vec3(1.0,0.82,0.64),aSeed*aSeed); }`,
    fragmentShader:`varying float vA; varying vec3 vC;
      void main(){ float d=length(gl_PointCoord-0.5); if(d>0.5) discard;
        float k=exp(-d*12.0)+exp(-d*4.5)*0.3;
        gl_FragColor=vec4(pow(vC*k*vA,vec3(1.0/2.2))*1.05,1.0); }`}));
  soft.renderOrder=-19; soft.frustumCulled=false; skyG.add(soft);
  /* soft (default): the nebula and its own soft stars; nebula: the nebula over the room's halo stars; old: the room's sky */
  const MODES=['soft','nebula','old'];
  let mode=(()=>{ const q=QS.get('sky'); return MODES.includes(q)?q:'soft'; })();
  function apply(){ neb.visible=mode!=='old'; soft.visible=mode==='soft';
    if(X.stars) X.stars.visible=mode!=='soft'; (X.clouds||[]).forEach(c=>{ c.visible=mode==='old'; }); }
  apply();
  return{U,get mode(){ return mode; },
    next(){ mode=MODES[(MODES.indexOf(mode)+1)%MODES.length]; apply(); return mode; },
    update(t){ U.uTime.value=t; }};
})();


/* ---- pings (fps-lab) ---- */
/* ---------- pings: lights out in the dark that answer your rhoom (fps-lab: no drones needed) ----------
   Now and then a point out in the void breathes like a unit's pulse, then sends its light home to the rhoom.
   In the room: round it, the light lands on the console and the room takes its colour.
   Travelling: out ahead in the window, and the light comes in past you; the window's edge catches it. */
const Pings=(()=>{
  const pool=[0,1,2].map(()=>({pos:new V3(),to:null,arc:1,m:{uniforms:{uC:{value:new THREE.Color()}}},k:0,hidden:false,pulse:null,halo:null,core:null}));
  const land=[], _f=new V3(), _r=new V3(), _u=new V3();
  /* the wait to the next one: never regular. Mostly a long while (a floor, plus a long random tail),
     and about one time in eight a second follows almost at once */
  const gap=()=>{ const m=J.mode==='trip'?1:J.mode==='break'?1.5:1.25;
    if(Math.random()<0.12) return 0.5+Math.random()*2.2;
    return m*Math.min(110,16+Math.random()*10-Math.log(1-Math.random()*0.999)*24); };
  let next=performance.now()/1000+6+Math.random()*10;
  function fire(){
    const u=pool.find(q=>!q.pulse); if(!u) return;
    if(fpK>0.5||CK.on){
      camera.getWorldDirection(_f); _r.crossVectors(_f,Y).normalize(); _u.crossVectors(_r,_f).normalize();
      const d=45+Math.random()*55, a=(Math.random()<0.5?-1:1)*(0.12+Math.random()*0.3), b=(Math.random()-0.45)*0.34;
      u.pos.copy(camera.position).addScaledVector(_f,d).addScaledVector(_r,Math.tan(a)*d).addScaledVector(_u,Math.tan(b)*d);
      u.to=camera.position.clone().addScaledVector(_f,2.2).addScaledVector(_u,-1.5).addScaledVector(_r,a>0?0.9:-0.9); u.arc=0.18; u.us=d/11;
    } else {
      const a=Math.random()*TAU, r=9+Math.random()*10; u.pos.set(Math.cos(a)*r,0.5+Math.random()*6,Math.sin(a)*r); u.to=null; u.arc=1; u.us=Math.max(1,camera.position.distanceTo(u.pos)/13);
    }
    ping(u,22,true,1.25+Math.random()*0.35); busy(4); Snd.glint();
    land.push({t:0,at:P_C+0.55+Math.min(0.6,u.pos.distanceTo(u.to||RHOME)*0.012),c:u.pulse.c});
  }
  return{fire,
    get n(){ let n=0; pool.forEach(q=>{ if(q.pulse) n++; }); return n; },
    update(dt,now){
      if(now>next){ if(Scan.on) next=now+1+Math.random()*3; else { fire(); next=now+gap(); } }
      pool.forEach(u=>{ if(u.pulse){ const k=breathe(u,dt); } });
      for(let i=land.length-1;i>=0;i--){ const L=land[i]; L.t+=dt; if(L.t>=L.at){ roomFlash(L.c); FP.flash(L.c); Snd.home(); land.splice(i,1); } } }};
})();


/* ---- left (fps-lab) ---- */
/* the world you left: where it really is from you now (behind you, more and more), as big as the distance
   allows; once it is a speck its point of light takes over again */
function placeLeft(S){
  const h=herePos(), d=D3(S.sig,h), g=awayK(W.minutes(d)*(J.S||1)), Dn=nearD(S.sig);
  if(giant(S.sig)){ const Rw=planetR(S.sig), a=lerp(Math.asin(Rw/Dn),Math.asin(Rw/(Dn*60)),Math.log(g)/Math.log(60)); S.Dw=Rw/Math.sin(a); }
  else S.Dw=Dn*g;
  const k=ss(1.2,5,g);
  if(d>1e-4){ viewDir(h,S.sig,_lt); S.dir.copy(S.park).lerp(_lt,k).normalize(); }
  S.posR=lerp(S.Dw,visR(d),ss(1.5,6,g));
  if(d>0.06&&S.rpx<1.4) S.goal=0;
}
const _lt=new V3();

/* ---- thumb (fps-lab) ---- */
/* a world's picture for its chip: built once, drawn once into a small image, then let go */
const thumb=(()=>{ const cache=new Map(), N=96; let kit=null, rt=null, cam=null, px=null, cv=null;
  const f=sig=>{ const key=sig.seed+':'+(sig.rare?1:0); if(cache.has(key)) return cache.get(key);
    if(!kit){ kit=WorldKit(); rt=new THREE.WebGLRenderTarget(N,N); cam=new THREE.PerspectiveCamera(30,1,0.01,100); px=new Uint8Array(N*N*4);
      cv=document.createElement('canvas'); cv.width=cv.height=N; }
    const D=kit.gen(sig.seed); D.rare=sig.rare?1:0; const P=kit.build(D,sig.seed); P.a=1; P.goal=1;
    const t=performance.now()/1000; kit.T.value=t; kit.step(P,0.016,t);
    const half=15*Math.PI/180; cam.position.set(0,0.35,1).normalize().multiplyScalar((P.ext||1.25)/Math.sin(half)); cam.lookAt(0,0,0);
    kit.PX.value=N*0.5/Math.tan(half);
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000,0); renderer.clear(); renderer.render(kit.scene,cam);
    renderer.readRenderTargetPixels(rt,0,0,N,N,px); renderer.setRenderTarget(null);
    kit.scene.remove(P.root); P.root.traverse(c=>{ if(c.geometry) c.geometry.dispose(); if(c.material) c.material.dispose(); });
    const ctx=cv.getContext('2d'), im=ctx.createImageData(N,N);
    for(let y=0;y<N;y++) for(let x=0;x<N;x++){ const i=((N-1-y)*N+x)*4, o=(y*N+x)*4;
      for(let c=0;c<3;c++) im.data[o+c]=Math.min(255,px[i+c]); im.data[o+3]=255; }
    ctx.putImageData(im,0,0); const url=cv.toDataURL(); cache.set(key,url); return url; };
  f.peek=sig=>cache.get(sig.seed+':'+(sig.rare?1:0)); return f;
})();

/* the place picked at the table, turning: built once per pick, drawn each frame into its own target */
const PlanGlobe=(()=>{ let kit=null, rt=null, cam=null, P=null, key='', spin=0; const N=512, _c=new THREE.Color();
  return {tex(sig,t,dt){ if(!sig||sig.unknown) return null;
    if(!kit){ kit=WorldKit(); rt=new THREE.WebGLRenderTarget(N,N); cam=new THREE.PerspectiveCamera(30,1,0.01,100); }
    const k=sig.seed+':'+(sig.rare?1:0);
    if(k!==key){ if(P){ kit.scene.remove(P.root); P.root.traverse(c=>{ if(c.geometry) c.geometry.dispose(); if(c.material) c.material.dispose(); }); }
      key=k; const D=kit.gen(sig.seed); D.rare=sig.rare?1:0; P=kit.build(D,sig.seed); P.a=1; P.goal=1; }
    kit.T.value=t; kit.step(P,Math.min(0.05,dt),t); spin+=Math.min(0.05,dt)*0.22; P.root.rotation.y=spin;
    const half=15*Math.PI/180; cam.position.set(0,0.22,1).normalize().multiplyScalar((P.ext||1.25)/Math.sin(half)); cam.lookAt(0,0,0);
    kit.PX.value=N*0.5/Math.tan(half);
    const rt0=renderer.getRenderTarget(), cc=renderer.getClearColor(_c).getHex(), ca=renderer.getClearAlpha(), ac=renderer.autoClear;
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000,0); renderer.autoClear=true; renderer.clear(); renderer.render(kit.scene,cam);
    renderer.setRenderTarget(rt0); renderer.setClearColor(cc,ca); renderer.autoClear=ac; return rt.texture; }}; })();

/* ---- signal (fps-lab) ---- */
/* ---------- the line home and the name, drawn flat over the scene ---------- */
const sgc=$('sigc'), sgx=sgc.getContext('2d'), lbl=[document.getElementById('lbA'),document.getElementById('lbB')];
let capR=null, capAt=0;
function drawSignal(t){
  const dpr=Math.min(2,devicePixelRatio||1);
  if(sgc.width!==Math.round(innerWidth*dpr)){ sgc.width=Math.round(innerWidth*dpr); sgc.height=Math.round(innerHeight*dpr); }
  sgx.setTransform(dpr,0,0,dpr,0,0); sgx.clearRect(0,0,innerWidth,innerHeight);
  _w.copy(homeWorld()).project(camera); const hx=(_w.x*0.5+0.5)*innerWidth, hy=(-_w.y*0.5+0.5)*innerHeight;
  [slotCur,slotNext].forEach((S,k)=>{ const el=lbl[k];
    if(!S.P||!S.onScreen||S.a*(S.reveal??1)<0.02){ el.style.opacity=0; return; }
    const near=S.rpx>innerHeight*0.16, A=S.a*(S.reveal??1);
    /* the line: from the planet's edge toward the room, fading out before it gets there */
    if(!near&&fpK<0.3&&!S.leaving){ let dx=hx-S.sx, dy=hy-S.sy; const L=Math.hypot(dx,dy); if(L>S.rpx+40){ dx/=L; dy/=L;
      const x0=S.sx+dx*(S.rpx+7), y0=S.sy+dy*(S.rpx+7), len=Math.min(L*0.62,L-S.rpx-30);
      const g=sgx.createLinearGradient(x0,y0,x0+dx*len,y0+dy*len), col=S.P.D.cols[1];
      g.addColorStop(0,col+'cc'); g.addColorStop(1,col+'00');
      sgx.strokeStyle=g; sgx.lineWidth=1; sgx.globalAlpha=0.75*A; sgx.setLineDash([2,5]); sgx.lineDashOffset=-t*14;
      sgx.beginPath(); sgx.moveTo(x0,y0); sgx.lineTo(x0+dx*len,y0+dy*len); sgx.stroke(); sgx.setLineDash([]);
      sgx.globalAlpha=0.5*A; sgx.strokeStyle=col; sgx.beginPath(); sgx.arc(S.sx,S.sy,S.rpx+4,0,TAU); sgx.stroke();
      if(S.P.D.rare){ sgx.strokeStyle='#FFD98A'; sgx.globalAlpha=(0.45+0.25*Math.sin(t*2))*A; sgx.setLineDash([1,6]); sgx.lineDashOffset=t*6;
        sgx.beginPath(); sgx.arc(S.sx,S.sy,S.rpx+10,0,TAU); sgx.stroke(); sgx.setLineDash([]); }
      sgx.globalAlpha=1; } }
    /* the name and the time: not for a place you have left, it just shrinks back to a point of light */
    if(S.leaving){ el.style.opacity=0; return; }
    let tm;
    if(S===slotCur&&J.mode==='trip') tm=clock(RJ.remain)+' TO GO';
    else if(S===slotCur&&J.mode==='break') tm='ARRIVED';
    else tm=lenTxt(S.sig.min)+(J.mode==='break'?' · NEXT':'');
    const D=S.P.D, info=S.info>performance.now()/1000;
    const html=(D.rare?'<i class="rt">TITAN</i>':'')+'<b style="color:'+D.cols[1]+'">'+esc(String(S.sig.name||'').toUpperCase())+'</b>'+
      '<span class="kd">'+esc(D.kind).toUpperCase()+'</span><span>'+tm+'</span>'+(D.rare&&window.RH_TITAN_LINE?window.RH_TITAN_LINE(S.sig):'')+(info?'<em>'+esc(D.line)+'</em>':'');
    /* only touch the page when the words change: once a second, not every frame */
    if(el._h!==html){ el._h=html; el.innerHTML=html; el._w=el.offsetWidth; el._hh=el.offsetHeight; }
    const off=near?S.rpx*Math.max(1.25,S.P.ext||1.25)+12:S.rpx+10;   /* near: clear of its rings, moons and fields too */
    /* always on the left (10 Nov: choosing the side by the middle of the screen made it flick across when the planet sat there),
       a little further out, and kept on the screen */
    const w=el._w||0, hh=el._hh||30;
    el.style.textAlign='right';
    const ox=(near?off:off*0.7)+10, oy=near?off*0.45:off*0.7;
    let lx=Math.max(12,S.sx-ox-w), ly=Math.min(innerHeight-hh-96,Math.max(70,S.sy-oy-14));   /* clear of the bar top left and the dock below */
    /* never under the caption top right: drop below the planet instead */
    if(capR&&lx+w>capR.left-10&&ly<capR.bottom+10) ly=Math.max(ly,S.sy+off*0.7+4);
    el.style.transform='translate('+Math.round(lx)+'px,'+Math.round(ly)+'px)';
    el.style.opacity=(A*(near?0.85:1)).toFixed(3);
  });
}


/* ---- motion (fps-lab) ---- */
/* ================================================================ the feel of travel: the live grid
   The room's own travel grid (rhooms-room.html, 7 Nov), unchanged: a tunnel of lines round the
   heading, a surge on setting off then a cruise, and the colour band that runs along it when a
   ping lands. Units are the room's ship units; the group is scaled to the view and its +x
   points at the planet.
   New: ripples, after v2 but softer. A ping sends one out across the tunnel wall from the side
   the pinging unit is on; setting off and arriving send a ring along it. The wall bends as they
   pass (lines bunch at the front, the wall swells a little) and the lines take their colour.
   They are written into the grid itself, so they ride it backwards like a wake. */
const Motion=(()=>{
  const G=new THREE.Group(); G.matrixAutoUpdate=false; scene.add(G);
  const RAD=120, NR=6;
  const GW={x0:{value:0},r:{value:-999},c:{value:new THREE.Color()},a:{value:0}};
  const GU={uOff:{value:0},uA:{value:0},uTime:{value:0},uRad:{value:RAD},uRipS:{value:55},uRipW:{value:13},uRipK:{value:new URLSearchParams(location.search).get('rip')==='0'?0:1},
    uBase:{value:1},uRipG:{value:0.85},uRipH:{value:1},
    uRip:{value:[...Array(NR)].map(()=>new THREE.Vector4(0,0,-99,0))},uRipC:{value:[...Array(NR)].map(()=>new THREE.Color(0))},
    uGX:GW.x0,uGR:GW.r,uGC:GW.c,uGA:GW.a,uFar:{value:600}};
  /* the room's cylinder, with rings along its length so the wall can bend. Here we look down the
     heading (the room never does), so it runs far out ahead: 280 behind as in the room, 1900 ahead */
  const BEH=280, AHD=1900;
  const g=new THREE.CylinderGeometry(RAD,RAD,BEH+AHD,128,720,true); g.rotateZ(Math.PI/2);   /* axis along x, the heading */
  g.translate((AHD-BEH)/2,0,0);
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:GU,
    vertexShader:`uniform float uOff; uniform float uTime; uniform float uRad; uniform float uRipS; uniform float uRipW; uniform float uRipK; uniform float uRipH;
      uniform vec4 uRip[${NR}]; uniform vec3 uRipC[${NR}];
      varying vec3 vP; varying vec3 vRipC; varying float vZ; varying float vRipE;
      void main(){
        vec3 p=position; float th=atan(p.z,p.y), gx=p.x+uOff;
        float h=0.0; vec2 sh=vec2(0.0); vRipC=vec3(0.0); vRipE=0.0;
        for(int i=0;i<${NR};i++){ vec4 R=uRip[i]; float age=uTime-R.z; if(age<0.0||age>7.0||R.w<=0.0) continue;
          /* across the wall: along the heading, and round it (a ring has no 'round') */
          float da=0.0; if(R.y>-9.0){ da=th-R.y; da=atan(sin(da),cos(da))*uRad; }
          vec2 dv=vec2(gx-R.x,da); float d=length(dv);
          float w=uRipW*(1.0+age*0.35), x=d-age*uRipS;
          float env=exp(-x*x/(w*w))*exp(-age*0.6)*R.w*smoothstep(0.0,0.15,age)*uRipK;
          h+=sin(x/w*2.4)*env*uRipW*0.38*uRipH;
          if(d>0.001) sh+=dv/d*env*uRipW*0.3*uRipH;
          vRipC+=uRipC[i]*env; vRipE+=env; }
        float r=uRad+h, t2=th+sh.y/uRad;
        vec3 q=vec3(p.x+sh.x,r*cos(t2),r*sin(t2));
        vP=position;
        vec4 mv=modelViewMatrix*vec4(q,1.0); vZ=-mv.z;
        gl_Position=projectionMatrix*mv; }`,
    fragmentShader:`uniform float uBase; uniform float uRipG; uniform float uOff; uniform float uA; uniform float uGX; uniform float uGR; uniform vec3 uGC; uniform float uGA; uniform float uFar; varying vec3 vP; varying vec3 vRipC; varying float vZ; varying float vRipE;
      float ln(float v){ float w=fwidth(v); return 1.0-smoothstep(0.0,w*1.3,abs(fract(v-0.5)-0.5)); }
      void main(){
        float th=atan(vP.z,vP.y)/6.28318, u=(vP.x+uOff)/12.0;
        /* seen from far off, the fine lines would crowd into a grey haze: each set fades once its lines get closer than a few pixels,
           so a far tunnel keeps only its coarse grid (scan lab, zooming out on a trip). fwidth round the angle is taken across the seam too */
        float fu=fwidth(u), ft=min(fwidth(th),fwidth(fract(th+0.5)))*36.0;
        float k=max(ln(u)*0.55*(1.0-smoothstep(0.18,0.55,fu))+ln(u/5.0)*0.6*(1.0-smoothstep(0.9,2.75,fu)),
                    ln(th*36.0)*0.5*(1.0-smoothstep(0.18,0.55,ft))+ln(th*6.0)*0.6*(1.0-smoothstep(1.08,3.3,ft)));
        /* behind: the room's fade; ahead: a long soft fade, and always gone before the camera's far limit */
        float fade=vP.x<0.0?1.0-smoothstep(80.0,270.0,-vP.x):1.0-smoothstep(300.0,1800.0,vP.x);
        fade*=1.0-smoothstep(uFar*0.45,uFar*0.92,vZ);
        float gb=exp(-pow((abs(vP.x-uGX)-uGR)/9.0,2.0))*uGA;
        /* strong ripples: the tunnel's own lines step back where one passes, so it reads against the grid */
        float re=uRipG>1.0?min(1.0,vRipE*1.4):0.0;
        vec3 col=vec3(0.62,0.74,0.95)*k*0.13*uBase*fade*(1.0-0.8*min(1.0,gb))*(1.0-0.65*re)+uGC*(k*1.6+0.06)*gb*fade*max(uBase,0.35);
        /* a ripple lights the lines it passes: softly over the tunnel, or (ripple modes) brightly, as the only thing that shows it */
        col+=vRipC*(k*uRipG+(uRipG>1.0?0.09:0.025))*fade;
        gl_FragColor=vec4(col*uA,1.0); }`});
  const mesh=new THREE.Mesh(g,m); mesh.frustumCulled=false; mesh.renderOrder=-5; mesh.visible=false; G.add(mesh);

  let tDep=-99, a=0, sp=0, nightK=0, ri=0, gwT=-1, wtPrev=-1;
  const X=new V3(), Yv=new V3(), Z=new V3(), UP=new V3(0,1,0), Li=new V3(), Mi=new THREE.Matrix4(), CW=new THREE.Color();
  const local=p=>Li.copy(p).applyMatrix4(Mi.copy(G.matrix).invert());
  /* a ripple from a point (its side of the wall) or, with ring, all round the tunnel */
  /* LAB (7 Nov): which grid. tunnel = as live; ripple = the tunnel only shows where a ripple passes, at v2 strength;
     faint = v2-strength ripples over a whisper of the tunnel. Ripple colour: white, a room colour, or the ping's own. */
  const MODES={tunnel:{base:1,g:4.5,h:1.5,amp:1.5,k:1.1},ripple:{base:0,g:5.5,h:1.5,amp:1.5,k:1.15},faint:{base:0.18,g:4.5,h:1.5,amp:1.5,k:1.1},soft:{base:1,g:0.85,h:1,amp:1,k:0.7}};
  const RCOL=[['white','#FFFFFF'],['cyan','#3CD6FF'],['magenta','#FF3CC8'],['gold','#FFC93C'],['green','#5BE87A'],['ping',null]];
  const QG=new URLSearchParams(location.search);
  let mode=MODES[QG.get('grid')]?QG.get('grid'):'tunnel', rc=Math.max(0,RCOL.findIndex(r=>r[0]===QG.get('ripc')));
  const RC=new THREE.Color();
  function setMode(m){ mode=m; const M=MODES[m]; GU.uBase.value=M.base; GU.uRipG.value=M.g; GU.uRipH.value=M.h; }
  setMode(mode);
  function rip(p,c,amp=1,ring=false){
    const L=local(p), R=GU.uRip.value[ri], M=MODES[mode];
    R.set(L.x+GU.uOff.value,ring?-99:Math.atan2(L.z,L.y),GU.uTime.value,amp*M.amp);
    const col=mode==='soft'||!RCOL[rc][1]?c:RC.set(RCOL[rc][1]);
    GU.uRipC.value[ri].copy(col).multiplyScalar(M.k); ri=(ri+1)%NR;
  }
  return{
    rip,
    get mode(){ return mode; }, get ripc(){ return RCOL[rc][0]; },
    nextMode(){ const k=Object.keys(MODES); setMode(k[(k.indexOf(mode)+1)%k.length]); return mode; },
    nextCol(){ rc=(rc+1)%RCOL.length; return RCOL[rc][0]; },
    get on(){ return GU.uRipK.value>0; },
    toggle(){ GU.uRipK.value=GU.uRipK.value>0?0:1; return GU.uRipK.value>0; },
    depart(t){ tDep=t; rip(new V3(),CW.set(0xFFB070),1,true); },
    arrive(c){ rip(new V3(),CW.set(c),0.9,true); },
    update(dt,t,scale){
      const on=J.mode==='trip'&&!!slotCur.P;
      a+=((on?1:0)-a)*rate(dt,on?0.9:1.1);
      mesh.visible=false;   /* the old travel tunnel stays off: the window is the travel now (it only flashed up on the swoop in and out) */
      GU.uTime.value+=dt;
      if(!slotCur.P) return;
      const sp0=(slotCur.sp.visible||slotCur.fq.visible)?slotCur.sp.position:_w.copy(slotCur.dir).multiplyScalar(slotCur.Dw);
      X.copy(sp0).normalize(); const up_=Math.abs(X.dot(UP))>0.97?_w.set(1,0,0):UP; Yv.copy(up_).addScaledVector(X,-X.dot(up_)).normalize(); Z.crossVectors(X,Yv);
      const k=scale/50; G.matrix.makeBasis(X,Yv,Z).scale(new V3(k,k,k)); G.matrixWorldNeedsUpdate=true;
      /* the room's speed: a surge on setting off, then a cruise; slower on a night drift */
      nightK+=((J.night?1:0)-nightK)*rate(dt,0.4);
      const want=on?(9+34*Math.exp(-(t-tDep)/2.4))*(1-0.75*nightK):0;
      sp+=(want-sp)*rate(dt,on?3:1.5);
      GU.uOff.value+=sp*dt; GU.uA.value=a*(1-0.55*nightK); GU.uFar.value=tunnelFar;
      /* the room's colour band, started by the ship's own colour wave when a ping lands */
      const wt=U.uWT.value;
      /* off (9 Nov): only the white ripples run over the tunnel; the colour band no longer starts on a ping */
      if(false&&wt>=0&&(wtPrev<0||wt<wtPrev)){ gwT=0; GW.c.value.copy(U.uWC.value); GW.x0.value=local(U.uWO.value).x; }
      wtPrev=wt;
      if(gwT>=0){ gwT+=dt; const kg=Math.min(1,gwT/3.2); GW.r.value=320*(1-Math.pow(1-kg,1.8)); GW.a.value=ss(0,0.1,gwT)*(1-kg);
        if(kg>=1){ gwT=-1; GW.a.value=0; GW.r.value=-999; } }
    }};
})();


/* ---- galaxy (fps-lab) ---- */
/* ================================================================ scan lab: the galaxy, the scan, the chart
   One galaxy (kit/world.js), the same for every rhoom. The room has a place in it, in light-years,
   and remembers everywhere it has been. A scan sends a pulse out into the dark; what it touches
   pings back, nearest first. The chart shows everything you have ever heard. */
const W=window.RhoomsWorld;
/* sphere lab: the galaxy is a ball, and every place has a real height (z, up). Distances are 3D everywhere */
const D3=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,(a.z||0)-(b.z||0));
/* a place on a flat map round h: its compass direction, at its true (3D) distance, so time rings tell the truth */
const flatK=(o,h)=>{ const dx=o.x-h.x, dy=o.y-h.y, r=Math.hypot(dx,dy), d=Math.hypot(dx,dy,(o.z||0)-(h.z||0));
  if(d<1e-9) return [o.x,o.y]; if(r<1e-6){ const a=((o.seed>>>0)%628)/100; return [h.x+Math.cos(a)*d,h.y+Math.sin(a)*d]; }
  return [h.x+dx/r*d,h.y+dy/r*d]; };
const D3s=(a,b)=>{ const dx=a.x-b.x, dy=a.y-b.y, dz=(a.z||0)-(b.z||0); return dx*dx+dy*dy+dz*dz; };
/* the direction from one place to another, in the view: east is +x, north is +z, up is +y */
const viewDir=(f,t,out)=>{ out.set(t.x-f.x,(t.z||0)-(f.z||0),t.y-f.y); const l=out.length(); return l>1e-9?out.divideScalar(l):out.set(0,0,1); };
const elevTxt=(f,t)=>{ const dz=(t.z||0)-(f.z||0); return Math.abs(dz)<0.01?'LEVEL':(dz>0?'▲ ':'▼ ')+Math.abs(dz).toFixed(2)+' LY'; };


/* ---- peers (fps-lab) ---- */
/* ---------- other rhooms, live ----------
   Every open rhoom tells the relay where it is in the galaxy (and the leg it is on), every 20 seconds.
   The relay keeps the list of who is live. A scan hears all of them, however far: the far ones answer
   after the pulse, later the further away they are. Between reports a travelling rhoom is followed
   along its leg. ?relay=<url> points the lab at a relay; ?beacon=0 listens without telling;
   ?ghosts=6 adds pretend rhooms, for trying it alone. */
const PEERS=(()=>{
  /* this browser's beacon: its own id and key, kept apart from the voyage. The name and colour are the room's */
  const Q=QS, N=(()=>{ let m=null; try{ m=JSON.parse(localStorage.getItem('rhooms-beacon')||'null'); }catch(e){} return m&&typeof m==='object'?m:{}; })();
  const saveB=()=>{ try{ localStorage.setItem('rhooms-beacon',JSON.stringify(N)); }catch(e){} };
  const rel=Q.get('relay'), relay=rel?rel.replace(/\/$/,''):(location.protocol==='file:'?null:location.origin);
  const quiet0=Q.get('beacon')==='0', isQuiet=()=>quiet0||!!RJ.guest;   /* a guest rides along with the host; only the host is out there */
  const AZ='abcdefghijklmnopqrstuvwxyz0123456789';
  const WA=['peach','amber','slate','moss','ink','dune','fern','opal','rust','tide','ember','frost','lilac','cedar','quartz','sage','plum','coral','birch','flint'];
  const WB=['static','drift','hollow','signal','orbit','harbor','lantern','echo','meadow','vault','current','haze','ridge','field','pulse','glow','shoal','quiet','ward'];
  if(!N.bid){ const r=crypto.getRandomValues(new Uint8Array(32));
    N.bid=[...r.slice(0,16)].map(b=>AZ[b%36]).join(''); N.bkey=[...r.slice(16)].map(b=>b.toString(16).padStart(2,'0')).join('');
    N.bname=WA[r[0]%WA.length]+'-'+WB[r[1]%WB.length];
    N.bhex='#'+new THREE.Color().setHSL(r[2]/256,0.85,0.62).getHexString(); saveB(); }
  const live=new Map(), heard=new Map(); let offset=0, reached=false;
  /* lab: pretend rhooms, from near to very far, a couple of them travelling */
  const G=+(Q.get('ghosts')||0);
  if(G>0){ const r=W.rng(W.hash(N.bid.length,G,7)), D=[1.4,9,46,180,720,2600,6.5,95,30,1300];
    for(let i=0;i<Math.min(G,D.length);i++){ const a=r()*TAU, d=D[i]*(0.8+r()*0.4), x=NAV.s.home.x+Math.sin(a)*d, y=NAV.s.home.y+Math.cos(a)*d;
      const p={id:'ghost'+i,name:'lab · '+WA[Math.floor(r()*WA.length)]+'-'+WB[Math.floor(r()*WB.length)],
        hex:'#'+new THREE.Color().setHSL(r(),0.85,0.62).getHexString(),x,y,leg:null,ghost:true};
      if(i%3===1){ const b=r()*TAU, L=0.4+r()*1.4, now=Date.now(), mins=L/W.LYM;
        p.leg={fx:x,fy:y,tx:x+Math.sin(b)*L,ty:y+Math.cos(b)*L,s:now-mins*6e4*0.3,e:now+mins*6e4*0.7}; }
      live.set(p.id,p); } }
  async function poll(){
    if(!relay) return;
    try{ const r=await fetch(relay+'/beacons',{cache:'no-store'}); if(!r.ok) return;
      const d=await r.json(); offset=(d.now||Date.now())-Date.now(); reached=true;
      const seen=new Set();
      (d.rhooms||[]).forEach(p=>{ if(p.id===N.bid) return; seen.add(p.id); live.set(p.id,Object.assign(live.get(p.id)||{},p,{ghost:false})); });
      [...live.values()].forEach(p=>{ if(!p.ghost&&!seen.has(p.id)){ live.delete(p.id); heard.delete(p.id); } });
    }catch(e){}
  }
  function beat(){
    /* minted rhooms only are heard (10 Dec): the page hands over the wallet pass, or nothing */
    const pass=window.RH_PASS||'';
    if(!relay||isQuiet()||!pass) return;
    const h=herePos(), now=Date.now(); let leg=null;
    if(J.mode==='trip'&&J.dest&&J.from){ const sp=Math.max(1,J.spd||1);
      leg={fx:J.from.x,fy:J.from.y,tx:J.dest.x,ty:J.dest.y,s:Math.round(now+offset-J.t/sp*1000),e:Math.round(now+offset+(J.total-J.t)/sp*1000)}; }
    fetch(relay+'/beacons',{method:'POST',headers:{'content-type':'text/plain'},keepalive:true,
      body:JSON.stringify({id:N.bid,key:N.bkey,pass,name:String((X.name&&X.name())||N.bname).slice(0,32),hex:(X.hex&&X.hex())||N.bhex,x:h.x,y:h.y,leg})}).catch(()=>{});
  }
  /* where a rhoom is now: along its leg if it is travelling */
  function pos(p){
    const now=Date.now()+(p.ghost?0:offset), L=p.leg;
    if(L){ if(now<=L.s) return{x:L.fx,y:L.fy}; if(now>=L.e) return{x:L.tx,y:L.ty};
      const k=(now-L.s)/(L.e-L.s); return{x:L.fx+(L.tx-L.fx)*k,y:L.fy+(L.ty-L.fy)*k}; }
    return{x:p.x,y:p.y};
  }
  const dist=(p,h)=>{ const q=pos(p); return D3(q,h); };
  setInterval(()=>{ beat(); poll(); },20000); beat(); poll();
  addEventListener('pagehide',()=>{ if(relay&&!isQuiet()) try{ navigator.sendBeacon(relay+'/beacons',JSON.stringify({id:N.bid,key:N.bkey,off:true})); }catch(e){} });
  return{poll,beat,pos,dist,me:N,get relay(){ return relay; },get reached(){ return reached; },
    list:()=>[...live.values()],
    hear(p,now){ heard.set(p.id,{id:p.id,lit:now}); },
    clear(){ heard.clear(); },
    heardList:()=>[...heard.values()].map(h=>({h,p:live.get(h.id)})).filter(o=>o.p)};
})();
/* how long a rhoom is away, in focus time: minutes and hours close in, just hours far off */
const farTxt=d=>{ const m=d/W.LYM; return m<180?W.timeTxt(Math.max(1,Math.round(m))):Math.round(m/60).toLocaleString('en-US')+' H'; };
const elevId=id=>{ let h=0; for(const c of String(id)) h=Math.imul(h^c.charCodeAt(0),0x9E3779B1); return ((h>>>0)/4294967296-0.5)*0.36; };

/* light-years out there to ship units in the view: far is further, but never past the sky.
   Everything you can travel to sits well out from the ship: the nearest signal looks about as far off as a
   two-hour one used to, and the full three hours only a little further (9 Nov: "even 10/15 minute journeys
   should look 2 hours away") */
/* TRUE SCALE (9 Nov): distance in the view is proportional to distance in the galaxy, exactly as on the chart.
   VISK ship units to a light-year: a 10-minute signal (0.2 LY) sits 40 out, an hour 240, three hours 720.
   (The squeezed scale before this made everything look about the same distance off.) */
const VISK=200;
const visR=d=>VISK*Math.max(0,d);
/* the scan's ring starts at the ship and reaches the nearest signals' distance, then follows them out */
const ringR=ly=>ly<0.2?26+(visR(0.2)-26)*(ly/0.2):visR(ly);
const dirOf=(b,e,out)=>out.set(Math.sin(b)*Math.cos(e),Math.sin(e),Math.cos(b)*Math.cos(e));

/* ---- dust (fps-lab) ---- */
/* ---------- the dust: every place you have charted, as a point of light ----------
   Everything inside the reach of any scan, out to twice the scan range. One draw for all of them.
   The shader places each one from where you are now (same direction and distance as the brackets),
   so they slide past smoothly as you travel; the list itself is only rebuilt when you have moved
   a fair way or scanned again. Visited places are dimmer; strong signals are gold.
   The place you are travelling to fades out as its planet grows big enough to see. */
const Dust=(()=>{
  const VIEW=W.RANGE*2;
  const U={uH:{value:new THREE.Vector3()},uT:{value:0},uPx:{value:1},uHide:{value:-1},uHideK:{value:0},uHide2:{value:-1},uHideK2:{value:0},uR:{value:W.RANGE},uSR:{value:0},uSA:{value:0},uSOn:{value:0}};
  const geo=new THREE.BufferGeometry();
  const mat=new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`attribute vec3 pl; attribute vec3 pe; attribute vec3 pc; attribute float pf; uniform vec3 uH; uniform float uT,uPx,uHide,uHideK,uHide2,uHideK2,uR,uSR,uSA,uSOn;
      varying vec3 vC; varying float vA;
      void main(){
        vec3 r=pl-uH; float d=length(r); vec3 n=d>1e-6?r/d:vec3(0.0,0.0,1.0);
        float R=${VISK.toFixed(1)}*d;
        vec3 p=vec3(n.x,n.z,n.y)*R;                         /* east, up, north */
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);
        float near=1.0-clamp(d/uR,0.0,1.0), k=pe.y, id=pe.z;
        float a=mix(0.42,1.0,near)*(1.0-0.5*smoothstep(uR*1.15,uR*2.0,d));
        a*=0.82+0.18*sin(uT*(0.6+fract(id*0.618)*1.4)+id);
        a*=smoothstep(0.01,0.05,d);                       /* where you are now is not a point */
        if(abs(id-uHide)<0.5) a*=1.0-uHideK;
        if(abs(id-uHide2)<0.5) a*=1.0-uHideK2;
        vC=k>1.5?vec3(1.0,0.85,0.54):k>0.5?vec3(0.55,0.68,0.8):vec3(0.66,0.86,1.0);
        if(k>0.5&&k<1.5) a*=0.55;
        float sw=uSA*exp(-pow((R-uSR)/(10.0+R*0.04),2.0));            /* the scan's wave passing */
        a=min(1.0,a+sw*1.3);
        if(pf>0.5&&uSOn>0.5&&R>uSR) a=0.0;                       /* only this scan hears it, and the wave is not there yet */
        /* close in, a place stops being a point: it grows and takes its own colour */
        float cl=1.0-smoothstep(0.12,0.9,d);
        vC=mix(vC,pc,cl*0.85); a=min(1.0,a+cl*0.5);
        vA=a; gl_PointSize=(k>1.5?4.2:2.4+1.8*near)*(1.0+sw*1.6)*(1.0+cl*3.5)*uPx;
      }`,
    fragmentShader:`varying vec3 vC; varying float vA;
      void main(){ float r=length(gl_PointCoord-0.5)*2.0; float a=vA*smoothstep(1.0,0.25,r); if(a<0.004) discard;
        gl_FragColor=vec4(vC*a,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`});
  const pts=new THREE.Points(geo,mat); pts.frustumCulled=false; pts.renderOrder=-1; scene.add(pts);
  let ax=0, ay=0, az=0, ids=[], at=-9, nScans=-1, seenN=-1;
  const colOf=new Map(), _c=new THREE.Color();
  function build(){
    const h=herePos(), R=W.RANGE, N=NAV.s, seen=NAV.seen(), dest=J.mode==='trip'&&J.dest?J.dest:null;
    const hz=h.z||0, scans=N.scans.filter(q=>Math.abs(q.x-h.x)<VIEW+R&&Math.abs(q.y-h.y)<VIEW+R&&Math.abs((q.z||0)-hz)<VIEW+R);
    const out=[], have=new Set();
    if(scans.length){
      for(let cx_=Math.floor(h.x-VIEW)-1;cx_<=Math.floor(h.x+VIEW)+1;cx_++) for(let cy_=Math.floor(h.y-VIEW)-1;cy_<=Math.floor(h.y+VIEW)+1;cy_++){
        const sxy=scans.filter(q=>Math.abs(q.x-cx_-0.5)<R+1.3&&Math.abs(q.y-cy_-0.5)<R+1.3); if(!sxy.length) continue;
        for(let cz_=Math.floor(hz-VIEW)-1;cz_<=Math.floor(hz+VIEW)+1;cz_++){
          const sc=sxy.filter(q=>Math.abs((q.z||0)-cz_-0.5)<R+1.3); if(!sc.length) continue;
          W.cell(cx_,cy_,cz_).forEach(o=>{ if(D3s(o,h)>VIEW*VIEW) return;
            if(sc.some(q=>D3s(q,o)<=R*R)){ out.push(o); have.add(o.id); } }); } }
    }
    /* what you can pick and where you are going are always there, scanned reach or not */
    const left=slotNext.leaving&&slotNext.park&&slotNext.sig?[slotNext.sig]:[];
    J.sig.concat(dest?[dest]:[],left).forEach(o=>{ if(o&&o.id&&!have.has(o.id)&&W.byId(o.id)){ out.push(W.byId(o.id)); have.add(o.id); } });
    ax=h.x; ay=h.y; az=hz; ids=out.map(o=>o.id);
    const pl=new Float32Array(out.length*3), pc=new Float32Array(out.length*3), pe=new Float32Array(out.length*3), pos=new Float32Array(out.length*3), pf=new Float32Array(out.length);
    /* heard only by the latest scan: hidden while that scan's wave is on its way out */
    const last=N.scans[N.scans.length-1];
    out.forEach((o,i)=>{ pl[i*3]=o.x-ax; pl[i*3+1]=o.y-ay; pl[i*3+2]=(o.z||0)-az; pe[i*3]=0; pe[i*3+1]=o.rare?2:seen.has(o.id)?1:0; pe[i*3+2]=i;
      let c=colOf.get(o.seed); if(!c){ c=lite(NAMER.gen(o.seed).cols[1]); colOf.set(o.seed,c); } _c.set(c); pc[i*3]=_c.r; pc[i*3+1]=_c.g; pc[i*3+2]=_c.b;
      pf[i]=last&&!N.scans.some(q=>q!==last&&D3s(q,o)<=R*R)?1:0; });
    geo.setAttribute('pf',new THREE.BufferAttribute(pf,1));
    geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
    geo.setAttribute('pl',new THREE.BufferAttribute(pl,3)); geo.setAttribute('pc',new THREE.BufferAttribute(pc,3)); geo.setAttribute('pe',new THREE.BufferAttribute(pe,3));
    geo.setDrawRange(0,out.length);
    nScans=N.scans.length; seenN=N.visited.length;
  }
  function update(t){
    const h=herePos(), N=NAV.s;
    if((N.scans.length!==nScans||N.visited.length!==seenN||Math.hypot(h.x-ax,h.y-ay,(h.z||0)-az)>0.35)&&t-at>0.5){ at=t; build(); }
    U.uH.value.set(h.x-ax,h.y-ay,(h.z||0)-az); U.uT.value=t; U.uPx.value=renderer.getPixelRatio();
    /* the destination's point gives way to its planet */
    const dest=J.mode==='trip'&&J.dest?J.dest:null, k=dest?ids.indexOf(dest.id):-1;
    U.uHide.value=k; U.uHideK.value=k>=0&&slotCur.sig===dest&&slotCur.P?ss(1.2,4.5,slotCur.rpx)*slotCur.a:0;
    const L=slotNext.leaving&&slotNext.park&&slotNext.P&&slotNext.sig?slotNext:null, k2=L?ids.indexOf(L.sig.id):-1;
    U.uHide2.value=k2; U.uHideK2.value=k2>=0?ss(1.2,4.5,L.rpx)*L.a:0;
    pts.visible=!Chart.on;
  }
  function wave(r,a,on){ U.uSR.value=r; U.uSA.value=a; U.uSOn.value=on; }
  return{update,build,wave,pts,get count(){ return ids.length; }};
})();
function toastS(v,k){ if(X.say) X.say('> '+String(k).toLowerCase()+' · '+String(v).toLowerCase()); }

/* ---------- sound: the pulse out, the echoes back. Soft, with a long dark tail ---------- */
const Snd=(()=>{
  let ac=null, out=null, rev=null, dl=null;
  function ensure(){
    if(ac){ if(ac.state==='suspended') ac.resume(); return true; }
    try{ ac=new (window.AudioContext||window.webkitAudioContext)(); }catch(e){ return false; }
    const comp=ac.createDynamicsCompressor(); comp.threshold.value=-20; comp.ratio.value=3; comp.connect(ac.destination);
    out=ac.createGain(); out.gain.value=0.75; out.connect(comp);
    /* the void: a long reverb, made from noise */
    rev=ac.createConvolver(); const len=Math.floor(ac.sampleRate*3.6), b=ac.createBuffer(2,len,ac.sampleRate);
    for(let c=0;c<2;c++){ const x=b.getChannelData(c); for(let i=0;i<len;i++){ const k=i/len; x[i]=(Math.random()*2-1)*Math.pow(1-k,2.8)*Math.min(1,i/400); } }
    rev.buffer=b; const rg=ac.createGain(); rg.gain.value=0.6; rev.connect(rg); rg.connect(out);
    /* an echo for the pings, darker each time round */
    dl=ac.createDelay(1.5); dl.delayTime.value=0.31; const fb=ac.createGain(); fb.gain.value=0.34;
    const lp=ac.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=2200;
    dl.connect(lp); lp.connect(fb); fb.connect(dl); const dg=ac.createGain(); dg.gain.value=0.5; lp.connect(dg); dg.connect(out); dg.connect(rev);
    return true;
  }
  function tone(type,f,t0,a,dur,peak,dest,f2){
    const o=ac.createOscillator(), g=ac.createGain(); o.type=type; o.frequency.setValueAtTime(f,t0);
    if(f2) o.frequency.exponentialRampToValueAtTime(f2,t0+a+dur*0.8);
    g.gain.setValueAtTime(0.0001,t0); g.gain.exponentialRampToValueAtTime(peak,t0+a); g.gain.exponentialRampToValueAtTime(0.0001,t0+a+dur);
    o.connect(g); dest.forEach(d=>g.connect(d)); o.start(t0); o.stop(t0+a+dur+0.05);
  }
  function hiss(t0,dur,peak,f0,f1,dest){
    const n=Math.floor(ac.sampleRate*dur), b=ac.createBuffer(1,n,ac.sampleRate), x=b.getChannelData(0);
    for(let i=0;i<n;i++) x[i]=Math.random()*2-1;
    const src=ac.createBufferSource(); src.buffer=b; const f=ac.createBiquadFilter(); f.type='bandpass'; f.Q.value=1.3;
    f.frequency.setValueAtTime(f0,t0); f.frequency.exponentialRampToValueAtTime(f1,t0+dur);
    const g=ac.createGain(); g.gain.setValueAtTime(0.0001,t0); g.gain.exponentialRampToValueAtTime(peak,t0+0.05); g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
    src.connect(f); f.connect(g); dest.forEach(d=>g.connect(d)); src.start(t0); src.stop(t0+dur+0.05);
  }
  const PENT=[1567.98,1318.51,1174.66,987.77,783.99];      /* near pings high, far ones low */
  return{
    ensure,
    /* the charge: a rising whine over a swelling hiss, cut dead when it goes */
    charge(d){ if(!ensure()) return; const t=ac.currentTime+0.01;
      const o=ac.createOscillator(), g=ac.createGain(); o.type='triangle'; o.frequency.setValueAtTime(140,t); o.frequency.exponentialRampToValueAtTime(880,t+d);
      g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(0.03,t+d*0.95); g.gain.exponentialRampToValueAtTime(0.0001,t+d+0.04);
      o.connect(g); g.connect(out); g.connect(rev); o.start(t); o.stop(t+d+0.08);
      const n=Math.floor(ac.sampleRate*(d+0.1)), b=ac.createBuffer(1,n,ac.sampleRate), x=b.getChannelData(0); for(let i=0;i<n;i++) x[i]=Math.random()*2-1;
      const src=ac.createBufferSource(); src.buffer=b; const f=ac.createBiquadFilter(); f.type='bandpass'; f.Q.value=2;
      f.frequency.setValueAtTime(400,t); f.frequency.exponentialRampToValueAtTime(5200,t+d);
      const h=ac.createGain(); h.gain.setValueAtTime(0.0001,t); h.gain.exponentialRampToValueAtTime(0.06,t+d*0.97); h.gain.exponentialRampToValueAtTime(0.0001,t+d+0.03);
      src.connect(f); f.connect(h); h.connect(out); h.connect(rev); src.start(t); src.stop(t+d+0.1); },
    /* the boom: a crack, a deep drop, then the sonar sweep out */
    engage(){ if(!ensure()) return; const t=ac.currentTime+0.01;
      tone('sine',52,t,0.01,1.5,0.45,[out],30); hiss(t,1.1,0.06,260,4200,[out,rev]); tone('triangle',196,t,0.03,0.9,0.02,[rev],587); },
    boom(){ if(!ensure()) return; const t=ac.currentTime+0.005;
      hiss(t,0.35,0.14,3200,180,[out,rev]); tone('sine',62,t,0.004,1.6,0.6,[out],24);
      this.send(); },
    send(){ if(!ensure()) return; const t=ac.currentTime+0.02;
      tone('sine',92,t,0.006,0.95,0.5,[out],33);               /* the thump, falling away */
      tone('sine',1046.5,t+0.03,0.003,2.4,0.06,[out,rev]);     /* the sonar note */
      tone('sine',1568,t+0.03,0.003,1.2,0.018,[rev]);
      tone('triangle',523.25,t+0.03,0.012,1.8,0.028,[rev]);
      hiss(t,2.0,0.05,2800,220,[out,rev]); },                  /* and the sweep out into the dark */
    echo(sig){ if(!ac) return; const t=ac.currentTime+0.01, k=clamp(sig.d/W.RANGE,0,0.999), f=PENT[Math.floor(k*5)], pk=0.055*(1-0.45*k);
      tone('sine',f,t,0.003,0.75,pk,[out,dl,rev]); tone('sine',f*2,t,0.002,0.22,pk*0.22,[out,rev]);
      if(sig.rare){ tone('sine',f*1.5,t+0.1,0.02,1.6,pk*0.7,[rev,dl]); tone('sine',f*2,t+0.2,0.02,1.8,pk*0.45,[rev]); } },
    peer(d){ if(!ac) return; const t=ac.currentTime+0.01, k=clamp(Math.log10(Math.max(1,d))/3.5,0,1), pk=0.05*(1-0.5*k), f=659.25*(1-0.25*k);
      tone('sine',f,t,0.02,1.3,pk,[out,rev,dl]); tone('sine',f*1.25,t+0.13,0.02,1.6,pk*0.8,[rev,dl]); tone('triangle',f/2,t,0.03,1.1,pk*0.4,[rev]); },
    glint(){ if(!ac) return; const t=ac.currentTime+0.01, f=PENT[Math.floor(Math.random()*5)]/2;
      tone('sine',f,t,0.04,1.8,0.02,[rev,dl]); tone('sine',f*1.5,t+0.09,0.04,1.4,0.008,[rev]); },
    home(){ if(!ac) return; const t=ac.currentTime+0.01; tone('sine',261.63,t,0.01,1.2,0.025,[out,rev]); hiss(t,0.6,0.012,3000,700,[rev]); },
    tick(on){ if(!ensure()) return; const t=ac.currentTime+0.01; tone('triangle',on?880:660,t,0.002,0.09,0.03,[out,rev]); },
    commit(){ if(!ensure()) return; const t=ac.currentTime+0.01;
      tone('sine',659.25,t,0.004,0.5,0.04,[out,rev]); tone('sine',987.77,t+0.11,0.004,0.9,0.04,[out,rev,dl]); },
    chart(open){ if(!ensure()) return; hiss(ac.currentTime+0.01,0.5,0.025,open?600:2000,open?2400:500,[out,rev]); }
  };
})();


/* ---- scan (fps-lab) ---- */
/* ---------- the scan ----------
   A ring of light on the galaxy's plane, out from the ship: fast, then slowing, a fainter ring behind it
   and radar marks riding the front. What it passes pings back, so the nearest answer first. */
const Scan=(()=>{
  /* ---------- the scan, in the room: a sonic boom ----------
     It charges first (C seconds): streaks of light pull in to the ship, a rippling shell closes in on it, a riser
     builds. Then it goes: a white flash, and a sphere of rippling light shoots out, fast at first, then slower,
     on past every signal and away into the dark, fading as it goes. Its surface is a moving wave (the contour lines
     get finer as it grows, so you feel it going away); a fainter echo shell follows it. What it touches answers:
     points of light flare as it crosses them, and each signal flashes in where it pings back. */
  /* T: how long the wave takes to reach the edge of the scan; TAIL: how long it carries on after.
     In the room it is quick (9 Nov: "expand and fade to nothing faster"); from the chart it keeps the chart's own pace */
  const C=0.6; let T=3.0, TAIL=2.8, room=true;
  /* in the room the wave never slows: it keeps speeding up as it goes, and fades smoothly to nothing over FADE
     seconds. Each signal pings as the front reaches it (so the five answer in a quick cascade). */
  const FADE=1.3, R02=ringR(0.2), REDGE=ringR(W.RANGE+0.35), UE=0.8;
  const RV=u=>{ const q=u/UE; return 26+(REDGE-26)*(0.76*q+0.24*q*q); };
  const RVinv=R=>UE*(-0.76+Math.sqrt(0.5776+0.96*Math.max(0,R-26)/(REDGE-26)))/0.48;
  const invLy=R=>R<=26?0:R<R02?0.2*(R-26)/(R02-26):R/VISK;
  const VS=`uniform float uR,uT,uS; varying vec3 vN,vW; varying float vH;
    float wv(vec3 n){ float q=0.6*pow(max(uR,1.0),0.65);   /* finer as it grows, but never a fizz */
      return sin(dot(n,vec3(0.80,0.30,0.52))*q-uT*7.0+uS)*0.5
      +sin(dot(n,vec3(-0.42,0.88,0.22))*q*0.77-uT*5.0+uS*1.7)*0.36
      +sin(dot(n,vec3(0.12,-0.50,0.86))*q*1.23-uT*9.0+uS*2.3)*0.26; }
    void main(){ vec3 n=normalize(position); float h=wv(n); vH=h;
      vec4 w=modelMatrix*vec4(n*(1.0+0.02*h),1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*n);
      gl_Position=projectionMatrix*viewMatrix*w; }`;
  const FS=`uniform float uA,uHot,uR; uniform vec3 uC; varying vec3 vN,vW; varying float vH;
    void main(){ vec3 D=cameraPosition-vW, V=normalize(D); float f=1.0-abs(dot(normalize(vN),V));
      float nearF=smoothstep(0.0,uR*0.35,length(D));   /* the part sweeping right past the camera fades, so it never blows out */
      float rim=pow(f,4.0)*1.05;
      float ln=pow(1.0-abs(fract(vH*2.0)-0.5)*2.0,14.0);
      /* from inside (looking straight at it) the ripple lines are a faint veil; edge on, the wave shows */
      float a=(rim+ln*(0.13+0.8*f)+0.025)*uA*nearF;
      vec3 c=mix(uC,vec3(1.0),clamp(uHot*0.75+rim*0.2,0.0,1.0));
      gl_FragColor=vec4(c*a,1.0); }`;
  const shellOf=(col,seed)=>{ const U={uR:{value:1},uT:{value:0},uS:{value:seed},uA:{value:0},uHot:{value:0},uC:{value:new THREE.Color(col)}};
    const m=new THREE.Mesh(new THREE.SphereGeometry(1,160,96),new THREE.ShaderMaterial({uniforms:U,vertexShader:VS,fragmentShader:FS,
      transparent:true,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));
    m.renderOrder=-3; m.frustumCulled=false; m.visible=false; scene.add(m); return{m,U}; };
  const main=shellOf(0xBFE3FF,0), echo=shellOf(0x9FB8FF,2.1);
  /* the charge: streaks of light falling in to the ship */
  const NP=120, pp=new Float32Array(NP*6), pc=new Float32Array(NP*6), PD=[];
  for(let i=0;i<NP;i++){ const d=new V3(Math.random()*2-1,(Math.random()*2-1)*0.7,Math.random()*2-1).normalize(); PD.push({d,r0:24+Math.random()*48,d0:Math.random()*0.45}); }
  const pg=new THREE.BufferGeometry(); pg.setAttribute('position',new THREE.BufferAttribute(pp,3)); pg.setAttribute('color',new THREE.BufferAttribute(pc,3));
  const streaks=new THREE.LineSegments(pg,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:false,toneMapped:false}));
  streaks.frustumCulled=false; streaks.visible=false; streaks.renderOrder=-2; scene.add(streaks);
  /* the core: a light at the ship that swells as it charges and flashes white when it goes */
  const core=new THREE.Sprite(new THREE.SpriteMaterial({map:GLOW,color:0xBFE3FF,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:false,opacity:0}));
  core.renderOrder=-1; core.visible=false; scene.add(core);
  let t=-1, live=false, boomed=false, org={x:0,y:0}, R=0, flash=0;
  const lyAt=k=>(W.RANGE+0.35)*(1-Math.pow(1-clamp(k,0,1),2.3));
  const CB=new THREE.Color(), CH=new THREE.Color(0xBFE3FF);
  function fire(silent){
    if(RJ.guest) return;
    const h=herePos(); org={x:h.x,y:h.y,z:h.z};
    /* the journey hears the five (and the course you stopped short of) and names them; the view plays it out */
    const found=RJ.scan()||[]; Dust.build();
    if(J.mode!=='trip') slotNext.goal=slotNext.leaving?slotNext.goal:0;
    if(silent){ RJ.paint(); return; }
    found.forEach(s=>s.lit=-1); RJ.paint();
    room=!Chart.on;
    t=0; live=true; boomed=false; ended=false; flash=0; busy(6); Snd.charge(C);
    /* and every live rhoom answers: who is out there is asked for again as the pulse goes */
    peerQ=[]; PEERS.clear(); queuePeers(); PEERS.poll().then(()=>{ if(live) queuePeers(); });
    scanBusy(true);
  }
  /* the boom */
  function release(){
    boomed=true; flash=1; Snd.boom();
    homeGlow.k=1; homeGlow.col.set(0xBFE3FF);
    Sparks.emit(homeWorld(),CB.set(0xDDF0FF),70,unitScale*10);
    Motion.rip(new V3(),CB.set(0xBFE3FF),1.6,true);
  }
  /* other rhooms: inside the scan's reach they answer as the wave passes them;
     beyond it, after the pulse has gone, later the further off (up to about two seconds for the far side of the galaxy) */
  let peerQ=[], ended=true;
  function queuePeers(){
    const h=herePos(), u=t-C;
    PEERS.list().forEach(p=>{ if(peerQ.some(q=>q.p.id===p.id)) return;
      const d=PEERS.dist(p,h);
      const far=0.35+2.2*clamp(Math.log10(d/W.RANGE)/3,0,1);
      let at=room?(d<=W.RANGE+0.3?RVinv(ringR(d)):RVinv(REDGE)+far)
                 :(d<=W.RANGE+0.3?T*(1-Math.pow(1-Math.min(0.999,d/(W.RANGE+0.35)),1/2.3)):T+far);
      peerQ.push({p,d,at:Math.max(at,u+0.05),done:false}); });
  }
  const HOLD=+(new URLSearchParams(location.search).get('hold')||0);   /* lab: ?hold=0.3 freezes the wave there (0 to 1); ?hold=-0.5 freezes the charge halfway */
  function update(dt,now){
    if(t<0) return;
    t=HOLD?(HOLD<0?C*(-HOLD):C+HOLD*(room?FADE:T)):t+dt;
    const u=t-C;
    main.U.uT.value=echo.U.uT.value=t;
    if(u<0){
      /* charging */
      const c=clamp(t/C,0,1), e=c*c;
      R=lerp(46,3.5,1-Math.pow(1-c,1.6));
      main.m.visible=true; main.m.scale.setScalar(R); main.U.uR.value=R; main.U.uA.value=0.12+0.55*e; main.U.uHot.value=0.3*e;
      echo.m.visible=false;
      streaks.visible=true; let n=0;
      PD.forEach(q=>{ const s=clamp((c-q.d0)/(1-q.d0),0,1); if(s<=0){ return; }
        const r=q.r0*(1-Math.pow(s,2.2)), tl=Math.min(r,q.r0*0.16+2), b=Math.sin(s*Math.PI)*1.2+s*0.4;
        pp[n*6]=q.d.x*r; pp[n*6+1]=q.d.y*r; pp[n*6+2]=q.d.z*r; pp[n*6+3]=q.d.x*(r+tl); pp[n*6+4]=q.d.y*(r+tl); pp[n*6+5]=q.d.z*(r+tl);
        pc[n*6]=0.75*b; pc[n*6+1]=0.89*b; pc[n*6+2]=1.0*b; pc[n*6+3]=pc[n*6+4]=pc[n*6+5]=0; n++; });
      pg.setDrawRange(0,n*2); pg.attributes.position.needsUpdate=true; pg.attributes.color.needsUpdate=true;
      core.visible=true; core.position.set(0,0,0); core.scale.setScalar(unitScale*(2+12*e)*(1+0.12*Math.sin(t*60)));
      core.material.opacity=0.25+0.75*e; core.material.color.copy(CH);
      homeGlow.k=Math.max(homeGlow.k,0.2+0.55*e); homeGlow.col.set(0xBFE3FF);
      Dust.wave(0,0,1);
      return;
    }
    if(!boomed) release();
    streaks.visible=false;
    /* how far the wave is, in the view, and how far out in light-years that is */
    let k, ly;
    if(room){ R=RV(u); ly=invLy(R); k=R/REDGE; }
    else{ k=u/T; ly=lyAt(k); R=k<1?ringR(ly):ringR(lyAt(1))+560*(1-Math.exp(-(u-T)/0.55)); }
    /* bright at the boom, then fading smoothly all the way out to nothing */
    const A=Math.min(1,u*14)*(room?Math.pow(1-clamp(u/FADE,0,1),2):Math.pow(1-clamp(u/(T+TAIL),0,1),1.7));
    main.m.visible=true; main.m.scale.setScalar(R); main.U.uR.value=R; main.U.uA.value=A; main.U.uHot.value=Math.max(0,1-u*2.2);
    const R2=room?(u>0.12?RV(u-0.12):0):u>0.15?(u-0.15<T?ringR(lyAt((u-0.15)/T)):ringR(lyAt(1))+560*(1-Math.exp(-(u-0.15-T)/0.55))):0;
    echo.m.visible=R2>1; echo.m.scale.setScalar(Math.max(1,R2)); echo.U.uR.value=R2; echo.U.uA.value=A*0.38;
    /* the flash at the ship */
    flash=Math.max(0,flash-dt*2.2);
    core.visible=flash>0.01; core.scale.setScalar(unitScale*(14+40*(1-flash))); core.material.opacity=flash; core.material.color.set(0xFFFFFF);
    if(flash>0.01) lights.push({p:homeWorld(),c:CH,R:unitScale*26,I:flash*1.4,K:flash});
    Dust.wave(R,k<1?Math.max(A,0.6):A,k<1?1:0);
    if(live){
      if(k<1){
        let any=false;
        J.sig.forEach(s=>{ if(s.lit<0&&ly>=s.d){ s.lit=now; any=true; Snd.echo(s);
          homeGlow.k=Math.max(homeGlow.k,0.22); homeGlow.col.set(0x9FCBFF); } });
        if(any) RJ.paint();
      } else if(!ended){ ended=true; J.sig.forEach(s=>{ if(s.lit<0) s.lit=now; }); RJ.paint(); }
      peerQ.forEach(q=>{ if(!q.done&&u>=q.at){ q.done=true; PEERS.hear(q.p,now); Snd.peer(q.d); busy(3);
        homeGlow.k=Math.max(homeGlow.k,0.3); homeGlow.col.set(q.p.hex||'#FFB070'); } });
      if(k>=1&&peerQ.every(q=>q.done)){ live=false; scanBusy(false);
        const n=peerQ.length;
        if(J.sig.length||n) toastS(J.sig.length+' signals'+(n?' · '+n+(n>1?' rhooms':' rhoom'):''),'the void answers'); }
    }
    /* the wave has gone into the dark */
    if(!live&&u>=(room?FADE:T+TAIL)&&!HOLD){ t=-1; main.m.visible=echo.m.visible=core.visible=false; Dust.wave(0,0,0); }
  }
  /* for the chart: how far the wave has got, in light-years, and where it started (nothing while it charges) */
  function wave(){ if(t<C) return null; const u=t-C;
    if(room){ const Rr=RV(u), k=Rr/REDGE; if(k>1.2) return null; return{k,t:u,ly:invLy(Rr),ly2:u>0.4?invLy(RV(u-0.4)):0,org}; }
    const k=u/T; if(k>1.2) return null; return{k,t:u,ly:lyAt(k),ly2:u>0.4?lyAt((u-0.4)/T):0,org}; }
  return{fire,update,wave,get on(){ return live; },get R(){ return t<0?0:R; }};
})();

/* ---------- brackets: every signal you have heard, boxed where it really is ----------
   Like a radar outline: corners round the place, its name or UNKNOWN, and how far in time and light-years.
   Off screen, a chevron at the edge points the way. Home has a diamond. */
let hits=[];
const _b=new V3(), _bp=new V3();
function corners(x,y,r,L){
  sgx.beginPath();
  [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([a,b])=>{ const cx=x+a*r, cy=y+b*r; sgx.moveTo(cx,cy-b*L); sgx.lineTo(cx,cy); sgx.lineTo(cx-a*L,cy); });
  sgx.stroke();
}
function label(x,y,lines,col,a,right){
  sgx.textAlign=right?'right':'left'; sgx.textBaseline='top';
  lines.forEach((l,i)=>{ sgx.font=(i===0?'500 9.5px ':'400 8.5px ')+'Kanit, sans-serif';
    if('letterSpacing' in sgx) sgx.letterSpacing=i===0?'2.2px':'1.8px';
    sgx.globalAlpha=a*(i===0?1:0.78); sgx.fillStyle=i===0?col:'#A9B6C6'; sgx.fillText(l,x,y+i*13); });
  if('letterSpacing' in sgx) sgx.letterSpacing='0px';
}
function edgeMark(nx,ny,col,a,text){
  const m=Math.max(Math.abs(nx)/0.9,ny>0?ny/0.62:-ny/0.55,1e-4); nx/=m; ny/=m;
  const x=(nx*0.5+0.5)*innerWidth, y=(-ny*0.5+0.5)*innerHeight, ang=Math.atan2(-ny,nx);
  sgx.save(); sgx.translate(x,y); sgx.rotate(ang); sgx.globalAlpha=a; sgx.strokeStyle=col; sgx.lineWidth=1.2;
  sgx.beginPath(); sgx.moveTo(-5,-6); sgx.lineTo(3,0); sgx.lineTo(-5,6); sgx.stroke(); sgx.restore();
  const right=x>innerWidth*0.5; let ly=y-6;
  while(placed.some(q=>Math.abs(q.x-x)<90&&Math.abs(q.y-ly)<13)) ly+=13;
  placed.push({x,y:ly});
  label(right?x-12:x+12,ly,[text],col,a*0.85,right);
  return{x,y};
}
let placed=[];
/* a planet's colour, lifted toward white, so a dark world's bracket still reads against the void */
const liteC=new Map();
function lite(hex){ let v=liteC.get(hex); if(v) return v;
  const n=parseInt(String(hex).slice(1),16)||0xBFE3FF, f=c=>Math.round(c+(255-c)*0.45).toString(16).padStart(2,'0');
  v='#'+f(n>>16&255)+f(n>>8&255)+f(n&255); liteC.set(hex,v); return v; }
function drawBrackets(t){
  hits=[]; placed=[];
  if(Chart.on) return;
  const now=performance.now()/1000, h=herePos();
  sgx.lineWidth=1;
  const list=J.sig.map((s,i)=>({s,i})).filter(o=>o.s.lit>=0);
  if(J.mode==='trip'&&J.dest) list.push({s:J.dest,i:-1});
  list.forEach(({s,i})=>{
    const d=D3(s,h), b=W.bearing(h.x,h.y,s.x,s.y), min=W.minutes(d);
    const col=s.resume?'#FFB070':s.unknown?(s.rare?'#FFD98A':'#D8E6F5'):lite(s.col||s.hue), chosen=i>=0&&i===J.chosen, dest=i<0;
    if(planOn()&&fpK<0.5&&!chosen&&!dest) return;
    /* if its planet is on show, box the planet; otherwise box the spot it pings from */
    const S=[slotCur,slotNext].find(q=>q.sig===s&&q.P&&q.onScreen&&q.a>0.15);
    const shown=!!S&&(S.reveal??1)>0.3;     /* the world itself is on show: box it. Before that, a blip where it is */
    let x,y,r,on;
    if(S){ x=S.sx; y=S.sy; r=shown?Math.max(9,S.rpx*1.12+5):7; on=true; }
    else{ viewDir(h,s,_b).multiplyScalar(visR(d)); _bp.copy(_b).project(camera);
      let nx=_bp.x, ny=_bp.y; const behind=_bp.z>1; if(behind){ nx=-nx; ny=-ny; }
      on=!behind&&Math.abs(nx)<0.94&&Math.abs(ny)<0.88;
      if(!on){ if(planOn()&&fpK<0.5) return; const e=edgeMark(nx,ny,col,chosen||dest?1:0.8,W.timeTxt(min)); hits.push({x:e.x,y:e.y,r:16,i}); return; }
      x=(nx*0.5+0.5)*innerWidth; y=(-ny*0.5+0.5)*innerHeight; r=7; }
    /* the ping: it snaps in from wide and bright */
    const age=now-s.lit, pk=Math.exp(-age*5);
    /* and a flash where it answers: a soft burst and a glint */
    if(age<0.9&&i>=0){ const f=1-age/0.9, rr=6+age*60;
      sgx.save(); sgx.globalCompositeOperation='lighter';
      const g=sgx.createRadialGradient(x,y,0,x,y,rr); g.addColorStop(0,'rgba(255,255,255,'+(0.9*f*f).toFixed(3)+')'); g.addColorStop(0.25,col+Math.round(f*120).toString(16).padStart(2,'0')); g.addColorStop(1,col+'00');
      sgx.globalAlpha=1; sgx.fillStyle=g; sgx.beginPath(); sgx.arc(x,y,rr,0,TAU); sgx.fill();
      const L=14+46*f; sgx.lineWidth=1; sgx.strokeStyle='#FFFFFF'; sgx.globalAlpha=0.85*f*f;
      sgx.beginPath(); sgx.moveTo(x-L,y); sgx.lineTo(x+L,y); sgx.moveTo(x,y-L*0.55); sgx.lineTo(x,y+L*0.55); sgx.stroke();
      sgx.restore(); }
    const R=r*(1+2.2*pk), A=Math.min(1,0.55+0.45*pk+(chosen||dest?0.4:0));
    sgx.globalAlpha=A; sgx.strokeStyle=col; sgx.lineWidth=chosen||dest?1.4:1;
    corners(x,y,R,Math.max(4,R*0.45));
    if(chosen){ sgx.globalAlpha=0.35+0.15*Math.sin(t*3); sgx.strokeRect(x-R-4,y-R-4,(R+4)*2,(R+4)*2); }
    if(!shown){ sgx.globalAlpha=A; sgx.fillStyle=col; sgx.beginPath(); sgx.arc(x,y,1.6+pk*2,0,TAU); sgx.fill(); }
    if(s.rare&&!s.unknown){ sgx.globalAlpha=(0.4+0.25*Math.sin(t*2))*A; sgx.strokeStyle='#FFD98A'; sgx.setLineDash([1,5]);
      sgx.strokeRect(x-R-7,y-R-7,(R+7)*2,(R+7)*2); sgx.setLineDash([]); }
    if(pk>0.02){ sgx.globalAlpha=pk*0.6; sgx.strokeStyle=col; sgx.beginPath(); sgx.arc(x,y,R*(2.4-pk),0,TAU); sgx.stroke(); }
    /* the echo coming home: a bright tick running from the signal to the ship */
    if(age<0.9&&fpK<0.3){ _bp.set(0,0,0).project(camera); const ox=(_bp.x*0.5+0.5)*innerWidth, oy=(-_bp.y*0.5+0.5)*innerHeight;
      const k0=clamp(age/0.9,0,1), k1=clamp((age-0.12)/0.9,0,1), e=q=>1-Math.pow(1-q,2);
      const ax=x+(ox-x)*e(k1), ay=y+(oy-y)*e(k1), bx=x+(ox-x)*e(k0), by=y+(oy-y)*e(k0);
      const g=sgx.createLinearGradient(ax,ay,bx,by); g.addColorStop(0,col+'00'); g.addColorStop(1,col);
      sgx.globalAlpha=0.9*(1-k0); sgx.strokeStyle=g; sgx.lineWidth=1.4; sgx.beginPath(); sgx.moveTo(ax,ay); sgx.lineTo(bx,by); sgx.stroke(); sgx.lineWidth=1; }
    /* words, unless the planet already has its own label */
    if(!shown){ const right=x>innerWidth*0.72, lx=right?x-R-8:x+R+8; let ly=y-R;
      while(placed.some(q=>Math.abs(q.x-lx)<150&&Math.abs(q.y-ly)<26)) ly+=26;
      placed.push({x:lx,y:ly});
      label(lx,ly,[(s.resume?'RESUME · ':'')+(s.unknown?(s.rare?'STRONG SIGNAL':'UNKNOWN SIGNAL'):(s.rare?'TITAN · ':'')+String(s.name).toUpperCase()),W.timeTxt(min)+' · '+W.lyTxt(d)+(i>=0?'  ['+(i+1)+']':'')],col,A,right); }
    hits.push({x,y,r:Math.max(16,R+8),i});
  });
  /* other rhooms, live: wherever they are. Off screen, an arrow at the edge with their name and how far */
  PEERS.heardList().forEach(({h:hh,p})=>{
    const q=PEERS.pos(p), d=D3(q,h), b=W.bearing(h.x,h.y,q.x,q.y), col=lite(p.hex||'#FFB070'), tt=farTxt(d);
    viewDir(h,q,_b).multiplyScalar(visR(Math.min(d,W.RANGE*1.15))); _bp.copy(_b).project(camera);
    let nx=_bp.x, ny=_bp.y; const behind=_bp.z>1; if(behind){ nx=-nx; ny=-ny; }
    if(behind||Math.abs(nx)>=0.94||Math.abs(ny)>=0.88){ edgeMark(nx,ny,col,0.95,p.name+' · '+tt); return; }
    const x=(nx*0.5+0.5)*innerWidth, y=(-ny*0.5+0.5)*innerHeight, pk=Math.exp(-(now-hh.lit)*4), R=8*(1+2*pk);
    sgx.globalAlpha=Math.min(1,0.75+0.25*pk); sgx.strokeStyle=col; sgx.lineWidth=1.3;
    sgx.beginPath(); sgx.moveTo(x,y-R); sgx.lineTo(x+R,y); sgx.lineTo(x,y+R); sgx.lineTo(x-R,y); sgx.closePath(); sgx.stroke();
    sgx.fillStyle=col; sgx.beginPath(); sgx.arc(x,y,2,0,TAU); sgx.fill();
    const ph=(t*0.5)%1; sgx.globalAlpha=(1-ph)*0.45; sgx.lineWidth=1; sgx.beginPath(); sgx.arc(x,y,R+3+ph*16,0,TAU); sgx.stroke();
    const right=x>innerWidth*0.72, lx=right?x-R-10:x+R+10; let ly=y-R;
    while(placed.some(o=>Math.abs(o.x-lx)<150&&Math.abs(o.y-ly)<26)) ly+=26;
    placed.push({x:lx,y:ly});
    label(lx,ly,[p.name,'LIVE · '+W.lyTxt(d)+' · '+tt],col,0.95,right);
  });
  /* home: no marker in the view (the readout, top left, already gives it) */
  sgx.globalAlpha=1;
}
/* click a bracket to pick it */
glc.addEventListener('pointerup',e=>{ if(!down0||Math.hypot(e.clientX-down0.x,e.clientY-down0.y)>5) return;
  let best=null, bd=1e9; hits.forEach(q=>{ const d=Math.hypot(e.clientX-q.x,e.clientY-q.y); if(d<q.r&&d<bd&&q.i>=0){ bd=d; best=q; } });
  if(best) choose(best.i); });


/* ---- nav (fps-lab) ---- */
/* ---------- the readout, bottom left: where you are, the core, where you look, and a compass ----------
   10 Nov: in the style of Sojourner's bearings panel. The compass is the galactic plane seen at a tilt,
   north up: the bright arrow is where you are looking, the faint one points at the core, a diamond on the rim
   marks the course while travelling. Up and down (+Z) lift the arrows off the plane. */
let navAt=0, navMode='idle', tripAt=0;
const Compass=(()=>{
  const cv=$('navC'); if(!cv) return {tick(){}};
  const cx=cv.getContext('2d'), fw=new V3();
  let W=0, H=0, dpr=1, hb=null, he=0, last='', live='#FFB070', liveAt=-9;
  const angTo=(a,b)=>{ let d=(b-a)%TAU; if(d>Math.PI) d-=TAU; if(d<-Math.PI) d+=TAU; return d; };
  function tick(t,dt){
    if(!cv.offsetParent) return;
    const w=cv.clientWidth, h=cv.clientHeight, r=Math.min(2,devicePixelRatio||1);
    if(w!==W||h!==H||r!==dpr){ W=w; H=h; dpr=r; cv.width=Math.round(w*r); cv.height=Math.round(h*r); last=''; }
    if(t-liveAt>0.5){ liveAt=t; live=getComputedStyle(document.documentElement).getPropertyValue('--live').trim()||'#FFB070'; }
    /* where we look: the camera's heading on the plane (0 = north, clockwise) and how far up or down */
    camera.getWorldDirection(fw);
    const b=Math.atan2(fw.x,fw.z), e=Math.asin(clamp(fw.y,-1,1)), k=Math.min(1,dt*8);
    hb=hb==null?b:hb+angTo(hb,b)*k; he+=(e-he)*k;
    const h0=herePos(), cr=Math.hypot(h0.x,h0.y,h0.z||0)||1;
    const core=[-h0.x/cr,-h0.y/cr,-(h0.z||0)/cr];
    const crs=J.mode==='trip'&&J.dest?J.dest.bearing:null;
    const key=[hb.toFixed(3),he.toFixed(3),core.map(v=>v.toFixed(3)).join(),crs==null?'':crs.toFixed(3),live,W,H].join('|');
    if(key===last) return; last=key;
    draw(core,crs);
  }
  function draw(core,crs){
    const g=cx; g.setTransform(dpr,0,0,dpr,0,0); g.clearRect(0,0,W,H);
    const ox=W/2, oy=H*0.56, R=Math.min(W*0.4,H*0.95), K=0.36, Z=R*0.62;
    /* east, north, up to the screen */
    const P=(ex,ny,up)=>[ox+ex*R,oy-ny*R*K-up*Z];
    const ell=(s,a)=>{ g.globalAlpha=a; g.beginPath(); g.ellipse(ox,oy,R*s,R*s*K,0,0,TAU); g.stroke(); };
    g.lineWidth=1; g.strokeStyle='rgba(168,205,255,1)';
    ell(1,0.3); ell(0.64,0.2); ell(0.3,0.16);
    /* the plane's axes and ticks every 30 degrees */
    g.globalAlpha=0.14; g.beginPath(); g.moveTo(...P(-1,0,0)); g.lineTo(...P(1,0,0)); g.moveTo(...P(0,-1,0)); g.lineTo(...P(0,1,0)); g.stroke();
    g.globalAlpha=0.32; g.beginPath();
    for(let i=0;i<12;i++){ const a=i*Math.PI/6, s=Math.sin(a), c=Math.cos(a), q=i%3===0?0.9:0.94; g.moveTo(...P(s*q,c*q,0)); g.lineTo(...P(s,c,0)); }
    g.stroke();
    /* up: the vertical axis */
    g.globalAlpha=0.22; g.beginPath(); g.moveTo(ox,oy+Z*0.55); g.lineTo(ox,oy-Z*1.02); g.stroke();
    g.font='400 8px Kanit, sans-serif'; g.textAlign='center'; g.textBaseline='middle';
    g.globalAlpha=0.55; g.fillStyle='#A9B6C6'; g.fillText('+Z',ox+10,oy-Z*0.98);
    [['N',0,1],['E',1,0],['S',0,-1],['W',-1,0]].forEach(([l,x,y])=>{ const p=P(x*1.13,y*1.2,0);
      g.globalAlpha=l==='N'?0.95:0.45; g.fillStyle=l==='N'?live:'#A9B6C6'; g.fillText(l,p[0],p[1]); });
    /* the course, while travelling: a small diamond on the rim */
    if(crs!=null){ const p=P(Math.sin(crs),Math.cos(crs),0); g.globalAlpha=0.9; g.strokeStyle='#E9EFF7';
      g.beginPath(); g.moveTo(p[0],p[1]-4); g.lineTo(p[0]+4,p[1]); g.lineTo(p[0],p[1]+4); g.lineTo(p[0]-4,p[1]); g.closePath(); g.stroke(); }
    /* an arrow from the centre, along a direction (east, north, up) */
    const arrow=(d,len,col,a,wd,dash,head)=>{
      const p0=P(0,0,0), p1=P(d[0]*len,d[1]*len,d[2]*len), pf=P(d[0]*len,d[1]*len,0);
      if(Math.abs(d[2])>0.05){ g.globalAlpha=a*0.35; g.setLineDash([1,3]); g.strokeStyle=col; g.lineWidth=1;
        g.beginPath(); g.moveTo(...pf); g.lineTo(...p1); g.stroke(); }
      g.setLineDash(dash||[]); g.globalAlpha=a; g.strokeStyle=col; g.lineWidth=wd;
      g.beginPath(); g.moveTo(...p0); g.lineTo(...p1); g.stroke(); g.setLineDash([]);
      const ang=Math.atan2(p1[1]-p0[1],p1[0]-p0[0]), hl=head;
      if(Math.hypot(p1[0]-p0[0],p1[1]-p0[1])>hl){ g.fillStyle=col; g.beginPath(); g.moveTo(...p1);
        g.lineTo(p1[0]-hl*Math.cos(ang-0.45),p1[1]-hl*Math.sin(ang-0.45)); g.lineTo(p1[0]-hl*Math.cos(ang+0.45),p1[1]-hl*Math.sin(ang+0.45)); g.closePath(); g.fill(); }
      return p1; };
    /* the core: faint, dashed, labelled */
    const cp=arrow(core,0.92,'#E9EFF7',0.42,1,[3,3],5);
    g.globalAlpha=0.5; g.fillStyle='#E9EFF7'; g.font='400 7.5px Kanit, sans-serif';
    const lx=cp[0]+(cp[0]>=ox?14:-14); g.fillText('CORE',lx,cp[1]);
    /* where we look: bright, in the room's colour */
    const ce=Math.cos(he), dir=[Math.sin(hb)*ce,Math.cos(hb)*ce,Math.sin(he)];
    g.shadowColor=live; g.shadowBlur=8; arrow(dir,0.8,live,1,1.6,null,7); g.shadowBlur=0;
    /* the rhoom, at the centre */
    g.globalAlpha=1; g.fillStyle=live; g.beginPath(); g.moveTo(ox,oy-3.5); g.lineTo(ox+3,oy); g.lineTo(ox,oy+3.5); g.lineTo(ox-3,oy); g.closePath(); g.fill();
    g.globalAlpha=1;
  }
  return {tick};
})();
const NAV_ARW='<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2 8L8 2M3.6 2H8v4.4"/></svg>';
const NAV_DOT='<svg viewBox="0 0 10 10" aria-hidden="true"><circle cx="5" cy="5" r="3.6"/><circle cx="5" cy="5" r="1" fill="currentColor"/></svg>';
const navRow=(ic,k,v)=>'<div class="nr"><span class="nk">'+ic+k+'</span><span class="nv">'+v+'</span></div>';
let navLast=0;
function navTick(t){
  Compass.tick(t,Math.min(0.1,Math.max(0,t-navLast))); navLast=t;
  if(t-navAt<0.25) return; navAt=t;
  /* nothing heard yet: a quiet SPACE · SCAN, low in the middle */
  { const hEl=$('scanHint'), G=window.RH_GATE;
    if(hEl) hEl.classList.toggle('on',!RJ.guest&&!J.sig.some(s=>!s.resume)&&J.mode!=='trip'&&!Scan.on&&!Chart.on&&!(G&&G.zgoal>0.5)); }
  const h=herePos(), cd=Math.hypot(h.x,h.y,h.z||0);
  const f=v=>(v<0?'−':'')+Math.abs(v).toFixed(2);
  const fw=camera.getWorldDirection(new V3()), lb=Math.atan2(fw.x,fw.z), le=Math.round(Math.asin(clamp(fw.y,-1,1))*180/Math.PI);
  /* space weather (11 Dec) leads: it is what the sky is showing */
  let html=(window.RH_WX_ROW?window.RH_WX_ROW():'')+navRow(NAV_ARW,'pos','<b>'+f(h.x)+' · '+f(h.y)+' · '+f(h.z||0)+'</b><u>LY</u>')+
    navRow(NAV_DOT,'core','<i>'+W.lyTxt(cd)+'</i><u>RIM '+W.lyTxt(Math.max(0,W.RG-cd))+'</u>')+
    navRow(NAV_ARW,'look','<b>'+W.deg(lb<0?lb+TAU:lb)+'</b><u>/</u><b>'+(le>=0?'+':'−')+Math.abs(le)+'°</b>');
  if(J.mode==='trip'&&J.dest){ const d=D3(J.dest,h); html+=navRow(NAV_ARW,'course','<b>'+W.deg(J.dest.bearing)+'</b><u>'+W.lyTxt(d)+' TO GO</u>'); }
  else html+=navRow(NAV_ARW,'course','<u>— · AT REST</u>');
  /* 8 Dec: the live count moved to the name pill in the room */
  if(J.mode!==navMode){ navMode=J.mode; PEERS.beat(); }
  const el=$('nav'); if(el._h!==html){ el._h=html; el.innerHTML=html; }
}


/* ---- chart (fps-lab) ---- */
/* ---------- the chart: the galaxy as far as you have heard it ----------
   North (+y) is up. Range rings are in time, not distance. Anything inside a scan's reach is on it,
   as an unknown square, until you go there. Pick any one and set a course. */
const Chart=(()=>{
  const el=$('map'), cv=$('mapCv'), cx=cv.getContext('2d');
  let on=false, vx=0, vy=0, sc=80, sel=null, hov=null, drag=null, moved=false, raf=0, shown=[];
  const RINGS=[15,30,60,120,180];
  const CHART_KEEP=1-(+(new URLSearchParams(location.search).get('keep')||0.25));   /* share of unknown signals the chart shows; ?keep=0.5 for half */
  let FH={x:0,y:0,z:0}; const fx=o=>flatK(o,FH)[0], fy=o=>flatK(o,FH)[1];
  /* what is drawn in the middle: you (or where you dragged to), sliding to the core as you zoom right out */
  let dvx=0, dvy=0;
  const sx=x=>innerWidth/2+(x-dvx)*sc, sy=y=>innerHeight/2-(y-dvy)*sc;
  /* the farthest out the chart goes: the whole galaxy in view, with room for its words round the rim */
  const minSc=()=>Math.max(1e-4,(Math.min(innerWidth,innerHeight)/2-52)/W.RG);
  let follow=true;   /* centred on you, through zooming and travelling, until you drag the chart away */
  function fit(){ const h=herePos(); vx=h.x; vy=h.y; sc=Math.min(innerWidth,innerHeight)*0.4/W.RANGE; follow=true; }
  function open(){ if(on) return; on=true; el.classList.add('on'); fit(); sel=null; hov=null; paintSel(); Snd.chart(true); busy(); loop(); }
  function close(){ if(!on) return; on=false; el.classList.remove('on'); cancelAnimationFrame(raf); Snd.chart(false); }
  let selAt=0;
  function loop(){ if(!on) return; draw(); if(sel&&sel.peer&&performance.now()-selAt>1000){ selAt=performance.now(); paintSel(); } raf=requestAnimationFrame(loop); }
  /* the places on the chart: inside the reach of any scan, cell by cell, once each */
  function heard(x0,y0,x1,y1,act){
    const R=W.RANGE, cells=new Set(), out=[], fresh=new Set(), scans=NAV.s.scans.filter(q=>q.x>x0-R&&q.x<x1+R&&q.y>y0-R&&q.y<y1+R);
    scans.forEach(q=>{ const qz=q.z||0; for(let cx_=Math.floor(Math.max(x0,q.x-R))-1;cx_<=Math.floor(Math.min(x1,q.x+R))+1;cx_++)
      for(let cy_=Math.floor(Math.max(y0,q.y-R))-1;cy_<=Math.floor(Math.min(y1,q.y+R))+1;cy_++)
        for(let cz_=Math.floor(qz-R)-1;cz_<=Math.floor(qz+R)+1;cz_++) cells.add(cx_+','+cy_+','+cz_); });
    if(cells.size>60000) return{scans,out,fresh};
    cells.forEach(k=>{ const [a,b,c]=k.split(',').map(Number); W.cell(a,b,c).forEach(o=>{
      let inn=false, old=false;
      for(const q of scans){ if(D3s(q,o)<=R*R){ inn=true; if(q!==act){ old=true; break; } } }
      if(inn){ out.push(o); if(!old) fresh.add(o.id); } }); });
    return{scans,out,fresh};
  }
  /* ---------- the scan, on the chart ----------
     The same pulse as in the room, seen from above: a wave runs out across the chart from where you scanned,
     at exactly the pace the scan hears things, so each signal's box snaps in as the crest touches it.
     The crest lifts and pushes everything it passes (grid, rings, squares, the trail, home), lights a fine mesh
     as it goes, and leaves a trough and a faint echo behind. Places only this scan hears stay dark until it reaches them. */
  let RP=null, labs=[];
  function ripple(){
    const wv=Scan.wave(); if(!wv||wv.k>1.12) return null;
    const R=wv.ly*sc, w=clamp(R*0.085+9,10,64);
    return{ox:sx(fx(wv.org)),oy:sy(fy(wv.org)),org:wv.org,ly:wv.ly,R,R2:wv.ly2*sc,w,k:wv.k,
      amp:Math.min(1,wv.t*6)*(1-ss(0.55,1.1,wv.k))};
  }
  function hgt(r){
    const u=(r-RP.R)/RP.w, u2=(r-RP.R2)/(RP.w*0.8);
    return RP.amp*(Math.exp(-u*u)-0.3*Math.exp(-(u+1.9)*(u+1.9))+0.2*Math.exp(-u2*u2));
  }
  /* a point on the chart, as the wave moves it: pushed outward and lifted toward you */
  function wp(X,Y){
    if(!RP) return[X,Y,0];
    const dx=X-RP.ox, dy=Y-RP.oy, r=Math.hypot(dx,dy)||1e-6, h=hgt(r), push=h*RP.w*0.5;
    return[X+dx/r*push,Y+dy/r*push-h*RP.w*0.85,h];
  }
  /* a line through the wave: bent where it passes, and lit by how high it is lifted */
  function wline(path,bk,x0,y0,x1,y1,seg,kb){
    const L=Math.hypot(x1-x0,y1-y0), n=Math.max(1,Math.ceil(L/seg));
    let p=wp(x0,y0); if(path) path.moveTo(p[0],p[1]);
    for(let i=1;i<=n;i++){ const q=wp(x0+(x1-x0)*i/n,y0+(y1-y0)*i/n);
      if(path) path.lineTo(q[0],q[1]);
      const hh=(p[2]+q[2])*0.5*kb; if(hh>0.05){ const b=Math.min(4,Math.floor(hh*5)); bk[b].moveTo(p[0],p[1]); bk[b].lineTo(q[0],q[1]); }
      p=q; }
  }
  /* words come through like a signal decoding: typed in, the last few letters still scrambling */
  const GLY='ABCDEFGHJKLMNPQRSTUVWXYZ0123456789·';
  function tw(str,a,cps){ if(a<=0) return ''; const n=Math.floor(a*cps); if(n>=str.length) return str;
    let o=str.slice(0,n); for(let i=n;i<Math.min(str.length,n+3);i++) o+=str[i]===' '?' ':GLY[Math.floor(Math.random()*GLY.length)]; return o; }
  function corners(X,Y,r,len){ cx.beginPath(); [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([a,b])=>{ const cxx=X+a*r, cyy=Y+b*r; cx.moveTo(cxx,cyy-b*len); cx.lineTo(cxx,cyy); cx.lineTo(cxx-a*len,cyy); }); cx.stroke(); }
  /* one of the five, snapping in when the wave reaches it */
  function drawSig(s,k,X,Y,hh,t,h,small){
    const lc=s.resume?'#FFB070':s.unknown?(s.rare?'#FFD98A':'#D8E6F5'):lite(s.col||s.hue);
    const age=Math.max(0,t-s.lit), pop=Math.min(1,age/0.45), e=1-Math.pow(1-pop,3), A=Math.min(1,age*7);
    const d=D3(s,h), r=6*(1+2.4*(1-e))*(1+hh*0.5);
    /* the return: a sonar ring off it, a white flash, and a trace back to where you scanned from */
    if(age<1.1){ const f=1-age/1.1;
      cx.strokeStyle=lc; cx.lineWidth=1; cx.globalAlpha=f*0.85; cx.beginPath(); cx.arc(X,Y,6+age*64,0,TAU); cx.stroke();
      cx.globalAlpha=f*0.35; cx.beginPath(); cx.arc(X,Y,6+age*30,0,TAU); cx.stroke();
      if(age<0.35){ cx.globalAlpha=1-age/0.35; cx.fillStyle='#FFFFFF'; cx.beginPath(); cx.arc(X,Y,2+5*(1-age/0.35),0,TAU); cx.fill(); }
      const O=sx(h.x), P=sy(h.y); cx.globalAlpha=f*0.4; cx.setLineDash([2,4]); cx.beginPath(); cx.moveTo(X,Y); cx.lineTo(O,P); cx.stroke(); cx.setLineDash([]); }
    /* the box: spins and closes in on the place */
    cx.globalAlpha=A*0.95; cx.strokeStyle=lc; cx.lineWidth=1.2+hh*0.8;
    cx.save(); cx.translate(X,Y); cx.rotate((1-e)*Math.PI*0.5); corners(0,0,r,3+2*(1-e)); cx.restore();
    cx.lineWidth=1;
    if(!small){
      const l1=(k+1)+' · '+(s.resume?'RESUME · ':'')+(s.unknown?(s.rare?'STRONG SIGNAL':'UNKNOWN SIGNAL'):(s.rare?'TITAN · ':'')+String(s.name).toUpperCase());
      const l2=W.timeTxt(W.minutes(d))+' · '+W.lyTxt(d)+' · '+elevTxt(h,s);
      /* the label goes where it does not cover another: right, left, then a step down or up */
      const lw=Math.max(cx.measureText(l1).width,cx.measureText(l2).width)+4, lh=22;
      const tries=[[1,0],[-1,0],[1,16],[-1,16],[1,-16],[-1,-16],[1,32],[-1,32],[1,-32],[-1,-32]];
      let best=tries[0];
      for(const tr of tries){ const bx=tr[0]>0?X+r+6:X-r-6-lw, by=Y-9+tr[1];
        if(!labs.some(q=>bx<q.x+q.w&&bx+lw>q.x&&by<q.y+q.h&&by+lh>q.y)){ best=tr; break; } }
      const bx=best[0]>0?X+r+6:X-r-6-lw, by=Y-9+best[1]; labs.push({x:bx,y:by,w:lw,h:lh});
      if(best[1]){ cx.strokeStyle=lc; cx.globalAlpha=A*0.35; cx.beginPath(); cx.moveTo(X+(best[0]>0?r:-r),Y); cx.lineTo(best[0]>0?bx-2:bx+lw+2,by+9); cx.stroke(); }
      cx.textAlign=best[0]>0?'left':'right'; const tx=best[0]>0?bx:bx+lw;
      cx.globalAlpha=A; cx.fillStyle=lc; cx.fillText(tw(l1,age-0.1,36),tx,by+10);
      cx.fillStyle='rgba(169,182,198,0.9)'; cx.fillText(tw(l2,age-0.3,40),tx,by+21); }
    cx.globalAlpha=1;
  }
  function draw(){
    const dpr=Math.min(2,devicePixelRatio||1), w=innerWidth, hh=innerHeight;
    if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(hh*dpr)){ cv.width=Math.round(w*dpr); cv.height=Math.round(hh*dpr); }
    cx.setTransform(dpr,0,0,dpr,0,0); cx.clearRect(0,0,w,hh);
    const t=performance.now()/1000, h=herePos(), N=NAV.s; FH=h;
    if(follow){ vx=h.x; vy=h.y; }
    const mS=minSc(); if(sc<mS) sc=mS;
    { const k=clamp((mS*3-sc)/(mS*2),0,1), e=k*k*(3-2*k); dvx=vx*(1-e); dvy=vy*(1-e); }
    const x0=dvx-w/2/sc, x1=dvx+w/2/sc, y0=dvy-hh/2/sc, y1=dvy+hh/2/sc;
    RP=ripple(); labs=[];
    const act=RP?N.scans[N.scans.length-1]:null;
    const {scans,out,fresh}=heard(x0,y0,x1,y1,act);
    /* where you have listened: the scans' reach, as one soft shape (the new one grows with the wave) */
    cx.fillStyle='rgba(120,160,255,0.035)'; cx.beginPath();
    scans.forEach(q=>{ const r=(q===act?Math.min(W.RANGE,RP.ly):W.RANGE)*sc; if(r<=0) return; cx.moveTo(sx(fx(q))+r,sy(fy(q))); cx.arc(sx(fx(q)),sy(fy(q)),r,0,TAU); }); cx.fill();
    /* the galaxy is round: a disc at your height; the grid stays inside it */
    const RRim=Math.sqrt(Math.max(0,W.RG*W.RG-(h.z||0)*(h.z||0))), gcx=sx(0), gcy=sy(0), gR=RRim*sc;
    cx.save(); cx.beginPath(); cx.arc(gcx,gcy,Math.max(gR,0.1),0,TAU); cx.clip();
    /* a grid, a light-year a square close in, ten further out, a hundred from far away */
    const step=sc>22?1:sc>3?10:sc>0.05?100:1000;
    if(!RP){
      cx.strokeStyle='rgba(168,205,255,0.05)'; cx.lineWidth=1; cx.beginPath();
      for(let gx=Math.floor(x0/step)*step;gx<=x1;gx+=step){ cx.moveTo(sx(gx),0); cx.lineTo(sx(gx),hh); }
      for(let gy=Math.floor(y0/step)*step;gy<=y1;gy+=step){ cx.moveTo(0,sy(gy)); cx.lineTo(w,sy(gy)); }
      cx.stroke();
    } else {
      /* the wave through the grid: the lines bend over the crest, and a finer mesh lights up where it is high */
      const base=new Path2D(), bk=[0,1,2,3,4].map(()=>new Path2D());
      for(let gx=Math.floor(x0/step)*step;gx<=x1;gx+=step) wline(base,bk,sx(gx),-40,sx(gx),hh+40,9,1);
      for(let gy=Math.floor(y0/step)*step;gy<=y1;gy+=step) wline(base,bk,-40,sy(gy),w+40,sy(gy),9,1);
      const f=step/4, rx=RP.R+RP.w*3;
      for(let gx=Math.floor((dvx+(RP.ox-rx-w/2)/sc)/f)*f;sx(gx)<=RP.ox+rx;gx+=f) wline(null,bk,sx(gx),Math.max(-40,RP.oy-rx),sx(gx),Math.min(hh+40,RP.oy+rx),9,0.55);
      for(let gy=Math.floor((dvy-(RP.oy+rx-hh/2)/sc)/f)*f;sy(gy)>=RP.oy-rx;gy+=f) wline(null,bk,Math.max(-40,RP.ox-rx),sy(gy),Math.min(w+40,RP.ox+rx),sy(gy),9,0.55);
      cx.lineWidth=1; cx.strokeStyle='rgba(168,205,255,0.05)'; cx.stroke(base);
      bk.forEach((p,b)=>{ cx.strokeStyle='rgba(191,227,255,'+((b+0.5)/5*0.7).toFixed(3)+')'; cx.stroke(p); });
      /* the crest itself: a glowing ring with radar ticks, lifted off the chart, a soft wake inside it, and an echo */
      if(RP.R>2){
        const g=cx.createRadialGradient(RP.ox,RP.oy-RP.amp*RP.w*0.3,RP.R*0.45,RP.ox,RP.oy-RP.amp*RP.w*0.3,RP.R);
        g.addColorStop(0,'rgba(120,170,255,0)'); g.addColorStop(1,'rgba(150,200,255,'+(0.07*RP.amp).toFixed(3)+')');
        cx.fillStyle=g; cx.beginPath(); cx.arc(RP.ox,RP.oy-RP.amp*RP.w*0.3,RP.R,0,TAU); cx.fill();
        const ring=(rr,lw,col,a)=>{ const n=Math.max(48,Math.min(220,Math.round(rr*0.5))); cx.beginPath();
          for(let i=0;i<=n;i++){ const A=i/n*TAU, q=wp(RP.ox+Math.cos(A)*rr,RP.oy+Math.sin(A)*rr); i?cx.lineTo(q[0],q[1]):cx.moveTo(q[0],q[1]); }
          cx.lineWidth=lw; cx.strokeStyle=col; cx.globalAlpha=a; cx.stroke(); cx.globalAlpha=1; };
        cx.save(); cx.shadowColor='rgba(150,205,255,0.9)'; cx.shadowBlur=18;
        ring(RP.R,2.2,'#BFE3FF',0.85*RP.amp); cx.restore();
        ring(RP.R,9,'#BFE3FF',0.07*RP.amp);
        ring(RP.R,1,'#FFFFFF',0.9*RP.amp);
        if(RP.R2>4) ring(RP.R2,1,'#BFE3FF',0.28*RP.amp);
        cx.strokeStyle='#BFE3FF'; cx.globalAlpha=0.55*RP.amp; cx.beginPath();
        for(let i=0;i<90;i++){ const A=i/90*TAU, a=wp(RP.ox+Math.cos(A)*(RP.R-3),RP.oy+Math.sin(A)*(RP.R-3)), b=wp(RP.ox+Math.cos(A)*(RP.R+(i%9?3:8)),RP.oy+Math.sin(A)*(RP.R+(i%9?3:8)));
          cx.moveTo(a[0],a[1]); cx.lineTo(b[0],b[1]); } cx.stroke(); cx.globalAlpha=1;
      }
    }
    cx.restore();
    /* the galaxy's rim at your height: past it there is nothing */
    { const rr=Math.sqrt(Math.max(0,W.RG*W.RG-(h.z||0)*(h.z||0)))*sc; if(rr>4){ cx.setLineDash([6,6]); cx.strokeStyle='rgba(255,176,112,0.35)'; cx.lineWidth=1;
      cx.beginPath(); cx.arc(sx(0),sy(0),rr,0,TAU); cx.stroke(); cx.setLineDash([]);
      cx.fillStyle='rgba(255,176,112,0.6)'; cx.textAlign='center'; cx.font='400 8px Kanit, sans-serif'; cx.fillText('RIM',sx(0),sy(0)-rr-6);
      cx.beginPath(); cx.arc(sx(0),sy(0),3,0,TAU); cx.fill(); cx.fillText('CORE',sx(0),sy(0)+14);
      /* and past the rim, written round it: the far reaches */
      if(rr>70&&rr<Math.max(w,hh)*1.6){ const txt='THE FAR REACHES ...', Rt=rr+18;
        cx.save(); cx.font='400 10px Kanit, sans-serif'; if('letterSpacing' in cx) cx.letterSpacing='0px';
        cx.fillStyle='rgba(169,182,198,0.6)'; cx.textAlign='center'; cx.textBaseline='middle';
        const ws=[...txt].map(c=>cx.measureText(c).width+3.2), tot=ws.reduce((a,b)=>a+b,0)/Rt;
        let a=Math.PI/2+tot/2;
        [...txt].forEach((c,i)=>{ a-=ws[i]/2/Rt; cx.save(); cx.translate(sx(0)+Math.cos(a)*Rt,sy(0)+Math.sin(a)*Rt); cx.rotate(a-Math.PI/2); cx.fillText(c,0,0); cx.restore(); a-=ws[i]/2/Rt; });
        cx.restore(); } } }
    /* range rings round the room, in time: they ride the wave and brighten as it crosses them */
    const hx0=sx(h.x), hy0=sy(h.y), H=wp(hx0,hy0), hx=H[0], hy=H[1];
    const ringAt=r=>{ if(!RP) return{r,cy:hy0,b:0}; const g=hgt(r); return{r:r+g*RP.w*0.5,cy:hy0-g*RP.w*0.85,b:Math.max(0,g)}; };
    cx.setLineDash([2,5]); cx.font='400 8px Kanit, sans-serif'; if('letterSpacing' in cx) cx.letterSpacing='1.6px';
    RINGS.forEach(m=>{ const r0=m*W.LYM*sc; if(r0<14) return; const R=ringAt(r0);
      cx.strokeStyle='rgba(191,227,255,'+Math.min(1,(m===180?0.32:0.16)+R.b*0.7).toFixed(3)+')'; cx.beginPath(); cx.arc(hx0,R.cy,R.r,0,TAU); cx.stroke();
      cx.fillStyle='rgba(169,182,198,'+Math.min(1,0.7+R.b*0.3).toFixed(3)+')'; cx.textAlign='left'; cx.fillText(W.timeTxt(m),hx0+R.r*0.707+4,R.cy-R.r*0.707-4); });
    cx.setLineDash([]);
    /* a compass on the outer ring */
    const rC0=W.RANGE*sc; if(rC0>40){ const RC=ringAt(rC0), rC=RC.r, cyC=RC.cy; cx.strokeStyle='rgba(191,227,255,'+Math.min(1,0.3+RC.b*0.6).toFixed(3)+')';
      for(let a=0;a<360;a+=10){ const A=a*Math.PI/180, l=a%90===0?9:a%30===0?5:3, s_=Math.sin(A), c_=-Math.cos(A);
        cx.beginPath(); cx.moveTo(hx0+s_*rC,cyC+c_*rC); cx.lineTo(hx0+s_*(rC+l),cyC+c_*(rC+l)); cx.stroke(); }
      cx.fillStyle='rgba(233,239,247,0.75)'; cx.textAlign='center'; cx.textBaseline='middle';
      [['N',0],['E',90],['S',180],['W',270]].forEach(([n,a])=>{ const A=a*Math.PI/180; cx.fillText(n,hx0+Math.sin(A)*(rC+20),cyC-Math.cos(A)*(rC+20)); });
      cx.textBaseline='alphabetic'; }
    /* the line of where you have been, and the leg you are on */
    cx.strokeStyle='rgba(255,176,112,0.7)'; cx.lineWidth=1.2; cx.beginPath();
    N.trail.forEach((p,i)=>{ const q=wp(sx(fx(p)),sy(fy(p))); i?cx.lineTo(q[0],q[1]):cx.moveTo(q[0],q[1]); }); cx.lineTo(hx,hy); cx.stroke();
    if(J.mode==='trip'&&J.dest){ const q=wp(sx(fx(J.dest)),sy(fy(J.dest))); cx.setLineDash([3,4]); cx.lineDashOffset=-t*10; cx.strokeStyle='rgba(255,176,112,0.55)';
      cx.beginPath(); cx.moveTo(hx,hy); cx.lineTo(q[0],q[1]); cx.stroke(); cx.setLineDash([]); }
    /* home */
    const HM=wp(sx(fx(N.home)),sy(fy(N.home))), Hx=HM[0], Hy=HM[1]; cx.strokeStyle='#FFB070'; cx.globalAlpha=0.85;
    cx.beginPath(); cx.moveTo(Hx,Hy-6); cx.lineTo(Hx+6,Hy); cx.lineTo(Hx,Hy+6); cx.lineTo(Hx-6,Hy); cx.closePath(); cx.stroke();
    if(Math.hypot(Hx-hx,Hy-hy)>24){ cx.fillStyle='#FFB070'; cx.textAlign='left'; cx.fillText('HOME',Hx+10,Hy+3); } cx.globalAlpha=1;
    /* the places */
    const vis=new Set(N.visited), inScan=new Map(J.sig.map((s,i)=>[s.id,i]));
    shown=[]; const small=sc<26;
    const keepId=new Set([J.dest&&J.dest.id,N.course&&N.course.id].filter(Boolean));
    out.forEach(o=>{ let X=sx(fx(o)), Y=sy(fy(o)); if(X<-20||X>w+20||Y<-20||Y>hh+20) return;
      /* only the loudest quarter of unknown signals shows (9 Nov: "75% fewer"); the five, places you have been,
         where you are going and anything rare always do */
      if(o.sig<CHART_KEEP&&!o.rare&&!vis.has(o.id)&&!inScan.has(o.id)&&!keepId.has(o.id)&&!N.names[o.id]) return;
      /* heard only by this scan, and the wave has not got there yet: still dark */
      if(RP&&fresh.has(o.id)&&D3(o,RP.org)>RP.ly) return;
      let lift=0; if(RP){ const q=wp(X,Y); X=q[0]; Y=q[1]; lift=Math.max(0,q[2]); }
      shown.push({o,X,Y});
      if(vis.has(o.id)){ const D=NAMER.gen(o.seed); cx.fillStyle=D.cols[1]; cx.globalAlpha=0.9;
        cx.beginPath(); cx.arc(X,Y,(small?1.8:3)*(1+lift*0.6),0,TAU); cx.fill();
        if(!small){ cx.globalAlpha=0.7; cx.fillStyle='#E9EFF7'; cx.textAlign='left'; cx.fillText((N.names[o.id]||D.name).toUpperCase(),X+7,Y+3); }
        cx.globalAlpha=1; return; }
      const k=inScan.get(o.id);
      if(k!==undefined&&J.sig[k].lit>=0){ drawSig(J.sig[k],k,X,Y,lift,t,h,small); return; }
      /* heard by a scan, so named, but never been: a ring in its own colour, and its name */
      if(N.names[o.id]){ const D=NAMER.gen(o.seed); cx.strokeStyle=lite(D.cols[1]); cx.lineWidth=1; cx.globalAlpha=0.8;
        cx.beginPath(); cx.arc(X,Y,(small?1.8:3)*(1+lift*0.6),0,TAU); cx.stroke();
        if(!small){ cx.globalAlpha=0.55; cx.fillStyle='#E9EFF7'; cx.textAlign='left'; cx.fillText(((o.rare?'TITAN · ':'')+N.names[o.id]).toUpperCase(),X+7,Y+3); }
        cx.globalAlpha=1; return; }
      /* unknown: a small square, brighter the louder it is; something rare shimmers; the wave lights it as it passes */
      const dzh=(o.z||0)-(h.z||0), a=Math.min(1,(0.22+0.5*o.sig+(o.rare?0.2*Math.sin(t*2.4+o.seed):0))*(1-0.55*Math.min(1,Math.abs(dzh)/W.RANGE))*(dzh>0?1.15:0.85)+lift*0.8), z=1+lift*0.9;
      cx.strokeStyle='rgba(216,230,245,'+a.toFixed(3)+')';
      if(small){ cx.fillStyle=cx.strokeStyle; cx.fillRect(X-0.8*z,Y-0.8*z,1.6*z,1.6*z); } else cx.strokeRect(X-2.5*z,Y-2.5*z,5*z,5*z);
    });
    /* the unfinished course, if no scan has pinned it yet */
    { const C=N.course, p=C&&W.byId(C.id);
      if(p&&!J.sig.some(q=>q.id===C.id)){ const q=wp(sx(fx(p)),sy(fy(p))), X=q[0], Y=q[1], d=D3(p,h);
        cx.strokeStyle='#FFB070'; cx.lineWidth=1.2; corners(X,Y,6,3); cx.lineWidth=1;
        cx.fillStyle='#FFB070'; cx.textAlign='left'; cx.fillText('RESUME · '+W.timeTxt(W.minutes(d)),X+10,Y+3); } }
    /* live rhooms you have heard, wherever they are: each one pings in when it answers */
    PEERS.heardList().forEach(({h:hd,p})=>{ const q=PEERS.pos(p), col=lite(p.hex||'#FFB070'), d=D3(q,h);
      let X=sx(fx(q)), Y=sy(fy(q)); const age=Math.max(0,t-hd.lit);
      const lab=[p.name,'LIVE · '+W.lyTxt(d)+' · '+farTxt(d)];
      if(X>40&&X<w-40&&Y>70&&Y<hh-80){
        if(RP){ const r=wp(X,Y); X=r[0]; Y=r[1]; }
        const e=1-Math.pow(1-Math.min(1,age/0.45),3), r=7*(1+2*(1-e));
        cx.strokeStyle=col; cx.lineWidth=1.3; cx.globalAlpha=Math.min(1,age*7); cx.beginPath(); cx.moveTo(X,Y-r); cx.lineTo(X+r,Y); cx.lineTo(X,Y+r); cx.lineTo(X-r,Y); cx.closePath(); cx.stroke();
        if(age<1.1){ cx.globalAlpha=(1-age/1.1)*0.85; cx.beginPath(); cx.arc(X,Y,8+age*70,0,TAU); cx.stroke(); }
        const ph=(t*0.5)%1; cx.globalAlpha=(1-ph)*0.5*Math.min(1,age); cx.beginPath(); cx.arc(X,Y,9+ph*14,0,TAU); cx.stroke(); cx.globalAlpha=1; cx.lineWidth=1;
        if(Math.hypot(X-hx,Y-hy)>46||!small){ cx.textAlign='left'; cx.fillStyle=col; cx.fillText(tw(lab[0],age-0.1,36),X+12,Y-1); cx.fillStyle='rgba(169,182,198,0.9)'; cx.fillText(tw(lab[1],age-0.3,40),X+12,Y+11); }
        shown.push({o:{peer:p,id:'peer:'+p.id,x:q.x,y:q.y},X,Y});
      } else {
        const dx=X-w/2, dy=Y-hh/2, m=Math.max(Math.abs(dx)/(w/2-48),Math.abs(dy)/(hh/2-90),1e-6), ex=w/2+dx/m, ey=hh/2+dy/m, a=Math.atan2(dy,dx);
        const fl=age<0.6?1+2*(1-age/0.6):1;
        cx.save(); cx.translate(ex,ey); cx.rotate(a); cx.scale(fl,fl); cx.strokeStyle=col; cx.lineWidth=1.3; cx.beginPath(); cx.moveTo(-5,-6); cx.lineTo(3,0); cx.lineTo(-5,6); cx.stroke(); cx.restore();
        const right=ex>w/2; cx.textAlign=right?'right':'left'; cx.fillStyle=col; cx.fillText(tw(lab[0],age-0.1,36),ex+(right?-12:12),ey-1);
        cx.fillStyle='rgba(169,182,198,0.9)'; cx.fillText(tw(lab[1],age-0.3,40),ex+(right?-12:12),ey+11);
        shown.push({o:{peer:p,id:'peer:'+p.id,x:q.x,y:q.y},X:ex,Y:ey});
      } });
    /* the room itself: it flares as the pulse leaves */
    const fl=RP?Math.max(0,1-RP.k*3):0;
    const pr=4+1.5*Math.sin(t*2.2); cx.fillStyle='#FFB070'; cx.beginPath(); cx.arc(hx,hy,3+fl*3,0,TAU); cx.fill();
    cx.strokeStyle='rgba(255,176,112,0.5)'; cx.beginPath(); cx.arc(hx,hy,pr+4,0,TAU); cx.stroke();
    if(fl>0){ cx.globalAlpha=fl; cx.fillStyle='#FFFFFF'; cx.beginPath(); cx.arc(hx,hy,2+fl*6,0,TAU); cx.fill(); cx.globalAlpha=1; }
    /* hover and pick */
    [hov,sel].forEach(q=>{ if(q&&q.peer){ const c=PEERS.pos(q.peer); q.x=c.x; q.y=c.y; } });
    [hov,sel].forEach((q,k)=>{ if(!q) return; const P=wp(sx(fx(q)),sy(fy(q))), X=P[0], Y=P[1], r=k?11+Math.sin(t*3):9;
      cx.strokeStyle=k?'#FFFFFF':'rgba(255,255,255,0.7)'; cx.lineWidth=k?1.4:1; cx.globalAlpha=1;
      corners(X,Y,r,4);
      if(k){ cx.setLineDash([3,4]); cx.lineDashOffset=-t*12; cx.strokeStyle='rgba(255,255,255,0.45)';
        cx.beginPath(); cx.moveTo(hx,hy); cx.lineTo(X,Y); cx.stroke(); cx.setLineDash([]); }
      cx.lineWidth=1; });
    if(hov&&hov!==sel&&!hov.peer){ const P=wp(sx(fx(hov)),sy(fy(hov))), X=P[0], Y=P[1], d=D3(hov,h);
      cx.fillStyle='rgba(233,239,247,0.9)'; cx.textAlign='left';
      cx.fillText((vis.has(hov.id)||N.names[hov.id]?(N.names[hov.id]||NAMER.gen(hov.seed).name).toUpperCase():'UNKNOWN SIGNAL'),X+14,Y-4);
      cx.fillStyle='rgba(169,182,198,0.9)'; cx.fillText(W.timeTxt(W.minutes(d))+' · '+W.lyTxt(d),X+14,Y+9); }
    if('letterSpacing' in cx) cx.letterSpacing='0px';
    const nl=PEERS.heardList().length;
    $('mapSub').textContent=(scans.length?'NORTH IS UP · RINGS ARE TIME AT 1.2 LY AN HOUR':'NOTHING HEARD HERE YET · SCAN FIRST')+(nl?' · '+nl+' LIVE '+(nl>1?'RHOOMS':'RHOOM'):'');
    $('mapScan').classList.toggle('busy',!!Scan.on);
    $('mapHere').hidden=follow;   /* only there once you have dragged away */
  }
  function pickAt(X,Y){ let best=null, bd=14; shown.forEach(q=>{ const d=Math.hypot(q.X-X,q.Y-Y); if(d<bd){ bd=d; best=q.o; } }); return best; }
  /* the place within one trip that gets you closest to a rhoom: the next step toward them */
  function toward(p){
    const h=herePos(), q=PEERS.pos(p), seen=NAV.seen(); let best=null, bd=1e18;
    W.near(h.x,h.y,h.z,W.RANGE).forEach(o=>{ if(o.d<0.05||seen.has(o.id)) return; const r=D3(o,q); if(r<bd){ bd=r; best=o; } });
    return best;
  }
  function paintSel(){
    const box=$('mapSel'); if(!sel){ box.hidden=true; return; } box.hidden=false;
    if(sel.peer){ const h=herePos(), q=PEERS.pos(sel.peer), d=D3(q,h), st=toward(sel.peer);
      $('msN').textContent=sel.peer.name; $('msN').style.textTransform='none';
      $('msD').textContent='LIVE RHOOM · '+W.lyTxt(d)+' · '+farTxt(d)+' AWAY · BEARING '+W.deg(W.bearing(h.x,h.y,q.x,q.y));
      $('msGo').disabled=!st||J.mode==='trip'||!!RJ.guest;
      $('msGo').textContent=J.mode==='trip'?'on a trip':st?'head toward · '+W.timeTxt(W.minutes(st.d)):'nothing toward them';
      return; }
    $('msN').style.textTransform='';
    const h=herePos(), d=D3(sel,h), m=W.minutes(d), N=NAV.s, known=N.visited.includes(sel.id)||!!N.names[sel.id]||J.sig.some(s=>s.id===sel.id&&!s.unknown);
    const nm=known?(N.names[sel.id]||NAMER.gen(sel.seed).name).toUpperCase():'UNKNOWN SIGNAL';
    $('msN').textContent=nm;
    const far=m>180, here=d<0.02;
    $('msD').textContent=here?'YOU ARE HERE':W.timeTxt(m)+' · '+W.lyTxt(d)+' · BEARING '+W.deg(W.bearing(h.x,h.y,sel.x,sel.y))+' · '+elevTxt(h,sel)+(far?' · TOO FAR FOR ONE TRIP':'');
    $('msGo').disabled=far||here||J.mode==='trip'||!!RJ.guest;
    $('msGo').textContent=J.mode==='trip'?'on a trip':'set course';
  }
  function go(){
    if(!sel||J.mode==='trip') return;
    if(sel.peer){ const st=toward(sel.peer); if(!st) return; sel=st; }
    if(RJ.guest) return;
    const i=RJ.addSig(sel); if(i<0||!J.sig[i]) return;
    J.sig[i].lit=Math.max(0,J.sig[i].lit);
    if(J.sig[i].min>180) return;
    close(); RJ.nav.chosen=-1; choose(i); setTimeout(()=>RJ.setOff(),350);
  }
  cv.addEventListener('pointerdown',e=>{ drag={x:e.clientX,y:e.clientY,vx,vy}; moved=false; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove',e=>{
    if(drag){ const dx=e.clientX-drag.x, dy=e.clientY-drag.y; if(Math.hypot(dx,dy)>4){ moved=true; cv.classList.add('grab'); }
      if(moved){ follow=false; vx=drag.vx-dx/sc; vy=drag.vy+dy/sc; } }
    else hov=pickAt(e.clientX,e.clientY); });
  cv.addEventListener('pointerup',e=>{ cv.classList.remove('grab');
    if(drag&&!moved){ const p=pickAt(e.clientX,e.clientY); sel=p&&p!==sel?p:null; if(sel) Snd.tick(true); paintSel(); }
    drag=null; });
  cv.addEventListener('wheel',e=>{ e.preventDefault();
    const k=Math.exp(-e.deltaY*0.0015), ns=clamp(sc*k,minSc(),900);
    if(follow){ sc=ns; return; }   /* locked on you: zoom about your position */
    const wx=vx+(e.clientX-innerWidth/2)/sc, wy=vy-(e.clientY-innerHeight/2)/sc;
    sc=ns; vx=wx-(e.clientX-innerWidth/2)/sc; vy=wy+(e.clientY-innerHeight/2)/sc; },{passive:false});
  $('mapX').onclick=close; $('mapHere').onclick=()=>{ follow=true; }; $('msGo').onclick=go;
  $('mapScan').onclick=()=>{ Snd.ensure(); if(!Scan.on){ sel=null; paintSel(); Scan.fire(); } };
  return{open,close,get on(){ return on; },get view(){ return{vx,vy,sc,follow}; }};
})();

/* ---- mini (fps-lab) ---- */
const Mini=(()=>{
  /* drawn the way the room's journey module draws its chart (Orbit view): flat and top down with nothing picked;
     pick a signal and it tips back with that place straight up the map, swaying a little. Places stand on dashed
     stems at their real height above or below you. Tap a signal to pick it; tap anywhere else for the big chart. */
  let cv=null, x=null;
  let near=[], nearAt=-99, nearScans=-1, W2=0, H2=0, PW=0, PH=0, CY=0, tc=0, last=0, sway=0, hits=[], tags=[], pings=[], hov=-1;
  let FH={x:0,y:0,z:0}; const F=o=>flatK(o,FH);
  const view={x:0,y:0,s:60,yaw:0,pitch:0,cy:0.5}, ROOM='#FFB070', PITCH=0.82;
  const rgbOf=h=>{ const n=parseInt(String(h).slice(1),16); return isNaN(n)?[255,176,112]:[n>>16&255,n>>8&255,n&255]; };
  const rgba=(hex,a,mix)=>{ const c=rgbOf(hex), k=mix||0;
    return 'rgba('+Math.round(c[0]+(255-c[0])*k)+','+Math.round(c[1]+(255-c[1])*k)+','+Math.round(c[2]+(255-c[2])*k)+','+Math.max(0,a).toFixed(3)+')'; };
  const hsh=(a,b,c)=>{ const s=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453; return s-Math.floor(s); };
  const colOf=s=>s.resume?'#FFB070':s.unknown?(s.rare?'#FFD98A':'#D8E6F5'):lite(s.col||s.hue);
  const nameOf=s=>(s.unknown?(s.rare?'strong signal':'unknown'):s.name);
  /* world (LY) to the box: turn by yaw, tip back by pitch, a touch of perspective. h lifts off the plane, in pixels */
  function P(px,py,h){
    const dx=(px-view.x)*view.s, dy=(py-view.y)*view.s, c=Math.cos(view.yaw), s=Math.sin(view.yaw);
    const rx=dx*c-dy*s, ry=dx*s+dy*c, sp=Math.sin(view.pitch), cp=Math.cos(view.pitch);
    const den=1+ry*sp/(PH*2.6), k=den>0.2?1/den:0;
    return [PW/2+rx*k, CY-(ry*cp+(h||0)*sp)*k, k];
  }
  const up=o=>((o.z||0)-(view.z||0))*view.s;   /* height above your own plane, at map scale */
  const inside=q=>q[2]>0&&q[0]>-20&&q[0]<PW+20&&q[1]>-20&&q[1]<PH+20;
  const seg=(a,b)=>{ x.beginPath(); x.moveTo(a[0],a[1]); x.lineTo(b[0],b[1]); x.stroke(); };
  function ringPath(px,py,r,n){ x.beginPath(); for(let i=0;i<=n;i++){ const a=i/n*TAU, q=P(px+Math.cos(a)*r,py+Math.sin(a)*r); i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]); } }
  /* a starfield hashed from the coordinates, so it never runs out */
  function dust(level,alpha){
    const cs=Math.pow(2,level), half=Math.max(PW,PH)/view.s*(view.pitch>0.05?3.4:0.85);
    const x0=Math.floor((view.x-half)/cs), x1=Math.ceil((view.x+half)/cs), y0=Math.floor((view.y-half)/cs), y1=Math.ceil((view.y+half)/cs);
    if((x1-x0)*(y1-y0)>16000) return;
    for(let i=x0;i<=x1;i++) for(let j=y0;j<=y1;j++){
      if(hsh(i,j,level)>0.55) continue;
      const q=P(i*cs+hsh(j,i,level+7)*cs,j*cs+hsh(i+3,j,level)*cs); if(!inside(q)) continue;
      const b=hsh(i,j,level+13), a=alpha*(0.16+0.55*b*b)*Math.min(1,q[2]*1.1);
      x.fillStyle='rgba(205,220,255,'+a.toFixed(3)+')'; const z=b>0.85?1.4:0.9; x.fillRect(q[0]-z/2,q[1]-z/2,z,z);
    }
  }
  function haze(level,alpha){
    const cs=Math.pow(2,level), half=Math.max(PW,PH)/view.s*(view.pitch>0.05?3.4:0.85);
    const x0=Math.floor((view.x-half)/cs)-1, x1=Math.ceil((view.x+half)/cs)+1, y0=Math.floor((view.y-half)/cs)-1, y1=Math.ceil((view.y+half)/cs)+1;
    if((x1-x0)*(y1-y0)>1600) return;
    for(let i=x0;i<=x1;i++) for(let j=y0;j<=y1;j++){
      if(hsh(i,j,level+50)>0.22) continue;
      const q=P(i*cs+hsh(j,i,level+51)*cs,j*cs+hsh(i,j,level+52)*cs), rad=cs*view.s*(0.45+0.5*hsh(i,j,level+53))*q[2];
      if(rad<1) continue;
      const hu=Math.floor(hsh(i,j,level+54)*360), g=x.createRadialGradient(q[0],q[1],0,q[0],q[1],rad);
      g.addColorStop(0,'hsla('+hu+',60%,55%,'+(0.07*alpha).toFixed(3)+')'); g.addColorStop(1,'hsla('+hu+',60%,55%,0)');
      x.save(); x.translate(q[0],q[1]); x.scale(1,Math.max(0.3,Math.cos(view.pitch))); x.translate(-q[0],-q[1]);
      x.fillStyle=g; x.beginPath(); x.arc(q[0],q[1],rad,0,TAU); x.fill(); x.restore();
    }
  }
  /* a place: a ring where it meets your plane, a dashed stem up (or down) to it, a glowing orb */
  function place(o,hue,size,alpha){
    const g=P(...F(o),0), top=P(...F(o),up(o));
    x.strokeStyle=rgba(hue,0.35*alpha,0.3); x.lineWidth=0.8;
    x.save(); x.translate(g[0],g[1]); x.scale(1,Math.max(0.05,Math.cos(view.pitch))); x.beginPath(); x.arc(0,0,size*1.6*g[2],0,TAU); x.restore(); x.stroke();
    if(Math.abs(top[1]-g[1])>1.5){ x.setLineDash([1.5,2.5]); x.strokeStyle=rgba(hue,0.45*alpha,0.3); seg(g,top); x.setLineDash([]); }
    x.shadowColor=hue; x.shadowBlur=8; x.fillStyle=rgba(hue,alpha,0.3);
    x.beginPath(); x.arc(top[0],top[1],size*top[2],0,TAU); x.fill(); x.shadowBlur=0;
    return top;
  }
  function room(px,py){
    const br=0.85+0.15*Math.sin(performance.now()/900), g=x.createRadialGradient(px,py,0,px,py,10);
    g.addColorStop(0,rgba(ROOM,0.55*br,0.2)); g.addColorStop(1,rgba(ROOM,0));
    x.fillStyle=g; x.beginPath(); x.arc(px,py,10,0,TAU); x.fill();
    x.fillStyle='rgba(255,255,255,.95)'; x.beginPath(); x.arc(px,py,1.9,0,TAU); x.fill();
  }
  /* words: two lines, nudged clear of each other, most important first */
  function label(t,px,py,a,align){
    x.font='400 8px Kanit,sans-serif'; if('letterSpacing' in x) x.letterSpacing='1.2px';
    x.textAlign=align||'left'; x.textBaseline='middle'; x.shadowColor='rgba(2,3,7,.9)'; x.shadowBlur=4;
    x.fillStyle='rgba(233,239,247,'+a.toFixed(3)+')'; x.fillText(String(t).toUpperCase(),px,py); x.shadowBlur=0;
  }
  const tag=(pri,px,py,a1,t1,a2,t2,align)=>tags.push({pri,x:px,y:py,a1,t1,a2,t2,align});
  function placeTags(w,h){
    tags.sort((a,b)=>a.pri-b.pri); const put=[];
    x.font='400 8px Kanit,sans-serif'; if('letterSpacing' in x) x.letterSpacing='1.2px';
    tags.forEach(q=>{
      const tw=Math.max(x.measureText(String(q.t1).toUpperCase()).width,q.t2?x.measureText(String(q.t2).toUpperCase()).width:0), th=q.t2?20:10;
      if(q.align!=='right'&&q.x+tw>w-8){ q.align='right'; q.x-=18; }
      if(q.align==='right'&&q.x-tw<8){ q.align='left'; q.x+=18; }
      for(const dy of [0,13,-13,24,-24]){
        const x0=q.align==='right'?q.x-tw:q.x, y0=q.y+dy-6;
        if(y0<4||y0+th>h-14||x0<4||x0+tw>w-4) continue;
        if(put.some(r=>x0<r[2]&&x0+tw>r[0]&&y0<r[3]&&y0+th>r[1])) continue;
        put.push([x0-3,y0-1,x0+tw+3,y0+th+1]);
        label(q.t1,q.x,q.y+dy-1,q.a1,q.align); if(q.t2) label(q.t2,q.x,q.y+dy+9,q.a2,q.align);
        return;
      }
    });
    tags=[];
  }
  /* the places charted round you, refreshed now and then (the same keep rule as the chart) */
  function gather(h){
    const R=W.RANGE, sc=NAV.s.scans.filter(q=>D3(q,h)<R*2.3);
    near=W.near(h.x,h.y,h.z||0,R*1.25).filter(o=>(o.sig>=0.75||o.rare||NAV.s.visited.includes(o.id))&&sc.some(q=>D3s(q,o)<=R*R));
  }

  function draw(c,ctx){
    if(c!==cv){ cv=c; x=ctx||c.getContext('2d'); bind(); }
    const now=performance.now()/1000;
    const dt=last?Math.min(0.1,now-last):0.016; if(dt<1/40&&last) return; last=now; tc+=dt;
    const dpr=Math.min(2,devicePixelRatio||1), w=cv.clientWidth, h=cv.clientHeight; if(!w||!h) return;
    if(Math.round(w*dpr)!==cv.width||Math.round(h*dpr)!==cv.height){ W2=cv.width=Math.round(w*dpr); H2=cv.height=Math.round(h*dpr); }
    x.setTransform(dpr,0,0,dpr,0,0); x.clearRect(0,0,w,h); PW=w; PH=h;
    const p=herePos(), N=NAV.s, trip=J.mode==='trip'&&J.dest; FH=p;
    if(now-nearAt>3||N.scans.length!==nearScans){ nearAt=now; nearScans=N.scans.length; gather(p); }
    /* where it points: the picked signal, or where you are going */
    const sel=trip?J.dest:(J.chosen>=0?J.sig[J.chosen]:null);
    const sf=sel&&F(sel), tilted=!!sel&&Math.hypot(sf[0]-p.x,sf[1]-p.y)>1e-4;
    sway+=dt;
    const head=N.trail.length>1?(()=>{ const a=N.trail[N.trail.length-2], b=N.trail[N.trail.length-1]; return Math.hypot(b.x-a.x,b.y-a.y)>1e-4?Math.atan2(b.y-a.y,b.x-a.x):Math.PI/2; })():Math.PI/2;
    const gYaw=Math.PI/2-(tilted?Math.atan2(sf[1]-p.y,sf[0]-p.x):head)+(tilted?0.1*Math.sin(sway*0.35):0);
    const gPitch=tilted?PITCH:0, ke=Math.min(1,dt*5);
    /* frame from the room: a 45 minute leg up the map is the least it shows; everything heard fits, above you or below */
    const cg=Math.cos(gYaw), sg=Math.sin(gYaw), cpg=Math.cos(gPitch), spg=Math.sin(gPitch);
    const ref=45*W.LYM; let rxM=ref*0.5, uMax=ref*cpg, uMin=-ref*0.25*cpg;
    const fitTo=(dx,dy,dz)=>{ const rx=dx*cg-dy*sg, ry=dx*sg+dy*cg, u=ry*cpg+dz*spg; rxM=Math.max(rxM,Math.abs(rx)); uMax=Math.max(uMax,u); uMin=Math.min(uMin,u); };
    const pts=[]; if(trip) pts.push(J.dest,J.from); J.sig.forEach(s=>{ if(s.lit>=0) pts.push(s); });
    pts.forEach(o=>{ const f=F(o); fitTo(f[0]-p.x,f[1]-p.y,(o.z||0)-(p.z||0)); });
    const gs=Math.max(8,Math.min(900,(w/2-26)/rxM,(h-44)/(uMax-uMin)));
    const gCy=clamp((h/2+(uMax+uMin)/2*gs)/h,0.3,0.8);
    view.pitch+=(gPitch-view.pitch)*ke; view.cy+=(gCy-view.cy)*ke;
    view.yaw+=Math.atan2(Math.sin(gYaw-view.yaw),Math.cos(gYaw-view.yaw))*ke;
    CY=h*view.cy;
    const e=Math.min(1,dt*4);
    view.x+=(p.x-view.x)*e; view.y+=(p.y-view.y)*e; view.z=p.z||0; view.s*=Math.pow(gs/view.s,e);

    x.save(); x.beginPath(); x.roundRect(0,0,w,h,12); x.clip();
    x.fillStyle='rgba(5,7,13,.32)'; x.fillRect(0,0,w,h);
    /* the ground: haze, dust, and dashed rings out to the edge */
    const step=[0.05,0.1,0.25,0.5,1,2,5,10,25,50].find(v=>v*view.s>=34)||100;
    const lv=Math.log2(34/view.s)+1, l0=Math.floor(lv), f=lv-l0;
    haze(l0+3,1-f); haze(l0+4,f); dust(l0-1,1-f); dust(l0,1);
    const reach=Math.max(PW,PH)/view.s*(view.pitch>0.05?3.4:0.85), nR=Math.min(40,Math.ceil(reach/step));
    x.lineWidth=0.8; x.setLineDash([1,3]);
    for(let i=1;i<=nR;i++){ x.strokeStyle='rgba(168,205,255,'+(0.1*Math.max(0.4,1-0.6*i/nR)).toFixed(3)+')'; ringPath(p.x,p.y,step*i,72); x.stroke(); }
    x.setLineDash([]);
    /* the scan going out */
    const wv=Scan.wave&&Scan.wave(); if(wv&&wv.k<1.1){ x.strokeStyle='rgba(225,240,255,'+(0.6*(1-ss(0.5,1.1,wv.k))).toFixed(3)+')'; x.lineWidth=1.2; ringPath(...F(wv.org),wv.ly,72); x.stroke(); }
    /* charted places: faint points at their height */
    near.forEach(o=>{ const q=P(...F(o),up(o)); if(!inside(q)) return;
      const v=N.visited.includes(o.id); x.fillStyle=v?'rgba(233,239,247,.5)':o.rare?'rgba(255,217,138,.45)':'rgba(168,205,255,.26)';
      const z=v?1.6:1.1; x.fillRect(q[0]-z/2,q[1]-z/2,z,z); });
    hits=[];
    const c0=P(...F(p),0), march=-tc*14;
    /* where you have been: solid, fading with age */
    const T=N.trail, n0=Math.max(0,T.length-60); x.lineWidth=1;
    for(let i=n0+1;i<T.length;i++){ const k=(i-n0)/Math.max(1,T.length-n0);
      x.strokeStyle='rgba(255,255,255,'+(0.06+0.3*k).toFixed(3)+')'; seg(P(...F(T[i-1]),up(T[i-1])),P(...F(T[i]),up(T[i]))); }
    if(T.length&&!trip){ const q=T[T.length-1]; if(Math.hypot(q.x-p.x,q.y-p.y)>1e-6){ x.strokeStyle='rgba(255,255,255,.3)'; seg(P(...F(q),up(q)),c0); } }
    /* home, where it began */
    { const q=P(...F(N.home),up(N.home)); if(inside(q)){ x.strokeStyle=rgba(ROOM,0.7); x.lineWidth=1; x.beginPath(); x.moveTo(q[0],q[1]-3); x.lineTo(q[0]+3,q[1]); x.lineTo(q[0],q[1]+3); x.lineTo(q[0]-3,q[1]); x.closePath(); x.stroke(); } }
    /* the leg you are on: travelled solid in the room's colour, the rest marching on toward it */
    if(trip){ const d=J.dest, a=P(...F(J.from),up(J.from)), b=P(...F(d),up(d));
      x.strokeStyle=rgba(ROOM,0.75,0.3); x.lineWidth=1.2; seg(a,c0);
      x.setLineDash([2,4]); x.lineDashOffset=march; x.strokeStyle='rgba(255,255,255,.4)'; x.lineWidth=1; seg(c0,b); x.setLineDash([]); x.lineDashOffset=0; }
    /* lines out to what the scan heard; the picked one marches */
    J.sig.forEach((s,i)=>{ if(s.lit<0) return; const on=i===J.chosen, c=colOf(s);
      x.setLineDash([1.5,4]); x.lineDashOffset=on?march:0; x.strokeStyle=rgba(c,on?0.7:hov===i?0.4:0.2,0.3); x.lineWidth=1;
      seg(c0,P(...F(s),up(s))); x.setLineDash([]); x.lineDashOffset=0; });
    if(trip){ const d=J.dest, c=colOf(d), at=place(d,c,2.6,0.95);
      x.strokeStyle=rgba(c,0.5+0.3*Math.sin(tc*3),0.2); x.lineWidth=1; x.beginPath(); x.arc(at[0],at[1],5.5,0,TAU); x.stroke();
      const left=Math.max(0,Math.round(d.min*(1-clamp(J.t/J.total,0,1))));
      hits.push({s:d,x:at[0],y:at[1]}); tag(0,at[0]+9,at[1],0.92,d.unknown?'unknown':d.name,0.45,W.timeTxt(Math.max(1,left))+' to go','left'); }
    /* the signals, nearest last so they sit on top */
    J.sig.map((s,i)=>[s,i]).filter(([s])=>s.lit>=0).sort((a,b)=>b[0].d-a[0].d).forEach(([s,i])=>{
      const on=i===J.chosen, c=colOf(s), at=place(s,c,on?3.1:hov===i?2.8:2.4,on?1:hov===i?0.88:0.66);
      if(on){ x.strokeStyle=rgba(c,0.8,0.4); x.lineWidth=1; x.beginPath(); x.arc(at[0],at[1],6.5,0,TAU); x.stroke(); }
      if(on||hov===i){ const dz=(s.z||0)-(p.z||0);
        tag(on?0:2,at[0]+9,at[1],0.92,nameOf(s),0.5,W.timeTxt(s.min)+' · '+W.lyTxt(s.d)+(Math.abs(dz)<0.05?'':dz>0?' above':' below'),'left'); }
      hits.push({i,s,x:at[0],y:at[1]});
    });
    /* a tapped place sends its signal out in rings */
    x.globalCompositeOperation='lighter';
    for(let i=pings.length-1;i>=0;i--){ const q=pings[i]; q.a+=dt; const at=P(...F(q.s),up(q.s));
      for(let j=0;j<3;j++){ const k=((q.a-j*0.35)%1.4)/1.4; if(q.a-j*0.35<0||q.a>3.4) continue;
        x.strokeStyle=rgba(q.c,(1-k)*0.7,0.3); x.lineWidth=1; x.beginPath(); x.arc(at[0],at[1],3+k*24,0,TAU); x.stroke(); }
      if(q.a>3.4) pings.splice(i,1); }
    room(c0[0],c0[1]);
    x.globalCompositeOperation='source-over';
    tag(1,c0[0]+11,c0[1],0.85,'here',0.4,trip?'en route':J.mode==='break'?'arrived':'resting','left');
    placeTags(w,h);
    /* corner: the scale, and the way into the big chart */
    x.font='400 7px Kanit,sans-serif'; if('letterSpacing' in x) x.letterSpacing='1.4px'; x.textBaseline='alphabetic';
    x.fillStyle='rgba(169,182,198,.45)'; x.textAlign='left'; x.fillText('RINGS '+W.lyTxt(step).replace(' LY','')+' LY',8,h-7);
    x.fillStyle=hovChart?'rgba(233,239,247,.9)':'rgba(169,182,198,.55)'; x.textAlign='right'; x.fillText('CHART · M',w-8,h-7);
    x.restore();
  }
  /* tap a signal: pick it, and it pings; tap anywhere else: the big chart */
  let hovChart=false;
  const hitAt=e=>{ const r=cv.getBoundingClientRect(), px=e.clientX-r.left, py=e.clientY-r.top;
    let best=null, bd=16; hits.forEach(q=>{ const d=Math.hypot(q.x-px,q.y-py); if(d<bd){ bd=d; best=q; } }); return best; };
  /* the journey shows its history on the same canvas: these only answer while the chart is what is drawn */
  const live=()=>!RJ.hist;
  function bind(){
    cv.addEventListener('click',e=>{ if(!live()) return; Snd.ensure(); const b=hitAt(e);
      if(!b){ Chart.open(); return; }
      pings.push({s:b.s,c:colOf(b.s),a:0}); Snd.glint();
      if(b.i!==undefined) choose(b.i); });
    cv.addEventListener('pointermove',e=>{ if(!live()) return; const b=hitAt(e), i=b&&b.i!==undefined?b.i:-1; hovChart=!b;
      cv.title=b?'':'Open the chart (M)'; if(i!==hov){ hov=i; markHov(); } });
    cv.addEventListener('pointerleave',()=>{ hovChart=false; if(hov!==-1){ hov=-1; markHov(); } });
  }
  const markHov=()=>document.querySelectorAll('#sigs button[data-i]').forEach(b=>b.classList.toggle('hv',+b.dataset.i===hov));
  return{draw,get hits(){ return hits; },hover(i){ hov=i; markHov(); },ping(i){ const q=J.sig[i]; if(q&&J.mode!=='trip') pings.push({s:q,c:colOf(q),a:0}); }};
})();

/* ---- fp (fps-lab) ---- */
/* picking a signal turns the view to face it (the zoom stays as it is) */
function faceSig(s){
  if(!s||fpK>0.5||CK.on) return; const d=viewDir(herePos(),s,new V3());
  turnTo={yaw:Math.atan2(d.x,d.z)+Math.PI+0.26,pitch:clamp(-Math.asin(clamp(d.y,-1,1))+0.1,-1.05,1.2)};
}

const FP=(()=>{
  const head=new V3(0,0,1), want=new V3(), _e=new V3(), _t=new V3(), _q=new V3(), _h=new V3();
  let yawO=0, pitO=0, engaged=false, tB=99, tK=99, spd=0, tt=0;
  /* Sojourner's envelopes: a boost kicks to full in 0.1 s, settles to about a third by 0.25 s and is gone by 0.6 s */
  const env=(t,pk,st,sg,du)=>t<0||t>=du?0:t<pk?t/pk:t<st?1+(sg-1)*(t-pk)/(st-pk):sg*(1-(t-st)/(du-st));
  const fx=lensPass({uniforms:{tDiffuse:{value:null},uIn:{value:1},uS0:{value:1},uCk:{value:0},uShape:{value:0},uCt:{value:0.055},uCb:{value:0.055},uRoom:{value:new THREE.Color(1,0.7,0.45)},uLean:{value:new THREE.Vector2()},uP:{value:0},uB:{value:0},uK:{value:0},uT:{value:0},uA:{value:1},uW:{value:0},uWF:{value:0},uWC:{value:new THREE.Color(1,0.7,0.45)},uC:{value:new THREE.Vector2(0.5,0.5)}},
    vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }',
    fragmentShader:`uniform sampler2D tDiffuse; uniform float uIn,uS0,uCk,uShape,uCt,uCb,uP,uB,uK,uT,uA,uW,uWF; uniform vec3 uRoom; uniform vec2 uLean; uniform vec3 uWC; uniform vec2 uC; varying vec2 vUv;
      float h3(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float vn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
        return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z)*2.0-1.0; }
      float fbm(vec3 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*vn(p); p*=2.03; a*=0.6; } return s; }
      void main(){
        vec2 asp=vec2(uA,1.0), c=uC, i=vUv-c;
        vec3 base=texture2D(tDiffuse,vUv).rgb, wo=base;
        if(max(uP,uK)>0.0005){
        /* the circular lens: the middle swells a little */
        float n=min(uA,1.0)*0.46, r=clamp(dot(i*asp,i*asp)/(n*n),0.0,1.0), o=1.0-r;
        vec2 uv=i*(1.0-smoothstep(0.0,0.8,uP)*0.68*o*o)+c;
        /* the quiet centre: nothing moves there */
        float mask=smoothstep(0.18,0.43,length(i*asp));
        /* the fractal warp, flowing slowly */
        vec3 q=vec3((uv-c)*asp*4.0,uT*0.15);
        vec2 w=vec2(fbm(q*0.7+vec3(7.1,19.3,3.7)),fbm(q*0.7+vec3(-3.3,5.9,11.2)));
        vec3 q2=q+vec3(w*2.5,0.0);
        uv+=vec2(fbm(q2),fbm(q2+vec3(31.7,-11.3,5.1)))*0.99*uP*mask*0.24/asp;
        /* the radial zoom, with the colours pulled apart and smeared along the rays */
        float z=0.144*uP-uK*0.18, k=0.06*uP+0.02*uK, T=uB*1.8;
        vec2 d=uv-c; vec3 col=vec3(0.0);
        for(int s=0;s<10;s++){ float E=(float(s)+0.5)/10.0*T;
          col.r+=texture2D(tDiffuse,d*exp(-(z+E+k))+c).r;
          col.g+=texture2D(tDiffuse,d*exp(-(z+E))+c).g;
          col.b+=texture2D(tDiffuse,d*exp(-(z+E-k))+c).b; }
        col/=10.0;
        col*=1.0+0.36*uP;
        col+=(fract(sin(dot(vUv*vec2(1234.5,678.9)+uT,vec2(12.9898,78.233)))*43758.5453)-0.5)*0.06*uP;
        wo=mix(base,col,smoothstep(0.0,0.065,max(uP,uK))*mask);
        }
        /* the window: a rounded opening a little in from the screen's edge; the view dims toward its frame,
           the frame is the dark of the room, softly lit in a neutral white, and the glass edge catches the light (and each ping) */
        vec2 pw=(vUv-0.5)*vec2(uA,1.0)+uLean*vec2(0.022,-0.016)*uCk, hw=mix(vec2(uA*0.5-0.05,0.44),vec2(uA*0.5,0.5)-uS0,uCk);
        bool cut=uCk>0.0&&uShape<1.5; float rr=cut?0.004:mix(0.09,0.04,uCk); vec2 qq=abs(pw)-hw+rr; float sd=length(max(qq,0.0))+min(max(qq.x,qq.y),0.0)-rr;
        vec2 ap=abs(pw); float cc=pw.y>0.0?uCt:uCb;
        if(cut) sd=max(sd,(ap.x+ap.y-(hw.x+hw.y-cc))*0.70711);
        float inW=1.0-smoothstep(-0.003,0.003,sd);
        wo*=1.0-0.6*smoothstep(-0.2,0.0,sd)*uW;
        vec3 warm=vec3(0.92,0.95,1.0);
        vec3 frame=vec3(0.026,0.027,0.03)+warm*0.06*exp(-max(sd,0.0)*28.0)+warm*0.035*smoothstep(0.5,-0.2,pw.y);
        frame+=uWC*uWF*0.18*exp(-max(sd,0.0)*16.0);
        if(uCk>0.0){
          vec2 lp=(pw-vec2(0.0,-hw.y-0.30))*vec2(0.5,1.0); float pool=exp(-dot(lp,lp)*7.0);
          float sy=pw.y+hw.y+0.028, sill=exp(-sy*sy*9000.0)*smoothstep(hw.x+0.08,hw.x-0.02,abs(pw.x));
          float under=smoothstep(0.0,-0.12,pw.y+hw.y)*smoothstep(hw.x+0.3,hw.x-0.1,abs(pw.x));
          frame+=uCk*(uRoom*(0.20*pool+0.05*under)+(warm*0.10+uRoom*0.12)*sill);
          frame*=mix(1.0,0.45+0.55*smoothstep(1.25,0.25,length(pw*vec2(0.75,1.0))),uCk);
          /* canopy: struts from the window's cut corners out to the screen's corners, lit along their edges */
          if(uShape>0.5&&uShape<1.5){
            vec2 cm=hw-vec2(cc*0.5), dr=normalize(vec2(uA*0.5,0.5)+0.02-cm), rel=ap-cm;
            float al=dot(rel,dr), d=abs(rel.x*dr.y-rel.y*dr.x), on=step(0.0,al)*step(0.0,sd);
            frame+=on*(warm*0.035*smoothstep(0.022,0.0,d)+warm*0.16*exp(-pow(d-0.017,2.0)*2.5e5)+warm*0.08*exp(-pow(d+0.017,2.0)*2.5e5))*exp(-al*1.4);
          }
        }
        wo=mix(wo,frame,(1.0-inW)*uW);
        wo+=(warm*mix(0.32,0.24,uCk)+uWC*uWF*1.3)*exp(-abs(sd)*190.0)*uW;
        wo+=warm*0.05*exp(-abs(sd+0.013)*700.0)*inW*uCk;
        wo+=vec3(0.55,0.62,0.75)*0.022*smoothstep(0.16,0.0,abs(pw.x*0.55+pw.y-0.12))*inW*uW;   /* a faint sheen on the glass */
        gl_FragColor=vec4(wo,1.0); }`});
  fx.enabled=false;
  /* dust streaming past: short lines in the camera's own space, flying at you */
  const NM=360, mp=new Float32Array(NM*6), mc=new Float32Array(NM*6), M=[];
  const seat=(m,far)=>{ const a=Math.random()*Math.PI*2, r=2.5+Math.pow(Math.random(),0.6)*26; m.x=Math.cos(a)*r; m.y=Math.sin(a)*r*0.8; m.z=far?-(150+Math.random()*30):-(2+Math.random()*178); m.b=0.4+Math.random()*0.6; };
  for(let i=0;i<NM;i++){ const m={}; seat(m,false); M.push(m); }
  const mg=new THREE.BufferGeometry(); mg.setAttribute('position',new THREE.BufferAttribute(mp,3)); mg.setAttribute('color',new THREE.BufferAttribute(mc,3));
  const motes=new THREE.LineSegments(mg,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}));
  motes.frustumCulled=false; motes.visible=false; const motesG=new THREE.Group(); motesG.add(motes); scene.add(motesG);   /* it rides with the camera */
  /* where the rhoom wants to face at rest: the place you picked (once the map is closed), else the world you are at */
  const _cw=new V3();
  function ckWant(){
    if(Chart.on) return null;
    const i=RJ.chosen, s=i>=0?J.sig[i]:null;
    if(s&&s.lit>=0) return viewDir(herePos(),s,_cw);
    if(J.mode==='break'&&slotCur.P&&slotCur.sig&&!slotCur.leaving) return _cw.copy(slotCur.dir);
    return null;
  }
  const _ce=new V3(), _cl=new V3(), _cr=new V3(), _pp=new V3(), _pl=new V3(), _pm=new THREE.Matrix4(), _pq=new THREE.Quaternion();
  function ckPlace(dt,e){
    /* the rhoom: turned so its front faces the heading, slid so the seat is at the origin */
    const sy=Math.sin(ckY), cy=Math.cos(ckY), R=X.roomWrap;
    R.rotation.set(0,ckY,0); R.position.set(-sy*CK.seat,0,-cy*CK.seat);
    RHOME.set(R.position.x,1.35,R.position.z);
    /* the eye leans a little after the cursor (the room shifts, the sky does not); leaning into the window it settles */
    const k=rate(dt,2.2); ckPar.x+=(ckPar.tx-ckPar.x)*k; ckPar.y+=(ckPar.ty-ckPar.y)*k;
    const q=CK.par*(1-e); _cr.set(-cy,0,sy);
    _ce.set(0,CK.eyeY,0).addScaledVector(_cr,-ckPar.x*0.16*q); _ce.y+=ckPar.y*0.09*q;
    const p=ckP+CK.pitch*(1-e)-ckPar.y*0.025*q, yw=ckY+ckPar.x*0.03*q;
    _cl.set(Math.sin(yw)*Math.cos(p),Math.sin(p),Math.cos(yw)*Math.cos(p)).multiplyScalar(100).add(_ce);
    camera.position.copy(_ce); camera.up.copy(Y); camera.lookAt(_cl);
    /* a turning rhoom leans into the turn, a touch */
    camera.rotateZ(clamp(ckV*0.05,-0.045,0.045));
  }
  /* the window's edges, for the page: --wi its margin, --lx/--ly the lean (the UI rides with the glass) */
  let ckCi=-1, ckCx=0, ckCy=0, ckOn=null, ckSh='', ckDk=null;
  function ckCss(ins,lx,ly,sh,ct,cb){
    const H=innerHeight, D=document.documentElement.style, i=ins*H, x=-lx*0.022*H, y=-ly*0.016*H;
    if(ckOn!==CK.on){ ckOn=CK.on; document.body.classList.toggle('ck',CK.on); }
    const dk=planOn(); if(dk!==ckDk){ ckDk=dk; document.body.classList.toggle('ckd',dk); }
    const k=sh+'|'+H; if(sh!=null&&k!==ckSh){ ckSh=k; [0,1,2].forEach(n=>document.body.classList.toggle('ckf'+n,n===sh));
      D.setProperty('--wct',(ct*H).toFixed(1)+'px'); D.setProperty('--wcb',(cb*H).toFixed(1)+'px'); }
    if(Math.abs(i-ckCi)>0.25){ ckCi=i; D.setProperty('--wi',i.toFixed(1)+'px'); D.setProperty('--wrad',(0.04*H).toFixed(1)+'px'); }
    if(Math.abs(x-ckCx)>0.2||Math.abs(y-ckCy)>0.2){ ckCx=x; ckCy=y; D.setProperty('--lx',x.toFixed(1)+'px'); D.setProperty('--ly',y.toFixed(1)+'px'); }
  }
  function ckReset(){ ckCss(0,0,0); X.roomWrap.rotation.set(0,0,0); X.roomWrap.position.set(0,0,0); RHOME.set(0,1.35,0); }
  function depart(){ engaged=false; camera.getWorldDirection(head); yawO=pitO=0; }
  function brake(){ if(fpK>0.2&&!CK.on){ tK=0; camYaw(Math.atan2(head.x,head.z)+Math.PI+0.32); camPitch(clamp(-Math.asin(clamp(head.y,-1,1))+0.12,-1.2,1.4)); camDist(16.8*2.3); } engaged=false; }
  let wf=0; const wc=new THREE.Color(1,0.7,0.45);
  function flash(c){ wf=1; wc.copy(c); }
  function update(dt,now,lookAt){
    const goal=J.mode==='trip'&&!!slotCur.P?1:0;
    fpK+=(goal-fpK)*rate(dt,goal?0.8:1.1); if(fpK<1e-4) fpK=0;
    const e=ss(0,1,fpK);
    /* the cockpit: the rhoom turns (a damped spring, so it starts and settles softly) to what it should face */
    if(CK.on){ const w=goal?slotCur.dir:ckWant();
      if(w){ const ty=Math.atan2(w.x,w.z), tp=Math.asin(clamp(w.y,-1,1)); let d=ty-ckY; d=Math.atan2(Math.sin(d),Math.cos(d));
        const wk=CK.w*(goal?1.6:1); if(SNAP){ ckY=ty; ckV=0; } else { ckV+=(wk*wk*d-2*wk*ckV)*dt; ckY+=ckV*dt; } ckP+=(tp-ckP)*rate(dt,0.9); }
      else ckV*=1-rate(dt,3);
      head.set(Math.sin(ckY)*Math.cos(ckP),Math.sin(ckP),Math.cos(ckY)*Math.cos(ckP)); }
    /* turn to face where we are going, level */
    if(goal&&!CK.on){ want.copy(slotCur.dir); head.lerp(want,rate(dt,1.0)).normalize();
      if(!engaged&&fpK>0.55&&head.angleTo(want)<0.06){ engaged=true; tB=0; Snd.engage(); } }
    if(goal&&CK.on&&!engaged&&fpK>0.55&&head.angleTo(slotCur.dir)<0.06){ engaged=true; tB=0; Snd.engage(); }
    tB+=dt; tK+=dt;
    spd+=((engaged&&goal?1:0)-spd)*rate(dt,engaged?0.6:1.6);
    const pulse=env(tB,0.1,0.25,0.36,0.6), brk=env(tK,0.1,0.22,0.32,0.6)*0.8;
    if(now-lastTouch>5){ yawO*=1-rate(dt,0.7); pitO*=1-rate(dt,0.7); }
    if(CK.on) ckPlace(dt,e);
    /* at the table: stand back behind it; setting off you glide in to the seat */
    if(planOn()){ const k=ss(0,0.85,e); Plan.pose(now,_pp,_pl); _pm.lookAt(_pp,_pl,Y); _pq.setFromRotationMatrix(_pm);
      camera.position.lerpVectors(_pp,camera.position,k); camera.quaternion.slerpQuaternions(_pq,camera.quaternion,k); }
    else if(e>0.0005){
      const hy=Math.atan2(head.x,head.z)+yawO, hp=clamp(Math.asin(clamp(head.y,-1,1))+pitO,-1.35,1.35);
      _q.set(Math.sin(hy)*Math.cos(hp),Math.sin(hp),Math.cos(hy)*Math.cos(hp));
      /* you sit at the window on the side you are heading */
      const eye=_h.set(head.x,0,head.z).normalize().multiplyScalar(2.7).add(RHOME);
      _e.copy(camera.position).lerp(eye,e); _e.y+=Math.sin(Math.PI*Math.min(1,e*1.15))*2.6*(1-e*0.3); _t.copy(lookAt).lerp(_q.multiplyScalar(30).add(eye),e);
      camera.position.copy(_e); camera.lookAt(_t);
    }
    const fov=(CK.on?lerp(CK.fovRest,CK.fovWin,e):lerp(42,62,e))+e*(pulse*7-brk*4);
    if(Math.abs(camera.fov-fov)>0.01){ camera.fov=fov; camera.updateProjectionMatrix(); }
    /* inside, the rhoom itself is out of sight */
    roomOut=CK.on?(planOn()?1-ss(0.4,0.85,e):0):e<0.003?1:ss(3.4,8,camera.position.distanceTo(RHOME))*(1-ss(0.6,0.95,e));   /* the room fades as you pass in through its wall; the window takes over */
    /* the lens */
    const P=e*(spd*0.62+pulse*0.95);
    tt+=dt*(0.4+P*2.2);
    fx.uniforms.uP.value=P; fx.uniforms.uB.value=0.02*P+0.12*pulse*e; fx.uniforms.uK.value=brk*e; fx.uniforms.uT.value=tt; fx.uniforms.uA.value=camera.aspect;
    /* the room shifts its view clear of the panels: the lens centres on where ahead really is */
    { const v=camera.view; fx.uniforms.uC.value.set(v&&v.enabled?0.5-v.offsetX/v.fullWidth:0.5,v&&v.enabled?0.5+v.offsetY/v.fullHeight:0.5); }
    wf=Math.max(0,wf-dt*0.9); fx.uniforms.uW.value=CK.on?(CK.plan?ss(0.5,0.88,e):1):ss(0.35,0.9,e); fx.uniforms.uIn.value=1; fx.uniforms.uS0.value=CK.on?(CK.plan?CK.winT:lerp(CK.win,CK.winT,ss(0,1,e))):0;
    const lq=CK.par*(1-e), sh=CK.shape|0, ct=sh===2?0:sh===1?0.032:0.055, cb=sh===2?0:sh===1?0.12:0.055;
    fx.uniforms.uShape.value=sh; fx.uniforms.uCt.value=ct; fx.uniforms.uCb.value=cb;
    ckCss(CK.plan?lerp(0.02,CK.winT,ss(0.5,0.88,e)):fx.uniforms.uS0.value,ckPar.x*lq,ckPar.y*lq,sh,ct,cb);
    fx.uniforms.uCk.value=CK.on?1:0; fx.uniforms.uLean.value.set(ckPar.x*lq,ckPar.y*lq);
    if(CK.on){ ckHueT-=dt; if(ckHueT<=0){ ckHueT=0.5; try{ fx.uniforms.uRoom.value.set(X.hex()); }catch(err){} } } fx.uniforms.uWF.value=wf*wf; fx.uniforms.uWC.value.copy(wc);
    fx.enabled=(CK.on&&!CK.plan)||P>0.003||brk*e>0.003||e>0.003;
    /* the dust */
    const v=e*(spd*70+pulse*260), mk=e*Math.min(1,spd+pulse);
    motes.visible=mk>0.01; motesG.position.copy(camera.position); motesG.quaternion.copy(camera.quaternion);
    if(motes.visible){ const len=0.3+v*0.035;
      M.forEach((m,i)=>{ m.z+=v*dt; if(m.z>-1.5) seat(m,true);
        const f=Math.min(1,(-m.z-1.5)/12)*Math.min(1,(180+m.z)/40)*m.b*mk*0.55;
        mp[i*6]=m.x; mp[i*6+1]=m.y; mp[i*6+2]=m.z; mp[i*6+3]=m.x; mp[i*6+4]=m.y; mp[i*6+5]=m.z-len;
        mc[i*6]=0.75*f; mc[i*6+1]=0.86*f; mc[i*6+2]=1.0*f; mc[i*6+3]=mc[i*6+4]=mc[i*6+5]=0; });
      mg.attributes.position.needsUpdate=true; mg.attributes.color.needsUpdate=true; }
    return e;
  }
  return{update,depart,brake,flash,fx,ckReset,get k(){ return fpK; }};
})();


/* ---------- thumbnails for the signal rows: one a go, so it never stalls a frame for long ---------- */
window.RH_THUMB_PEEK=s=>thumb.peek(s);
let thumbT=0;
function thumbs(t){
  if(t-thumbT<0.12) return; thumbT=t;
  const el=document.querySelector('#sigs .sg:not(.unk) .pt:not(.ok)'); if(!el) return;
  const b=el.parentElement, s={seed:+b.dataset.seed>>>0,rare:b.classList.contains('rare')?1:0};
  try{ el.style.backgroundImage='url('+thumb(s)+')'; }catch(e){} el.classList.add('ok');
}

/* ---------- following the journey: set off, arrival, a stop ---------- */
let jMode='idle', jKey='';
function follow(t,dt){
  const m=J.mode, d=J.dest, F=J.from;
  const key=m==='trip'&&d?d.id+'|'+(F?(+F.x).toFixed(4)+','+(+F.y).toFixed(4):''):'';
  if(m==='trip'&&d&&key!==jKey){
    /* set off: the planet we were resting at drops behind; the chosen one becomes the destination */
    if(slotCur.P&&!(slotCur.sig&&slotCur.sig.id===d.id)){ slotCur.leaving=true;
      if(jMode==='break'&&slotCur.sig){ slotCur.goal=1; slotCur.park=slotCur.dir.clone(); }   /* you were there: it falls away behind you */
      else slotCur.goal=0; }
    if(!(slotCur.sig&&slotCur.sig.id===d.id)){ const tmp=slotCur; slotCur=slotNext; slotNext=tmp; }
    if(!(slotCur.sig&&slotCur.sig.id===d.id&&slotCur.P)) slotShow(slotCur,d);
    slotCur.sig=d; slotCur.leaving=false; slotCur.park=null;
    slotCur.Dw=nearD(d)*(CK.on?ckG0(d.min):awayK(d.min*J.S)); slotCur.goal=1;
    J.mystery=!!d.unknown;
    Beams.reset(); Motion.depart(t); FP.depart(); if(jMode!=='trip') Snd.commit(); busy(6);
  }
  if(jMode==='trip'&&m!=='trip'){
    FP.brake(); busy(6);
    if(m==='break'){
      /* arrived: the planet's colour washes over the room for a breath */
      const a=RJ.arrived||slotCur.sig||{};
      slotCur.reveal=1; Beams.reset();
      wash.t=0; wash.home=false; wash.k=a.rare?1.5:1; wash.c.set(a.col||a.hue||'#a8cdff'); Motion.arrive(wash.c);
    } else { slotCur.goal=0; slotNext.goal=0; }   /* stopped short: the room stays where it got to */
  }
  if(jMode==='break'&&m==='idle'){ slotCur.goal=0; slotNext.goal=0; }
  /* a guest's journey arrives as copies: keep the planet on the newest one, so its name follows */
  if(m==='trip'&&d&&slotCur.sig&&slotCur.sig!==d&&slotCur.sig.id===d.id) slotCur.sig=d;
  jMode=m; jKey=key;
  followXP();
}
/* how many arrival distances out a world starts: sixty for a short trip (a point of light), a hundred for three hours.
   Closing at a steady speed, it stays small most of the way and swells over the last stretch */
const ckG0=m=>60+40*clamp(Math.log(Math.max(10,m)/10)/Math.log(18),0,1);
function journeyStep(dt,now){
  const Dn=nearD(slotCur.sig);
  if(J.mode==='trip'&&J.dest&&slotCur.sig&&slotCur.sig.id===J.dest.id){
    slotCur.reveal=1;   /* drawn from the moment you set off; its size is the distance left */
    const left=Math.max(0,J.total-J.t)/60;
    let g=awayK(left*(J.S||1));
    if(CK.on){ const tot=Math.max(1/60,J.total/60); g=1+(ckG0(tot)-1)*clamp(left/tot,0,1); slotCur.Dw=Dn*g; }
    else if(giant(J.dest)){ const Rw=planetR(J.dest), a=lerp(Math.asin(Rw/Dn),Math.asin(Rw/(Dn*60)),Math.log(g)/Math.log(60)); slotCur.Dw=Rw/Math.sin(a); }
    else slotCur.Dw=Dn*g;
    const h=herePos(); slotCur.posR=lerp(slotCur.Dw,visR(D3(J.dest,h)),ss(1.5,6,g)); }
  else if(slotCur.P&&!slotCur.leaving) slotCur.posR=null;
  if(J.mode==='break') slotCur.Dw+=(Dn-slotCur.Dw)*rate(dt,2);
  if(slotCur.leaving) slotCur.Dw*=1+dt*1.1;
  if(slotNext.leaving){ if(slotNext.park&&slotNext.sig) placeLeft(slotNext); else slotNext.Dw*=1+dt*1.1; }
  if(slotNext.P&&!slotNext.leaving&&slotNext.sig) slotNext.Dw=nearD(slotNext.sig)*farK(slotNext.sig.min);
}

/* ---------- the gauge: distance travelled, as XP, in the journey module ----------
   Focus hours are the XP; on screen they read as light-years (1.2 a focus hour). The bar runs from your last
   level to the next. While you travel the trip's distance waits beside the fill; on arrival (or when you stop:
   stopping loses nothing) it is paid in: a bead leaves the ring, the fill runs, the count rolls.
   The levels are plain for now: they are what the rhoom will be upgraded with. */
const LYH=K.LYH||1.2, fmtLY=K.fmtLY||(v=>v.toFixed(1));
const LV=[5,15,40,80,150,250,400,600,1000];
function band(h){
  h+=1e-7;
  if(h<5){ const lo=Math.floor(h); return{lo,hi:lo+1,cur:'LEVEL '+(lo+1),next:'LEVEL '+(lo+2),kind:lo+1<5?'small':'big'}; }
  if(h<1000){ let s=0; while(h>=LV[s+1]) s++; return{lo:LV[s],hi:LV[s+1],cur:'LEVEL '+(6+s),next:'LEVEL '+(7+s),kind:'big'}; }
  const k=Math.floor((h-1000)/100); return{lo:1000+k*100,hi:1100+k*100,cur:'LEVEL '+(14+k),next:'LEVEL '+(15+k),kind:(k+1)%10===0?'big':'small'};
}
const xcv=$('xpFx'), xcx=xcv?xcv.getContext('2d'):null, modEl=$('pomMod');
const XP={dep:null,hold:0,lvT:9,gain:0,gainT:9,sparks:[],tickF:new Map(),lastH:null,txt:{},g0:-9,geo:null};
let Hs=0, Ht=-1, jGuest=null;
const fmtH=h=>h<10?(Math.floor(h*10)/10).toFixed(1):Math.floor(h).toLocaleString('en-US');
function followXP(){
  /* the hours: the voyage log's focus time. Small rises are paid in; a big jump (joining a room) just lands */
  const ht=Math.max(0,(RJ.focus||0)/60);
  const gChange=jGuest!==null&&jGuest!==!!RJ.guest; jGuest=!!RJ.guest;
  if(Ht<0||gChange||ht<Ht-1e-6||(ht-Ht>24&&!XP.dep)){ Ht=ht; XP.dep=null; Hs=ht; XP.lastH=null; }
  else if(ht>Ht+1e-6){ deposit(ht-Ht); Ht=ht; }
}
function deposit(hrs){
  if(hrs<=1e-6) return;
  const from=XP.dep?XP.dep.to:Hs, to=from+hrs, segs=[];
  let a=from; while(a<to-1e-9){ const b=band(a), e=Math.min(to,b.hi); segs.push({a,b:e,up:e>=b.hi-1e-9?b:null}); a=e; }
  if(XP.dep){ XP.dep.segs.push(...segs); XP.dep.to=to; XP.dep.gain+=hrs*LYH; return; }
  XP.dep={to,segs,i:0,t:-0.6,gain:hrs*LYH};
}
function stepXP(dt){
  if(XP.hold>0){ XP.hold-=dt; return; }
  const D=XP.dep; if(!D) return;
  D.t+=dt; if(D.t<0) return;
  const g=D.segs[D.i], bd=band(g.a), dur=clamp((g.b-g.a)/(bd.hi-bd.lo)*2.4,0.5,1.9);
  const k=clamp(D.t/dur,0,1), e=1-Math.pow(1-k,3), h=lerp(g.a,g.b,e);
  if(h>Hs+1e-9) Hs=h;
  if(k>=1){ D.i++; D.t=0;
    if(g.up){ levelUp(g.up); XP.hold=g.up.kind==='big'?2.1:1.1; }
    if(D.i>=D.segs.length){ XP.gain=D.gain; XP.gainT=0; XP.dep=null; } }
}
function levelUp(b){ if(CK.on) return;
  XP.lvT=0;
  const big=b.kind==='big';
  const el=$('xpLv'); if(el){ el.textContent=b.next; XP.txt.xpLv=b.next; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); }
  if(modEl){ modEl.classList.remove('lvl'); void modEl.offsetWidth; modEl.classList.add('lvl'); }
  homeGlow.k=1; homeGlow.col.set(0xFFB070);
  wash.t=0; wash.home=true; wash.k=big?1.15:0.5; wash.c.set(0xFFB070);
  if(big&&X.say) X.say('> the rhoom levels up · '+b.next.toLowerCase());
  try{ X.levelSnd&&X.levelSnd(big); }catch(e){}
  const G=geo(); if(G) for(let k=0;k<(big?28:12);k++){ const a=Math.random()*TAU, v=(big?50:30)+Math.random()*(big?110:55);
    XP.sparks.push({x:G.x1,y:G.y,vx:Math.cos(a)*v-(big?40:20),vy:Math.sin(a)*v*0.55,t:0,life:0.5+Math.random()*0.8}); }
}
function geo(){
  if(XP.geo) return XP.geo;
  const tr=$('xpTrack'), rg=$('pomRing'); if(!xcv||!tr||!tr.offsetWidth||!modEl) return null;
  const mb=modEl.getBoundingClientRect(), tb=tr.getBoundingClientRect(), rb=rg?rg.getBoundingClientRect():tb;
  const dpr=Math.min(2,devicePixelRatio||1);
  if(xcv.width!==Math.round(mb.width*dpr)||xcv.height!==Math.round(mb.height*dpr)){ xcv.width=Math.round(mb.width*dpr); xcv.height=Math.round(mb.height*dpr); }
  XP.geo={W:mb.width,H:mb.height,dpr,x0:tb.left-mb.left+2,x1:tb.right-mb.left-5,y:tb.top-mb.top+tb.height/2,rx:rb.left-mb.left+rb.width/2,ry:rb.top-mb.top+rb.height/2};
  return XP.geo;
}
function drawXP(dt,t){
  stepXP(dt);
  if(!xcx) return;
  if(t-XP.g0>0.5){ XP.g0=t; XP.geo=null; }
  const G=geo(); if(!G) return;
  if(XP.lastH==null) XP.lastH=Hs;
  const j=RJ, H=Hs;
  const pend=XP.dep?Math.max(0,XP.dep.to-H):(j.mode==='focus'&&j.dest?j.dest.min*j.prog/60:0);
  const b=band(H);
  const set=(id,v,html)=>{ if(XP.txt[id]!==v){ XP.txt[id]=v; const e=$(id); if(!e) return; if(html) e.innerHTML=v; else e.textContent=v; } };
  if(XP.lvT>1.7) set('xpLv',b.cur);
  set('xpNx','<b>'+fmtLY(Math.max(0,b.hi-H-pend)*LYH)+' LY</b>to '+b.next.toLowerCase(),true);
  set('xpLy',fmtLY(H*LYH));
  const gainOn=XP.dep||XP.gainT<1.6, pv=gainOn?'+'+(XP.dep?XP.dep.gain:XP.gain).toFixed(2)+' LY':pend>1e-4?'+'+(pend*LYH).toFixed(2)+' LY':'';
  if(pv) set('xpPend',pv); if(XP.txt.pOn!==!!pv){ XP.txt.pOn=!!pv; const e=$('xpPend'); if(e) e.classList.toggle('on',!!pv); }
  set('xpH',fmtH(H)+' h focused'+(j.guest?' · the host':''));
  const c=xcx; c.setTransform(G.dpr,0,0,G.dpr,0,0); c.clearRect(0,0,G.W,G.H);
  const y=G.y, span=b.hi-b.lo, Xb=h=>G.x0+(G.x1-G.x0)*clamp((h-b.lo)/span,0,1);
  const ln=(xa,xb,yy=y)=>{ c.beginPath(); c.moveTo(xa,yy); c.lineTo(xb,yy); c.stroke(); };
  const glow=(x,yy,r,a)=>{ if(a<=0.003) return; const g=c.createRadialGradient(x,yy,0,x,yy,r);
    g.addColorStop(0,'rgba(255,214,170,'+Math.min(1,a)+')'); g.addColorStop(0.35,'rgba(255,176,112,'+Math.min(1,a*0.45)+')'); g.addColorStop(1,'rgba(255,176,112,0)');
    c.fillStyle=g; c.fillRect(x-r,yy-r,r*2,r*2); };
  const lv=XP.lvT; XP.lvT+=dt;
  const draw=lv<2.4?clamp((lv-0.6)/0.8,0,1):1, de=1-Math.pow(1-draw,3), xe=G.x0+(G.x1-G.x0)*de;
  c.lineCap='round';
  if(lv<0.95){ const k=clamp(lv/0.95,0,1), e=k*k;
    c.strokeStyle='rgba(255,200,150,'+(0.95*(1-k))+')'; c.lineWidth=2; c.shadowColor='#FFB070'; c.shadowBlur=12*(1-k);
    ln(G.x0+(G.x1-G.x0)*e,G.x1); c.shadowBlur=0; }
  if(draw>0){
    c.strokeStyle='rgba(168,205,255,.16)'; c.lineWidth=2; ln(G.x0,xe);
    for(let d=Math.ceil((b.lo+1e-6)/10)*10; d<b.hi-1e-6; d+=10){ const x=Xb(d); if(x>xe) break;
      const lit=H>=d-1e-6, pl=!lit&&H+pend>=d, f=XP.tickF.get(d), fk=f!=null?Math.max(0,1-(t-f)/1.3):0;
      c.fillStyle=lit?'rgba(255,176,112,.9)':pl?'rgba(255,176,112,.45)':'rgba(168,205,255,.3)';
      c.fillRect(x-0.5,y+5,1,3.5);
      if(fk>0) glow(x,y+2,8+18*(1-fk),fk*0.9); }
    const xf=Math.min(Xb(H),xe), xp=Math.min(Xb(H+pend),xe);
    if(xp>xf+0.6){ c.strokeStyle='rgba(255,176,112,.55)'; c.lineWidth=2; c.setLineDash([2,4]); c.lineDashOffset=t*16; ln(xf,xp); c.setLineDash([]);
      if(!XP.dep){ const pk=0.6+0.4*Math.sin(t*2.6); glow(xp,y,7,0.45*pk); } }
    if(xf>G.x0+0.4){ c.strokeStyle='#FFB070'; c.lineWidth=2; c.shadowColor='#FFB070'; c.shadowBlur=7; ln(G.x0,xf); c.shadowBlur=0;
      if(XP.dep&&XP.dep.t>=0&&XP.hold<=0){ glow(xf,y,13,0.95); c.fillStyle='#FFF3E2'; c.beginPath(); c.arc(xf,y,1.6,0,TAU); c.fill(); } }
    const near=clamp((H+pend-b.lo)/span,0,1);
    c.strokeStyle='rgba(255,'+Math.round(lerp(205,190,near))+','+Math.round(lerp(255,150,near))+','+(0.25+0.5*near*near)*draw+')';
    c.lineWidth=1; c.beginPath(); c.arc(G.x1+1,y,3,0,TAU); c.stroke();
  }
  if(lv<1.3){ const k=lv/1.3; glow(G.x1,y,10+70*Math.sqrt(k),(1-k)*1.3); }
  for(let i=XP.sparks.length-1;i>=0;i--){ const p=XP.sparks[i]; p.t+=dt; if(p.t>p.life){ XP.sparks.splice(i,1); continue; }
    p.vx*=1-Math.min(1,dt*2.4); p.vy*=1-Math.min(1,dt*2.4); p.x+=p.vx*dt; p.y+=p.vy*dt; const a=1-p.t/p.life;
    c.strokeStyle='rgba(255,214,170,'+a.toFixed(3)+')'; c.lineWidth=1; c.beginPath(); c.moveTo(p.x,p.y); c.lineTo(p.x-p.vx*0.05,p.y-p.vy*0.05); c.stroke(); }
  if(XP.dep&&XP.dep.t<0){ const k0=1+XP.dep.t/0.6, tx=Xb(H+Math.max(0,XP.dep.to-H)), cx=(G.rx+tx)/2, cy=Math.min(G.ry,y)-22;
    for(let q=12;q>=0;q--){ const k=clamp(k0-q*0.035,0,1), e=k*k*(3-2*k), u=1-e;
      const px=u*u*G.rx+2*u*e*cx+e*e*tx, py=u*u*G.ry+2*u*e*cy+e*e*y, a=(1-q/12)*Math.min(1,k0*4);
      if(q===0) glow(px,py,10,0.9*a); c.fillStyle='rgba(255,230,200,'+(a*0.8).toFixed(3)+')'; c.beginPath(); c.arc(px,py,q===0?1.8:1.1*(1-q/14),0,TAU); c.fill(); } }
  if(H>XP.lastH&&H-XP.lastH<10.0001) for(let d=Math.ceil(XP.lastH/10-1e-9)*10; d<=H+1e-9; d+=10){ if(d>XP.lastH+1e-9) XP.tickF.set(d,t); }
  XP.lastH=H;
  if(XP.gainT<9) XP.gainT+=dt;
}

/* ---------- the planet viewer: a world from the log, up close and turning (drag to turn it) ----------
   Its own small canvas and glow, the same worlds as out there. */
const Viewer=(()=>{
  const root=$('pview'); if(!root) return null;
  const cv=root.querySelector('canvas'), F=window.RH_FX, LOOK=new V3(0,0,0), DIST=6.4;
  let R=null, comp=null, kit=null, cam=null, P=null, raf=0, yaw=0.6, pit=0.3, vy=0.12, drag=null, last=0, opened=false, hideT=0;
  const _d=new V3();
  function setup(){
    if(R) return true;
    try{
      R=new THREE.WebGLRenderer({canvas:cv,antialias:true}); R.setPixelRatio(Math.min(2,devicePixelRatio||1)); R.outputColorSpace=THREE.SRGBColorSpace;
      kit=WorldKit(); cam=new THREE.PerspectiveCamera(40,1,0.05,100);
      if(F){ comp=new F.EffectComposer(R); comp.addPass(new F.RenderPass(kit.scene,cam));
        comp.addPass(new F.UnrealBloomPass(new THREE.Vector2(256,256),0.4,0.6,0.9)); comp.addPass(new F.ShaderPass(F.CopyShader)); }
      kit.scene.background=comp?new THREE.Color().setRGB(4/255,5/255,10/255,THREE.LinearSRGBColorSpace):new THREE.Color(0x04050A);
      return true;
    }catch(e){ R=null; return false; }
  }
  function size(){ const w=Math.max(64,cv.clientWidth||320); R.setSize(w,w,false); if(comp) comp.setSize(w,w);
    cam.aspect=1; cam.updateProjectionMatrix(); kit.PX.value=w*R.getPixelRatio()*0.5/Math.tan(20*Math.PI/180); }
  function drop(){ if(!P) return; kit.scene.remove(P.root); P.root.traverse(c=>{ if(c.geometry) c.geometry.dispose(); if(c.material) c.material.dispose(); }); P=null; }
  const lenT=m=>{ m=Math.round(m||0); return m<60?m+' min':Math.floor(m/60)+' h'+(m%60?' '+m%60+' min':''); };
  function open(d,find){
    if(!d||d.seed==null||!setup()) return;
    clearTimeout(hideT); drop();
    const seed=d.seed>>>0, D=kit.gen(seed); D.rare=d.rare?1:(d.tier>=2?1:0); P=kit.build(D,seed); P.a=1; P.goal=1;
    root.querySelector('.pv-nm span').textContent=d.name||D.name||'';
    const nm=root.querySelector('.pv-nm'), old=nm.querySelector('em'); if(old) old.remove();
    if(D.rare){ const em=document.createElement('em'); em.textContent='titan'; nm.appendChild(em); }
    const when=d.at?new Date(d.at).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}):'';
    root.querySelector('.pv-sub').textContent=[d.short?'stopped short':d.drift?'night drift':'',D.kind,lenT(d.got!=null?d.got:d.min),when].filter(Boolean).join(' · ');
    root.querySelector('.pv-find').textContent=find?'find · '+find:'';
    root.hidden=false; requestAnimationFrame(()=>root.classList.remove('out'));
    size(); yaw=0.6; pit=0.3; vy=0.12; last=performance.now();
    if(!opened){ opened=true; raf=requestAnimationFrame(loop); }
    root.querySelector('.pv-x').focus({preventScroll:true});
  }
  function close(){ if(!opened) return; opened=false; cancelAnimationFrame(raf); root.classList.add('out');
    hideT=setTimeout(()=>{ root.hidden=true; drop(); },360); }
  function loop(now){
    if(!opened||!P) return; raf=requestAnimationFrame(loop);
    const dt=Math.min(0.05,(now-last)/1000); last=now; const t=now/1000;
    if(!drag){ yaw+=dt*vy; vy+=(0.12-vy)*Math.min(1,dt*0.8); }
    cam.position.set(Math.sin(yaw)*Math.cos(pit),Math.sin(pit),Math.cos(yaw)*Math.cos(pit)).multiplyScalar(DIST).add(LOOK); cam.lookAt(LOOK); cam.updateMatrixWorld();
    /* the sun from the viewer's upper left, a little behind, as out there */
    _d.copy(LOOK).sub(cam.position).normalize();
    { const e=cam.matrixWorld.elements; kit.KEY.value.set(-0.70*e[0]+0.55*e[4]-0.85*_d.x,-0.70*e[1]+0.55*e[5]-0.85*_d.y,-0.70*e[2]+0.55*e[6]-0.85*_d.z).normalize();
      kit.RIM.value.set(0.65*e[0]-0.25*e[4]+0.70*_d.x,0.65*e[1]-0.25*e[5]+0.70*_d.y,0.65*e[2]-0.25*e[6]+0.70*_d.z).normalize(); }
    kit.T.value=t; kit.step(P,dt,t);
    if(comp) comp.render(); else R.render(kit.scene,cam);
  }
  cv.addEventListener('pointerdown',e=>{ drag={x:e.clientX,y:e.clientY,t:performance.now()}; vy=0; cv.setPointerCapture(e.pointerId); cv.classList.add('drag'); });
  cv.addEventListener('pointermove',e=>{ if(!drag) return; const dx=e.clientX-drag.x, dy=e.clientY-drag.y, n=performance.now(), ddt=Math.max(1,n-drag.t)/1000;
    yaw-=dx*0.007; pit=clamp(pit+dy*0.005,-1.1,1.2); vy=clamp(-dx*0.007/ddt,-3,3); drag={x:e.clientX,y:e.clientY,t:n}; });
  const up=()=>{ if(!drag) return; if(performance.now()-drag.t>90) vy=0; drag=null; cv.classList.remove('drag'); };
  cv.addEventListener('pointerup',up); cv.addEventListener('pointercancel',up);
  root.querySelector('.pv-x').addEventListener('click',close);
  root.addEventListener('click',e=>{ if(e.target===root) close(); });
  addEventListener('keydown',e=>{ if(opened&&e.key==='Escape'){ e.preventDefault(); e.stopImmediatePropagation(); close(); } },true);
  addEventListener('resize',()=>{ if(opened) size(); });
  return{open,close};
})();
window.RH_VIEW=(d,find)=>{ if(Viewer) Viewer.open(d,find); };

/* ---------- the lens over the whole frame (FP): the finished frame is copied, then drawn back through it ---------- */
const lensS=new THREE.Scene(), lensQ=new THREE.Mesh(new THREE.PlaneGeometry(2,2),FP.fx.mat); lensQ.frustumCulled=false; lensS.add(lensQ);
let fbt=null; const _db=new THREE.Vector2(), _o0=new THREE.Vector2();
function lensDraw(){
  renderer.getDrawingBufferSize(_db);
  if(!fbt||fbt.image.width!==_db.x||fbt.image.height!==_db.y){ if(fbt) fbt.dispose(); fbt=new THREE.FramebufferTexture(_db.x,_db.y); FP.fx.uniforms.tDiffuse.value=fbt; }
  renderer.setRenderTarget(null);
  try{ renderer.copyFramebufferToTexture(_o0,fbt); }catch(e){ return; }
  const ac=renderer.autoClear; renderer.autoClear=false; renderer.render(lensS,quadC); renderer.autoClear=ac;
}

/* ---------- the room fades as the view passes in through its wall ---------- */
let rMats=null, rMatsAt=-99;
const ckPane=[];
function roomDraw(draw,t){
  if(CK.on&&window.RH_ROOM){ ckPane.length=0;
    window.RH_ROOM.shellG.children.forEach(w=>{ const n=w.userData.n; if(!n||!w.material) return;
      const f=ss(0.25,0.85,-n.z); if(f<=0) return; ckPane.push([w.material,w.material.opacity]); w.material.opacity*=1-0.8*f; }); }
  roomDraw0(draw,t);
  for(const [m,o] of ckPane) m.opacity=o; ckPane.length=0;
}
function roomDraw0(draw,t){
  const k=roomOut; X.roomWrap.visible=k>0.003;
  if(k>0.997||k<=0.003){ draw(); return; }
  if(!rMats||t-rMatsAt>2){ rMatsAt=t; const s=new Set();
    X.roomWrap.traverse(o=>{ const m=o.material; if(!m) return; (Array.isArray(m)?m:[m]).forEach(q=>s.add(q)); }); rMats=[...s]; }
  const saved=rMats.map(m=>[m,m.opacity,m.transparent]);
  rMats.forEach(m=>{ m.opacity*=k; if(!m.transparent){ m.transparent=true; m.needsUpdate=true; } });
  draw();
  saved.forEach(([m,o,tr])=>{ m.opacity=o; if(m.transparent!==tr){ m.transparent=tr; m.needsUpdate=true; } });
}

/* ---------- the camera: the room's own orbit (drag across turns it), drag up and down to tip it,
   and past the room's farthest zoom the wheel keeps pulling out over the galaxy ---------- */
const XZMAX=5.5;
const cam={pOff:0,xz:1,xzS:1,look:new V3(),init:false,brk:0,pT:null,dT:null,ee:0.3,drift:1};
const _goal=new V3(), _cb=new V3();
function camYaw(v){ X.az=v; }
function camPitch(v){ cam.pT=v; }
function camDist(d){ cam.dT=d; }
function syncOcc(){ [slotCur,slotNext].forEach(S=>{ S.oc2.position.copy(S.oc.position); S.oc2.scale.copy(S.oc.scale); S.oc2.visible=S.oc.visible; S.ofq2.visible=S.ofq.visible; }); }
const _cc=new THREE.Color();
function place(t,dt,rr,ee,ty,starA,drag){
  const now=t;
  if(drag) lastTouch=now;
  wash.t+=dt;
  follow(t,dt);
  journeyStep(dt,now);
  Scan.update(dt,now); navTick(t);
  Pings.update(dt,now); Sparks.update(dt); Pulse.update(dt);
  /* where the camera is asked to be: a set pitch or distance (arriving pulls back out behind the rhoom) */
  cam.ee=ee;
  if(cam.pT!=null){ cam.pOff=cam.pT-ee; cam.pT=null; }
  if(cam.dT!=null){ const k=X.setDist?X.setDist(cam.dT):cam.dT/rr; cam.xz=cam.xzS=clamp(k,1,XZMAX); cam.dT=null; }
  if(turnTo){ if(drag||fpK>0.5) turnTo=null; else { let d=turnTo.yaw-X.az; d=Math.atan2(Math.sin(d),Math.cos(d)); const k=rate(dt,2.6);
    X.az=X.az+d*k; const pw=turnTo.pitch-ee; cam.pOff+=(pw-cam.pOff)*k; if(Math.abs(d)<0.002&&Math.abs(pw-cam.pOff)<0.002) turnTo=null; } }
  if(ckWas&&!CK.on){ FP.ckReset(); camera.fov=42; camera.updateProjectionMatrix(); }
  if(CK.on&&!ckWas){ cam.xz=cam.xzS=1; turnTo=null; }
  ckWas=CK.on;
  cam.xzS=Math.exp(lerp(Math.log(cam.xzS),Math.log(cam.xz),rate(dt,9)));
  const dist=CK.on?13:rr*cam.xzS, pitch=clamp(ee+cam.pOff,-1.25,1.5);
  /* at a planet the view looks a little toward it, so the rhoom and the world share the frame */
  const brk=J.mode==='break'&&slotCur.P&&slotCur.sig&&!slotCur.leaving?1:0;
  cam.brk+=(brk-cam.brk)*rate(dt,1.5);
  _goal.set(0,ty,0); if(cam.brk>0.001&&slotCur.sig) _goal.addScaledVector(slotCur.dir,nearD(slotCur.sig)*0.24*cam.brk);
  _goal.y-=Math.max(0,dist-14)*0.04;
  if(!cam.init){ cam.look.copy(_goal); cam.init=true; } else cam.look.lerp(_goal,rate(dt,1.5));
  const az=X.az;
  if(!CK.on){
  camera.position.set(Math.sin(az)*Math.cos(pitch),Math.sin(pitch),Math.cos(az)*Math.cos(pitch)).multiplyScalar(dist).add(cam.look);
  camera.up.copy(Y); camera.lookAt(cam.look); }
  const e=FP.update(dt,now,cam.look);
  camera.updateMatrixWorld();
  { const f=Math.max(1800,visR(W.RANGE*2)*1.15+dist,dist*14,Scan.R*1.3), n=clamp(dist*0.004,0.05,0.6);
    camera.far=f; camera.near=n; camera.updateProjectionMatrix(); }
  tunnelFar=Math.max(600,dist*14);
  if(roomScene.fog) roomScene.fog.density=0.008*Math.min(1,30/dist);
  /* the sky goes where the camera goes */
  skyG.position.copy(camera.position);
  if(X.stars){ X.stars.position.copy(camera.position); X.stars.scale.setScalar(1); X.stars.quaternion.setFromAxisAngle(Y,starA); if(X.starU&&X.starU.uZ) X.starU.uZ.value=1; }
  (X.clouds||[]).forEach((c,i)=>{ c.position.copy(cloudBase[i]).add(camera.position); });
  Sky.update(t);
  /* the room's slow turn only while it is just the room */
  cam.drift+=((!CK.on&&J.mode==='idle'&&!J.sig.some(s=>s.lit>=0)&&!turnTo&&!Chart.on?1:0)-cam.drift)*rate(dt,0.8);
  Motion.update(dt,t,16.8);
  /* the planets, each drawn into its own image first */
  const cc=renderer.getClearColor(_cc).getHex(), ca=renderer.getClearAlpha();
  slotRender(slotCur,t,dt); slotRender(slotNext,t,dt); syncOcc(); Dust.update(t);
  thumbs(t);
  renderer.setRenderTarget(null); renderer.setClearColor(cc,ca);
  homeGlow.k=Math.max(0,homeGlow.k-dt*0.9); homeGlow.s.position.copy(RHOME);
  homeGlow.s.material.color.copy(homeGlow.col); homeGlow.s.material.opacity=homeGlow.k*0.85*(fpK>0.5?1-fpK:1); homeGlow.s.scale.setScalar(5.5);
  return e;
}
const ckSill=new V3(), _so=new V3();
/* a little ahead of you and below the eye: where the beams leave the rhoom */
/* the planning table (kit/plan.js) over the room's own table */
if(window.RhoomsPlan&&window.RH_CON){ try{ Plan=window.RhoomsPlan(THREE,window.RH_CON,{get J(){ return RJ; }, dir:(s,o)=>viewDir(herePos(),s,o),
  choose:i=>{ choose(i); if(RJ.paint) RJ.paint(); }, roomWrap:X.roomWrap, $, thumb:s=>thumb.peek(s),
  scene:roomScene, renderer, hex:()=>(X.hex&&X.hex())||'#A8E6FF', globe:(s,t,dt)=>PlanGlobe.tex(s,t,dt)}); window.RH_PLAN=Plan; }catch(err){ console.error('plan',err); Plan=null; } }
function _sillOff(){ camera.getWorldDirection(_so); _so.y=0; _so.normalize().multiplyScalar(2.4); _so.y=-1.0; return _so; }
function quadDraw(tex){ const u=quad.material.uniforms, m=window.RH_BR?clamp(roomOut,0,1):0; u.map.value=tex;
  if(m>0.003){ quad.material.depthTest=true; u.uK.value=m; renderer.render(quadS,quadC); }
  if(m<0.997){ quad.material.depthTest=false; u.uK.value=1-m; renderer.render(quadS,quadC); } }
function render(dt,t,drawRoom){
  const beamOn=J.mode==='break'&&slotCur.P&&slotCur.Dw<nearD(slotCur.sig)*1.3;
  if(CK.on) ckSill.copy(camera.position).add(_sillOff());
  const linkFlare=Beams.update(dt,t,beamOn,slotCur,CK.on?ckSill:RHOME);
  let fl=homeGlow.k*0.5; lights.forEach(L=>{ fl=Math.max(fl,L.I*0.8+L.K*0.6); });
  flareK+=(Math.min(1.4,fl)-flareK)*Math.min(1,dt*(fl>flareK?14:5));
  pFlareK+=(Math.min(1.4,linkFlare)-pFlareK)*Math.min(1,dt*(linkFlare>pFlareK?14:5));
  /* the room, then the voyage layer and the planets laid over it */
  if(Plan) Plan.update(camera,t,dt,ss(0,1,FP.k),planOn());
  roomDraw(drawRoom,t);
  const pOn=slotCur.sp.visible||slotNext.sp.visible||slotCur.fq.visible||slotNext.fq.visible;
  const cc=renderer.getClearColor(_cc).getHex(), ca=renderer.getClearAlpha();
  renderer.setClearColor(0x000000,0);
  if(FXC){
    const w=renderer.domElement.width/renderer.getPixelRatio(), h=renderer.domElement.height/renderer.getPixelRatio();
    if(w!==FXC.w||h!==FXC.h){ FXC.w=w; FXC.h=h; FXC.ship.c.setSize(w,h); FXC.planet.c.setSize(w,h); }
    renderer.autoClear=true;
    if(pOn){ FXC.planet.b.strength=BLOOM.base+BLOOM.flare*pFlareK; FXC.planet.c.render(); }
    FXC.ship.b.strength=BLOOM.base+BLOOM.flare*flareK; FXC.ship.c.render();
    renderer.setRenderTarget(null); renderer.autoClear=false;
    quadDraw(FXC.ship.c.readBuffer.texture);
    if(pOn) quadDraw(FXC.planet.c.readBuffer.texture);
    renderer.autoClear=true;
  } else {
    renderer.autoClear=false; renderer.render(scene,camera); if(pOn) renderer.render(pScene,camera); renderer.autoClear=true;
  }
  renderer.setClearColor(cc,ca);
  if(FP.fx.enabled) lensDraw();
  drawLights(); drawSignal(t); drawBrackets(t); if(!CK.on) drawXP(dt,t);   /* no levels in the cockpit */
}

/* the cockpit scans from the map: open it, and once it has come in, send the pulse */
function ckMapScan(){ Chart.open(); setTimeout(()=>{ if(Chart.on&&!Scan.on) $('mapScan').click(); },480); }
/* ---------- taps, keys and buttons ---------- */
glc.addEventListener('pointerdown',e=>{ down0={x:e.clientX,y:e.clientY}; busy(); });
/* the table answers the pointer: hover lights a row or a mark, a tap picks, scans, sets off */
const planLive=()=>planOn()&&fpK<0.2&&!Chart.on;
glc.addEventListener('pointermove',e=>{ if(!planLive()){ glc.style.cursor=''; return; } glc.style.cursor=Plan.hover(e.clientX,e.clientY,camera)?'pointer':''; });
glc.addEventListener('pointerup',e=>{ if(!planLive()||!down0||Math.hypot(e.clientX-down0.x,e.clientY-down0.y)>5) return; Snd.ensure(); if(Plan.tap(e.clientX,e.clientY,camera)) busy(); });
/* tap a planet: what it is opens under its name for a few seconds */
glc.addEventListener('pointerup',e=>{ if(!down0||Math.hypot(e.clientX-down0.x,e.clientY-down0.y)>5) return;
  const now=performance.now()/1000;
  [slotCur,slotNext].forEach(S=>{ if(S.P&&S.onScreen&&S.a>0.2&&Math.hypot(e.clientX-S.sx,e.clientY-S.sy)<Math.max(S.rpx,12)+12){ S.info=S.info>now?0:now+7; busy(); } }); });
['pointerdown','wheel','keydown'].forEach(ev=>addEventListener(ev,()=>{ lastTouch=performance.now()/1000; },{capture:true,passive:true}));
addEventListener('pointerdown',()=>Snd.ensure(),{once:true});
/* something else has the screen: the log, the far reaches, the sound, a world up close, or the door */
const covered=()=>['voyage','reaches','sound','pview'].some(id=>{ const e=$(id); return e&&!e.hidden&&!e.classList.contains('out'); })
  ||(window.RH_GATE&&window.RH_GATE.zgoal>0.5);
addEventListener('keydown',e=>{
  const tg=e.target; if(tg&&(tg.tagName==='INPUT'||tg.tagName==='TEXTAREA'||tg.isContentEditable||(tg.closest&&tg.closest('[contenteditable]')))) return;
  if(e.metaKey||e.ctrlKey||e.altKey||covered()) return;
  if(e.code==='Space'){ e.preventDefault(); if(e.repeat||RJ.guest) return; if(document.activeElement&&document.activeElement.blur) document.activeElement.blur();
    if(J.mode==='trip') return;   /* on a journey the only thing to do is stop (10 Nov) */
    if(!Scan.on){ Snd.ensure(); if(Chart.on) $('mapScan').click(); else if(CK.on&&!planOn()) ckMapScan(); else Scan.fire(); } return; }
  if(e.repeat) return;
  if(e.key==='m'||e.key==='M'){ Snd.ensure(); Chart.on?Chart.close():Chart.open(); }
  else if(e.key==='Escape'&&Chart.on) Chart.close();
  else if(e.key==='Enter'&&!Chart.on&&J.mode!=='trip'&&RJ.chosen>=0){ e.preventDefault(); RJ.setOff(); }
  else if(/^[1-9]$/.test(e.key)&&!Chart.on){ const i=+e.key-1; if(J.sig[i]&&J.sig[i].lit>=0) choose(i); }
});
addEventListener('keyup',e=>{ if(e.code==='Space'&&!(e.target&&(e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA'||e.target.isContentEditable))) e.preventDefault(); });

/* what the journey module and the room reach for */
window.RH_V={
  mini(cv,cx){ Mini.draw(cv,cx); },
  scan(){ if(RJ.guest) return; Snd.ensure(); if(!Scan.on){ if(Chart.on) $('mapScan').click(); else if(CK.on&&!planOn()) ckMapScan(); else Scan.fire(); } },
  chart(){ Snd.ensure(); Chart.on?Chart.close():Chart.open(); },
  face(s){ faceSig(s); }, hover(i){ Mini.hover(i); }, ping(i){ Mini.ping(i); }
};
window.SCAN_PEERS=PEERS;
window.RH_VOY={J,NAV,Scan,Chart,Dust,FP,Sky,Pings,W,camera,get slot(){ return slotCur; },get next(){ return slotNext; },get cam(){ return cam; },get fp(){ return fpK; },get room(){ return roomOut; }};   /* for poking at it from the console */
Sky.update(0);

return{
  /* how far into the window view (0 in the room, 1 looking out): the room stops making space for its modules */
  get fp(){ return fpK; }, get ck(){ return CK.on; }, get plan(){ return planOn(); },
  /* the wheel and pinch, in the room's zoom units (positive is out). Past the room's farthest view it pulls
     out over the galaxy; travelling, the view is locked on where you are going */
  zoom(d,zoomT){
    if(fpK>0.5) return true;
    if(CK.on) return true;   /* the cockpit has no zoom: the map has its own buttons */
    /* 11 Dec: the room's own farthest view is the limit, so the room stays on screen and the sky stays a sky;
       the wheel no longer pulls out over the galaxy. A view already pulled out (set elsewhere) can still come back in */
    if(cam.xz>1.0001){ if(d<0) cam.xz=Math.max(1,cam.xz*Math.exp(d*1.9)); return true; }
    return false;
  },
  /* a drag: across turns the room (the room does that), up and down tips the view */
  drag(dx,dy){ turnTo=null; if(fpK>0.5||CK.on) return; const p=cam.ee+cam.pOff+dy*0.004; cam.pOff=clamp(p,-1.25,1.5)-cam.ee; },
  place, render,
  get room(){ return roomOut; }, get drift(){ return cam.drift; }, get dist(){ return camera.position.distanceTo(cam.look); }
};
};
