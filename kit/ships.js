/* Rhooms ships: the hologram look, the cocoon, the four lines grown stage by stage, the swarm's
   look and tiers, and the level names. One copy, shared by the labs (progress, arrival, level) and the room.
   A plain script rather than a module, so it also loads in a page opened straight off disk.
   It adds one function, RhoomsShips(THREE), which builds the kit and returns its parts.
   Change the ships here, not in the pages. Split out of arrival-lab.html, 7 Nov 2026. */
window.RhoomsShips=function(THREE){
const V3=THREE.Vector3, TAU=Math.PI*2, Y=new V3(0,1,0);

/* ---------- small helpers ---------- */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ss=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
const lerp=(a,b,t)=>a+(b-a)*t;
function rng(seed){ return()=>{ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed);
  t=t+Math.imul(t^t>>>7,61|t)^t; return((t^t>>>14)>>>0)/4294967296; }; }
const C=h=>new THREE.Color(h);
const HOLO=C(0xBFE3FF), AMBER=C(0xFFB070);
const PC=['#FFC93C','#3CD6FF','#5BE87A','#FF5AD6','#FF5A38','#A894FF'].map(C);
/* the ten on a ship: you (amber) and nine golden-angle steps round the wheel from you */
const TEN=[...Array(9)].map((_,k)=>new THREE.Color().setHSL((((28+(k+1)*137.508)%360)/360),0.9,0.62));
function radial(stops,size){
  const c=document.createElement('canvas'); c.width=c.height=size||128;
  const x=c.getContext('2d'), g=x.createRadialGradient(c.width/2,c.height/2,0,c.width/2,c.height/2,c.width/2);
  stops.forEach(s=>g.addColorStop(s[0],s[1])); x.fillStyle=g; x.fillRect(0,0,c.width,c.height);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t;
}
const GLOW=radial([[0,'rgba(255,255,255,1)'],[0.22,'rgba(255,255,255,0.72)'],[0.55,'rgba(255,255,255,0.18)'],[1,'rgba(255,255,255,0)']],160);
const SOFT=radial([[0,'rgba(255,255,255,0.9)'],[0.5,'rgba(255,255,255,0.22)'],[1,'rgba(255,255,255,0)']],256);

/* ---------- hologram materials ----------
   One look for every ship: screen scanlines, a bright band that sweeps along the
   hull, a flash where something has just been drawn, and a shared stutter. */
const U={uTime:{value:0},uFlick:{value:1},
  uWO:{value:new V3()},uWR:{value:-100},uWC:{value:new THREE.Color()},uWA:{value:0},uWT:{value:-1},uWW:{value:3.6},
  uTrT:{value:-1},uTrD:{value:3.6},uTrC:{value:new THREE.Color()},   /* the cocoon's trace: clock (-1 off), length, colour */
  uSI:{value:new THREE.Matrix4()}};   /* world to the ship's own units (the room scales the ship; identity in the labs) */
/* the colour wave: a front of one room's colour rolling out from it across the ship */
const WAVE=`uniform vec3 uWO; uniform float uWR; uniform vec3 uWC; uniform float uWA; uniform float uWT; uniform float uWW;
  float waveK(vec3 w){ if(uWA<=0.0) return 0.0; float d=distance(w,uWO);
    float band=exp(-pow((d-uWR)/uWW,2.0)); float tail=d<uWR?exp(-(uWR-d)/(uWW*2.8))*0.45:0.0;   /* uWW: the front's width (3.6; narrower on a small ship) */
    return (band*3.0+tail)*uWA; }
  /* a sequence instead of a front: parts with an order s (0-1) light one after another
     as the head runs through them over ~1.6 s, each flaring as it is reached and fading behind */
  float seqK(float s){ if(uWA<=0.0||uWT<0.0) return 0.0; float h=uWT/1.6*1.1-0.05;
    return h>=s?exp(-(h-s)*9.0)*1.7:0.0; }`;
