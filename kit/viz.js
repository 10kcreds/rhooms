/* Rhooms visuals: what the sound module shows while it is open. Four looks that all listen to the
   same thing, so they can be swapped at will:
     synapse  a crystal network; every note fires a pulse from the shell its pitch lives in
     horizon  a black hole; notes flare on the disk at the radius their pitch orbits at
     station  a glowing fractal flower (ray marched); notes light rings at the radius of their pitch
     conduit  a flight down a neon fractal cave (ray marched); notes rush at you along the walls
   Everything here reacts to the music as events (each note, chord change, freeze, drift) plus a
   light read of the spectrum, never to raw loudness alone: the music is quiet and slow, so a
   loudness meter would barely move. Pings, chimes and beeps light the sky. Freeze slows time.
   Depth darkens and slows everything, the same way it does the music.
   A plain script (no module), like the rest of the kit: adds window.RhoomsViz(THREE, addons).
   8 Nov 2026, sound lab. */
window.RhoomsViz=function(THREE,X){
'use strict';
const {EffectComposer,RenderPass,UnrealBloomPass,OutputPass,ShaderPass,OrbitControls}=X;
const V3=THREE.Vector3, TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), lerp=(a,b,t)=>a+(b-a)*t, rnd=(a,b)=>a+Math.random()*(b-a);
const ss=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
const ease=t=>t*t*t*(t*(t*6-15)+10);
const gauss=()=>(Math.random()+Math.random()+Math.random()-1.5)/1.5;
/* one colour per player, the same as the lab legend, so a note is the same colour in every look */
const COL={loops:'#9fd4ff',keys:'#FFB070',piano:'#ffffff',swell:'#c3a6ff',drift:'#7fe0c4',freeze:'#dcd6ff',
  ping:'#bfe3ff',chime:'#ffd9a8',drop:'#9be8b0',bloop:'#7fb4ff',beep:'#ff8fd0',
  drip:'#a8d8ff',chirp:'#b8ffcf',cicada:'#e0ffb0',radio:'#ffcf8a'};
const kcol=k=>new THREE.Color(COL[k]||'#ffffff');
const AMB=new Set(['ping','chime','drop','bloop','beep','drip','chirp','cicada','radio']);
/* each chord leans the colour a little: Em violet, C azure, G magenta, Am teal, D amber, Bm indigo */
const HUES=[268,204,318,178,30,238];
const hueCol=(i,s,l)=>new THREE.Color().setHSL(HUES[((i%6)+6)%6]/360,s==null?0.75:s,l==null?0.55:l);
/* the engine's chords, in a fixed order: each look gives each one its own colour and form */
const CHORDS=['Em','C','G','Am','D','Bm'];
const pitch01=n=>clamp((n-36)/(90-36),0,1);