const WU=()=>({uSI:U.uSI,uWO:U.uWO,uWR:U.uWR,uWC:U.uWC,uWA:U.uWA,uWT:U.uWT,uWW:U.uWW});
const NOREV=()=>new THREE.Vector4(0,0,0,1);
function lineMat(o={}){
  return new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{uTime:U.uTime,uFlick:U.uFlick,uA:{value:0},uRev:{value:NOREV()},uOrd:{value:o.ord?0:-1},
      uSweep:{value:new THREE.Vector4(...(o.sweep||[1,0,0,0]))},uSeqOn:{value:o.seq?1:0},...WU(),
      uTrOn:{value:o.trace?1:0},uTrT:U.uTrT,uTrD:U.uTrD,uTrC:U.uTrC},
    vertexShader:`uniform mat4 uSI; attribute vec3 col; attribute float ord; attribute float seq; uniform float uA; uniform vec4 uRev; uniform float uOrd;
      varying vec3 vCol; varying float vA; varying vec3 vP; varying float vO; varying vec3 vW; varying float vS;
      void main(){ vP=position; vCol=col; vO=ord; vS=seq; vW=(uSI*modelMatrix*vec4(position,1.0)).xyz;
        vec4 mv=modelViewMatrix*vec4(position,1.0);
        float rv=1.0-smoothstep(uRev.w-0.4,uRev.w+0.4,dot(position,uRev.xyz));
        float ro=uOrd<0.0?1.0:step(ord,uOrd);
        vA=uA*rv*ro*smoothstep(0.3,3.0,-mv.z);
        gl_Position=projectionMatrix*mv; }`,
    fragmentShader:`uniform float uTime; uniform float uFlick; uniform float uOrd; uniform vec4 uSweep; uniform float uSeqOn; ${WAVE}
      uniform float uTrOn; uniform float uTrT; uniform float uTrD; uniform vec3 uTrC;
      varying vec3 vCol; varying float vA; varying vec3 vP; varying float vO; varying vec3 vW; varying float vS;
      /* the cocoon's own ping, traced along its lines: the light drops down the stalk from your room to the bud,
         then two points climb the shell in a double spiral, lighting every line they pass and leaving it
         glowing behind them, and meet at the top. Local units: shell radius 1.45, stalk down to -2.1. */
      float trace(vec3 p){
        if(uTrT<0.0) return 0.0;
        float t=uTrT/uTrD, k=0.0;
        float fade=1.0-smoothstep(0.88,1.0,t);
        if(length(p.xz)<0.004&&p.y<-0.29){
          float hs=mix(-0.3,-2.1,smoothstep(0.0,0.2,t)), d=p.y-hs;
          k=d>0.0?exp(-d*2.5)*0.8:exp(d/0.07)*2.4;
          return k*(1.0-smoothstep(0.25,0.45,t));
        }
        float h=smoothstep(0.17,0.86,t), yh=-1.45+2.9*h, rh=sqrt(max(0.0,1.45*1.45-yh*yh)), a=h*9.42;
        vec3 H1=vec3(cos(a)*rh,yh,sin(a)*rh), H2=vec3(-cos(a)*rh,yh,-sin(a)*rh);
        float s=clamp((p.y+1.45)/2.9,0.0,1.0);
        float d1=distance(p,H1), d2=distance(p,H2);
        k+=exp(-pow(d1/0.26,2.0))*5.0+exp(-pow(d2/0.26,2.0))*5.0+exp(-d1*2.2)*0.5+exp(-d2*2.2)*0.5;
        k+=t>0.17&&s<h?exp(-(h-s)*4.0)*0.32:0.0;
        return k*fade;
      }
      void main(){
        float scan=0.8+0.2*sin(gl_FragCoord.y*1.7-uTime*4.0);
        float b=0.0; if(uSweep.w>0.0){ float s=dot(vP,uSweep.xyz); b=pow(0.5+0.5*sin(s/uSweep.w*6.2832-uTime*1.1),18.0)*1.6; }
        float fr=uOrd<0.0?0.0:exp(-pow((uOrd-vO)*50.0,2.0))*2.5;
        float wk=uSeqOn>0.5?seqK(vS):waveK(vW), tk=uTrOn>0.5?trace(vP):0.0;
        gl_FragColor=vec4((vCol*(scan+b+fr)*(1.0-0.75*min(1.0,wk))*(1.0-0.5*min(1.0,tk))+uWC*wk*1.8+uTrC*tk*1.7)*vA*uFlick,1.0); }`});
}
function holoMat(o={}){
  return new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
    defines:o.ord?{USE_IORD:''}:{},
    uniforms:{uTime:U.uTime,uFlick:U.uFlick,uA:{value:0},uRev:{value:NOREV()},uOrd:{value:o.ord?0:-1},
      uColor:{value:(o.color||new THREE.Color(1,1,1)).clone()},uBase:{value:o.base??0.05},uEdge:{value:o.edge??0.5},
      uSweep:{value:new THREE.Vector4(...(o.sweep||[1,0,0,0]))},...WU()},
    vertexShader:`uniform mat4 uSI; uniform vec3 uColor; uniform vec4 uRev; uniform float uOrd; uniform float uA;
      #ifdef USE_IORD
      attribute float iord;
      #endif
      varying vec3 vN; varying vec3 vV; varying vec3 vCol; varying vec3 vP; varying float vA; varying float vO; varying vec3 vW;
      void main(){
        vec4 lp=vec4(position,1.0); vec3 n=normal;
        #ifdef USE_INSTANCING
          lp=instanceMatrix*lp; n=mat3(instanceMatrix)*n;
        #endif
        vCol=uColor;
        #ifdef USE_INSTANCING_COLOR
          vCol*=instanceColor;
        #endif
        float o=0.0;
        #ifdef USE_IORD
          o=iord;
        #endif
        vO=o; vP=lp.xyz; vW=(uSI*modelMatrix*lp).xyz;
        vec4 mv=modelViewMatrix*lp;
        vN=normalize(normalMatrix*n); vV=normalize(-mv.xyz);
        float rv=1.0-smoothstep(uRev.w-0.4,uRev.w+0.4,dot(lp.xyz,uRev.xyz));
        float ro=uOrd<0.0?1.0:step(o,uOrd);
        vA=uA*rv*ro*smoothstep(0.3,3.0,-mv.z);
        gl_Position=projectionMatrix*mv; }`,
    fragmentShader:`uniform float uTime; uniform float uBase; uniform float uEdge; uniform float uFlick; uniform float uOrd; uniform vec4 uSweep; ${WAVE}
      varying vec3 vN; varying vec3 vV; varying vec3 vCol; varying vec3 vP; varying float vA; varying float vO; varying vec3 vW;
      void main(){
        float f=pow(1.0-abs(dot(normalize(vN),normalize(vV))),2.0);
        float scan=0.75+0.25*sin(gl_FragCoord.y*1.7-uTime*4.0);
        float b=0.0; if(uSweep.w>0.0){ float s=dot(vP,uSweep.xyz); b=pow(0.5+0.5*sin(s/uSweep.w*6.2832-uTime*1.1),18.0); }
        float fr=uOrd<0.0?0.0:exp(-pow((uOrd-vO)*40.0,2.0))*2.0;
        float wk=waveK(vW); vec3 c=vCol*((uBase+uEdge*f)*scan+b*0.35+fr*0.5)*(1.0-0.7*min(1.0,wk))+uWC*wk*(0.18+f*0.7);
        gl_FragColor=vec4(c*vA*uFlick,1.0); }`});
}

/* ---------- line builder: everything is drawn as light ---------- */
function ringPts(c,r,n,axis,ph=0,rz){
  const out=[];
  for(let i=0;i<n;i++){ const a=ph+i/n*TAU, u=Math.cos(a)*r, v=Math.sin(a)*(rz??r);
    if(axis==='x') out.push(new V3(c.x,c.y+u,c.z+v));
    else if(axis==='y') out.push(new V3(c.x+u,c.y,c.z+v));
    else out.push(new V3(c.x+u,c.y+v,c.z)); }
  return out;
}
class Lines{
  constructor(){ this.P=[]; this.C=[]; this.O=[]; }
  seg(a,b,c,o=0,c2){ c2=c2||c; this.P.push(a.x,a.y,a.z,b.x,b.y,b.z);
    this.C.push(c.r,c.g,c.b,c2.r,c2.g,c2.b); this.O.push(o,o); return this; }
  poly(p,c,closed=true,o=0){ const n=p.length; for(let i=0;i<(closed?n:n-1);i++) this.seg(p[i],p[(i+1)%n],c,o); }
  ring(c,r,n,axis,col,o=0,ph=0,rz){ this.poly(ringPts(c,r,n,axis,ph,rz),col,true,o); }
  dash(a,b,c,n,o=0){ for(let i=0;i<n;i+=2) this.seg(a.clone().lerp(b,i/n),a.clone().lerp(b,(i+1)/n),c,o); }
  edges(eg,m,c,o=0){ const p=eg.attributes.position, a=new V3(), b=new V3();
    for(let i=0;i<p.count;i+=2){ a.fromBufferAttribute(p,i).applyMatrix4(m); b.fromBufferAttribute(p,i+1).applyMatrix4(m); this.seg(a,b,c,o); } }
  build(mat){ const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.P,3));
    g.setAttribute('col',new THREE.Float32BufferAttribute(this.C,3));
    g.setAttribute('ord',new THREE.Float32BufferAttribute(this.O,1));
    const l=new THREE.LineSegments(g,mat); l.frustumCulled=false; return l; }
}
const hc=(k,c=HOLO)=>c.clone().multiplyScalar(k);

/* ---------- cells: one berth per room. A cell is an anchor the real room can sit in ---------- */
const OCT=new THREE.CylinderGeometry(0.56,0.56,0.5,8,1); OCT.rotateY(Math.PI/8);
const HEX=new THREE.CylinderGeometry(0.6,0.6,0.5,6,1);
const OCT_E=new THREE.EdgesGeometry(OCT,1), HEX_E=new THREE.EdgesGeometry(HEX,1);
const CS=1/7;                         /* the room is 7 across; a berth is about 1 */

const VARS=[];
function newV(name,line){
  const group=new THREE.Group(); group.visible=false;
  return{name,line,group,cells:[],home:0,view:{dist:40,pitch:0.4,yaw:null},centre:new V3(),
    mats:[],sprites:[],update(){},status:null,built:false};
}
function lm(V,o){ const m=lineMat(o); V.mats.push(m); return m; }
function hm(V,o){ const m=holoMat(o); V.mats.push(m); return m; }
function spr(V,parent,pos,col,scale,op,tex){
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tex||GLOW,color:col,transparent:true,
    blending:THREE.AdditiveBlending,depthWrite:false,opacity:0}));
  s.position.copy(pos); s.scale.set(scale,scale,1); s.userData.op=op; s.userData.k=1;
  parent.add(s); V.sprites.push(s); return s;
}
function addCell(V,parent,p,up,o=0){
  const a=new THREE.Object3D(); a.position.copy(p);
  a.quaternion.setFromUnitVectors(Y,up.clone().normalize()); parent.add(a); a.updateMatrix();
  const c={a,col:null,o,home:false}; V.cells.push(c); return c;
}
function occupy(V,r){                 /* nine others, one of each colour, in random berths */
  const free=V.cells.filter(c=>!c.home);
  for(let k=0;k<9&&free.length;k++){ const i=Math.floor(r()*free.length); free.splice(i,1)[0].col=TEN[k]; }
}
const cellCol=c=>c.home?AMBER.clone():c.col?c.col.clone():hc(0.3);
/* fills + edges + a glow for every lit berth, all in the cells' parent */
function dress(V,parent,cells,o={}){
  const geo=(o.geo||OCT).clone(), eg=o.edges||OCT_E, n=cells.length;
  if(o.ord){ const io=new Float32Array(n); cells.forEach((c,i)=>io[i]=c.o); geo.setAttribute('iord',new THREE.InstancedBufferAttribute(io,1)); }
  const inst=new THREE.InstancedMesh(geo,hm(V,{base:o.base??0.06,edge:o.edge??0.6,ord:o.ord,sweep:o.sweep}),n);
  inst.frustumCulled=false;
  const L=new Lines(), ranges=[];
  cells.forEach((c,i)=>{
    c.a.updateMatrix(); inst.setMatrixAt(i,c.a.matrix); const col=cellCol(c); inst.setColorAt(i,c.col||c.home?col:col.multiplyScalar((o.empty??0.42)/0.42));
    const s=L.P.length/3; L.edges(eg,c.a.matrix,c.col||c.home?col:hc(o.empty??0.42),c.o); ranges.push([s,L.P.length/3]);
    if(o.allGlow||(c.col&&!c.home)){ c.spr=spr(V,parent,c.a.position,c.col||AMBER,o.glow??1.9,c.home?0:0.5); }
  });
  parent.add(inst); const ls=L.build(lm(V,{ord:o.ord,sweep:o.sweep})); parent.add(ls);
  const ca=ls.geometry.attributes.col;
  return{inst,ls,setCol(i,col,lit){
    inst.setColorAt(i,col); inst.instanceColor.needsUpdate=true;
    const ec=lit?col:hc(0.42); const [s,e]=ranges[i];
    for(let k=s;k<e;k++) ca.setXYZ(k,ec.r,ec.g,ec.b); ca.needsUpdate=true; }};
}


/* ================================================================ the ship, stage by stage
   Everyone starts as a cocoon. At 5 hours you choose a line, and the ship grows around it.
   From there it is the same ship at every stage, growing (more ribs, more berths,
   more stars, more ships in the fleet) until it is the full design at 1,000 hours. */
const STAGES=[0,5,15,40,80,150,250,400,600,1000].map(h=>({h}));
const stageOf=H=>{ let i=0; STAGES.forEach((s,k)=>{ if(H>=s.h) i=k; }); return i; };
const LR=(a,b,p)=>a+(b-a)*p, RN=(a,b,p)=>Math.round(a+(b-a)*p);
const shrink=(V,k)=>V.cells.forEach(c=>{ c.a.scale.setScalar(k); c.a.updateMatrix(); });

/* the cocoon: the pod you start in, and later the heart of the ship that grows around it.
   Your own room always sits inside it. h = how many of its five parts are built (0-4);
   unbuilt parts are a faint ghost. At 4 it is closed and a seam of light runs round it. */