const SNOISE=`
vec3 m289(vec3 x){return x-floor(x*(1./289.))*289.;} vec4 m289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 prm(vec4 x){return m289(((x*34.)+1.)*x);} vec4 tis(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1./6.,1./3.); const vec4 D=vec4(0.,.5,1.,2.);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy; i=m289(i);
  vec4 p=prm(prm(prm(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx; vec4 j=p-49.*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.*x_); vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw); vec4 s0=floor(b0)*2.+1.; vec4 s1=floor(b1)*2.+1.; vec4 sh=-step(h,vec4(0.));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 nm=tis(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3))); p0*=nm.x; p1*=nm.y; p2*=nm.z; p3*=nm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.); m=m*m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

/* ================================================================ listening
   Reads the engine once a frame: which notes started since last time, what is held (drift, freeze),
   how long since the piano or keys last spoke, and three soft spectrum bands. */
function feed(Snd){
  const A={on:false,t:0,level:0,low:0,mid:0,high:0,events:[],chord:'',key:0,depth:0,freeze:0,drift:0,quiet:1e9,vinyl:0,noise:0,fuzz:0};
  let buf=null,last=-1,lastNote=-1e9;
  A.read=function(){
    const m=Snd.music; A.on=!!Snd.on;
    const now=m?m.now:0; A.t=now; A.events.length=0;
    if(now<last) last=now-0.001;
    let fz=0,dn=0;
    if(m) for(const e of m.ev){
      if(e.at>last&&e.at<=now) A.events.push(e);
      if(e.at>now) continue;
      const end=e.at+(e.len||0);
      if(e.k==='freeze'&&now<end){ const p=(now-e.at)/e.len; fz=Math.max(fz,p<0.04?p/0.04:p<0.42?1:1-(p-0.42)/0.58); }
      else if(e.k==='drift'&&now<end) dn+=Math.sin(Math.PI*(now-e.at)/e.len);
      else if((e.k==='piano'||e.k==='keys')&&e.at>lastNote) lastNote=e.at;
    }
    A.events.sort((a,b)=>a.at-b.at);
    last=now; A.freeze=fz; A.drift=Math.min(1,dn/2.2); A.quiet=A.on?now-lastNote:1e9;
    if(m){ A.chord=m.chord; const k=CHORDS.indexOf(m.key); A.key=k<0?0:k; A.depth=m.depth||0; }
    let lo=0,mi=0,hi=0;
    const n=Snd.bins||0;
    if(n&&A.on&&Snd.spectrum){
      if(!buf||buf.length!==n) buf=new Uint8Array(n);
      Snd.spectrum(buf);
      const hz=(Snd.sr||48000)/2/n;
      const band=(a,b)=>{ let s=0,c=0; for(let i=Math.max(1,Math.floor(a/hz));i<=Math.min(n-1,Math.ceil(b/hz));i++){ s+=buf[i]; c++; } return c?s/c/255:0; };
      lo=band(30,220); mi=band(220,1800); hi=band(1800,9000);
    }
    const sm=(o,v)=>o+(v-o)*(v>o?0.2:0.04);
    A.low=sm(A.low,lo); A.mid=sm(A.mid,mi); A.high=sm(A.high,hi);
    A.level=clamp(A.low*0.45+A.mid*0.4+A.high*0.3,0,1);
    /* fuzz: the vinyl crackle and the noise-like layers (rain, radio static, cicadas, the satellite
       carrier), by their levels, so turning them up shakes the picture a little */
    const Ls=Snd.layers, g=k=>Ls&&Ls[k]&&Ls[k].on?Ls[k].lv:0;
    A.vinyl=A.on&&m&&m.mixv?m.mixv.vinyl:0;
    A.noise=A.on?g('rain')*0.9+g('radio')*0.35+g('cicada')*0.45+g('satellite')*0.25+g('jungle')*0.12:0;
    A.fuzz+=(clamp(A.vinyl*1.1+A.noise*0.75,0,1.2)-A.fuzz)*0.05;
  };
  /* after a pause: start from now, so the notes missed while closed don't all flare at once */
  A.skip=function(){ const m=Snd.music; if(m) last=m.now; };
  return A;
}

/* ================================================================ textures */
function canvasTex(S,draw){
  const c=document.createElement('canvas'); c.width=c.height=S; draw(c.getContext('2d'),S);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t;
}
/* a glint: a soft core with a thin four-point flare, the way a lens catches a star */
const GLINT=canvasTex(128,(x,S)=>{ const h=S/2;
  let g=x.createRadialGradient(h,h,0,h,h,h*0.5); g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(0.3,'rgba(255,255,255,.35)'); g.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle=g; x.fillRect(0,0,S,S);
  [[1,0.03],[0,0.03]].forEach(([hz])=>{ const lg=hz?x.createLinearGradient(0,h,S,h):x.createLinearGradient(h,0,h,S);
    lg.addColorStop(0,'rgba(255,255,255,0)'); lg.addColorStop(0.5,'rgba(255,255,255,.9)'); lg.addColorStop(1,'rgba(255,255,255,0)');
    x.fillStyle=lg; if(hz) x.fillRect(0,h-1,S,2); else x.fillRect(h-1,0,2,S); }); });
function rng(seed){ return()=>{ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed);
  t=t+Math.imul(t^t>>>7,61|t)^t; return((t^t>>>14)>>>0)/4294967296; }; }
/* nebula: domain-warped value noise, white on clear, tinted by the sprite that wears it */
function nebTex(seed){
  return canvasTex(256,(x,S)=>{
    const R=rng(seed), P=new Float32Array(64*64).map(()=>R());
    const vn=(u,v)=>{ const iu=Math.floor(u),iv=Math.floor(v),fu=u-iu,fv=v-iv;
      const a=P[(iu&63)+(iv&63)*64],b=P[((iu+1)&63)+(iv&63)*64],c=P[(iu&63)+((iv+1)&63)*64],d=P[((iu+1)&63)+((iv+1)&63)*64];
      const su=fu*fu*(3-2*fu),sv=fv*fv*(3-2*fv); return a+(b-a)*su+(c-a)*sv+(a-b-c+d)*su*sv; };
    const fbm=(u,v)=>{ let s=0,a=0.5; for(let o=0;o<5;o++){ s+=a*vn(u,v); u*=2.03; v*=2.03; a*=0.5; } return s; };
    const im=x.createImageData(S,S), D=im.data;
    for(let y=0;y<S;y++) for(let i=0;i<S;i++){
      const u=i/S*5, v=y/S*5, w=fbm(u+3.1,v+1.7), n=fbm(u+w*2.6+R()*0.02,v+w*2.6);
      const dx=i/S*2-1, dy=y/S*2-1, rad=Math.max(0,1-Math.sqrt(dx*dx+dy*dy));
      const val=Math.pow(Math.max(0,n-0.3)/0.7,1.7)*rad*rad*1.6;
      const k=(y*S+i)*4; D[k]=D[k+1]=D[k+2]=255; D[k+3]=Math.min(255,val*255);
    }
    x.putImageData(im,0,0);
  });
}
const NEB=[nebTex(11),nebTex(29),nebTex(47)];

/* ================================================================ the sky every look shares:
   stars (the room's own), nebulae only if a look asks, and glints for the interface sounds */
function makeSky(scene,cam,o){
  o=o||{};
  /* the room's own far stars (rhooms-room.html), scaled out to this sky: a tiny hot core in a faint
     halo of its own colour, added as light; further stars dimmer, smaller and bluer; about a third
     breathe, a few far ones swell their halo now and then. The cores are under a pixel, so as the
     view turns they flip between pixels and blink, as they do in the room. */
  const n=o.n||2400, r0=o.r0||600, r1=o.r1||1600, K=((r0+r1)/2)/106;
  const pos=new Float32Array(n*3), tint=new Float32Array(n*3), phase=new Float32Array(n), speed=new Float32Array(n),
    psize=new Float32Array(n), depth=new Float32Array(n), breath=new Float32Array(n);
  for(let i=0;i<n;i++){
    const u=Math.random()*2-1, th=Math.random()*TAU, sq=Math.sqrt(1-u*u), r=lerp(r0,r1,Math.random());
    pos.set([r*sq*Math.cos(th),r*u*0.82,r*sq*Math.sin(th)],i*3);
    const k=Math.random(), b=0.3+Math.random()*0.7;
    const c=k<0.09?[1,0.78,0.55]:k<0.2?[0.68,0.84,1]:[1,0.98,0.94];
    tint.set([c[0]*b,c[1]*b,c[2]*b],i*3);
    phase[i]=Math.random()*TAU; depth[i]=(r-r0)/(r1-r0);
    speed[i]=depth[i]>0.45&&Math.random()<0.13?0.08+Math.random()*0.16:0;
    psize[i]=0.4+Math.random()*0.5;
    if(Math.random()<0.34) breath[i]=0.2+Math.random()*0.1;
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('tint',new THREE.BufferAttribute(tint,3));
  g.setAttribute('phase',new THREE.BufferAttribute(phase,1)); g.setAttribute('speed',new THREE.BufferAttribute(speed,1));
  g.setAttribute('psize',new THREE.BufferAttribute(psize,1)); g.setAttribute('depth',new THREE.BufferAttribute(depth,1));
  g.setAttribute('pulse',new THREE.BufferAttribute(breath,1));
  /* regions: a patch of sky that flickers or brightens, in a colour, for a while (cicadas, radio, chirps) */
  const NR=10;
  const su={uTime:{value:0},uPR:{value:1},uB:{value:1},uH:{value:600},uClk:{value:0},
    uRD:{value:[...Array(NR)].map(()=>new THREE.Vector4(0,0,1,2))},uRT:{value:[...Array(NR)].map(()=>new THREE.Vector4(-1e3,1,0,0))},
    uRC:{value:[...Array(NR)].map(()=>new THREE.Color())}};
  const stars=new THREE.Points(g,new THREE.ShaderMaterial({uniforms:su,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`attribute vec3 tint; attribute float phase,speed,psize,depth,pulse;
      uniform float uTime,uH,uB,uClk; uniform vec4 uRD[${NR}]; uniform vec4 uRT[${NR}]; uniform vec3 uRC[${NR}];
      varying vec3 vCore,vHalo; varying float vHs,vCR;
      void main(){
        float drift=1., swell=0.;
        if(speed>0.){ drift=.82+.18*sin(uTime*speed*2.3+phase*3.); swell=pow(.5+.5*sin(uTime*speed+phase),7.); }
        float breath=0.;
        if(pulse>0.){ float rate=6.28318/(2.+fract(phase*4.1)*3.); breath=sin(uTime*rate+phase*5.); }
        float near=1.-.38*depth;
        vCore=tint*near*drift*(1.+.5*swell)*(1.+pulse*breath)*uB;
        vHalo=mix(tint,vec3(.42,.56,1.)*length(tint)*.62,.35+.45*depth)*near*uB;
        vHs=(.55+2.2*swell)*(1.-.3*depth)*(1.+1.2*pulse*breath);
        vec3 wd=normalize((modelMatrix*vec4(position,1.)).xyz); float rx=0.; vec3 rc=vec3(0.);
        for(int i=0;i<${NR};i++){ float a=uClk-uRT[i].x; if(a<0.||a>uRT[i].y) continue;
          float w=smoothstep(uRD[i].w,1.,dot(wd,uRD[i].xyz)); if(w<=0.) continue;
          float e=smoothstep(0.,.12,a)*(1.-smoothstep(uRT[i].y*.55,uRT[i].y,a));
          float fl=uRT[i].z>0.?pow(.5+.5*sin(a*uRT[i].z*6.2832+phase*9.),2.):1.;
          float k=w*e*fl*uRT[i].w; rx+=k; rc+=uRC[i]*k; }
        if(rx>0.){ vec3 cc=rc/rx; vCore=mix(vCore,cc*length(vCore)*1.4,min(rx,1.)*.6)*(1.+rx*2.6);
          vHalo=mix(vHalo,cc*.9,min(rx,1.)*.85); vHs*=1.+rx*3.; }
        vec4 mv=modelViewMatrix*vec4(position,1.);
        float want=psize*(2.7+1.3*swell+rx*1.2)*(uH*.5*${K.toFixed(3)})/(-mv.z);
        float sz=max(4.,want);
        gl_PointSize=sz;
        vCR=max(.135*want/sz,.9/sz);
        float k=(.135*want)/(vCR*sz); vCore*=k*k;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`varying vec3 vCore,vHalo; varying float vHs,vCR;
      void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard;
        float core=exp(-pow(r/vCR,2.))*1.15, halo=exp(-pow(r/.38,2.))*(1.-r)*.4;
        gl_FragColor=vec4(vCore*core+vHalo*halo*vHs,1.); }`}));
  stars.frustumCulled=false; scene.add(stars);

  /* nebulae: big soft sprites behind everything, breathing on chord changes */
  const nebs=[];
  const nn=o.nebulae||0;
  for(let i=0;i<nn;i++){
    const m=new THREE.SpriteMaterial({map:NEB[i%3],color:0xffffff,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0.0});
    const s=new THREE.Sprite(m);
    const d=(o.nebDist||1100)*(0.9+i*0.12), a=(o.nebAng||0)+i*2.2+rnd(-0.4,0.4), e=rnd(-0.25,0.35);
    s.position.set(Math.sin(a)*Math.cos(e)*d,Math.sin(e)*d,Math.cos(a)*Math.cos(e)*d*-1);
    const sc=d*rnd(0.9,1.3); s.scale.set(sc,sc,1); m.rotation=rnd(0,TAU);
    s.userData={base:(o.nebOp||0.1)*0.45,spin:rnd(-0.004,0.004),hueOff:i===1?0.5:i===2?-0.12:0};
    scene.add(s); nebs.push(s);
  }
  let pulse=0, hueNow=hueCol(0,0.7,0.5);
  const tgt=new THREE.Color();

  /* glints: a pool of flares; interface sounds make them appear where a star might be */
  const GL=[];
  for(let i=0;i<28;i++){
    const m=new THREE.SpriteMaterial({map:GLINT,color:0xffffff,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0,fog:false});
    const s=new THREE.Sprite(m); s.visible=false; scene.add(s); GL.push({s,age:0,life:1,base:1});
  }
  let gi=0;
  const inView=(D,sx,sy)=>{
    const ty=Math.tan(cam.fov*Math.PI/360)*D, tx=ty*cam.aspect;
    return cam.localToWorld(new V3((sx==null?rnd(-0.85,0.85):sx)*tx,(sy==null?rnd(-0.8,0.8):sy)*ty,-D));
  };
  function glint(p,c,size,life){
    const q=GL[gi=(gi+1)%GL.length]; q.s.position.copy(p); q.s.material.color.copy(c);
    q.base=size; q.age=0; q.life=life; q.s.visible=true; return q;
  }
  /* a real star in view, in world space, for a glint to sit on */
  const wp=new V3(), ndc=new V3();
  function pickStar(){
    for(let k=0;k<20;k++){ const i=(Math.random()*n)|0; wp.fromArray(pos,i*3).applyMatrix4(stars.matrixWorld); ndc.copy(wp).project(cam);
      if(ndc.z<1&&Math.abs(ndc.x)<0.9&&Math.abs(ndc.y)<0.86) return wp.clone(); }
    return inView(1000);
  }
  let ri=0, clk=0;
  function region(p,ang,len,rate,gain,c){
    ri=(ri+1)%NR; const d=p.clone().normalize();
    su.uRD.value[ri].set(d.x,d.y,d.z,Math.cos(ang)); su.uRT.value[ri].set(clk,len,rate,gain); su.uRC.value[ri].copy(c);
  }
  const onStar=(p,c,size,life)=>glint(p,c,size*p.distanceTo(cam.position)/420,life);
  /* a satellite crossing: the beep trains are Sputnik and OSCAR, so they get a moving light */
  let sat=null;
  function event(e){
    if(!AMB.has(e.k)) return false;
    const c=kcol(e.k), D=o.glintDist||420, k=D/420;
    if(e.k==='beep'){
      const now=performance.now()/1000;
      if(!sat||now-sat.last>5){ const y=rnd(0.2,0.75), dir=Math.random()<0.5?1:-1;
        sat={a:inView(D,-1.05*dir,y),b:inView(D,1.05*dir,y-rnd(0.1,0.35)),t0:now,dur:rnd(14,20),last:now}; }
      sat.last=now;
      const p=sat.a.clone().lerp(sat.b,clamp((now-sat.t0)/sat.dur,0,1));
      glint(p,c,12*k,0.55); return true;
    }
    const p=pickStar();
    if(e.k==='chime'){ onStar(p,c,30,3.2); region(p,0.16,3.2,0,1.0,c); pulse=Math.min(1,pulse+0.25); return true; }
    if(e.k==='ping'){ onStar(p,c,22,3.4); region(p,0.07,3.4,0,0.9,c); return true; }
    if(e.k==='drip'){ onStar(p,c,7,0.55); return true; }
    if(e.k==='chirp'){ onStar(p,c,11,Math.min(0.9,e.len+0.25)); region(p,0.06,Math.max(0.7,e.len+0.4),14,0.9,c); return true; }
    if(e.k==='cicada'){ region(p,0.24,e.len,8+Math.random()*5,0.55,c); return true; }
    if(e.k==='radio'){ onStar(p,c,13,0.45); region(p,0.13,e.len+0.3,6.5,0.9,c); return true; }
    if(e.k==='drop'){ onStar(p,c,13,2.2); region(p,0.05,2.2,0,0.6,c); return true; }
    onStar(p,c,9,0.9); return true;
  }
  function update(dt,A,t,dim){
    clk+=dt; su.uClk.value=clk;
    su.uTime.value=t; su.uB.value=dim*(1-A.freeze*0.25)*(1+A.high*1.5); stars.rotation.y+=dt*0.003; stars.rotation.x+=dt*0.001;
    pulse=Math.max(0,pulse-dt*0.12);
    tgt.copy(hueCol(A.key,0.7,0.5)); hueNow.lerp(tgt,Math.min(1,dt*0.25));
    nebs.forEach(s=>{ const u=s.userData; s.material.rotation+=u.spin*dt*(1-A.freeze);
      s.material.color.copy(hueNow).offsetHSL(u.hueOff,0,0);
      s.material.opacity=u.base*dim*(0.7+0.3*Math.sin(t*0.07+u.hueOff*9)+pulse*0.8+A.level*0.25); });
    GL.forEach(q=>{ if(!q.s.visible) return; q.age+=dt; const a=q.age/q.life;
      if(a>=1){ q.s.visible=false; return; }
      const env=Math.min(1,q.age/0.06)*Math.pow(1-a,1.6);
      q.s.material.opacity=env; const sc=q.base*(0.6+0.4*env); q.s.scale.set(sc,sc,1); q.s.material.rotation=a*0.4; });
  }
  return {stars,su,event,update,glint,inView,swell(){ pulse=Math.min(1,pulse+0.5); },get hue(){ return hueNow; }};
}