const GHOST=0.07;
const POD_LINE='A COCOON OF LIGHT GROWING UP AROUND YOUR ROOM. AT 5 HOURS IT CLOSES, AND A SHIP STARTS TO GROW AROUND IT.';
function cocoon(V,parent,pos,s,h=4,o={}){
  const on=(k,c)=>k<=h?c:hc(GHOST);
  const g=new THREE.Group(); g.position.copy(pos); g.scale.setScalar(s); parent.add(g);
  const shell=new THREE.Group(); g.add(shell);
  const e=new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.45,1)).attributes.position.array;
  const th=[-0.85,-0.3,0.25,0.8,9], L=new Lines(), a=new V3(), b=new V3();
  for(let i=0;i<e.length;i+=6){ a.fromArray(e,i); b.fromArray(e,i+3); const my=(a.y+b.y)/2;
    const k=th.findIndex(t=>my<t); L.seg(a,b,on(k,hc(0.5+0.25*Math.abs(my)/1.45))); }
  if(o.stalk!==false){ L.seg(new V3(0,-0.3,0),new V3(0,-1.45,0),hc(0.4)); L.seg(new V3(0,-1.45,0),new V3(0,-2.1,0),hc(0.25)); }
  shell.add(L.build(lm(V,{sweep:[0,1,0,3],trace:true})));
  let sg=null;
  if(h>=4){ const S=new Lines(); S.ring(new V3(),1.47,72,'y',hc(1,AMBER)); S.ring(new V3(),1.5,72,'y',hc(0.4,AMBER));
    const seam=new THREE.Group(); seam.rotation.z=0.18; seam.add(S.build(lm(V,{}))); g.add(seam);
    sg=spr(V,g,new V3(),AMBER,4.2,o.glow??0.32); }
  const bud=o.stalk!==false?spr(V,g,new V3(0,-1.45,0),HOLO,1.1,0.25+0.1*h):null;
  /* your room, inside */
  const c=addCell(V,g,new V3(),Y); V.cells.forEach(x=>x.home=false); c.home=true; V.home=V.cells.length-1;
  V.homeDress=dress(V,g,[c],{});   /* setCol(0,colour,true) gives your room its own colour */
  const q=new THREE.Quaternion();
  return{g,update(t,dt=0.016){ q.setFromAxisAngle(Y,dt*0.12); shell.quaternion.premultiply(q);
    if(sg) sg.userData.k=0.7+0.3*Math.sin(t*1.1); if(bud) bud.userData.k=0.7+0.3*Math.sin(t*0.9); }};
}
function podStage(h){
  const V=newV('POD',POD_LINE); V.ph=h;
  const CC=cocoon(V,V.group,new V3(),1,h);
  V.update=(t,dt)=>CC.update(t,dt);
  return V;
}

/* crystal facets: flat faces you see through. Each face takes a tint by which way it faces
   (pale cyan to violet), its edges brighten as they turn away, and a slow light circling the
   crystal flashes off the faces that catch it. They print in and take a ping's colour like the hull. */
function crystalFacets(V,top,bot,up,lo,k=1){
  const S=up.length, P=[], tri=(a,b,c)=>P.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
  for(let i=0;i<S;i++){ const j=(i+1)%S;
    tri(top,up[j],up[i]); tri(bot,lo[i],lo[j]);
    if(up[i].distanceTo(lo[i])>1e-4){ tri(up[i],up[j],lo[j]); tri(up[i],lo[j],lo[i]); } }
  return facetMesh(V,P,k);
}
/* glass faces from a list of triangles (x,y,z × 3 each): the crystal's facets and the ships' plates */
function facetMesh(V,P,k=1,c2=C(0xB9A2FF),seq=null){
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.computeVertexNormals();
  if(seq) g.setAttribute('seq',new THREE.Float32BufferAttribute(seq,1));
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
    uniforms:{uTime:U.uTime,uFlick:U.uFlick,uA:{value:0},uRev:{value:NOREV()},uK:{value:k},uC1:{value:HOLO.clone()},uC2:{value:c2.clone()},uSeqOn:{value:seq?1:0},...WU()},
    vertexShader:`uniform mat4 uSI; attribute float seq; uniform vec4 uRev; uniform float uA; varying vec3 vN; varying vec3 vV; varying vec3 vW; varying float vA; varying float vS;
      void main(){ vS=seq; vec4 w=modelMatrix*vec4(position,1.0); vW=(uSI*w).xyz; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz);
        float rv=1.0-smoothstep(uRev.w-0.4,uRev.w+0.4,dot(position,uRev.xyz)); vec4 mv=viewMatrix*w;
        vA=uA*rv*smoothstep(0.3,3.0,-mv.z); gl_Position=projectionMatrix*mv; }`,
    fragmentShader:`uniform float uTime; uniform float uFlick; uniform float uK; uniform vec3 uC1; uniform vec3 uC2; uniform float uSeqOn; ${WAVE}
      varying vec3 vN; varying vec3 vV; varying vec3 vW; varying float vA; varying float vS;
      void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n;
        float f=1.0-abs(dot(n,vV)), fres=pow(f,2.4);
        float h=0.5+0.5*sin(dot(n,vec3(2.3,1.7,-1.9))*2.2+uTime*0.12);
        vec3 tint=mix(uC1,uC2,h);
        vec3 L=normalize(vec3(cos(uTime*0.33),0.4,sin(uTime*0.33)));
        float gl=pow(max(0.0,dot(reflect(-vV,n),L)),36.0);
        float scan=0.85+0.15*sin(gl_FragCoord.y*1.7-uTime*4.0);
        float wk=uSeqOn>0.5?seqK(vS):waveK(vW);
        vec3 c=tint*(0.03+0.2*fres)*scan+vec3(1.0,0.97,0.93)*gl*0.5;
        c=c*(1.0-0.6*min(1.0,wk))+uWC*wk*(0.1+0.5*fres);
        gl_FragColor=vec4(c*vA*uK*uFlick,1.0); }`});
  V.mats.push(m); const mesh=new THREE.Mesh(g,m); mesh.frustumCulled=false; return mesh;
}

/* a flat plate: a polygon (its points in order) as a fan of triangles onto P */
const plate=(P,pts)=>{ const c=pts.reduce((a,b)=>a.add(b),new V3()).divideScalar(pts.length);
  pts.forEach((a,i)=>{ const b=pts[(i+1)%pts.length]; P.push(c.x,c.y,c.z,a.x,a.y,a.z,b.x,b.y,b.z); }); };

/* each takes p: 0 at 5 hours, 1 at 1,000 hours */
const FAMILIES=[
{key:'halo',name:'HALO',line:'A RING STATION TURNING ROUND YOUR COCOON. THE RING WIDENS, ITS GLASS WALL GAINS A SECOND TIER, THEN ITS OWN ORBITS.',
 build(p){
  const V=newV('HALO',''), G=V.group, r=rng(22), rot=new THREE.Group(); G.add(rot);
  const RI=LR(3.4,10.3,p), RO=RI+1.5, segs=RN(14,36,p), L=new Lines(), HUB=1.75;
  /* the ring is a closed box: inner and outer walls (a ring top and bottom, a rib at every segment),
     joined by beams across the top and bottom. Ring corners sit exactly on the ribs. */
  const rn=segs*Math.max(2,Math.round(RN(28,72,p)/segs));
  [[RI,1.15],[RI,-1.15],[RO,1.15],[RO,-1.15]].forEach(([rr,y])=>L.ring(new V3(0,y,0),rr,rn,'y',hc(0.42)));
  L.ring(new V3(),RI,rn,'y',hc(0.3));                 /* the inner belt, where the spokes land */
  if(p>=0.45) L.ring(new V3(),RO,rn,'y',hc(0.3));     /* the outer belt, between the two tiers of glass */
  for(let i=0;i<segs;i++){ const a=i/segs*TAU, c=Math.cos(a), s=Math.sin(a);
    L.seg(new V3(c*RI,-1.15,s*RI),new V3(c*RI,1.15,s*RI),hc(0.25)); L.seg(new V3(c*RO,-1.15,s*RO),new V3(c*RO,1.15,s*RO),hc(0.3));
    [1.15,-1.15].forEach(y=>L.seg(new V3(c*RI,y,s*RI),new V3(c*RO,y,s*RO),hc(0.22))); }
  /* spokes: twin beams from a hub ring round the cocoon to the inner belt, each centred on a rib, capped at both ends */
  const sp=p<0.3?3:6; L.ring(new V3(),HUB,48,'y',hc(0.4));
  for(let i=0;i<sp;i++){ const a=Math.round(i*segs/sp)/segs*TAU, c=Math.cos(a), s=Math.sin(a), w=0.25;
    const at=(r,k)=>{ const b=a+k*Math.asin(w/r); return new V3(Math.cos(b)*r,0,Math.sin(b)*r); };
    [-1,1].forEach(k=>L.seg(at(HUB,k),at(RI,k),hc(0.32)));
    L.seg(at(HUB,-1),at(HUB,1),hc(0.32)); L.seg(at(RI,-1),at(RI,1),hc(0.32)); }
  rot.add(L.build(lm(V,{sweep:[1,0,0,30]})));
  /* the glass wall: a plate between each pair of ribs on the outer ring */
  const PW=[], tiers=p<0.45?[[-1.05,1.05]]:[[-1.05,-0.06],[0.06,1.05]], gap=0.06/segs*TAU;
  for(let i=0;i<segs;i++){ const a0=i/segs*TAU+gap, a1=(i+1)/segs*TAU-gap;
    tiers.forEach(([y0,y1])=>plate(PW,[new V3(Math.cos(a0)*RO,y0,Math.sin(a0)*RO),new V3(Math.cos(a1)*RO,y0,Math.sin(a1)*RO),
      new V3(Math.cos(a1)*RO,y1,Math.sin(a1)*RO),new V3(Math.cos(a0)*RO,y1,Math.sin(a0)*RO)])); }
  rot.add(facetMesh(V,PW,0.75,HOLO));
  const CC=cocoon(V,G,new V3(),1,4,{stalk:false});
  const og=new THREE.Group(); G.add(og); const O=new Lines(), dots=[];
  [[RI*1.5,0.22,0.1],[RI*1.8,-0.14,0.9]].slice(0,p<0.4?0:p<0.75?1:2).forEach(([rr,tx,ty])=>{ const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(tx,ty,0));
    O.poly(ringPts(new V3(),rr,140,'y').map(v=>v.applyQuaternion(q)),hc(0.22)); dots.push({rr,q,s:spr(V,og,new V3(),HOLO,0.9,0.9),ph:Math.random()*TAU}); });
  if(dots.length) og.add(O.build(lm(V)));
  V.update=(t,dt)=>{ rot.rotation.y+=dt*0.05; CC.update(t,dt);
    dots.forEach((d,i)=>{ const a=d.ph+t*(0.08+i*0.03); d.s.position.set(Math.cos(a)*d.rr,0,Math.sin(a)*d.rr).applyQuaternion(d.q); }); };
  return V; }},

{key:'prism',name:'PRISM',line:'AN ELONGATED CRYSTAL GROWN ROUND YOUR COCOON. IT LENGTHENS, AND SHARDS GATHER ROUND IT.',
 build(p){
  const V=newV('PRISM',''), G=V.group, r=rng(808), rot=new THREE.Group(); G.add(rot);
  /* a tall bipyramid standing on its axis: the same from every side */
  const S=p<0.5?5:6, R=LR(1.9,4.6,p), HT=LR(4.4,15,p), BELT=LR(0.25,0.7,p), ph=Math.PI/S;
  const top=new V3(0,HT,0), bot=new V3(0,-HT,0);
  const ring=(y,rr,a0=ph)=>Array.from({length:S},(_,i)=>{ const a=a0+i/S*TAU; return new V3(Math.cos(a)*rr,y,Math.sin(a)*rr); });
  const up=ring(BELT,R), lo=ring(-BELT,R);
  rot.add(crystalFacets(V,top,bot,up,lo,LR(1,0.65,p)));
  const L=new Lines();
  up.forEach((u,i)=>{ const u2=up[(i+1)%S], l=lo[i];
    L.seg(top,u,hc(0.5)); L.seg(bot,l,hc(0.5)); L.seg(u,l,hc(0.42));
    L.seg(u,u2,hc(0.62)); L.seg(l,lo[(i+1)%S],hc(0.62)); });
  rot.add(L.build(lm(V,{sweep:[0,1,0,9]})));
  /* the heart: your cocoon, alone at the centre of the crystal */
  const cs=clamp(R*0.27,0.78,1.35);
  const CC=cocoon(V,G,new V3(),cs,4,{stalk:false});
  /* the spine: your cocoon held on the axis, a strut up to each tip */
  { const SL=new Lines(); SL.seg(new V3(0,cs*1.5,0),top,hc(0.3)); SL.seg(new V3(0,-cs*1.5,0),bot,hc(0.3)); rot.add(SL.build(lm(V,{sweep:[0,1,0,9]}))); }
  /* glints: the tips and a few girdle corners catch the light now and then */
  const glints=[top,bot,...up.filter((_,i)=>i%2===0)].map((q,i)=>({s:spr(V,rot,q,i<2?C(0xE6DCFF):HOLO,i<2?1.6:1.0,0.9),f:0.5+r()*0.9,ph:r()*TAU}));
  /* later on, shards gather in a slow ring round the girdle */
  const shards=[], sg=new THREE.Group(); G.add(sg);
  if(p>=0.45){ const n=p<0.8?3:4, OR=R*1.75;
    for(let i=0;i<n;i++){ const g=new THREE.Group(), a=i/n*TAU, s=LR(0.32,0.6,r()), h=s*2.6;
      const t3=new V3(0,h,0), b3=new V3(0,-h,0), u3=Array.from({length:4},(_,k)=>new V3(Math.cos(k/4*TAU)*s,0,Math.sin(k/4*TAU)*s));
      const SL=new Lines(); u3.forEach((u,k)=>{ SL.seg(t3,u,hc(0.5)); SL.seg(b3,u,hc(0.5)); SL.seg(u,u3[(k+1)%4],hc(0.4)); });
      g.add(SL.build(lm(V))); g.add(crystalFacets(V,t3,b3,u3,u3,0.6));
      g.position.set(Math.cos(a)*OR,(r()-0.5)*R*0.5,Math.sin(a)*OR); g.rotation.z=(r()-0.5)*0.5; sg.add(g); shards.push({g,sp:0.2+r()*0.4}); }
  }
  V.update=(t,dt)=>{ rot.rotation.y+=dt*0.05; sg.rotation.y-=dt*0.03; CC.update(t,dt);
    shards.forEach(s=>s.g.rotation.y+=dt*s.sp);
    glints.forEach(g=>g.s.userData.k=0.12+1.3*Math.pow(Math.abs(Math.sin(t*g.f+g.ph)),16)); };
  return V; }},