/* ================================================================ HORIZON
   A black hole, after the one the user shared: a shadow with a hot glowing rim, a tilted disk that
   runs white-hot at the centre out through orange, pink and violet to blue, and a lens that bends
   the light round the shadow with a little colour fringe. A note flares on the disk at the radius its
   pitch orbits at (high notes close in, low notes far out) and is sheared into an arc as it turns;
   drift notes become whole glowing orbits. Freeze is time dilation: the disk all but stops and
   goes cold. Chord changes swell the rim and the lens. */
function horizon(env){
  const scene=new THREE.Scene();
  scene.fog=new THREE.FogExp2(0x020104,0.025);
  const cam=new THREE.PerspectiveCamera(60,1,0.1,4000); cam.position.set(-6.5,5.0,6.5);
  const sky=makeSky(scene,cam,{});
  const RH=1.3, RI=RH+0.2, RO=8.0, NF=16, D0=cam.position.length();
  const HU={uTime:{value:0},uCam:{value:cam.position},uGlow:{value:1},uDim:{value:1},uCool:{value:0}};
  const rim=new THREE.Mesh(new THREE.SphereGeometry(RH*1.05,128,64),new THREE.ShaderMaterial({uniforms:HU,transparent:true,
    blending:THREE.AdditiveBlending,side:THREE.BackSide,depthWrite:false,
    vertexShader:`varying vec3 vN,vP; void main(){ vN=normalize(normalMatrix*normal); vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`uniform float uTime,uGlow,uDim,uCool; uniform vec3 uCam; varying vec3 vN,vP;
      void main(){ vec3 v=normalize(uCam-vP); float f=pow(1.-abs(dot(vN,v)),2.5);
        vec3 c=mix(vec3(1.,.4,.1),vec3(.55,.75,1.),uCool*.8);
        float pulse=(sin(uTime*2.5)*.15+.85)*uGlow;
        gl_FragColor=vec4(c*f*pulse*uDim,f*.4); }`}));
  scene.add(rim);
  const hole=new THREE.Mesh(new THREE.SphereGeometry(RH,128,64),new THREE.MeshBasicMaterial({color:0x000000}));
  hole.renderOrder=0; scene.add(hole);
  const U={uTime:{value:0},uFlow:{value:0},uClock:{value:0},uHeat:{value:1},uDim:{value:1},uCool:{value:0},
    uHot:{value:new THREE.Color(0xffffff)},uM1:{value:new THREE.Color(0xff7733)},uM2:{value:new THREE.Color(0xff4477)},
    uM3:{value:new THREE.Color(0x7744ff)},uOut:{value:new THREE.Color(0x4477ff)},
    uF:{value:[...Array(NF)].map(()=>new THREE.Vector4(0,0,0,-1e4))},uFC:{value:[...Array(NF)].map(()=>new THREE.Vector4(0,0,0,0))}};
  const disk=new THREE.Mesh(new THREE.RingGeometry(RI,RO,256,128),new THREE.ShaderMaterial({uniforms:U,transparent:true,
    side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`varying vec2 vUv; varying float vR,vA; void main(){ vUv=uv; vR=length(position.xy); vA=atan(position.y,position.x);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`uniform float uTime,uFlow,uClock,uHeat,uDim,uCool; uniform vec3 uHot,uM1,uM2,uM3,uOut;
      uniform vec4 uF[${NF}]; uniform vec4 uFC[${NF}];
      varying vec2 vUv; varying float vR,vA; ${SNOISE}
      float om(float r){ return 1.1*pow(r/${RI.toFixed(2)},-1.5); }
      void main(){
        float nr=smoothstep(${RI.toFixed(2)},${RO.toFixed(2)},vR);
        float spiral=vA*3.-(1./(nr+.1))*2.;
        vec2 nuv=vec2(vUv.x+uTime*.22*(2./(vR*.3+1.))+sin(spiral)*.1,vUv.y*.8+cos(spiral)*.1);
        float n=snoise(vec3(nuv*2.5,uTime*.15))*.45+snoise(vec3(nuv*7.5+.8,uTime*.22))*.35+snoise(vec3(nuv*15.+1.5,uTime*.3))*.2;
        n=(n+1.)*.5;
        vec3 c=uOut; c=mix(c,uM3,smoothstep(0.,.25,nr)); c=mix(c,uM2,smoothstep(.2,.55,nr));
        c=mix(c,uM1,smoothstep(.5,.75,nr)); c=mix(c,uHot,smoothstep(.7,.95,nr));
        c=mix(c,vec3(.7,.82,1.)*(.6+.6*nr),uCool*.75);
        c*=(.5+n);
        float b=(pow(1.-nr,1.)*3.5+.5)*(.3+n*2.2)*(sin(uTime*1.8+nr*12.+vA*2.)*.15+.85)*uHeat;
        float al=1.3*(.2+n*.9)*smoothstep(0.,.15,nr)*(1.-smoothstep(.85,1.,nr));
        vec3 col=c*b*clamp(al,0.,1.);
        float edge=smoothstep(0.,.08,nr)*(1.-smoothstep(.9,1.,nr));
        for(int i=0;i<${NF};i++){ vec4 F=uF[i]; vec4 K=uFC[i]; float age=uClock-F.w; if(age<0.||age>K.w) continue;
          float fa=uFlow-F.z, th=F.y-om(F.x)*fa, d=mod(vA-th+3.14159,6.28318)-3.14159, sp=.16+fa*.13;
          float e=smoothstep(0.,.3,age)*(1.-smoothstep(K.w*.3,K.w,age));
          col+=K.rgb*exp(-pow((vR-F.x)/(.14+.02*fa),2.))*exp(-d*d/(sp*sp))*e*2.6*edge; }
        gl_FragColor=vec4(col*uDim,1.);
      }`}));
  disk.rotation.x=Math.PI/3; disk.renderOrder=1; scene.add(disk);
  let fi=0, glow=0, lens=0, heat=1;
  function flare(n,k,life,gain,ang){
    const c=kcol(k).multiplyScalar(gain);
    fi=(fi+1)%NF; U.uF.value[fi].set(lerp(RO*0.78,RI*1.12,pitch01(n)),ang==null?rnd(-Math.PI,Math.PI):ang,U.uFlow.value,U.uClock.value);
    U.uFC.value[fi].set(c.r,c.g,c.b,life);
  }
  const M2=new THREE.Color(0xff4477), M3=new THREE.Color(0x7744ff);
  return {scene,cam,target:new V3(0,0,0),dist:[2.5,40],auto:0.12,bloom:[0.8,0.7,0.8],raw:true,sky,
    /* the lens in screen terms, shrinking as the view pulls back */
    lensFor(){ const s=clamp(D0/cam.position.length(),0.2,3); return {r:0.3*s,k:0.12*s*s*(1+lens*0.35)}; },
    event(e,A){
      if(e.k==='piano') flare(e.n,'piano',7,1.0);
      else if(e.k==='keys') flare(e.n,'keys',4.5,0.9);
      else if(e.k==='loops') flare(e.n,'loops',6,0.5);
      else if(e.k==='drift') flare(e.n,'drift',Math.min(70,e.len),0.4);
      else if(e.k==='swell'){ glow=1; lens=1; sky.swell(); }
      else if(e.k==='chime') flare(84,'chime',3,1.2);
    },
    update(dt,A,t,dim){
      heat=lerp(heat,0.8+A.level*0.6,Math.min(1,dt*1.5));
      glow=Math.max(0,glow-dt*0.2); lens=Math.max(0,lens-dt*0.3);
      const sp=(1-0.965*A.freeze)*(1-0.45*A.depth);
      U.uTime.value+=dt*sp; U.uFlow.value+=dt*(0.55+A.level*0.3)*sp; U.uClock.value=t;
      U.uHeat.value=heat; U.uDim.value=dim; U.uCool.value=A.freeze;
      HU.uTime.value=U.uTime.value; HU.uGlow.value=(0.85+A.level*0.4)*(1+ease(glow)*0.6); HU.uDim.value=dim; HU.uCool.value=A.freeze;
      const h=hueCol(A.key,0.9,0.55);
      U.uM2.value.lerp(M2.clone().lerp(h,0.18),Math.min(1,dt*0.3));
      U.uM3.value.lerp(M3.clone().lerp(h,0.25),Math.min(1,dt*0.3));
      disk.rotation.z+=dt*0.005*sp;
    }};
}

/* ================================================================ SYNAPSE
   A crystal network in the chord's neon. Each note fires a pulse from a node in the shell its pitch
   belongs to (low notes near the core, high notes on the skin), in the colour of who played it, and
   the wave lights every node and line it passes. The whole network takes the chord's three colours,
   core to skin, and eases to the next on each change; now and then a change grows it into another
   form (crystal, helix, web). The bass breathes it. The vinyl crackle and the noisy layers (rain,
   radio static, cicadas) shake it: a fine fuzz, and a small jolt on each crackle. The small high
   sounds are left to the stars. Freeze holds the pulses where they are and cools the colours. */
function synapse(env){
  const scene=new THREE.Scene();
  const cam=new THREE.PerspectiveCamera(55,1,0.1,4000); cam.position.set(0,7,36);
  const sky=makeSky(scene,cam,{});
  const NP=16;
  const SU={uT:{value:0},uRT:{value:0},uDim:{value:1},uLv:{value:0},uSpeed:{value:13},uFuzz:{value:0},uPop:{value:0},
    uKA:{value:new THREE.Color()},uKB:{value:new THREE.Color()},uKC:{value:new THREE.Color()},
    uPP:{value:[...Array(NP)].map(()=>new V3(1e3,1e3,1e3))},uPT:{value:new Array(NP).fill(-1e3)},
    uPC:{value:[...Array(NP)].map(()=>new THREE.Color(1,1,1))}};
  const PULSE=`uniform float uT,uSpeed; uniform vec3 uPP[${NP}]; uniform float uPT[${NP}]; uniform vec3 uPC[${NP}];
    float pulseAt(vec3 w,int i){ float age=uT-uPT[i]; if(age<0.||age>4.5) return 0.;
      return smoothstep(3.,0.,abs(distance(w,uPP[i])-age*uSpeed))*smoothstep(4.5,0.,age); }`;
  /* the chord's three colours along the shells, and the fuzz: a jitter re-drawn 24 times a second */
  const KIT=`uniform vec3 uKA,uKB,uKC; uniform float uRT,uFuzz,uPop;
    vec3 pal3(float x){ x=clamp(x,0.,1.)*2.; return x<1.?mix(uKA,uKB,x):mix(uKB,uKC,x-1.); }
    float h1(float n){ return fract(sin(n)*43758.5453); }
    vec3 fz(float sd){ float q=floor(uRT*24.); return vec3(h1(sd+q),h1(sd*1.7+q+3.1),h1(sd*2.3+q+7.7))-.5; }`;
  class Node{ constructor(p,lv,ty){ this.p=p; this.c=[]; this.lv=lv; this.ty=ty; this.size=ty?rnd(0.5,1):rnd(0.8,1.4); this.d=0; }
    link(n,s){ if(n!==this&&!this.c.some(c=>c.n===n)){ this.c.push({n,s}); n.c.push({n:this,s}); } } }
  function crystal(){
    const N=[], root=new Node(new V3(),0,0); root.size=2; N.push(root);
    const gr=(1+Math.sqrt(5))/2;
    for(let L=1;L<=5;L++){ const r=L*4, m=Math.floor(L*12);
      for(let i=0;i<m;i++){ const ph=Math.acos(1-2*(i+0.5)/m), th=TAU*i/gr;
        const nd=new Node(new V3(r*Math.sin(ph)*Math.cos(th),r*Math.sin(ph)*Math.sin(th),r*Math.cos(ph)),L,(L===5||Math.random()<0.3)?1:0);
        nd.d=r; N.push(nd);
        if(L>1){ N.filter(q=>q.lv===L-1&&q!==root).sort((a,b)=>nd.p.distanceTo(a.p)-nd.p.distanceTo(b.p)).slice(0,3)
          .forEach(q=>nd.link(q,Math.max(0.3,1-nd.p.distanceTo(q.p)/(r*2)))); }
        else root.link(nd,0.9);
      }
      const ln=N.filter(q=>q.lv===L&&q!==root);
      ln.forEach(nd=>ln.filter(q=>q!==nd).sort((a,b)=>nd.p.distanceTo(a.p)-nd.p.distanceTo(b.p)).slice(0,5)
        .forEach(q=>{ if(nd.p.distanceTo(q.p)<r*0.8) nd.link(q,0.6); }));
    }
    const out=N.filter(q=>q.lv>=3);
    for(let i=0;i<20;i++){ const a=out[Math.floor(Math.random()*out.length)], b=out[Math.floor(Math.random()*out.length)]; if(Math.abs(a.lv-b.lv)>1) a.link(b,0.4); }
    return N;
  }
  function helix(){
    const N=[], root=new Node(new V3(),0,0); root.size=1.8; N.push(root);
    const H=[], per=50;
    for(let h=0;h<4;h++){ const ph=h/4*TAU, arr=[];
      for(let i=0;i<per;i++){ const t=i/(per-1), y=(t-0.5)*30, rr=12*(Math.sin(t*Math.PI)*0.7+0.3), a=ph+t*Math.PI*6;
        const nd=new Node(new V3(rr*Math.cos(a),y,rr*Math.sin(a)),Math.ceil(t*5),(i>per-5||Math.random()<0.25)?1:0);
        nd.d=Math.hypot(rr,y); nd.t=t; N.push(nd); arr.push(nd); }
      H.push(arr); root.link(arr[0],1); for(let i=0;i<per-1;i++) arr[i].link(arr[i+1],0.85);
    }
    for(let h=0;h<4;h++) for(let i=0;i<per;i+=5) H[h][i].link(H[(h+1)%4][Math.round(H[h][i].t*(per-1))],0.7);
    const all=N.filter(q=>q!==root);
    for(let i=0;i<30;i++){ const a=all[Math.floor(Math.random()*all.length)];
      const nb=all.filter(q=>{ const d=q.p.distanceTo(a.p); return q!==a&&d<8&&d>3; }); if(nb.length) a.link(nb[Math.floor(Math.random()*nb.length)],0.45); }
    return N;
  }
  function web(){
    const N=[], root=new Node(new V3(),0,0); root.size=1.6; N.push(root);
    const br=(s,dir,depth,str,sc)=>{ if(depth>4) return;
      const nd=new Node(s.p.clone().addScaledVector(dir,5*sc),depth,(depth===4||Math.random()<0.3)?1:0); nd.d=nd.p.length(); N.push(nd); s.link(nd,str);
      if(depth<4) for(let i=0;i<3;i++){ const a=i/3*TAU, p1=new V3(-dir.y,dir.x,0).normalize(), p2=dir.clone().cross(p1).normalize();
        br(nd,dir.clone().addScaledVector(p1,Math.cos(a)*0.7).addScaledVector(p2,Math.sin(a)*0.7).normalize(),depth+1,str*0.7,sc*0.75); } };
    for(let i=0;i<6;i++){ const ph=Math.acos(1-2*(i+0.5)/6), th=Math.PI*(1+Math.sqrt(5))*i;
      br(root,new V3(Math.sin(ph)*Math.cos(th),Math.sin(ph)*Math.sin(th),Math.cos(ph)),1,0.9,1); }
    const lf=N.filter(q=>q.lv>=2);
    lf.forEach(nd=>lf.filter(q=>q!==nd&&q.p.distanceTo(nd.p)<10).sort((a,b)=>nd.p.distanceTo(a.p)-nd.p.distanceTo(b.p)).slice(0,3)
      .forEach(q=>{ if(Math.random()<0.5) nd.link(q,0.5); }));
    return N;
  }
  function build(N){
    const grp=new THREE.Group(), fade={value:0};
    const P=[],S=[],T=[],M=[],D=[],SD=[];
    N.forEach((nd,i)=>{ P.push(nd.p.x,nd.p.y,nd.p.z); S.push(nd.size); T.push(nd.ty); D.push(nd.d);
      M.push(clamp(nd.lv/5+rnd(-0.09,0.09),0,1)); SD.push(i*1.37+rnd(0,50)); });
    const ng=new THREE.BufferGeometry();
    ng.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); ng.setAttribute('aSize',new THREE.Float32BufferAttribute(S,1));
    ng.setAttribute('aType',new THREE.Float32BufferAttribute(T,1)); ng.setAttribute('aMix',new THREE.Float32BufferAttribute(M,1));
    ng.setAttribute('aD',new THREE.Float32BufferAttribute(D,1)); ng.setAttribute('aSeed',new THREE.Float32BufferAttribute(SD,1));
    const uni=Object.assign({uFade:fade,uPR:{value:env.pr||1}},SU);
    const nodes=new THREE.Points(ng,new THREE.ShaderMaterial({uniforms:uni,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      vertexShader:`${SNOISE} ${PULSE} ${KIT} attribute float aSize,aType,aD,aMix,aSeed; uniform float uPR,uLv;
        varying vec3 vC,vPc; varying float vP,vG,vF;
        void main(){ vec3 p=position; if(aType>.5) p+=normalize(p+1e-4)*snoise(p*.08+uT*.08)*.18;
          p+=fz(aSeed)*uFuzz*.42+fz(aSeed*.37+11.)*uPop*.6;
          vec3 w=(modelMatrix*vec4(p,1.)).xyz; float tp=0.; vec3 pc=vec3(0.);
          for(int i=0;i<${NP};i++){ float q=pulseAt(w,i); tp+=q; pc+=uPC[i]*q; }
          vP=min(tp,1.); vPc=pc/max(tp,1e-3); vC=pal3(aMix+.06*sin(uT*.3+aD*.2)); vG=.5+.5*sin(uT*.5+aD*.2);
          vF=1.+(h1(aSeed+floor(uRT*24.))-.5)*uFuzz*.7+uPop*.35;
          float br=sin(uT*.7+aD*.15)*.15+.85+uLv*.45;
          vec4 mv=modelViewMatrix*vec4(p,1.); gl_PointSize=aSize*br*(1.+vP*1.8)*.3*uPR*(1000./-mv.z); gl_Position=projectionMatrix*mv; }`,
      fragmentShader:`uniform float uFade,uDim; varying vec3 vC,vPc; varying float vP,vG,vF;
        void main(){ vec2 c=2.*gl_PointCoord-1.; float d=length(c); if(d>1.) discard;
          float g=exp(-d*d*5.)+exp(-d*d*1.6)*.28, core=exp(-d*d*26.)*.55;
          vec3 col=mix(vC,vPc,vP*.85)*(1.+vP*1.6);
          col=col*(g*1.15+core);
          gl_FragColor=vec4(col*(1.+vG*.15)*uFade*uDim*vF*.22,1.); }`}));
    const L=[],SP=[],EP=[],ST=[],PI=[],LM=[]; const seen=new Set(); let pi=0;
    N.forEach((nd,i)=>nd.c.forEach(({n:m,s})=>{ const j=N.indexOf(m), k=Math.min(i,j)+'-'+Math.max(i,j); if(seen.has(k)) return; seen.add(k);
      const mx=clamp((nd.lv+m.lv)/10,0,1);
      for(let q=0;q<20;q++){ L.push(q/19,0,0); SP.push(nd.p.x,nd.p.y,nd.p.z); EP.push(m.p.x,m.p.y,m.p.z); ST.push(s); PI.push(pi); LM.push(mx); } pi++; }));
    const lg=new THREE.BufferGeometry();
    lg.setAttribute('position',new THREE.Float32BufferAttribute(L,3)); lg.setAttribute('aS',new THREE.Float32BufferAttribute(SP,3));
    lg.setAttribute('aE',new THREE.Float32BufferAttribute(EP,3)); lg.setAttribute('aStr',new THREE.Float32BufferAttribute(ST,1));
    lg.setAttribute('aPi',new THREE.Float32BufferAttribute(PI,1)); lg.setAttribute('aMix',new THREE.Float32BufferAttribute(LM,1));
    const lines=new THREE.LineSegments(lg,new THREE.ShaderMaterial({uniforms:uni,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      vertexShader:`${SNOISE} ${PULSE} ${KIT} attribute vec3 aS,aE; attribute float aStr,aPi,aMix; varying vec3 vC,vPc; varying float vS,vP,vT,vF;
        void main(){ float t=position.x; vT=t; vec3 mid=mix(aS,aE,.5); vec3 pp=normalize(cross(normalize(aE-aS+1e-4),vec3(0.,1.,0.)));
          mid+=pp*sin(t*3.14159)*.15; vec3 p=mix(mix(aS,mid,t),mix(mid,aE,t),t); p+=pp*snoise(vec3(aPi*.08,t*.6,uT*.15))*.12;
          float sd=aPi*7.31+t*31.7; p+=fz(sd)*uFuzz*.34+fz(aPi*.53+5.)*uPop*.6;
          vec3 w=(modelMatrix*vec4(p,1.)).xyz; float tp=0.; vec3 pc=vec3(0.);
          for(int i=0;i<${NP};i++){ float q=pulseAt(w,i); tp+=q; pc+=uPC[i]*q; }
          vP=min(tp,1.); vPc=pc/max(tp,1e-3); vC=pal3(aMix+.05*sin(uT*.25+aPi*.1)); vS=aStr;
          vF=1.+(h1(sd+floor(uRT*24.))-.5)*uFuzz*.8+uPop*.4;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
      fragmentShader:`uniform float uT,uFade,uDim,uLv; varying vec3 vC,vPc; varying float vS,vP,vT,vF;
        void main(){ float fl=.5+.5*sin(vT*7.-uT*1.6);
          vec3 c=vC*(.85+.15*sin(uT*.6+vT*6.)); float fi=.3*fl*vS;
          c=mix(c,vPc*1.3,vP*.85); fi+=vP*.9;
          c*=(.5+fi+vS*.35+uLv*.3); float a=(.55*vS+fl*.2); a=mix(a,min(1.,a*2.2),vP);
          gl_FragColor=vec4(c*a*uFade*uDim*vF*.24,1.); }`}));
    /* the glow under every line: soft points along it, so a line reads as a lit filament, not a wire */
    const glow=new THREE.Points(lg,new THREE.ShaderMaterial({uniforms:uni,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      vertexShader:`${SNOISE} ${PULSE} ${KIT} attribute vec3 aS,aE; attribute float aStr,aPi,aMix; uniform float uPR;
        varying vec3 vC,vPc; varying float vS,vP,vF;
        void main(){ float t=position.x; vec3 mid=mix(aS,aE,.5); vec3 pp=normalize(cross(normalize(aE-aS+1e-4),vec3(0.,1.,0.)));
          mid+=pp*sin(t*3.14159)*.15; vec3 p=mix(mix(aS,mid,t),mix(mid,aE,t),t); p+=pp*snoise(vec3(aPi*.08,t*.6,uT*.15))*.12;
          float sd=aPi*7.31+t*31.7; p+=fz(sd)*uFuzz*.34+fz(aPi*.53+5.)*uPop*.6;
          vec3 w=(modelMatrix*vec4(p,1.)).xyz; float tp=0.; vec3 pc=vec3(0.);
          for(int i=0;i<${NP};i++){ float q=pulseAt(w,i); tp+=q; pc+=uPC[i]*q; }
          vP=min(tp,1.); vPc=pc/max(tp,1e-3); vC=pal3(aMix+.05*sin(uT*.25+aPi*.1)); vS=aStr;
          vF=1.+(h1(sd+floor(uRT*24.))-.5)*uFuzz*.6+uPop*.3;
          vec4 mv=modelViewMatrix*vec4(p,1.); gl_PointSize=(7.+vP*3.)*uPR*(36./-mv.z); gl_Position=projectionMatrix*mv; }`,
      fragmentShader:`uniform float uFade,uDim,uLv; varying vec3 vC,vPc; varying float vS,vP,vF;
        void main(){ float d=length(2.*gl_PointCoord-1.); if(d>1.) discard;
          vec3 c=mix(vC,vPc,vP*.85)*(.3+vS*.3+vP*.6+uLv*.15);
          gl_FragColor=vec4(c*exp(-d*d*4.)*uFade*uDim*vF*.05,1.); }`}));
    grp.add(glow,lines,nodes); grp.visible=false;
    const order=N.slice().sort((a,b)=>a.d-b.d);
    return {grp,fade,order,want:0};
  }
  const F=[build(crystal()),build(helix()),build(web())];
  const world=new THREE.Group(); scene.add(world);
  F.forEach(f=>world.add(f.grp));
  let cur=0; F[0].want=1; F[0].fade.value=1; F[0].grp.visible=true;
  /* the chord's colours: three neon hues at full saturation, eased in; a freeze pulls them to ice */
  const want=[new THREE.Color(),new THREE.Color(),new THREE.Color()], base=[new THREE.Color(),new THREE.Color(),new THREE.Color()], ICE=new THREE.Color('#9fc8ff');
  let key=-1;
  const setKey=k=>{ key=k; NEON[k].forEach((h,i)=>want[i].setHSL(h/360,1,0.5)); };
  setKey(0); base.forEach((b,i)=>b.copy(want[i]));
  const hsl={};
  function noteCol(k){
    if(k==='piano') return base[(Math.random()*3)|0].clone();
    const c=kcol(k); c.getHSL(hsl); return c.setHSL(hsl.h,1,0.52);
  }
  let pi=0, pt=0, rt=0, pop=0;
  const tmp=new V3();
  function fire(n,k){
    const f=F[cur], o=f.order, i=clamp(Math.round(pitch01(n)*(o.length-1)+rnd(-6,6)),0,o.length-1);
    pi=(pi+1)%NP; tmp.copy(o[i].p); f.grp.localToWorld(tmp);
    SU.uPP.value[pi].copy(tmp); SU.uPT.value[pi]=pt; SU.uPC.value[pi].copy(noteCol(k));
  }
  let morphs=0;
  return {scene,cam,target:new V3(0,0,0),dist:[10,90],auto:0.22,bloom:[1.5,0.85,0.24],raw:true,sky,
    event(e,A){
      if(e.k==='piano'||e.k==='keys'||e.k==='drift') fire(e.n,e.k);
      else if(e.k==='loops'&&Math.random()<0.6) fire(e.n,'loops');
      else if(e.k==='swell'){ sky.swell(); setKey(A.key);
        if(Math.random()<0.4||morphs===0&&Math.random()<0.6){ F[cur].want=0; cur=(cur+1)%F.length; F[cur].want=1; F[cur].grp.visible=true; morphs++; } }
      else if(e.k==='freeze'){ pi=(pi+1)%NP; SU.uPP.value[pi].set(0,0,0); SU.uPT.value[pi]=pt; SU.uPC.value[pi].copy(ICE); }
    },
    update(dt,A,t,dim){
      if(A.on&&A.key!==key) setKey(A.key);
      pt+=dt*(1-0.97*A.freeze)*(1-0.4*A.depth); rt+=dt;
      SU.uT.value=pt; SU.uRT.value=rt; SU.uDim.value=dim; SU.uLv.value=A.level;
      const r=Math.min(1,dt*0.45);
      [SU.uKA,SU.uKB,SU.uKC].forEach((u,i)=>{ base[i].lerp(want[i],r); u.value.copy(base[i]).lerp(ICE,0.45*A.freeze); });
      /* the crackle: a small jolt now and then, more often the louder the vinyl */
      if(A.vinyl>0.01&&Math.random()<dt*A.vinyl*4) pop=0.6+Math.random()*0.4;
      pop=Math.max(0,pop-dt*9);
      SU.uFuzz.value=A.fuzz; SU.uPop.value=pop;
      world.scale.setScalar(1+A.low*0.04);
      F.forEach(f=>{ f.fade.value=clamp(f.fade.value+(f.want?1:-1)*dt*0.3,0,1); f.grp.visible=f.fade.value>0.001;
        f.grp.rotation.y=Math.sin(t*0.04)*0.06; });
    }};
}

/* ================================================================ RAY LOOKS
   Looks drawn by one full-screen shader each (ray marched), not by geometry (station, conduit).
   They share the chord palette (three full-saturation neon colours per chord), the note flares and
   the time base (freeze nearly stops it, depth slows it). They are heavy, so each renders at a
   reduced resolution that the screen lowers further if the frame rate drops. */
/* three neon colours per chord, all full saturation: Em violet / cyan / magenta, and so on */
const NEON=[[268,194,318],[205,316,262],[318,192,34],[194,272,336],[32,312,208],[242,196,330]];
const neonCol=(h,l)=>new THREE.Color().setHSL(h/360,1,l==null?0.5:l);
const RAY_COMMON=`
#define NF 8
uniform vec2 uRes; uniform float uT,uLv,uLow,uMid,uHigh,uFrz,uDep,uDim,uFocal;
uniform vec3 uCamPos; uniform mat3 uCamM; uniform vec3 uPA,uPB,uPC;
uniform vec4 uF[NF]; uniform vec3 uFC[NF];
vec3 pal(float x){ x=fract(x)*3.;
  return x<1.?mix(uPA,uPB,smoothstep(0.,1.,x)):x<2.?mix(uPB,uPC,smoothstep(1.,2.,x)):mix(uPC,uPA,smoothstep(2.,3.,x)); }
/* compress keeping the hue: the brightest channel goes through tanh, the others follow it */
vec3 keepHue(vec3 c,float k){ float m=max(max(c.r,c.g),c.b); return m<=1e-5?c:c*(tanh(m*k)/m); }
float hash12(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
`;
function rayLook(o){
  const scene=new THREE.Scene();
  const cam=new THREE.PerspectiveCamera(o.fov||50,1,0.1,200); cam.position.copy(o.camPos);
  const NF=8;
  const U=Object.assign({uRes:{value:new THREE.Vector2(1,1)},uT:{value:0},uLv:{value:0},uLow:{value:0},uMid:{value:0},uHigh:{value:0},
    uFrz:{value:0},uDep:{value:0},uDim:{value:1},uFocal:{value:o.focal||1.2},uCamPos:{value:new V3()},uCamM:{value:new THREE.Matrix3()},
    uPA:{value:new THREE.Color()},uPB:{value:new THREE.Color()},uPC:{value:new THREE.Color()},
    uF:{value:[...Array(NF)].map(()=>new THREE.Vector4(-1e3,0,0,1))},uFC:{value:[...Array(NF)].map(()=>new THREE.Color())}},o.uniforms||{});
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const mat=new THREE.ShaderMaterial({uniforms:U,vertexShader:'void main(){ gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader:RAY_COMMON+o.frag,depthTest:false,depthWrite:false});
  const mesh=new THREE.Mesh(geo,mat); mesh.frustumCulled=false; scene.add(mesh);
  /* the palette eases from chord to chord; a freeze pulls it toward ice */
  const want=[new THREE.Color(),new THREE.Color(),new THREE.Color()], base=[new THREE.Color(),new THREE.Color(),new THREE.Color()], ICE=new THREE.Color('#9fc8ff');
  let key=-1;
  const setKey=k=>{ key=k; NEON[k].forEach((h,i)=>want[i].copy(neonCol(h))); };
  setKey(0); base.forEach((b,i)=>b.copy(want[i])); U.uPA.value.copy(want[0]); U.uPB.value.copy(want[1]); U.uPC.value.copy(want[2]);
  let fi=0, pt=0;
  function flare(n,col,I,len){ fi=(fi+1)%NF; U.uF.value[fi].set(pt,pitch01(n),I,len); U.uFC.value[fi].copy(col); }
  /* a note's colour at full saturation; the piano is white, so it takes one of the chord's colours */
  const tc=new THREE.Color(), hsl={};
  function noteCol(k){
    if(k==='piano') return tc.copy(base[(Math.random()*3)|0]);
    tc.copy(kcol(k)).getHSL(hsl); return tc.setHSL(hsl.h,1,0.5);
  }
  const sky={su:{uPR:{value:1}},event(){ return false; },update(){},swell(){}};
  const m4=new THREE.Matrix4();
  return {scene,cam,U,target:o.target||new V3(),dist:o.dist||[1,100],auto:o.auto||0,bloom:o.bloom,sky,
    controls:o.controls!==false,res:o.res||0.6,tone:THREE.NoToneMapping,
    size(w,h){ U.uRes.value.set(w,h); },
    event(e,A){
      const k=e.k;
      if(k==='piano') flare(e.n,noteCol(k),1.0,4.5);
      else if(k==='keys') flare(e.n,noteCol(k),0.75,3.2);
      else if(k==='drift') flare(e.n,noteCol(k),0.8,9);
      else if(k==='loops'){ if(Math.random()<0.5) flare(e.n,noteCol(k),0.45,5); }
      else if(k==='swell'){ setKey(A.key); flare(48+Math.random()*24,want[2],0.9,7); }
      else if(k==='freeze') flare(e.n||60,ICE,1.1,8);
      else if(AMB.has(k)){ if(k==='drip'&&Math.random()<0.85) return true; flare(e.n||72,noteCol(k),k==='chime'?0.8:0.4,k==='chime'?2.6:Math.min(6,Math.max(1.6,e.len||1.6))); }
      if(o.event) o.event(e,A);
      return true;
    },
    update(dt,A,t,dim){
      if(A.key!==key&&A.on) setKey(A.key);
      const sp=(1-0.95*A.freeze)*(1-0.45*A.depth);
      pt+=dt*sp;
      const r=Math.min(1,dt*0.5);
      [U.uPA,U.uPB,U.uPC].forEach((u,i)=>{ base[i].lerp(want[i],r); u.value.copy(base[i]).lerp(ICE,0.4*A.freeze); });
      U.uT.value=pt; U.uLv.value=A.level; U.uLow.value=A.low; U.uMid.value=A.mid; U.uHigh.value=A.high;
      U.uFrz.value=A.freeze; U.uDep.value=A.depth; U.uDim.value=dim;
      cam.updateMatrixWorld(); U.uCamPos.value.copy(cam.position); U.uCamM.value.setFromMatrix4(m4.extractRotation(cam.matrixWorld));
      if(o.update) o.update(dt*sp,A,U,dt);
    }};
}

/* ---- station: the fractal flower, coloured by radius, with rings of light where notes land */
function station(){
  return rayLook({camPos:new V3(0,0,21.5),dist:[11,34],auto:0.7,res:0.8,bloom:[0.95,0.38,0.22],
    uniforms:{uS:{value:0},uAmt:{value:3.05}},
    update(dt,A,U){ U.uS.value+=dt*0.09*(1+A.low*0.5+A.drift*0.3); U.uAmt.value=3.05*(0.94+A.low*0.16); },
    frag:`
uniform float uS,uAmt;
vec3 baseF(vec3 p,float t){ vec3 q=p.yzx; p+=cos(q-t)*(1.73*uAmt); q=p.zxy*2.62; p+=sin(q+t*2.88)*(1.72*uAmt); q=p.yzx*2.73; p+=cos(q-t*2.83)*(0.09*uAmt); return p; }
vec3 detailF(vec3 p,float t){ vec3 q=p; q+=sin(q.zxy*0.66+t*0.73)*(0.38*0.85); q+=cos(q.yzx*(0.66*6.15)-t*0.41)*(0.085*0.85); return q; }
float field(vec3 p,float t){
  float r=length(p.xy); float a=abs(mod(atan(p.y,p.x),0.78539816339)-0.39269908169);
  p.xy=r*vec2(cos(a),sin(a));
  float xl=max(length(p.xy),0.151); float xa=atan(p.y,p.x);
  p.xy=vec2(log(xl),cos(xa*4.7));
  p=baseF(p,t);
  float c=abs(length(p)-0.5);
  if(c<0.65){ float f=abs(length(detailF(p,t))-0.5); c=mix(c,f,smoothstep(0.65,0.08,c)); }
  return c;
}
void main(){
  vec2 uv=(2.*gl_FragCoord.xy-uRes)/uRes.y;
  uv*=1.+dot(uv,uv)*(0.07+0.10*sin(uT*0.68));
  vec3 ro=uCamPos, rd=normalize(uCamM*vec3(uv,-1.18));
  float d=hash12(gl_FragCoord.xy)*0.32, b=0.; vec3 ca=vec3(0.);
  for(int i=0;i<160;i++){
    if(d>60.8) break;
    vec3 p=ro+rd*d; p.z-=4.;
    float rr=length(p.xy);
    float f=field(p,uS);
    float st=0.0022+f*0.023;
    float w=(1./(0.8+st*215.))*exp(-d*0.075)*(1.+0.28*exp(-f*18.));
    vec3 c=pal(rr*0.055-uT*0.018+f*0.5);
    for(int k=0;k<NF;k++){ float a=uT-uF[k].x; if(a<0.||a>uF[k].w) continue;
      float R=mix(1.2,10.,uF[k].y)+a*0.6;
      float e=uF[k].z*exp(-abs(rr-R)*1.4)*(1.-a/uF[k].w)*smoothstep(0.,0.15,a+0.02)*exp(-f*5.);
      c+=uFC[k]*e*2.4; w*=1.+e*0.5; }
    ca+=c*w; b+=w;
    d+=st*mix(0.92,2.15,smoothstep(0.08,0.55,f));
  }
  vec3 col=ca/max(b,1e-4);
  float br=pow(max(tanh(b*0.2),0.),1.1);
  vec3 o=col*br;
  o=pow(o,vec3(1.45))*(2.8+uLv*1.6)*uDim;
  o=mix(o,vec3(dot(o,vec3(0.3,0.5,0.2))),0.2*uFrz);
  gl_FragColor=vec4(keepHue(o,0.9),1.);
}`});
}

/* ---- conduit: the cave flight; each wall plane its own colour, notes rush at you along the walls */
function conduit(){
  return rayLook({camPos:new V3(0,0,0),controls:false,res:0.5,bloom:[0.9,0.5,0.32],
    uniforms:{uFly:{value:0},uPat:{value:0}},
    update(dt,A,U){ U.uFly.value+=dt*5*(0.55+A.level*0.9+A.low*0.3); U.uPat.value+=dt*7*(0.8+A.mid*0.6); },
    frag:`
uniform float uFly,uPat;
float gPT;
mat2 rot(float a){ float s=sin(a),c=cos(a); return mat2(c,s,-s,c); }
vec2 rp(vec2 p){ vec3 q=fract(vec3(p.x,p.y,p.x)*vec3(0.1031,0.1030,0.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float rs(vec2 p){ vec3 q=fract(vec3(p.x,p.y,p.x)*0.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 path(float z){ vec2 d=vec2(sin(z*0.10),cos(z*0.05))*10.; d.x+=smoothstep(0.,0.5,abs(0.5-fract(z*0.02)))*10.; return vec3(d,z); }
float trail(float v){ return abs(fract(v)-0.5)*2.; }
float lp(vec2 coord){
  vec2 p=abs(5.-mod(coord*0.20,10.))-5.; float nr=1000.;
  for(int l=0;l<7;l++){ float dv=clamp(p.x*p.y,0.25,2.0); p=abs(p)/dv-1.;
    if(l>0){ float ph=abs(p.y)*0.05-gPT*0.018+float(l)*0.30; nr=min(nr,abs(p.x)+trail(ph)*0.70); } }
  return exp(-10.*nr);
}
float mvor(vec2 p){ vec2 id=floor(p), f=fract(p); float m=10.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 n=vec2(float(i),float(j)); vec2 dd=n+rp(id+n)-f; m=min(m,abs(dd.x)+abs(dd.y)); }
  return m; }
float box(vec3 p,vec3 h){ vec3 q=abs(p)-h; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.); }
vec3 fold(vec3 p){
  float o=sign(p.y); p.y=-abs(p.y)-3.; p.z=mod(p.z,20.)-10.;
  mat2 dr=rot(radians(o*-45.)), qr=rot(radians(90.));
  for(int i=0;i<5;i++){ p=abs(p)-1.; p.xz*=dr; p.yz*=qr; }
  return p;
}
float wall(vec3 p){ float m=min(mvor(p.yz*3.18),min(mvor(p.xz*3.18),mvor(p.xy*3.18))); return (smoothstep(0.18,1.,m)-0.5)*-0.95; }
float sd(vec3 w){ vec3 p=w; p.xy-=path(p.z).xy; vec3 f=fold(p); return (-box(f,vec3(5.,5.,10.))+wall(f))*0.70; }
vec3 emit(vec3 p,float travel){
  float a=lp(p.xy), b=lp(p.xz), c=lp(p.yz), e=a+b+c;
  vec3 col=uPA*a+uPB*b+uPC*c+mix(uPC,uPA,0.35)*1.4*e*e*0.6;
  for(int k=0;k<NF;k++){ float ag=uT-uF[k].x; if(ag<0.||ag>uF[k].w) continue;
    float D=46.-ag*(16.+uF[k].y*14.);
    col+=uFC[k]*uF[k].z*exp(-abs(travel-D)*0.55)*(1.-ag/uF[k].w)*(0.25+e)*2.2; }
  return col;
}
void main(){
  vec2 s=(gl_FragCoord.xy-uRes*0.5)/uRes.y;
  gPT=uPat;
  vec3 ro=path(uFly);
  float la=6.+sin(uFly*0.10)*3.;
  vec3 fw=normalize(path(uFly+la)-ro), rt=normalize(cross(fw,vec3(0.,1.,0.))), up=cross(rt,fw);
  vec3 rd=normalize(mat3(rt,up,fw)*normalize(vec3(s,0.70)));
  vec3 acc=vec3(0.); float tr=0.;
  float jit=1.-rs(gl_FragCoord.xy+gPT)*0.30;
  for(int i=0;i<72;i++){
    vec3 sp=ro+rd*tr;
    float dv=sd(sp)*jit;
    if(dv<0.001){ if(tr<5.){ tr+=0.3; continue; } break; }
    tr+=max(0.001,abs(dv));
    acc+=emit(sp,tr)*(1./(3.+dv*dv*2.))*exp(-0.0015*tr*tr)*step(5.,tr)*0.5;
  }
  vec3 o=pow(acc*0.42,vec3(1.3))*(0.8+uLv*0.6)*uDim;
  o=mix(o,vec3(dot(o,vec3(0.3,0.5,0.2))),0.25*uFrz);
  gl_FragColor=vec4(keepHue(o,0.85),1.);
}`});
}

/* ================================================================ the screen */
const LOOKS={horizon,synapse,station,conduit};
function create(canvas,Snd,opt){
  opt=opt||{};
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  const PR=Math.min(opt.maxPR||1.5,window.devicePixelRatio||1);
  renderer.setPixelRatio(PR); renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.0; renderer.setClearColor(0x000000,1);
  const composer=new EffectComposer(renderer);
  const rp=new RenderPass(new THREE.Scene(),new THREE.PerspectiveCamera());
  const bloom=new UnrealBloomPass(new THREE.Vector2(256,256),1,0.55,0.1);
  /* a soft gravitational lens for the horizon: the light behind the shadow is bent outward round it */
  const lens=new ShaderPass({uniforms:{tDiffuse:{value:null},uC:{value:new THREE.Vector2(0.5,0.5)},uR:{value:0.1},uK:{value:0.05},uAsp:{value:1}},
    vertexShader:`varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`uniform sampler2D tDiffuse; uniform vec2 uC; uniform float uR,uK,uAsp; varying vec2 vUv;
      void main(){ vec2 d=vUv-uC; d.x*=uAsp; float r=length(d);
        float f=clamp(uK/(r*r+.003),0.,.7)*smoothstep(uR,uR*.3,r);
        vec2 o=normalize(d+1e-6)*f; o.x/=uAsp;
        gl_FragColor=vec4(texture2D(tDiffuse,vUv-o*1.005).r,texture2D(tDiffuse,vUv-o).g,texture2D(tDiffuse,vUv-o*.995).b,1.); }`});
  const outPass=new OutputPass();
  composer.addPass(rp); composer.addPass(bloom); composer.addPass(lens); composer.addPass(outPass);
  const A=feed(Snd), built={};
  let look=null, name='', controls=null, W=1, Hh=1, running=true, t=0, last=performance.now();
  /* the shader looks draw at a fraction of the resolution (res), lowered further if frames run slow */
  let res=1, pr=PR;
  function size(){
    const r=canvas.getBoundingClientRect(); W=Math.max(1,r.width|0); Hh=Math.max(1,r.height|0);
    pr=PR*res; renderer.setPixelRatio(pr); composer.setPixelRatio(pr);
    renderer.setSize(W,Hh,false); composer.setSize(W,Hh); bloom.resolution.set(W*pr,Hh*pr);
    Object.values(built).forEach(l=>{ l.cam.aspect=W/Hh; l.cam.updateProjectionMatrix(); if(l.size) l.size(Math.round(W*pr),Math.round(Hh*pr)); if(l.sky.su.uH) l.sky.su.uH.value=Hh*pr; });
  }
  let ft=0, fn=0, fAt=0;
  function adapt(dt,now){
    if(!look||!look.size||window.__vizFixed) return;
    ft+=dt; fn++;
    if(now-fAt<2500) return;
    const avg=ft/fn; ft=0; fn=0; fAt=now;
    const top=look.res||1, lo=top*0.45;
    let nr=res;
    if(avg>0.026) nr=Math.max(lo,res*0.85); else if(avg<0.0175) nr=Math.min(top,res*1.08);
    if(Math.abs(nr-res)>0.01){ res=nr; size(); }
  }
  new ResizeObserver(size).observe(canvas); size();
  function set(n){
    if(!LOOKS[n]) return false;
    if(controls){ controls.dispose(); controls=null; }
    if(!built[n]){ built[n]=LOOKS[n]({pr:PR}); built[n].cam.aspect=W/Hh; built[n].cam.updateProjectionMatrix(); built[n].sky.su.uPR.value=PR; }
    look=built[n]; name=n;
    rp.scene=look.scene; rp.camera=look.cam; lens.enabled=!!look.lensFor;
    [bloom.strength,bloom.radius,bloom.threshold]=look.bloom;
    renderer.toneMapping=look.tone!=null?look.tone:THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=look.exposure||1;
    /* raw: no tone mapping or colour conversion at the end, the way the reference black hole draws */
    outPass.enabled=!look.raw;
    res=look.size?(look.res||1):1; ft=0; fn=0; fAt=performance.now(); size();
    if(look.controls===false){ canvas.style.cursor='default'; return true; }
    canvas.style.cursor='';
    controls=new OrbitControls(look.cam,canvas);
    controls.enableDamping=true; controls.dampingFactor=0.04; controls.rotateSpeed=0.45; controls.enablePan=false;
    controls.target.copy(look.target); controls.minDistance=look.dist[0]; controls.maxDistance=look.dist[1];
    controls.autoRotate=true; controls.autoRotateSpeed=look.auto; controls.update();
    return true;
  }
  /* the line from the film, surfacing in the silences */
  const q=opt.quote; let qOn=false, qAt=0, qLast=-1e9; const born=performance.now()/1000;
  function quote(now){
    if(!q) return;
    const want=!A.on||(qLast<0&&now-born>2.5)||(A.quiet>32&&now-qLast>210);
    if(!qOn&&want&&(now-qLast>8||!A.on)){ qOn=true; qAt=now; qLast=now; q.classList.add('on'); }
    else if(qOn&&A.on&&now-qAt>15){ qOn=false; q.classList.remove('on'); }
  }
  const tmp=new V3();
  /* the loop only runs while the visuals are showing: paused, nothing is read or drawn */
  let looping=true;
  function frame(){
    if(!running){ looping=false; return; }
    requestAnimationFrame(frame);
    const now=performance.now(), dt=Math.min(0.05,(now-last)/1000); last=now;
    A.read(); quote(now/1000);
    if(!look) return;
    t+=dt*(1-0.4*A.depth);
    const dim=(A.on?1:0.55)*(1-0.32*A.depth);
    for(const e of A.events){ const h=look.event(e,A); if(!h&&AMB.has(e.k)) look.sky.event(e); }
    if(controls){ controls.autoRotateSpeed=look.auto*(1-0.9*A.freeze)*(1-0.4*A.depth); controls.update(); }
    look.sky.update(dt,A,t,dim); look.update(dt,A,t,dim);
    adapt(dt,now);
    if(look.lensFor){ const L=look.lensFor(); tmp.set(0,0,0).project(look.cam);
      lens.uniforms.uC.value.set(tmp.x*0.5+0.5,tmp.y*0.5+0.5);
      lens.uniforms.uR.value=L.r; lens.uniforms.uK.value=L.k; lens.uniforms.uAsp.value=W/Hh; }
    bloom.strength=look.bloom[0]*(0.85+A.level*0.5)*(1-0.2*A.depth);
    composer.render();
  }
  requestAnimationFrame(frame);
  return {
    looks:Object.keys(LOOKS), A,
    set, get look(){ return name; },
    pause(p){
      running=!p;
      if(!p&&!looping){ looping=true; A.skip(); last=performance.now(); requestAnimationFrame(frame); }
    },
    get running(){ return running; }
  };
}
return {create,feed,COL};
};