{key:'gyre',name:'GYRE',line:'GIMBALS TURNING ROUND YOUR COCOON, WITH CURVED ARMS PLATED IN GLASS SPIRALLING OUT OF IT. THE ARMS CURL FURTHER, MORE ARMS GROW, AND THE CORE GAINS RINGS.',
 build(p){
  const V=newV('GYRE',''), G=V.group, r=rng(313);
  /* the core: nested gimbals, each on its own axis, round a crystal turning the other way */
  const core=new THREE.Group(); G.add(core);
  const gims=[], GR=[1.25,1.6,1.95].slice(0,p<0.3?1:p<0.65?2:3), cK=LR(1,1.7,p), HB=GR[GR.length-1]*cK+0.28;
  GR.forEach((rr,i)=>{ const g=new THREE.Group(); core.add(g); const L=new Lines();
    L.ring(new V3(),rr,64,'y',hc(0.62)); L.ring(new V3(),rr-0.08,64,'y',hc(0.25));
    [0,Math.PI].forEach(a=>{ const c=Math.cos(a)*rr, s=Math.sin(a)*rr; L.seg(new V3(c,-0.14,s),new V3(c,0.14,s),hc(0.7)); });
    g.add(L.build(lm(V)));
    gims.push({g,ax:[new V3(1,0,0),new V3(0,0,1),new V3(1,0,1).normalize()][i],sp:[0.55,-0.38,0.27][i]}); });
  const glow=spr(V,core,new V3(),HOLO,4.2,0.3);
  /* the arms: logarithmic spirals, drawn as curved tubes, with a gentle swell up and down */
  const disc=new THREE.Group(); G.add(disc);
  const arms=p<0.35?2:p<0.7?3:4, T=LR(2.2,5.0,p), R0=Math.max(LR(2.7,3.6,p),HB+0.9), B=0.24, TW=LR(0.32,0.5,p);
  const L=new Lines(), tips=[], PV=[];
  for(let a=0;a<arms;a++){ const off=a/arms*TAU, pts=[];
    for(let th=0;th<=T+1e-4;th+=0.04){ const rr=R0*Math.exp(B*th), an=th+off;
      pts.push(new V3(Math.cos(an)*rr,0.35*Math.sin(th*1.4+a),Math.sin(an)*rr)); }
    const frame=i=>{ const P=pts[i], Tn=pts[Math.min(pts.length-1,i+1)].clone().sub(pts[Math.max(0,i-1)]).normalize();
      const N=new V3().crossVectors(Tn,Y).normalize(), Up=new V3().crossVectors(N,Tn).normalize(); return{P,N,Up}; };
    const rails=[[1,0],[0,1],[-1,0],[0,-1]].map(()=>[]);
    pts.forEach((_,i)=>{ const f=frame(i), w=TW*(1-0.35*i/pts.length);
      [[1,0],[0,1],[-1,0],[0,-1]].forEach(([n,u],k)=>rails[k].push(f.P.clone().addScaledVector(f.N,n*w).addScaledVector(f.Up,u*w)));
      if(i%6===0){ const ring=[]; for(let q=0;q<8;q++){ const an=q/8*TAU; ring.push(f.P.clone().addScaledVector(f.N,Math.cos(an)*w).addScaledVector(f.Up,Math.sin(an)*w)); }
        L.poly(ring,hc(i%24===0?0.55:0.28)); } });
    rails.forEach((rl,k)=>L.poly(rl,hc(k===1?0.45:0.3),false));
    /* a spoke from the bearing ring to where the arm begins */
    L.seg(new V3(pts[0].x,0,pts[0].z).setLength(HB),pts[0],hc(0.35));
    tips.push(spr(V,disc,pts[pts.length-1],AMBER,1.8,0.6));
    /* glass vanes lie along the top of the arm, short plates with a gap between */
    let acc=0, from=1;
    for(let i=1;i<pts.length;i++){ acc+=pts[i].distanceTo(pts[i-1]);
      if(acc>=LR(1.0,1.4,p)&&i<pts.length-2){ const fa=frame(from), fb=frame(i-1), w=TW*1.05*(1-0.35*i/pts.length);
        const A=fa.P.clone().addScaledVector(fa.Up,TW+0.06), B=fb.P.clone().addScaledVector(fb.Up,TW+0.06);
        plate(PV,[A.clone().addScaledVector(fa.N,w),B.clone().addScaledVector(fb.N,w),B.clone().addScaledVector(fb.N,-w),A.clone().addScaledVector(fa.N,-w)]);
        L.poly([A.clone().addScaledVector(fa.N,w),B.clone().addScaledVector(fb.N,w),B.clone().addScaledVector(fb.N,-w),A.clone().addScaledVector(fa.N,-w)],hc(0.28));
        acc=0; from=i+2; i+=2; } }
  }
  /* the bearing: a still ring the gimbals turn inside, which holds the arms */
  L.ring(new V3(),HB,72,'y',hc(0.45));
  disc.add(L.build(lm(V,{sweep:[1,0,0,10]})));
  disc.add(facetMesh(V,PV,0.85,HOLO));
  const CC=cocoon(V,core,new V3(),0.76,4,{stalk:false});
  core.scale.setScalar(cK); V.lift=0.42;
  const q=new THREE.Quaternion();
  V.update=(t,dt)=>{
    disc.rotation.y-=dt*0.045;
    gims.forEach(g=>{ q.setFromAxisAngle(g.ax,dt*g.sp); g.g.quaternion.premultiply(q); });
    CC.update(t,dt);
    glow.userData.k=0.8+0.2*Math.sin(t*1.7);
    tips.forEach((s,i)=>s.userData.k=0.6+0.4*Math.sin(t*1.2+i*1.7)); };
  return V; }},

{key:'lattice',name:'LATTICE',line:'A SPHERE OF HEXAGONAL PLATES ROUND YOUR COCOON. IT SWELLS PLATE BY PLATE, AND GATHERS ORBIT RINGS.',
 build(p){
  const V=newV('LATTICE',''), G=V.group, r=rng(110), rot=new THREE.Group(); G.add(rot);
  const N=RN(24,110,p), RR=LR(3.2,6.6,p), pts=[];
  for(let i=0;i<N;i++){ const y=1-(i+0.5)/N*2, rr=Math.sqrt(1-y*y), th=i*2.39996323; pts.push(new V3(Math.cos(th)*rr,y,Math.sin(th)*rr)); }
  /* a flat hexagon on the sphere at each point, sized to the spacing so neighbours almost touch */
  const hr=RR*Math.sqrt(4*Math.PI/N)*0.4, L=new Lines(), PH=[];
  pts.forEach(q=>{ const c=q.clone().multiplyScalar(RR), t1=new V3().crossVectors(q,Math.abs(q.y)>0.9?new V3(1,0,0):Y).normalize(), t2=new V3().crossVectors(q,t1);
    const hex=Array.from({length:6},(_,k)=>{ const a=k/6*TAU; return c.clone().addScaledVector(t1,Math.cos(a)*hr).addScaledVector(t2,Math.sin(a)*hr); });
    plate(PH,hex); L.poly(hex,hc(0.38)); });
  /* their order: the spiral they were laid in, so a ping's light winds round the sphere from pole to pole */
  const LS=[], PS=[]; pts.forEach((_,i)=>{ const s=i/Math.max(1,N-1); for(let k=0;k<12;k++) LS.push(s); for(let k=0;k<18;k++) PS.push(s); });
  const LL=L.build(lm(V,{sweep:[0,1,0,9],seq:true})); LL.geometry.setAttribute('seq',new THREE.Float32BufferAttribute(LS,1)); rot.add(LL);
  rot.add(facetMesh(V,PH,0.7,HOLO,PS));
  spr(V,rot,new V3(),HOLO,8*RR/6.6,0.25);
  /* your cocoon at the centre, where the faint inner sphere used to be */
  const CC=cocoon(V,G,new V3(),1.52*RR/6.6,4,{stalk:false});
  const og=new THREE.Group(); G.add(og); const O=new Lines(), dots=[];
  const ringsN=p<0.3?0:p<0.6?1:p<0.9?2:3;
  [[RR*1.52,0.35,0.2],[RR*1.76,-0.5,1.1],[RR*2,0.12,2.2]].slice(0,ringsN).forEach(([rr,tx,ty],i)=>{ const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(tx,ty,0));
    O.poly(ringPts(new V3(),rr,140,'y').map(v=>v.applyQuaternion(q)),hc(0.2)); dots.push({rr,q,s:spr(V,og,new V3(),PC[i*2%PC.length],0.9,0.9),ph:i*2.1}); });
  if(dots.length) og.add(O.build(lm(V)));
  V.update=(t,dt)=>{ rot.rotation.y+=dt*0.06; CC.update(t,dt);
    dots.forEach((d,i)=>{ const a=d.ph+t*(0.12+i*0.04); d.s.position.set(Math.cos(a)*d.rr,0,Math.sin(a)*d.rr).applyQuaternion(d.q); }); };
  return V; }}
];

/* sizes for the camera, the print sweep and the orbits, measured off the built ship */
function measure(V){
  V.group.updateMatrixWorld(true);
  let b=V.bounds; if(!b){ b=new THREE.Box3(); V.group.traverse(o=>{ if(o.isLineSegments||o.isInstancedMesh) b.expandByObject(o); }); if(b.isEmpty()) b.set(new V3(-1,-1,-1),new V3(1,1,1)); }
  V.ext=b.max.x; V.stern=-b.min.x;
  V.size=Math.max(1.6,...[b.min.x,b.min.y,b.min.z,b.max.x,b.max.y,b.max.z].map(Math.abs));
  const h=new V3(); V.cells[V.home].a.getWorldPosition(h); V.homeP=h;
}


/* ================================================================ the swarm's look
   Counts in tens, like digits: ten drones fold into a wing, ten wings into a
   carrier, ten carriers into an armada. */
const TIERS=[
  {per:10,    one:'DRONE',   many:'DRONES',   col:HOLO,           glow:1.1},
  {per:100,   one:'WING',    many:'WINGS',    col:C(0x7FE7FF),    glow:1.9},
  {per:1000,  one:'CARRIER', many:'CARRIERS', col:C(0xFFB070),    glow:3.0},
  {per:10000, one:'ARMADA',  many:'ARMADAS',  col:C(0xFFC93C),    glow:4.6}
];
const tierCount=(k,H)=>k<TIERS.length-1?Math.floor(H/TIERS[k].per)%10:Math.floor(H/TIERS[k].per);
/* every unit is made of orbs, and the tier is how many fly together:
   a drone is one orb; a wing three in a triangle; a carrier six round a larger heart;
   an armada twelve on a sphere round its heart. Each formation turns slowly as it flies. */
const FORMS=[
  [[0,0,0,0.62]],
  [0,1,2].map(i=>{ const a=i/3*TAU+Math.PI/2; return[0,Math.cos(a)*0.5,Math.sin(a)*0.5,0.42]; }),
  [[0,0,0,0.62],...[0,1,2,3,4,5].map(i=>{ const a=i/6*TAU; return[0,Math.cos(a)*0.95,Math.sin(a)*0.95,0.34]; })],
  [[0,0,0,0.78],...(()=>{ const t=(1+Math.sqrt(5))/2, v=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]];
    const n=Math.hypot(1,t); return v.map(p=>[p[0]/n*1.3,p[1]/n*1.3,p[2]/n*1.3,0.32]); })()]
];
const LOOKG=FORMS.map((F,k)=>{ const g=new THREE.BufferGeometry(), c=TIERS[k].col;
  g.setAttribute('position',new THREE.Float32BufferAttribute(F.flatMap(o=>[o[0],o[1],o[2]]),3));
  g.setAttribute('sz',new THREE.Float32BufferAttribute(F.map(o=>o[3]),1));
  g.setAttribute('col',new THREE.Float32BufferAttribute(F.flatMap(()=>[c.r,c.g,c.b]),3)); return g; });
const SPIN=[0,0.5,0.32,0.22];
const PXU={value:600};   /* screen pixels per world unit at one unit away, for the orbs' size */

/* ping colours: neon at full saturation */
const NEON=['#FF1FD2','#00F0FF','#39FF14','#FFE600','#FF2A2A','#8A3BFF'].map(h=>new THREE.Color(h));

/* an orb: a thin crisp rim, a faint fill that gathers to a bright heart, a breath of halo.
   On a pulse it fills with the colour and goes white-hot at the collapse. */
function unitMat(){
  return new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{uTime:U.uTime,uFlick:U.uFlick,uA:{value:0},uK:{value:0},uC:{value:new THREE.Color()},uPX:PXU},
    vertexShader:`attribute vec3 col; attribute float sz; uniform float uA; uniform float uPX; varying vec3 vCol; varying float vA; varying float vPs;
      void main(){ vCol=col; vec4 mv=modelViewMatrix*vec4(position,1.0); float s=length(modelViewMatrix[0].xyz);
        vA=uA*smoothstep(0.3,3.0,-mv.z);
        float body=sz*s*uPX/max(0.05,-mv.z);
        vPs=body; gl_PointSize=clamp(body*2.0,2.0,600.0); gl_Position=projectionMatrix*mv; }`,
    fragmentShader:`uniform float uTime; uniform float uFlick; uniform float uK; uniform vec3 uC; varying vec3 vCol; varying float vA; varying float vPs;
      void main(){ vec2 q=gl_PointCoord*2.0-1.0; float R=length(q)*2.0; if(R>2.0) discard;   /* the body ends at R=1 */
        float aa=2.5/max(vPs,1.0);
        float body=1.0-smoothstep(1.0-aa,1.0,R);
        float rim=(1.0-smoothstep(0.0,aa*1.6+0.04,abs(R-0.93)))*0.6;
        float fill=body*(0.14+0.42*pow(max(0.0,1.0-R),1.4)+0.18*smoothstep(0.55,0.95,R));   /* a heart, and a limb that thickens like a sphere's */
        float heart=exp(-R*R*14.0)*0.7;
        float halo=exp(-R*R*1.3)*(1.0-body)*0.16;
        float scan=0.85+0.15*sin(gl_FragCoord.y*1.7-uTime*4.0);
        float k=min(1.0,uK);
        vec3 c=vCol*(rim+fill+heart+halo)*scan*(1.0-0.85*k)+uC*k*(body*1.8+rim*1.2+halo*3.0)+vec3(1.0)*pow(k,4.0)*(heart*2.0+rim*0.6);
        gl_FragColor=vec4(c*vA*uFlick,1.0); }`});
}


/* ---------- levels: names, and the stretch of hours each bar covers ----------
   Focus hours are the XP; on screen they read as light-years (1.2 for a focus hour). */
const ROMAN=['','I','II','III','IV','V','VI','VII','VIII','IX'];
const LYH=1.2;
const fmtLY=v=>v<1000?v.toFixed(1):Math.floor(v).toLocaleString('en-US');
const stageName=(s,path)=>{ const f=FAMILIES.find(f=>f.key===path); return s===0?'POD':(f?f.name:'SHIP')+(s<9?' · '+ROMAN[s]:''); };
function levelBand(h,path){
  h+=1e-7; const st=s=>stageName(s,path);
  if(h<5){ const lo=Math.floor(h); return{lo,hi:lo+1,cur:'POD '+ROMAN[lo+1],next:lo+1<5?'POD '+ROMAN[lo+2]:st(1),kind:lo+1<5?'pod':'ship'}; }
  if(h<1000){ const s=stageOf(h); return{lo:STAGES[s].h,hi:STAGES[s+1].h,cur:st(s),next:st(s+1),kind:'ship'}; }
  const lo=Math.floor(h/100)*100, hi=lo+100; return{lo,hi,cur:st(9),next:hi%1000===0?'A CARRIER':'A WING',kind:'swarm'};
}
/* the ship for a stage: n 0 is the pod (podH: how many of its parts are built), 1-9 the chosen line.
   Each is built once and kept; new ones are added hidden to parent. */
function Stages(parent){
  const built=new Map();
  return function get(n,path,podH){
    const k=n===0?'pod:'+podH:path+':'+n;
    if(!built.has(k)){
      const fam=n===0?null:FAMILIES.find(f=>f.key===path);
      const V=n===0?podStage(podH):fam.build((n-1)/8);
      V.key=k; V.n=n; V.fam=fam; V.group.visible=false; measure(V); parent.add(V.group); built.set(k,V);   /* measured before parenting: in ship units */
    }
    return built.get(k);
  };
}

return{V3,TAU,Y,clamp,ss,lerp,rng,C,HOLO,AMBER,PC,TEN,radial,GLOW,SOFT,U,WAVE,WU,NOREV,lineMat,holoMat,ringPts,Lines,hc,OCT,HEX,OCT_E,HEX_E,CS,VARS,newV,lm,hm,spr,addCell,occupy,cellCol,dress,STAGES,stageOf,LR,RN,shrink,GHOST,POD_LINE,cocoon,podStage,crystalFacets,facetMesh,plate,FAMILIES,measure,TIERS,tierCount,FORMS,LOOKG,SPIN,PXU,NEON,unitMat,ROMAN,LYH,fmtLY,stageName,levelBand,Stages};
};
