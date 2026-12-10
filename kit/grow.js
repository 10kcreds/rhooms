/* kit/grow.js: how grown the rhoom is (grow-lab.html, 9 Nov 2026).
   28 Nov: a choice in the room module (bare, sprout, lush, full, garden), no longer earned with focus hours.
   The stages below are still laid out on an hour scale; the module's stops are points on it.
   It grows from the centre outwards, in small steps, and follows the room's own outline,
   so a box, a chamfer, a hex and a round room each grow in their own shape. Clean sci-fi, with life in it.
   The room is complete at 100 h and stays that size. From 100 to 500 h a garden grows on a level below it.
     0-5 h     a ring of light traced into the floor round the console, one each hour
     3 h on    moss, spreading out from the table's foot, round where people stand
     5 h       a worker: a small lantern that tends what grows (a second at 15 h, a third at 40 h)
     8 h on    planter beds, from the middle of each wall out to its corners, filling with fronds; fireflies
     8-100 h   the walls move out, three times (the room is 40% wider by 100 h)
     12 h      a neon sign on a side wall: the rhoom's name
     15 h on   water: a thin fall down the back wall into a pool, wider as the hours go
     20-36 h   three trees, one after another, from the beds
     35-60 h   rooms within: small glass rooms in the corners, each lit by a line of neon
     50 h      a round stone terrace slides out from a wall; from 58 h a lantern skiff drifts in and away
     70 h on   traffic in the distance
     100-112 h a shallow tray of stone lowers beneath the room on slim pillars, a little wider than it
     113 h     the fall breaks through at the foot of the back wall and goes on down; 115-150 h water gathers
     126 h on  rocks where the water lands; 172 h on koi, leaping now and then; 200-320 h lotus leaves; 215 h fireflies below
     230 h     a bonsai pine on its rock; 260 h a cairn; 290 h a stone lantern, lit; 300 h on lotus flowers
     330 h     a maple; 400 h a ring of stone; 430 h a blossom tree by the fall
     460 h     standing stones, mist on the water; workers below at 150 and 300 h; complete at 500 h
   The room hands in its parts (window.RH_ROOM); set(hours) moves it, update(dt,t) runs it. */
window.RhoomsGrow=function(THREE,RM){
'use strict';
const TAU=Math.PI*2, V3=THREE.Vector3;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ss=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
const hash=n=>{ const s=Math.sin(n*127.1+311.7)*43758.5453; return s-Math.floor(s); };
const wrapA=a=>Math.atan2(Math.sin(a),Math.cos(a));
const MAXH=500;

const G=new THREE.Group(); RM.room.add(G);
let hours=window.RH_GROW_LAB?+(new URLSearchParams(location.search).get('h')||0):0, dirty=true, lastV=null, T=0;

/* ---------- the outline ---------- */
function edges(V){
  return V.map((a,i)=>{ const b=V[(i+1)%V.length], dx=b[0]-a[0], dz=b[1]-a[1], len=Math.hypot(dx,dz), ux=dx/len, uz=dz/len;
    const mx=(a[0]+b[0])/2, mz=(a[1]+b[1])/2; let nx=-uz, nz=ux; if(nx*mx+nz*mz>0){ nx=-nx; nz=-nz; }
    return{a,b,len,ux,uz,nx,nz,mx,mz,ang:Math.atan2(mx,mz)}; });
}
function inside(x,z,V,k){
  let c=false; for(let i=0,j=V.length-1;i<V.length;j=i++){ const xi=V[i][0]*k, zi=V[i][1]*k, xj=V[j][0]*k, zj=V[j][1]*k;
    if(((zi>z)!==(zj>z))&&(x<(xj-xi)*(z-zi)/(zj-zi)+xi)) c=!c; }
  return c;
}
/* how far the wall is from the centre, looking out at angle a (0 = +z) */
function wallDist(V,a){
  const dx=Math.sin(a), dz=Math.cos(a); let best=RM.R;
  for(let i=0;i<V.length;i++){ const p=V[i], q=V[(i+1)%V.length], ex=q[0]-p[0], ez=q[1]-p[1], den=dx*ez-dz*ex;
    if(Math.abs(den)<1e-9) continue; const t=(p[0]*ez-p[1]*ex)/den, u=(p[0]*dz-p[1]*dx)/den;
    if(t>0&&u>=-1e-6&&u<=1+1e-6) best=t; }
  return best;
}
/* the walls move out: 12% by 20 h, 25% by 45 h, 40% by 100 h */
const shellAt=h=>1+0.12*ss(8,20,h)+0.13*ss(30,45,h)+0.15*ss(60,100,h);
const SLOTS=[...Array(RM.SLOTS)].map((_,i)=>{ const a=i/RM.SLOTS*TAU+RM.SLOT0; return[Math.sin(a)*RM.AV_R,Math.cos(a)*RM.AV_R]; });
const nearSlot=(x,z,r)=>SLOTS.some(p=>Math.hypot(p[0]-x,p[1]-z)<r);

/* a soft round light, for the lanterns, leaves and the tips of things */
const GLOW=(()=>{ const c=document.createElement('canvas'); c.width=c.height=64; const x=c.getContext('2d'), g=x.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(0.25,'rgba(255,255,255,.45)'); g.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle=g; x.fillRect(0,0,64,64); return new THREE.CanvasTexture(c); })();
const glowSpr=(col,size,op)=>{ const s=new THREE.Sprite(new THREE.SpriteMaterial({map:GLOW,color:col,transparent:true,opacity:op,
  blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false})); s.scale.setScalar(size); return s; };
const neonMat=(col,op)=>new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:op==null?1:op,toneMapped:false,depthWrite:false,blending:THREE.AdditiveBlending});
const CYAN=0x5CF2FF, PINK=0xFF4FD8;
const darkMat=new THREE.MeshStandardMaterial({color:0x0a0d10,roughness:0.85,metalness:0.1});
const hullMat=new THREE.MeshStandardMaterial({color:0x1b2129,roughness:0.35,metalness:0.7});

/* ---------- 0-5 h: rings of light in the floor, traced one an hour ---------- */
const ringMat=new THREE.MeshBasicMaterial({color:0xFFB070,transparent:true,opacity:0.5,toneMapped:false,depthWrite:false});
const ringG=new THREE.Group(); G.add(ringG);
const ringTip=glowSpr(0xFFD2A0,0.32,0.9); ringTip.visible=false; G.add(ringTip);
const RING_K=[0.37,0.41,0.45,0.49,0.53];
let ringKey='';
function ringPath(V,k){
  /* from the middle of the front edge, all the way round */
  const E=edges(V); let s0=0; E.forEach((e,i)=>{ if(e.mz>E[s0].mz) s0=i; });
  const pts=[[E[s0].mx*k,E[s0].mz*k]];
  for(let j=1;j<=V.length;j++){ const v=V[(s0+j)%V.length]; pts.push([v[0]*k,v[1]*k]); }
  pts.push([E[s0].mx*k,E[s0].mz*k]); return pts;
}
function buildRings(V,h){
  const key=RING_K.map((_,i)=>Math.round(clamp(h-i,0,1)*60)).join(',')+'|'+V.length;
  if(key===ringKey) return; ringKey=key;
  ringG.children.forEach(m=>m.geometry.dispose()); ringG.clear(); ringTip.visible=false;
  RING_K.forEach((k,i)=>{
    const f=clamp(h-i,0,1); if(f<=0) return;
    const P=ringPath(V,k), L=[0]; for(let j=1;j<P.length;j++) L.push(L[j-1]+Math.hypot(P[j][0]-P[j-1][0],P[j][1]-P[j-1][1]));
    const want=L[L.length-1]*f, w=0.011, pos=[];
    let tip=null;
    for(let j=1;j<P.length;j++){
      if(L[j-1]>=want) break;
      const a=P[j-1], t=Math.min(1,(want-L[j-1])/(L[j]-L[j-1])), b=[a[0]+(P[j][0]-a[0])*t,a[1]+(P[j][1]-a[1])*t];
      const dx=b[0]-a[0], dz=b[1]-a[1], l=Math.hypot(dx,dz)||1, nx=-dz/l*w, nz=dx/l*w, y=0.004;
      pos.push(a[0]+nx,y,a[1]+nz, b[0]+nx,y,b[1]+nz, b[0]-nx,y,b[1]-nz,  a[0]+nx,y,a[1]+nz, b[0]-nx,y,b[1]-nz, a[0]-nx,y,a[1]-nz);
      tip=b;
    }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    ringG.add(new THREE.Mesh(g,ringMat));
    if(f<1&&tip){ ringTip.visible=true; ringTip.position.set(tip[0],0.03,tip[1]); }
  });
}

/* ---------- 3 h on: moss, from the table's foot outwards ---------- */
const MOSS_N=3200;
const mossMesh=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),
  new THREE.MeshStandardMaterial({color:0x0c1712,emissive:0x3fbf92,emissiveIntensity:0.22,roughness:0.95,flatShading:true}),MOSS_N);
mossMesh.count=0; mossMesh.frustumCulled=false; G.add(mossMesh);
let mossPts=[];
function seedMoss(V){
  /* everywhere the room could ever reach, nearest the table first; born in that order */
  const Rm=RM.R*1.4*1.45, pts=[]; let i=0;
  while(pts.length<MOSS_N&&i<60000){ i++;
    const x=(hash(i*3.1)*2-1)*Rm, z=(hash(i*7.7+1)*2-1)*Rm, r=Math.hypot(x,z);
    if(r<1.2||!inside(x,z,V,1.4*0.86)||nearSlot(x,z,0.36)) continue;
    pts.push({x,z,r:r+hash(i*1.3)*0.5,s:0.018+0.05*Math.pow(hash(i*5.9),3),rot:hash(i*2.2)*TAU}); }
  pts.sort((a,b)=>a.r-b.r);
  /* the share of moss there is by h: (h-3)/50, eased, so the first hours show the most */
  pts.forEach((p,k)=>{ p.born=3+50*Math.pow(k/MOSS_N,1/0.6); });
  mossPts=pts;
}
const _m=new THREE.Matrix4(), _q=new THREE.Quaternion(), _s=new V3(), _p=new V3(), _e=new THREE.Euler();
function placeMoss(V,h,s){
  let n=0;
  for(const p of mossPts){ if(p.born>h) break; if(!inside(p.x,p.z,V,s*0.86)) continue;
    const g=clamp((h-p.born)/3,0,1); if(g<=0) continue; const sc=p.s*(0.2+0.8*g);
    _p.set(p.x,0,p.z); _q.setFromEuler(_e.set(0,p.rot,0)); _s.set(sc,sc*0.55,sc*0.8); _m.compose(_p,_q,_s); mossMesh.setMatrixAt(n++,_m); }
  mossMesh.count=n; mossMesh.instanceMatrix.needsUpdate=true;
}

/* ---------- 8 h on: beds along the walls, from each wall's middle out to its corners, and fronds in them ---------- */
const bedMat=RM.mats.plinthMat, bedG=new THREE.Group(); G.add(bedG);
const bedRim=new THREE.MeshBasicMaterial({color:0xFFB070,transparent:true,opacity:0.35,toneMapped:false});
const BLADE=(()=>{ const g=new THREE.PlaneGeometry(1,1,1,5); g.translate(0,0.5,0); const p=g.attributes.position;
  for(let i=0;i<p.count;i++){ const y=p.getY(i); p.setX(i,p.getX(i)*(1-y*0.92)); p.setZ(i,y*y*0.28); } g.computeVertexNormals(); return g; })();
const bladeU={uTime:{value:0}};
const bladeMat=new THREE.ShaderMaterial({uniforms:bladeU,side:THREE.DoubleSide,
  vertexShader:`uniform float uTime; varying float vY; varying float vS;
    void main(){ vY=uv.y; vec4 w=modelMatrix*instanceMatrix*vec4(position,1.0);
      float s=instanceMatrix[3].x*1.7+instanceMatrix[3].z*2.3; vS=fract(sin(s*12.9)*43758.5);
      float k=uv.y*uv.y; w.x+=sin(uTime*1.1+s*3.0)*0.035*k; w.z+=cos(uTime*0.9+s*2.0)*0.025*k;
      gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader:`varying float vY; varying float vS;
    void main(){ vec3 tip=mix(vec3(0.42,1.0,0.78),vec3(0.55,0.9,1.0),vS);
      vec3 c=mix(vec3(0.012,0.02,0.018),tip*1.25,pow(vY,2.6)); gl_FragColor=vec4(c,1.0); }`});
const BLADE_N=3600;
const blades=new THREE.InstancedMesh(BLADE,bladeMat,BLADE_N); blades.count=0; blades.frustumCulled=false; G.add(blades);
let plan=null, bedKey='';
/* where everything goes, worked out from the outline: the back wall keeps the water, one side the sign and a tree,
   the other side two trees with the landing pad outside it */
function planFor(V){
  const E=edges(V), n=V.length;
  let back=0; E.forEach((e,i)=>{ if(e.mz<E[back].mz-1e-6||(Math.abs(e.mz-E[back].mz)<1e-6&&e.len>E[back].len)) back=i; });
  const bA=E[back].ang, sideA=wrapA(bA+Math.PI/2), sideB=wrapA(bA-Math.PI/2);
  /* rooms within: in the corners (box, hex), on the short corner walls (chamfer), or at the diagonals (round) */
  let spots=[];
  if(n===8) spots=E.map((e,i)=>({i,e})).filter(q=>q.e.len<RM.R).map(q=>({x:q.e.mx,z:q.e.mz,edge:q.i,ins:0.62}));
  else if(n<=6) spots=V.map(v=>({x:v[0],z:v[1],edge:-1,ins:0.95}));
  else spots=[1,3,5,7].map(k=>{ const a=k/8*TAU, r=RM.R; return{x:Math.sin(a)*r,z:Math.cos(a)*r,edge:-1,ins:1.0}; });
  spots.forEach(sp=>{ sp.ang=Math.atan2(sp.x,sp.z); });
  spots.sort((a,b)=>Math.abs(wrapA(a.ang-Math.PI))-Math.abs(wrapA(b.ang-Math.PI)));
  spots.forEach((sp,k)=>{ sp.born=35+k*(25/spots.length); });
  /* how much of each wall can hold a bed */
  const span=E.map((e,i)=>{
    if(i===back) return 0;
    if(n===8) return e.len<RM.R?0:0.8;
    if(n<=6) return 0.62;
    return spots.some(sp=>Math.abs(wrapA(sp.ang-e.ang))<0.12)?0:1;
  });
  /* the fronds: two rows along each bed, the middle of the wall first */
  const tufts=[]; let id=0;
  E.forEach((e,i)=>{ if(!span[i]) return; const step=0.11, m=Math.floor(e.len*span[i]/step);
    for(let j=0;j<m;j++){ const t=0.5+((j+0.5)/m-0.5)*span[i];
      [0.2,0.36].forEach((ins,row)=>{ id++; const off=Math.abs(t-0.5)/(span[i]/2);
        tufts.push({e:i,t,ins:ins+(hash(id*1.7)-0.5)*0.05,born:8+off*22+hash(id*3.3)*3,ht:0.22+0.3*hash(id*9.1)+row*0.06,
          tall:hash(id*4.4)<0.22,n:3+Math.floor(hash(id*6.6)*4),seed:id}); }); } });
  /* trees: two on side A, one on side B beside the sign */
  const trees=[{a:wrapA(sideA-0.3),born:20,seed:11},{a:wrapA(sideB+0.38),born:28,seed:23},{a:wrapA(sideA+0.3),born:36,seed:37}];
  return{E,back,spots,span,tufts,sideA,sideB,trees};
}
const onWall=(e,t,ins,s)=>[(e.a[0]+(e.b[0]-e.a[0])*t)*s+e.nx*ins,(e.a[1]+(e.b[1]-e.a[1])*t)*s+e.nz*ins];
const bedF=h=>ss(8,30,h);
function buildBeds(h,s){
  const f=bedF(h), key=Math.round(f*200)+'|'+s.toFixed(3);
  if(key===bedKey) return; bedKey=key;
  bedG.children.forEach(m=>m.geometry.dispose()); bedG.clear();
  if(f<=0) return;
  plan.E.forEach((e,i)=>{ const sp=plan.span[i]*f; if(!sp) return;
    const L=e.len*s*sp, c=onWall(e,0.5,0.28,s), ry=Math.atan2(e.ux,e.uz);
    const box=new THREE.Mesh(new THREE.BoxGeometry(0.34,0.2,L),bedMat); box.position.set(c[0],0.1,c[1]); box.rotation.y=ry; bedG.add(box);
    const rim=new THREE.Mesh(new THREE.BoxGeometry(0.012,0.012,L),bedRim); rim.position.set(c[0]-e.nx*0.17,0.205,c[1]-e.nz*0.17); rim.rotation.y=ry; bedG.add(rim); });
}
function placeBlades(h,s){
  let n=0; const f=bedF(h), tallK=ss(50,100,h);
  for(const q of plan.tufts){ if(q.born>h||n>=BLADE_N-8) continue;
    if(Math.abs(q.t-0.5)>plan.span[q.e]*f/2+1e-6) continue;
    const g=ss(0,12,h-q.born), ht=q.ht*(0.15+0.85*g)*(1+(q.tall?2.2*tallK:0.25*tallK));
    const p=onWall(plan.E[q.e],q.t,q.ins,s);
    for(let b=0;b<q.n;b++){ const r=hash(q.seed*13+b);
      _p.set(p[0]+(r-0.5)*0.06,0.2,p[1]+(hash(q.seed*7+b)-0.5)*0.06);
      _q.setFromEuler(_e.set((hash(q.seed*5+b)-0.5)*0.5,r*TAU,(hash(q.seed*3+b)-0.5)*0.5));
      _s.set(0.035+0.02*r,ht*(0.7+0.5*hash(q.seed*11+b)),1); _m.compose(_p,_q,_s); blades.setMatrixAt(n++,_m); } }
  blades.count=n; blades.instanceMatrix.needsUpdate=true;
}

/* ---------- 15 h on: water down the back wall into a pool; from 130 h it goes on down to the garden below ---------- */
const waterU={uTime:{value:0}};
/* falling water. It leaves the lip as a glassy sheet, then tears into strands as it speeds up, whitening as it takes in air;
   heavier pulses come down through it, the sheet billows a little, and it ends in foam. Two sheets, one behind the other, give it depth */
const fallMat=(seed,back)=>new THREE.ShaderMaterial({uniforms:{uTime:waterU.uTime,uH:{value:3},uW:{value:2},uSeed:{value:seed},uBack:{value:back?1:0}},transparent:true,depthWrite:false,
  blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,side:THREE.DoubleSide,
  vertexShader:`attribute vec3 aOut; uniform float uTime, uH, uW, uSeed; varying vec2 vUv;
    void main(){ vUv=uv; float x=uv.x*uW, d=(1.0-uv.y)*uH, ft=sqrt(d*0.5+0.03);
      float wob=(sin(x*2.3+ft*6.0-uTime*2.9+uSeed)+0.6*sin(x*5.7-ft*10.0+uTime*4.1+uSeed*2.0))*0.022*smoothstep(0.1,1.0,d);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position+aOut*wob,1.0); }`,
  fragmentShader:`uniform float uTime, uH, uW, uSeed, uBack; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
      return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    void main(){
      float x=vUv.x*uW, d=(1.0-vUv.y)*uH, t=uTime*(1.0-0.18*uBack);
      float ft=sqrt(d*0.5+0.03), y=ft*4.6-t*2.1;            /* water that left the lip together stays together */
      float strand=n(vec2(x*5.0+uSeed,y*0.35)), fine=n(vec2(x*19.0+uSeed*3.1,y*1.3+strand*1.5)), pulse=n(vec2(x*2.2-uSeed,y*1.1));
      float dens=(strand*0.6+fine*0.4)*(0.62+0.76*pulse);
      float fall=smoothstep(0.0,uH,d), open=mix(0.16,0.40,fall);
      float body=smoothstep(open,open+0.34,dens);
      float air=smoothstep(0.5,0.85,dens)*(0.35+0.65*smoothstep(0.1,1.3,d));
      float lip=smoothstep(0.34,0.0,d), shine=smoothstep(0.05,0.0,abs(d-0.045));
      float ex=min(vUv.x,1.0-vUv.x)*uW;
      float edge=smoothstep(0.0,0.06+0.2*n(vec2(d*2.2-t*2.4,uSeed+x*0.3)),ex);
      float foot=smoothstep(0.6,0.0,uH-d), foam=foot*(0.4+0.9*n(vec2(x*13.0+uSeed,t*5.5-d*3.0)));
      float a=clamp(mix(body*0.78,0.82,lip)+foam*0.8,0.0,1.0)*edge*mix(1.0,0.5,uBack);
      vec3 c=mix(vec3(0.26,0.62,0.72),vec3(0.96,1.0,1.0),clamp(air+foam+pow(fine,4.0)*0.5+lip*0.18+shine*0.7,0.0,1.0));
      gl_FragColor=vec4(c*a*1.02,a*0.84); }`});
/* a strip of the back wall, W wide, centred on its middle and following the outline (so a round room gets a curved fall) */
function backPath(s,W,ins){
  const E=plan.E, n=E.length, b=plan.back, half=W/2;
  const pt=(x,z,nx,nz,u)=>({x:x+nx*ins,z:z+nz*ins,nx,nz,u:u+half});
  const walk=dir=>{ const acc=[]; let i=b, rem=half, px=E[b].mx*s, pz=E[b].mz*s, u=0;
    for(let g=0;g<n;g++){ const e=E[i], end=dir>0?e.b:e.a, qx=end[0]*s, qz=end[1]*s, d=Math.hypot(qx-px,qz-pz);
      if(d>=rem-1e-9){ const t=rem/d; acc.push(pt(px+(qx-px)*t,pz+(qz-pz)*t,e.nx,e.nz,(u+rem)*dir)); break; }
      const rl=Math.hypot(qx,qz)||1; acc.push(pt(qx,qz,-qx/rl,-qz/rl,(u+d)*dir)); u+=d; rem-=d; px=qx; pz=qz; i=(i+dir+n)%n; }
    return acc; };
  const e=E[b];
  return[...walk(-1).reverse(),pt(e.mx*s,e.mz*s,e.nx,e.nz,0),...walk(1)];
}
/* a sheet hung from that strip, from yTop to yBot; bend throws it outwards as it falls */
function stripGeo(path,W,yTop,yBot,rows,bend){
  const P=[],U=[],I=[],O=[], n=path.length;
  for(let r=0;r<=rows;r++){ const t=r/rows, y=yTop+(yBot-yTop)*t, off=bend*Math.sqrt(t);
    path.forEach(p=>{ P.push(p.x-p.nx*off,y,p.z-p.nz*off); U.push(p.u/W,1-t); O.push(bend?-p.nx:p.nx,0,bend?-p.nz:p.nz); }); }
  for(let r=0;r<rows;r++) for(let i=0;i<n-1;i++){ const a=r*n+i; I.push(a,a+n,a+1, a+1,a+n,a+n+1); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2)); g.setAttribute('aOut',new THREE.Float32BufferAttribute(O,3)); g.setIndex(I); return g;
}
/* a flat band between two insets of the strip (the pool's surface) */
function bandGeo(pa,pb,W,y){
  const P=[],U=[],I=[], n=pa.length;
  pa.forEach((p,i)=>{ const q=pb[i]; P.push(p.x,y,p.z, q.x,y,q.z); U.push(p.u/W,1, p.u/W,0); });
  for(let i=0;i<n-1;i++){ const a=i*2; I.push(a,a+1,a+2, a+2,a+1,a+3); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2)); g.setIndex(I); return g;
}
const fall=new THREE.Mesh(new THREE.BufferGeometry(),fallMat(1.7)), fallB=new THREE.Mesh(new THREE.BufferGeometry(),fallMat(4.9,true));
[fallB,fall].forEach((m,i)=>{ m.renderOrder=11+i; m.visible=false; m.frustumCulled=false; G.add(m); });
const pool=new THREE.Group(); G.add(pool); pool.visible=false;
const troughG=new THREE.Group(); pool.add(troughG);
const lipG=new THREE.Group(); pool.add(lipG);
const surf=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.ShaderMaterial({uniforms:waterU,transparent:true,depthWrite:false,
  blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
  vertexShader:`varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader:`uniform float uTime; varying vec2 vUv;
    void main(){ float d=1.0-vUv.y, e=smoothstep(0.0,0.08,vUv.x)*smoothstep(1.0,0.92,vUv.x);
      float w=0.5+0.5*sin(d*26.0-uTime*3.2+sin(vUv.x*31.0)*0.8); float churn=smoothstep(0.45,0.0,d);
      float a=(0.07+0.2*pow(w,5.0)*(1.0-d)+0.35*churn)*e;
      gl_FragColor=vec4(vec3(0.62,0.92,1.0)*a,1.0); }`}));
surf.frustumCulled=false; pool.add(surf);
const mist=glowSpr(0xBFF0FF,1.2,0.0); pool.add(mist);
const segBox=(a,b,w,h,y,mat,grp)=>{ const dx=b.x-a.x, dz=b.z-a.z, L=Math.hypot(dx,dz); if(L<1e-4) return;
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,L+0.002),mat); m.position.set((a.x+b.x)/2,y,(a.z+b.z)/2); m.rotation.y=Math.atan2(dx,dz); grp.add(m); };
let fallW=0, waterKey='';
function placeWater(h,s){
  const on=h>=15; fall.visible=fallB.visible=pool.visible=on; if(!on) return;
  const e=plan.E[plan.back], wk=0.05+0.5*ss(15,30,h)+0.12*ss(50,100,h), W=(lastV.length>8?3.9:e.len*s)*wk, Hh=RM.H*0.98, d=0.42;
  fallW=W;
  const key=W.toFixed(3)+'|'+s.toFixed(3)+'|'+lastV.length; if(key===waterKey) return; waterKey=key;
  fall.geometry.dispose(); fall.geometry=stripGeo(backPath(s,W,0.085),W,Hh,0.1,12,0);
  fallB.geometry.dispose(); fallB.geometry=stripGeo(backPath(s,W*1.03,0.03),W*1.03,Hh,0.1,12,0);
  [fall,fallB].forEach(m=>{ m.material.uniforms.uH.value=Hh; m.material.uniforms.uW.value=W; });
  [troughG,lipG].forEach(g=>{ g.children.forEach(m=>m.geometry.dispose()); g.clear(); });
  const tp=backPath(s,W+0.24,d/2+0.02); for(let i=0;i<tp.length-1;i++) segBox(tp[i],tp[i+1],d,0.12,0.06,RM.mats.plinthMat,troughG);
  /* the slot the water comes out of, up at the top of the wall */
  const lp=backPath(s,W+0.1,0.05); for(let i=0;i<lp.length-1;i++){ segBox(lp[i],lp[i+1],0.1,0.05,Hh+0.02,RM.mats.plinthMat,lipG); segBox(lp[i],lp[i+1],0.104,0.012,Hh-0.012,RM.mats.seamMat,lipG); }
  surf.geometry.dispose(); surf.geometry=bandGeo(backPath(s,W+0.12,0.06),backPath(s,W+0.12,d-0.02),W+0.12,0.125);
  const c=backPath(s,0.01,d*0.35)[1]; mist.position.set(c.x,0.3,c.z); mist.material.opacity=0.12+0.1*ss(15,30,h); mist.scale.setScalar(0.6+W*0.8);
}

/* ---------- 12 h: a neon sign, the rhoom's name, on side B ---------- */
const signC=document.createElement('canvas'); signC.width=1024; signC.height=256;
const signTex=new THREE.CanvasTexture(signC);
const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.6,0.65),new THREE.MeshBasicMaterial({map:signTex,transparent:true,opacity:0,
  blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false,side:THREE.DoubleSide}));
sign.renderOrder=13; sign.visible=false; G.add(sign);
const signGlow=glowSpr(PINK,2.6,0); sign.add(signGlow); signGlow.position.z=0.05;
let signName=null, signOn=0, signLit=false, flick=0, nextFlick=8;
function drawSign(name){
  const x=signC.getContext('2d'); x.clearRect(0,0,1024,256);
  let fs=150; x.font='300 '+fs+'px Kanit, sans-serif'; const w=x.measureText(name).width; if(w>900){ fs=Math.floor(fs*900/w); x.font='300 '+fs+'px Kanit, sans-serif'; }
  x.textAlign='center'; x.textBaseline='middle'; x.lineJoin='round';
  x.shadowColor='#FF3FD0'; x.shadowBlur=36; x.strokeStyle='#FF5AD8'; x.lineWidth=9; x.strokeText(name,512,132);
  x.shadowBlur=10; x.strokeStyle='#FFD9F6'; x.lineWidth=3.2; x.strokeText(name,512,132);
  signTex.needsUpdate=true;
}
function placeSign(h,s){
  sign.visible=h>=12; if(!sign.visible){ signLit=false; return; }
  if(!signLit){ signLit=true; flick=1.8; }   /* it flickers on, the way neon does */
  const a=plan.sideB, d=wallDist(lastV,a)*s-0.06;
  sign.position.set(Math.sin(a)*d,2.55,Math.cos(a)*d); sign.rotation.y=a+Math.PI;
}
function runSign(dt){
  if(!sign.visible) return;
  const ne=document.getElementById('roomName'), nm=String((ne&&(ne.value||ne.textContent))||'rhooms').trim()||'rhooms';
  if(nm!==signName){ signName=nm; drawSign(nm); }
  let k=1;
  if(flick>0){ flick-=dt; k=Math.random()<0.5?0.15:1; if(flick<0.5) k=Math.random()<0.15?0.4:1; }
  else { nextFlick-=dt; if(nextFlick<0){ nextFlick=9+Math.random()*16; flick=0.25; } }
  signOn+=(k-signOn)*Math.min(1,dt*30);
  sign.material.opacity=0.95*signOn; signGlow.material.opacity=0.16*signOn;
}

/* ---------- 20-36 h: trees, from the beds ---------- */
const leafMat=new THREE.PointsMaterial({size:0.2,map:GLOW,vertexColors:true,transparent:true,depthWrite:false,
  blending:THREE.AdditiveBlending,toneMapped:false,sizeAttenuation:true});
function makeTree(seed){
  const R=k=>hash(seed*31.7+k*7.3), g=new THREE.Group(), H=2.0+R(1)*0.3;
  const tp=[new V3(0,0,0),new V3((R(2)-0.5)*0.16,H*0.35,(R(3)-0.5)*0.16),new V3((R(4)-0.5)*0.26,H*0.7,(R(5)-0.5)*0.26),new V3((R(6)-0.5)*0.2,H,(R(7)-0.5)*0.2)];
  const trunkC=new THREE.CatmullRomCurve3(tp);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(trunkC,20,0.05,7),darkMat));
  const ends=[tp[3].clone()], pos=[], col=[];
  for(let b=0;b<5;b++){ const t=0.45+0.45*R(10+b), o=trunkC.getPoint(t), a=R(20+b)*TAU, L=0.45+0.35*R(30+b);
    const e=o.clone().add(new V3(Math.sin(a)*L,L*0.55,Math.cos(a)*L)), m=o.clone().lerp(e,0.5).add(new V3(0,0.08,0));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([o,m,e]),8,0.02,5),darkMat)); ends.push(e); }
  const c=new THREE.Color();
  ends.forEach((e,k)=>{ for(let i=0;i<46;i++){ const r=0.34*Math.cbrt(R(100+k*60+i)), u=R(200+k*60+i)*2-1, a=R(300+k*60+i)*TAU, w=Math.sqrt(1-u*u);
    pos.push(e.x+Math.cos(a)*w*r,e.y+u*r*0.6+0.06,e.z+Math.sin(a)*w*r);
    const bl=R(400+k*60+i)<0.14; c.set(bl?0xFF8FD8:(R(500+k*60+i)<0.5?0x6CFFC8:0x7FE6FF)).multiplyScalar(bl?0.9:0.55+0.4*R(600+i));
    col.push(c.r,c.g,c.b); } });
  /* leaves come in from the lowest up */
  const idx=[...Array(pos.length/3).keys()].sort((a,b)=>pos[a*3+1]-pos[b*3+1]);
  const P=new Float32Array(pos.length), C=new Float32Array(col.length);
  idx.forEach((j,i)=>{ for(let q=0;q<3;q++){ P[i*3+q]=pos[j*3+q]; C[i*3+q]=col[j*3+q]; } });
  const lg=new THREE.BufferGeometry(); lg.setAttribute('position',new THREE.BufferAttribute(P,3)); lg.setAttribute('color',new THREE.BufferAttribute(C,3));
  const leaves=new THREE.Points(lg,leafMat); g.add(leaves);
  return{g,leaves,N:P.length/3,ph:R(9)*TAU};
}
const treeG=new THREE.Group(); G.add(treeG); let trees=[];
function buildTrees(){ treeG.clear(); trees=plan.trees.map(tr=>{ const t=makeTree(tr.seed); t.tr=tr; t.g.visible=false; treeG.add(t.g); return t; }); }
function placeTrees(h,s){
  trees.forEach(t=>{ const g=ss(t.tr.born,t.tr.born+25,h); t.g.visible=g>0.001; if(!t.g.visible) return;
    const d=wallDist(lastV,t.tr.a)*s-0.36; t.g.position.set(Math.sin(t.tr.a)*d,0.2,Math.cos(t.tr.a)*d);
    t.g.scale.setScalar((0.12+0.88*g)*(1+0.12*ss(60,100,h)));
    t.leaves.geometry.setDrawRange(0,Math.floor(t.N*ss(t.tr.born+2,t.tr.born+25,h))); });
}

/* ---------- 8 h on: fireflies ---------- */
const FLY_N=150;
const flyPos=new Float32Array(FLY_N*3), flyCol=new Float32Array(FLY_N*3);
const flyGeo=new THREE.BufferGeometry(); flyGeo.setAttribute('position',new THREE.BufferAttribute(flyPos,3)); flyGeo.setAttribute('color',new THREE.BufferAttribute(flyCol,3));
const flies=new THREE.Points(flyGeo,new THREE.PointsMaterial({size:0.13,map:GLOW,vertexColors:true,transparent:true,depthWrite:false,
  blending:THREE.AdditiveBlending,toneMapped:false})); flies.frustumCulled=false; G.add(flies);
const FLY=[...Array(FLY_N)].map((_,i)=>({a:hash(i*1.1)*TAU,r:0.45+0.45*hash(i*2.3),y:0.25+1.5*hash(i*3.7),w:(hash(i*4.1)-0.5)*0.12,
  ph:hash(i*5.3)*TAU,f:0.5+hash(i*6.7)*1.2,warm:hash(i*7.9)<0.7}));
function runFlies(){
  const n=Math.round(FLY_N*Math.pow(ss(8,100,hours),0.8)); flyGeo.setDrawRange(0,n); if(!n) return;
  const s=shellAt(hours), Rw=RM.R*s;
  for(let i=0;i<n;i++){ const q=FLY[i], a=q.a+T*q.w, r=(1.3+(Rw*0.85-1.3)*q.r)+Math.sin(T*0.3+q.ph)*0.25;
    flyPos[i*3]=Math.sin(a)*r; flyPos[i*3+1]=q.y+Math.sin(T*0.5+q.ph*2)*0.2; flyPos[i*3+2]=Math.cos(a)*r;
    const b=0.08+0.92*Math.pow(Math.max(0,Math.sin(T*q.f+q.ph)),10);
    if(q.warm){ flyCol[i*3]=0.85*b; flyCol[i*3+1]=1.0*b; flyCol[i*3+2]=0.55*b; } else { flyCol[i*3]=0.45*b; flyCol[i*3+1]=0.95*b; flyCol[i*3+2]=1.0*b; } }
  flyGeo.attributes.position.needsUpdate=true; flyGeo.attributes.color.needsUpdate=true;
}

/* ---------- 35-60 h: rooms within ---------- */
const nookG=new THREE.Group(); G.add(nookG); let nooks=[];
const glassMat=(()=>{ const m=RM.mats.shellMat.clone(); m.alphaMap=null; m.opacity=0.16; return m; })();
function makeNook(){
  const g=new THREE.Group(), W=0.95, Hn=1.75, D=0.95, seam=RM.mats.seamMat, t=0.03;
  const bar=(w,h,d,x,y,z)=>{ const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),seam); m.position.set(x,y,z); g.add(m); };
  [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([a,b])=>bar(t,Hn,t,a*W/2,Hn/2,b*D/2));
  [-1,1].forEach(b=>bar(W,t,t,0,Hn,b*D/2)); [-1,1].forEach(a=>bar(t,t,D,a*W/2,Hn,0));
  const pane=(w,h,x,y,z,ry)=>{ const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),glassMat); m.position.set(x,y,z); m.rotation.y=ry; m.renderOrder=11; g.add(m); };
  pane(W,Hn,0,Hn/2,-D/2,0); pane(D,Hn,-W/2,Hn/2,0,Math.PI/2); pane(D,Hn,W/2,Hn/2,0,Math.PI/2);
  const base=new THREE.Mesh(new THREE.BoxGeometry(W,0.05,D),RM.mats.plinthMat); base.position.y=0.025; g.add(base);
  const bench=new THREE.Mesh(new THREE.BoxGeometry(W*0.7,0.32,0.26),RM.mats.plinthMat); bench.position.set(0,0.16,-D/2+0.16); g.add(bench);
  const lamp=new THREE.Mesh(new THREE.SphereGeometry(0.05,16,12),new THREE.MeshBasicMaterial({color:0xFFD2A0,toneMapped:false})); lamp.position.set(0,Hn-0.25,-D*0.15); g.add(lamp);
  const gl=glowSpr(0xFFB070,0.9,0.35); gl.position.copy(lamp.position); g.add(gl);
  /* the neon over the doorway, lit once the room is finished */
  const neon=new THREE.Mesh(new THREE.BoxGeometry(W*0.8,0.014,0.014),neonMat(CYAN,0)); neon.position.set(0,Hn-0.06,D/2+0.01); g.add(neon);
  return{g,neon};
}
function buildNooks(){ nookG.clear(); nooks=plan.spots.map(sp=>{ const n=makeNook(); n.g.visible=false; nookG.add(n.g); n.sp=sp; return n; }); }
function placeNooks(h,s){
  nooks.forEach(({sp,g,neon})=>{ const k=ss(sp.born,sp.born+6,h); g.visible=k>0.001; if(!g.visible) return;
    const r=Math.hypot(sp.x,sp.z), x=sp.x*s-sp.x/r*sp.ins, z=sp.z*s-sp.z/r*sp.ins;
    g.position.set(x,0,z); g.rotation.y=Math.atan2(-x,-z); g.scale.set(1,k,1);
    neon.material.opacity=ss(sp.born+5,sp.born+7,h)*0.95; });
}

/* ---------- 50 h: a round stone terrace outside side A; from 58 h a lantern skiff drifts in, rests and drifts away ---------- */
const padG=new THREE.Group(); padG.visible=false; G.add(padG);
const padBeacons=[];
const WARM=0xFFC890;
(()=>{
  const slab=new THREE.Mesh(new THREE.CylinderGeometry(0.78,0.66,0.14,40),RM.mats.plinthMat); slab.position.y=-0.07; padG.add(slab);
  const top=new THREE.Mesh(new THREE.CylinderGeometry(0.74,0.74,0.01,40),RM.mats.floorMat); top.position.y=0.002; padG.add(top);
  const seam=new THREE.Mesh(new THREE.TorusGeometry(0.76,0.008,6,80),RM.mats.seamMat); seam.rotation.x=-Math.PI/2; seam.position.y=0.006; padG.add(seam);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(0.4,0.005,6,72),neonMat(WARM,0.4)); ring.rotation.x=-Math.PI/2; ring.position.y=0.012; padG.add(ring);
  /* three low lamps on the edge, breathing */
  [0.9,2.6,-1.4].forEach(a=>{ const st=new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.04,0.1,6),RM.mats.plinthMat); st.position.set(Math.sin(a)*0.66,0.05,Math.cos(a)*0.66); padG.add(st);
    const s=glowSpr(WARM,0.5,0.8); s.position.set(Math.sin(a)*0.66,0.14,Math.cos(a)*0.66); padG.add(s); padBeacons.push(s); });
  /* the bridge back to the room */
  const br=new THREE.Mesh(new THREE.BoxGeometry(0.34,0.06,1),RM.mats.plinthMat); br.name='bridge'; br.position.y=-0.04; padG.add(br);
})();
const padBridge=padG.getObjectByName('bridge');
/* the skiff: an open hull with upturned ends, a paper sail, a lantern amidships */
const craft=(()=>{
  const g=new THREE.Group();
  const hm=hullMat.clone(); hm.side=THREE.DoubleSide; hm.color.set(0x2a2622); hm.metalness=0.2; hm.roughness=0.7;
  const hull=new THREE.Mesh(new THREE.SphereGeometry(1,24,10,0,TAU,Math.PI/2,Math.PI/2),hm); hull.scale.set(0.46,0.13,0.13); hull.position.y=0.05; g.add(hull);
  const mast=new THREE.Mesh(new THREE.CylinderGeometry(0.006,0.008,0.5,5),hm); mast.position.set(0.04,0.25,0); g.add(mast);
  const sg=new THREE.PlaneGeometry(0.3,0.36,4,1), sp=sg.attributes.position; for(let i=0;i<sp.count;i++) sp.setZ(i,0.05*Math.cos(sp.getX(i)/0.15*Math.PI/2)); sg.computeVertexNormals();
  const sail=new THREE.Mesh(sg,new THREE.MeshBasicMaterial({color:0xFFE3BC,transparent:true,opacity:0.72,side:THREE.DoubleSide,depthWrite:false,toneMapped:false})); sail.position.set(0.04,0.3,0); g.add(sail);
  const lamp=new THREE.Mesh(new THREE.SphereGeometry(0.035,10,8),new THREE.MeshBasicMaterial({color:0xFFE2B8,toneMapped:false})); lamp.position.set(-0.12,0.07,0); g.add(lamp);
  const lg=glowSpr(0xFFB070,0.7,0.6); lg.position.copy(lamp.position); g.add(lg);
  const thr=[glowSpr(WARM,0.2,0.5)]; thr[0].position.set(-0.5,0.04,0); g.add(thr[0]);
  const wash=glowSpr(WARM,1.0,0.0); wash.position.y=-0.1; g.add(wash);
  g.visible=false; G.add(g); return{g,thr,wash,sail,lg};
})();
let padAt=new V3(), padOut=new V3(), padSide=new V3();
function placePad(h,s){
  const k=ss(50,58,h); padG.visible=k>0.001; if(!padG.visible) return;
  const a=plan.sideA, wd=wallDist(lastV,a)*s, dir=new V3(Math.sin(a),0,Math.cos(a)), out=0.35+0.75+0.6*k;
  padAt.copy(dir).multiplyScalar(wd+out*k); padOut.copy(dir); padSide.set(dir.z,0,-dir.x);
  padG.position.copy(padAt); padG.rotation.y=a; padG.scale.setScalar(0.3+0.7*k);
  /* the bridge spans from the wall to the pad's edge */
  const gap=Math.max(0.05,padAt.length()-wd-0.75*(0.3+0.7*k)); padBridge.scale.set(1,1,gap/(0.3+0.7*k)); padBridge.position.z=-(0.75+gap/2/(0.3+0.7*k));
}
const bez=(a,b,c,d,t,o)=>{ const u=1-t; return o.set(0,0,0).addScaledVector(a,u*u*u).addScaledVector(b,3*u*u*t).addScaledVector(c,3*u*t*t).addScaledVector(d,t*t*t); };
const _a=new V3(), _b=new V3(), _c=new V3(), _d=new V3(), _cp=new V3(), _nx=new V3();
function runCraft(dt){
  padBeacons.forEach((b,i)=>{ b.material.opacity=padG.visible?0.75+0.2*Math.sin(T*0.8+i*2.1):0; });
  const live=hours>=58&&padG.visible; craft.g.visible=false; if(!live) return;
  /* a visit every 100 s, unhurried: in (16 s), settle (5), rest (34), lift (5), out (16), then gone */
  const P=100, u=(T%P), land=_d.copy(padAt).add(new V3(0,0.12,0)), hover=_c.copy(padAt).add(new V3(0,1.1,0));
  const far=(side)=>_a.copy(padAt).addScaledVector(padOut,22).addScaledVector(padSide,side*10).add(new V3(0,6,0));
  const mid=(side)=>_b.copy(padAt).addScaledVector(padOut,7).addScaledVector(padSide,side*2.5).add(new V3(0,2.6,0));
  let pos=_cp, ahead=_nx, power=1;
  if(u<16){ const t=ss(0,16,u); far(1); mid(1); bez(_a,_b,hover,hover,t,pos); bez(_a,_b,hover,hover,Math.min(1,t+0.02),ahead); }
  else if(u<21){ const t=ss(16,21,u); pos.copy(hover).lerp(land,t); ahead.copy(pos).addScaledVector(padSide,-1); power=1-0.5*t; }
  else if(u<55){ pos.copy(land); ahead.copy(pos).addScaledVector(padSide,-1); power=0.25; }
  else if(u<60){ const t=ss(55,60,u); pos.copy(land).lerp(hover,t); ahead.copy(pos).addScaledVector(padSide,-1); power=0.5+0.5*t; }
  else if(u<76){ const t=ss(60,76,u); far(-1); mid(-1); bez(hover,hover,_b,_a,t,pos); bez(hover,hover,_b,_a,Math.min(1,t+0.02),ahead); }
  else return;
  craft.g.visible=true; craft.g.position.copy(pos); craft.g.position.y+=0.025*Math.sin(T*1.1)*(u<55&&u>=21?0.4:1);
  if(ahead.distanceToSquared(pos)>1e-6){ const m=_m.lookAt(ahead,pos,new V3(0,1,0)); craft.g.quaternion.setFromRotationMatrix(m); craft.g.rotateY(-Math.PI/2); }
  craft.g.rotateZ(0.04*Math.sin(T*0.7)); craft.sail.rotation.y=0.25*Math.sin(T*0.4); craft.lg.material.opacity=0.5+0.12*Math.sin(T*2.3)*Math.sin(T*5.1);
  craft.thr.forEach(s=>{ s.material.opacity=0.12+0.35*power; s.scale.setScalar(0.12+0.16*power); });
  craft.wash.material.opacity=(u>14&&u<62)?0.1*power:0;
}

/* ---------- 70 h on: traffic in the distance ---------- */
const traffic=[...Array(4)].map((_,i)=>{ const g=new THREE.Group(); g.add(glowSpr(0xE8F8FF,0.45,0.9)); const tl=glowSpr(PINK,0.3,0.7); tl.position.x=-0.5; g.add(tl);
  g.visible=false; G.add(g); return{g,ph:hash(i*9.1)*100,r:18+10*hash(i*3.3),y:3.5+5*hash(i*5.5),a:hash(i*7.7)*TAU,sp:(hash(i*2.2)<0.5?1:-1)*(0.025+0.02*hash(i*4.4))}; });
function runTraffic(){
  const n=Math.round(4*ss(70,100,hours));
  traffic.forEach((q,i)=>{ q.g.visible=i<n; if(!q.g.visible) return; const a=q.a+T*q.sp;
    q.g.position.set(Math.sin(a)*q.r,q.y+Math.sin(T*0.2+q.ph)*0.4,Math.cos(a)*q.r); q.g.rotation.y=a+(q.sp>0?0:Math.PI); });
}

/* ---------- 5 h on: workers, small lanterns that tend the garden ---------- */
const workers=[];
function makeWorker(i){
  const g=new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.045,16,12),new THREE.MeshBasicMaterial({color:0xFFF1DC,toneMapped:false})));
  g.add(glowSpr(0xFFC890,0.55,0.55));
  const ring=new THREE.Mesh(new THREE.TorusGeometry(0.085,0.004,6,40),new THREE.MeshBasicMaterial({color:0xFFD2A0,transparent:true,opacity:0.6,toneMapped:false}));
  g.add(ring);
  const w={g,ring,p:new V3(Math.sin(i*2.1)*1.6,0.9,Math.cos(i*2.1)*1.6),v:new V3(),goal:null,wait:0,ph:i*1.7,on:0};
  g.position.copy(w.p); g.visible=false; G.add(g); return w;
}
const WORKER_AT=[5,15,40,150,300];
for(let i=0;i<WORKER_AT.length;i++){ const w=makeWorker(i); w.low=i>=3; workers.push(w); }
function pickGoal(w){
  /* the two who tend the garden below */
  if(w.low&&lowSpots.length){ const o=lowSpots[Math.floor(Math.random()*lowSpots.length)]; w.goal=new V3(o[0],o[1],o[2]); return; }
  /* somewhere growing: a frond, a tree, a patch of moss, or round the table */
  const s=shellAt(hours), opts=[];
  if(plan&&blades.count) for(let k=0;k<6;k++){ const q=plan.tufts[Math.floor(Math.random()*plan.tufts.length)]; if(q.born<hours&&Math.abs(q.t-0.5)<=plan.span[q.e]*bedF(hours)/2){ const p=onWall(plan.E[q.e],q.t,q.ins,s); opts.push([p[0],0.55,p[1]]); } }
  trees.forEach(t=>{ if(t.g.visible) opts.push([t.g.position.x,1.2+Math.random()*0.8*t.g.scale.x,t.g.position.z]); });
  if(mossMesh.count) for(let k=0;k<4;k++){ const p=mossPts[Math.floor(Math.random()*Math.min(mossPts.length,mossMesh.count))]; if(p) opts.push([p.x,0.35,p.z]); }
  const a=Math.random()*TAU; opts.push([Math.sin(a)*1.6,0.9,Math.cos(a)*1.6]);
  const o=opts[Math.floor(Math.random()*opts.length)]; w.goal=new V3(o[0],o[1],o[2]);
}
function runWorkers(dt,t){
  workers.forEach((w,i)=>{
    const want=hours>=WORKER_AT[i]?1:0; w.on+=(want-w.on)*Math.min(1,dt*1.5); w.g.visible=w.on>0.01;
    if(!w.g.visible) return;
    if(!w.goal) pickGoal(w);
    const d=_p.copy(w.goal).sub(w.p), L=d.length();
    if(L<0.06){ w.wait-=dt; if(w.wait<=0){ w.wait=2+Math.random()*3; w.goal=null; } }
    else { d.multiplyScalar(1/L); w.v.lerp(d.multiplyScalar(Math.min(w.low?0.7:0.42,L*0.8)),Math.min(1,dt*1.6)); }
    if(L<0.06) w.v.multiplyScalar(Math.max(0,1-dt*4));
    w.p.addScaledVector(w.v,dt);
    w.g.position.set(w.p.x,w.p.y+Math.sin(t*1.6+w.ph)*0.04,w.p.z);
    w.g.scale.setScalar(w.on);
    w.ring.rotation.set(t*0.9+w.ph,t*1.3,0);
    w.g.children[1].material.opacity=0.45+0.2*Math.sin(t*2.4+w.ph)+(L<0.06?0.25:0);
  });
}

/* =====================================================================================================
   100-500 h: the garden below. The room keeps the size it reached at 100 h. Beneath it a shallow tray of stone
   lowers on slim pillars, a little wider than the room, open at the sides. The fall breaks through the back wall
   and goes on down into it; water gathers; then, slowly and sparely: rocks where the water lands, lotus leaves,
   three bonsai on their rocks, a cairn, a stone lantern, a ring of stone, standing stones, koi, a little mist.
   ===================================================================================================== */
const DEEP=3.9, KT=2.42, KR=1.4, KIN=KT-0.3/RM.R;       /* tray floor below the room's floor; tray and room, in outline units */
const LG=new THREE.Group(); LG.visible=false; G.add(LG);  /* y=0 in here is the tray's floor */
const col=h=>new THREE.Color(h), pick=(a,r)=>a[Math.floor(r*a.length)%a.length];
const mulb=seed=>{ let sd=seed>>>0; return()=>{ sd=(sd+0x6D2B79F5)>>>0; let t=sd; t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return((t^(t>>>14))>>>0)/4294967296; }; };
const mergeGeo=gs=>{ const P=[],N=[]; gs.forEach(g=>{ const q=g.index?g.toNonIndexed():g; P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); });
  const o=new THREE.BufferGeometry(); o.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); o.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); return o; };
const jitterGeo=(g,amt,seed,squash)=>{ g=g.index?g.toNonIndexed():g; const p=g.attributes.position;
  for(let i=0;i<p.count;i++){ const x=p.getX(i),y=p.getY(i),z=p.getZ(i), k=1+amt*(hash(Math.round(x*97)*0.37+Math.round(y*89)*1.13+Math.round(z*83)*2.71+seed)-0.5);
    p.setXYZ(i,x*k,y*k*(squash||1),z*k); }
  g.computeVertexNormals(); return g; };
const PALB={rock:[0x6f6d69,0x7a7771,0x64635f,0x837f77,0x5f6460].map(col),moss:[0x4d6b45,0x577650,0x435f3e].map(col),
  leaf:[0x5f9566,0x6fa56a,0x4f8a5c,0x7fb372].map(col),pine:[0x3f6b4a,0x376044,0x4a7652].map(col),
  maple:[0xb5553a,0xc46a45,0xa84a35,0xcf7d4c].map(col),bloom:[0xe3aabd,0xecbccb,0xd897ad,0xf0cbd6].map(col),
  koi:[0xf08a4b,0xf4efe6,0xe8623a,0xf6d7a8,0xf4efe6].map(col)};

/* the tray, its rim light, the pillars it hangs from, the glow under the room's floor */
const trayMat=RM.mats.plinthMat.clone(); trayMat.side=THREE.DoubleSide; trayMat.flatShading=true;
const seamB=RM.mats.seamMat.clone(); seamB.side=THREE.DoubleSide;
const trayG=new THREE.Group(); LG.add(trayG);
const tray=new THREE.Mesh(new THREE.BufferGeometry(),trayMat), trayRim=new THREE.Mesh(new THREE.BufferGeometry(),seamB); trayG.add(tray,trayRim);
const pillarG=new THREE.Group(); G.add(pillarG);
const underRing=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({color:0xFFC890,transparent:true,opacity:0,toneMapped:false,side:THREE.DoubleSide,depthWrite:false})); G.add(underRing);
const underL=new THREE.PointLight(0xFFE9D2,0,26,1.25); underL.position.set(0,-1.0,0); G.add(underL);
const fallL=new THREE.PointLight(0xBFEFFF,0,8,2); G.add(fallL);
const lampL=new THREE.PointLight(0xFFB070,0,6.5,2); G.add(lampL);
function ringQuads(P,V,k0,y0,k1,y1){ for(let i=0;i<V.length;i++){ const a=V[i], b=V[(i+1)%V.length];
  P.push(a[0]*k0,y0,a[1]*k0, b[0]*k0,y0,b[1]*k0, b[0]*k1,y1,b[1]*k1,  a[0]*k0,y0,a[1]*k0, b[0]*k1,y1,b[1]*k1, a[0]*k1,y1,a[1]*k1); } }
const geoOf=P=>{ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.computeVertexNormals(); return g; };

/* the pond: clear, lit water. You see the pebbled bed through it, wobbling, with light playing over it; the surface
   carries the sky and the room's underside, drifting patches of shimmer, foam at the rim and round the rocks,
   and rings from the fall and from anything that breaks the surface */
const RIP_N=6, ROCK_N=20;
const pondU={uTime:waterU.uTime,uA:{value:new THREE.Vector2()},uB:{value:new THREE.Vector2()},uFall:{value:0},uRoomR:{value:4},uRoomH:{value:3.5},uKin:{value:KIN},uKr:{value:KR},
  uRip:{value:[...Array(RIP_N)].map(()=>new THREE.Vector4(0,0,-99,0))},uRock:{value:[...Array(ROCK_N)].map(()=>new THREE.Vector4(0,0,0,0))},uLamp:{value:new THREE.Vector4(0,0,0,0)}};
const pond=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.ShaderMaterial({uniforms:pondU,transparent:true,depthWrite:false,side:THREE.DoubleSide,
  vertexShader:`attribute float aK; varying vec3 vP; varying vec3 vV; varying float vK;
    void main(){ vP=position; vK=aK; vV=(inverse(modelMatrix)*vec4(cameraPosition,1.0)).xyz-position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader:`uniform float uTime, uFall, uRoomR, uRoomH, uKin, uKr; uniform vec2 uA, uB; uniform vec4 uRip[${RIP_N}]; uniform vec4 uRock[${ROCK_N}]; uniform vec4 uLamp;
    varying vec3 vP; varying vec3 vV; varying float vK;
    float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    vec2 h2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
    float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
      return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    /* cells: distance to the nearest point, the gap to the next (thin at cell walls), the cell's own number */
    vec3 vor(vec2 x,float t){ vec2 c=floor(x), f=fract(x); float d1=8.0, d2=8.0, id=0.0;
      for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(float(i),float(j)), o=h2(c+g), r=g+0.5+0.42*sin(t+6.2831*o)-f; float d=dot(r,r);
        if(d<d1){ d2=d1; d1=d; id=o.x; } else if(d<d2) d2=d; }
      return vec3(sqrt(d1),sqrt(d2)-sqrt(d1),id); }
    void main(){
      vec2 p=vP.xz; float t=uTime;
      /* the slope of the surface: a slow swell, small chop */
      float s2=cos(p.y*1.7-t*0.7+p.x*0.6);
      vec2 g=0.035*vec2(1.3*cos(p.x*1.3+t*0.9)+0.6*s2,1.7*s2);
      g+=0.06*vec2(n(p*2.3+vec2(t*0.25,0.0))-n(p*2.3+vec2(7.3,t*0.21)),n(p*2.1-vec2(t*0.2,3.1))-n(p*2.1+vec2(4.7,-t*0.23)));
      g+=0.03*(vec2(n(p*6.5+vec2(t*0.6,1.0)),n(p*6.5+vec2(9.0,-t*0.55)))-0.5);
      /* the fall: rings going out, churn at its foot */
      vec2 ab=uB-uA; float tt=clamp(dot(p-uA,ab)/max(dot(ab,ab),1e-4),0.0,1.0); vec2 fd=p-uA-ab*tt; float d=length(fd);
      g+=fd/max(d,1e-3)*uFall*exp(-d*0.45)*0.2*cos(d*7.0-t*4.2+n(p*1.5)*1.5);
      float churn=uFall*exp(-d*2.4);
      g+=churn*0.5*(vec2(n(p*11.0+vec2(0.0,t*4.0)),n(p*11.0+vec2(5.0,-t*4.0)))-0.5);
      /* rings from what breaks the surface */
      float ringGlow=0.0;
      for(int i=0;i<${RIP_N};i++){ vec4 r=uRip[i]; float age=t-r.z; if(age<0.0||age>5.0) continue; vec2 dv=p-r.xy; float dd=length(dv), fr=age*1.25;
        float w=smoothstep(fr+0.25,fr-0.1,dd)*smoothstep(fr-1.6,fr-0.3,dd), env=r.w*exp(-age*0.75)/(1.0+dd*0.6)*w, ph=dd*9.0-age*11.25;
        g+=dv/max(dd,1e-3)*env*0.5*cos(ph); ringGlow+=env*pow(0.5+0.5*sin(ph),3.0); }
      /* the rocks: foam at their waterline, small rings close in */
      float fn=n(p*7.0+vec2(t*0.3,-t*0.2)), rfoam=0.0;
      for(int i=0;i<${ROCK_N};i++){ vec4 r=uRock[i]; if(r.w<=0.0) continue; vec2 dv=p-r.xy; float dl=length(dv), dd=dl-r.z;
        rfoam=max(rfoam,r.w*smoothstep(0.07+0.11*fn+0.03*sin(t*0.8+r.x*3.0),0.0,dd));
        g+=dv/max(dl,1e-3)*r.w*0.07*exp(-max(dd,0.0)*3.0)*cos(dd*16.0-t*1.6); }
      vec3 N=normalize(vec3(-g.x,1.0,-g.y)), V=normalize(vV);
      float fr=mix(0.10,1.0,pow(1.0-max(dot(N,V),0.0),3.0));
      /* the bed, seen through the water: pebbles, and the light the surface throws on them */
      float deep=smoothstep(uKin,uKin*0.5,vK), shade=mix(0.4,1.0,smoothstep(uKr*0.84,uKr*1.12,vK));
      vec2 bp=p+g*1.7;
      vec3 pv=vor(bp*2.6,0.0);
      vec3 peb=mix(vec3(0.44,0.52,0.48),vec3(0.66,0.63,0.52),pv.z); peb=mix(peb,vec3(0.30,0.43,0.46),step(0.7,fract(pv.z*7.3)));
      peb*=0.8+0.2*smoothstep(0.0,0.12,pv.y);
      vec3 c1=vor(bp*0.85+vec2(t*0.05,0.0),t*0.7), c2=vor(bp*1.35-vec2(3.7,t*0.04),t*0.9+2.0);
      float ca=pow(1.0-smoothstep(0.0,0.55,c1.y),2.2)*0.5+pow(1.0-smoothstep(0.0,0.5,c2.y),2.6)*0.32;
      vec3 bed=peb*mix(vec3(0.40,0.84,0.76),vec3(0.10,0.48,0.58),deep)*(0.66+0.95*ca)*shade;
      bed+=vec3(1.0,0.62,0.32)*uLamp.w*0.3*exp(-length(p-uLamp.xy)*0.9);
      /* what the surface carries: a pale sky low down, deep overhead, and the underside of the room with its ring of light */
      vec3 R=reflect(-V,N); R.y=max(R.y,0.04);
      vec3 sky=mix(vec3(0.34,0.52,0.70),vec3(0.04,0.07,0.19),pow(R.y,0.45));
      float hr=length(p+R.xz*(uRoomH/R.y))/uRoomR, under=smoothstep(1.03,0.97,hr);
      vec3 slab=vec3(0.035,0.03,0.035)+vec3(1.0,0.74,0.48)*(0.3*exp(-pow((hr-0.62)*7.0,2.0))+0.04*(1.0-hr));
      vec3 c=mix(bed,mix(sky,slab,under),fr);
      /* shimmer in drifting patches, sparkle, a path of light, the rings */
      vec3 sv=vor(p*1.5+vec2(t*0.06,-t*0.04)+g*3.0,t*0.5);
      float shim=smoothstep(0.07,0.015,sv.y)*smoothstep(0.48,0.70,n(p*0.42+vec2(-t*0.03,t*0.02)));
      float spk=pow(n(p*17.0+g*40.0+vec2(t*0.9,-t*0.7)),9.0)*5.0*fr;
      float sun=pow(max(dot(R,normalize(vec3(0.3,0.55,-0.78))),0.0),160.0);
      c+=vec3(0.85,1.0,0.98)*(shim*0.5+spk+sun*0.9)*shade+vec3(0.7,0.95,1.0)*ringGlow*0.45;
      /* foam: lapping at the rim, round the rocks, under the fall */
      float dE=(uKin-vK)/max(vK,0.05)*length(p), lap=0.5+0.5*sin(t*0.7+n(p*0.8)*6.0);
      float efoam=smoothstep(0.05+0.07*lap,0.0,dE-fn*0.09);
      float line=smoothstep(0.022,0.0,abs(dE-0.2-0.07*lap-fn*0.08))*0.4;
      float foam=clamp(max(efoam,rfoam)*0.85+line+churn*(0.6+0.7*n(p*9.0+vec2(0.0,t*3.0))),0.0,1.0);
      c=mix(c,vec3(0.93,0.98,1.0),foam);
      gl_FragColor=vec4(c,0.97); }`}));
pond.renderOrder=9; pond.visible=false; LG.add(pond);
/* the lower fall, its spout, its spray and mist */
const fall2=new THREE.Mesh(new THREE.BufferGeometry(),fallMat(6.3)), fall2B=new THREE.Mesh(new THREE.BufferGeometry(),fallMat(8.8,true));
[fall2B,fall2].forEach((m,i)=>{ m.renderOrder=11+i; m.visible=false; m.frustumCulled=false; G.add(m); });
const spoutG=new THREE.Group(); G.add(spoutG);
const mist2=[glowSpr(0xD8F4FF,2.6,0),glowSpr(0xD8F4FF,1.7,0),glowSpr(0xD8F4FF,1.7,0)]; mist2.forEach(m=>G.add(m));
const SPR_N=70, sprPos=new Float32Array(SPR_N*3), sprCol=new Float32Array(SPR_N*3);
const sprGeo=new THREE.BufferGeometry(); sprGeo.setAttribute('position',new THREE.BufferAttribute(sprPos,3)); sprGeo.setAttribute('color',new THREE.BufferAttribute(sprCol,3));
const spray=new THREE.Points(sprGeo,new THREE.PointsMaterial({size:0.09,map:GLOW,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));
spray.frustumCulled=false; spray.visible=false; G.add(spray);

/* rocks (also the cairn, the moss caps), lotus leaves and flowers, koi */
const stoneMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.93,flatShading:true});
const ROCKG=[jitterGeo(new THREE.IcosahedronGeometry(1,1),0.5,1.3,0.8),jitterGeo(new THREE.IcosahedronGeometry(1,0),0.4,7.1,0.85),jitterGeo(new THREE.DodecahedronGeometry(1,0),0.35,3.7,0.75)];
const rockM=ROCKG.map(g=>{ const m=new THREE.InstancedMesh(g,stoneMat,70); m.count=0; m.frustumCulled=false; LG.add(m); return m; });
const leafGeo=(()=>{ const g=new THREE.CircleGeometry(1,18,0.3,TAU-0.6); g.rotateX(-Math.PI/2); const p=g.attributes.position;
  for(let i=0;i<p.count;i++){ const r=Math.hypot(p.getX(i),p.getZ(i)); p.setY(i,0.035*r*r); } g.computeVertexNormals(); return g; })();   /* a slightly cupped pad */
const leafM=new THREE.InstancedMesh(leafGeo,new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.55,emissive:0x0d2414,side:THREE.DoubleSide}),60); leafM.count=0; leafM.frustumCulled=false; LG.add(leafM);
const lotusGeo=(()=>{ const gs=[]; [[8,0.95,1],[6,0.5,0.8],[4,0.18,0.6]].forEach(([n,tilt,sc],ri)=>{ for(let i=0;i<n;i++){ const g=new THREE.SphereGeometry(1,6,4); g.scale(0.34*sc,0.05,0.62*sc); g.translate(0,0,0.55*sc);
    g.rotateX(-(Math.PI/2-tilt)*0.9); g.rotateY(i/n*TAU+ri*0.4); gs.push(g); } }); return mergeGeo(gs); })();
const lotusM=new THREE.InstancedMesh(lotusGeo,new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.6,emissive:0x40282e,side:THREE.DoubleSide}),10); lotusM.count=0; lotusM.frustumCulled=false; LG.add(lotusM);
const lotusGlow=[...Array(8)].map(()=>{ const s=glowSpr(0xFFD8E4,0.9,0); LG.add(s); return s; });
/* koi: a tapered body, a fan of a tail, two small fins; patched white, orange, gold and ink. The tail beats in the shader */
const KOI_N=9;
const koiGeo=(()=>{ const b=new THREE.SphereGeometry(1,14,9); b.rotateX(Math.PI/2); const p=b.attributes.position;
  for(let i=0;i<p.count;i++){ const z=p.getZ(i), k=z<0.2?1-0.72*Math.pow((0.2-z)/1.2,1.4):1-0.25*(z-0.2); p.setXYZ(i,p.getX(i)*0.075*k,p.getY(i)*0.06*k,z*0.26); }
  b.computeVertexNormals();
  const tri=P=>{ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.computeVertexNormals(); return g; };
  const tail=tri([0,0,-0.2, -0.13,0.012,-0.5, 0,0,-0.37,  0,0,-0.2, 0,0,-0.37, 0.13,0.012,-0.5]);
  const fins=tri([0.05,-0.01,0.1, 0.16,-0.02,-0.03, 0.06,-0.01,-0.02,  -0.05,-0.01,0.1, -0.06,-0.01,-0.02, -0.16,-0.02,-0.03]);
  return mergeGeo([b,tail,fins]); })();
koiGeo.setAttribute('aFish',new THREE.InstancedBufferAttribute(new Float32Array(KOI_N*4),4));
koiGeo.setAttribute('aCol',new THREE.InstancedBufferAttribute(new Float32Array(KOI_N*3),3));
const koiU={uLvl:{value:0}};
const koiM=new THREE.InstancedMesh(koiGeo,new THREE.ShaderMaterial({uniforms:koiU,transparent:true,side:THREE.DoubleSide,
  vertexShader:`attribute vec4 aFish; attribute vec3 aCol; varying vec3 vO; varying vec3 vN; varying vec3 vC; varying float vY, vSeed;
    void main(){ vec3 q=position; float w=smoothstep(0.16,-0.5,q.z);
      q.x+=sin(aFish.x+q.z*9.0)*aFish.z*(0.01+0.09*w*w);
      vO=position; vSeed=aFish.y; vC=aCol; vN=normalize(mat3(instanceMatrix)*normal);
      vec4 l=instanceMatrix*vec4(q,1.0); vY=l.y; gl_Position=projectionMatrix*modelViewMatrix*l; }`,
  fragmentShader:`uniform float uLvl; varying vec3 vO; varying vec3 vN; varying vec3 vC; varying float vY, vSeed;
    float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
      return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    void main(){
      float m=n(vO.xz*vec2(13.0,6.0)+vSeed*31.0), m2=n(vO.xz*vec2(26.0,13.0)+vSeed*57.0+9.0);
      vec3 c=mix(vec3(0.97,0.95,0.90),vC,smoothstep(0.40,0.48,m+(fract(vSeed*3.7)-0.5)*0.45));
      c=mix(c,vec3(0.09,0.08,0.10),smoothstep(0.72,0.78,m2)*step(0.55,fract(vSeed*5.3)));
      float fin=clamp(smoothstep(-0.22,-0.3,vO.z)+step(0.07,abs(vO.x)),0.0,1.0);
      c=mix(c,mix(c,vec3(1.0,0.96,0.9),0.55),fin);
      float up=abs(vN.y), sub=smoothstep(uLvl+0.01,uLvl-0.03,vY);
      c*=0.66+0.34*up;
      c=mix(c,c*vec3(0.62,0.9,0.88)+vec3(0.02,0.09,0.10),sub*0.5)+(1.0-sub)*pow(up,6.0)*0.3;
      gl_FragColor=vec4(c,mix(1.0,0.9,sub)*mix(1.0,0.72,fin)); }`}),KOI_N);
koiM.count=0; koiM.frustumCulled=false; koiM.renderOrder=10; LG.add(koiM);
const KOI=[...Array(KOI_N)].map((_,i)=>({u:hash(i*3.3)*TAU,dir:i%2?-1:1,sp:0.07+0.04*hash(i*5.1),lane:i%3===2?2.2:1.52+0.2*hash(i*7.7),ph:hash(i*9.9)*TAU,size:1.15+0.6*hash(i*2.9),
  tail:0,b:0,wind:0,jt:-1,jh:0.5,x:0,z:0}));
KOI.forEach((q,i)=>{ const c=[PALB.koi[0],PALB.koi[2],PALB.koi[3],PALB.koi[0],PALB.koi[2]][i%5]; koiGeo.attributes.aCol.setXYZ(i,c.r,c.g,c.b); });
/* fireflies and mist over the pond */
const LF_N=40, lfPos=new Float32Array(LF_N*3), lfCol=new Float32Array(LF_N*3);
const lfGeo=new THREE.BufferGeometry(); lfGeo.setAttribute('position',new THREE.BufferAttribute(lfPos,3)); lfGeo.setAttribute('color',new THREE.BufferAttribute(lfCol,3));
const lflies=new THREE.Points(lfGeo,new THREE.PointsMaterial({size:0.12,map:GLOW,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false})); lflies.frustumCulled=false; LG.add(lflies);
const pmist=[...Array(6)].map((_,i)=>{ const s=glowSpr(0xCFE6F2,4.2,0); LG.add(s); return{s,a:i/6*TAU+0.4,sp:(i%2?-1:1)*0.012,k:1.75+0.3*hash(i*4.1)}; });
/* reeds by the rocks, leaning in the air */
const reedGeo=(()=>{ const g=new THREE.PlaneGeometry(0.05,1,1,5); g.translate(0,0.5,0); const p=g.attributes.position; for(let i=0;i<p.count;i++) p.setX(i,p.getX(i)*(1-0.85*p.getY(i))); return g; })();
const reedM=new THREE.InstancedMesh(reedGeo,new THREE.ShaderMaterial({uniforms:{uTime:waterU.uTime},side:THREE.DoubleSide,
  vertexShader:`uniform float uTime; varying float vY;
    void main(){ vY=position.y; vec4 l=instanceMatrix*vec4(position,1.0); float sd=instanceMatrix[3].x*3.1+instanceMatrix[3].z*5.7, b=vY*vY*length(instanceMatrix[1].xyz);
      l.x+=(sin(uTime*1.1+sd)+0.5*sin(uTime*2.3+sd*1.7))*0.07*b; l.z+=cos(uTime*0.9+sd*1.3)*0.06*b;
      gl_Position=projectionMatrix*modelViewMatrix*l; }`,
  fragmentShader:`varying float vY; void main(){ gl_FragColor=vec4(mix(vec3(0.07,0.20,0.13),vec3(0.46,0.72,0.40),vY*vY),1.0); }`}),60);
reedM.count=0; reedM.frustumCulled=false; LG.add(reedM);
/* a splash: drops thrown up, a crown of water that rises and settles back flat, a ring going out */
const DROP_N=96, drPos=new Float32Array(DROP_N*3), drCol=new Float32Array(DROP_N*3), DROPS=[...Array(DROP_N)].map(()=>({l:0,x:0,y:-9,z:0,vx:0,vy:0,vz:0}));
const drGeo=new THREE.BufferGeometry(); drGeo.setAttribute('position',new THREE.BufferAttribute(drPos,3)); drGeo.setAttribute('color',new THREE.BufferAttribute(drCol,3));
const dropsP=new THREE.Points(drGeo,new THREE.PointsMaterial({size:0.085,map:GLOW,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));
dropsP.frustumCulled=false; dropsP.renderOrder=13; LG.add(dropsP);
const crownGeo=(()=>{ const g=new THREE.CylinderGeometry(1.35,0.7,1,24,4,true); g.translate(0,0.5,0); return g; })();
const CROWNS=[...Array(3)].map(()=>{ const m=new THREE.Mesh(crownGeo,new THREE.ShaderMaterial({uniforms:{uA:{value:0},uSeed:{value:0}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
    vertexShader:`varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader:`uniform float uA, uSeed; varying vec2 vUv; float h(float x){ return fract(sin(x*127.1+uSeed)*43758.5453); }
      void main(){ float x=vUv.x*22.0, i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); float tooth=mix(h(i),h(mod(i+1.0,22.0)),f);
        float a=smoothstep(0.3+0.7*tooth,0.0,vUv.y)*uA; gl_FragColor=vec4(vec3(0.85,0.97,1.0)*a,1.0); }`}));
  m.visible=false; m.renderOrder=12; LG.add(m); return{m,t0:-9,pw:1}; });
let ripI=0, crI=0, drI=0, jumpIn=5, sipIn=3;
const addRip=(x,z,amp)=>{ pondU.uRip.value[ripI++%RIP_N].set(x,z,T,amp); };
function splash(x,z,pw,vx,vz,lvl){
  addRip(x,z,pw); const c=CROWNS[crI++%CROWNS.length]; c.t0=T; c.pw=pw; c.m.position.set(x,lvl,z); c.m.material.uniforms.uSeed.value=Math.random()*9;
  const n=Math.round(10+16*pw); for(let i=0;i<n;i++){ const d=DROPS[drI++%DROP_N], a=Math.random()*TAU, o=(0.3+0.9*Math.random())*pw;
    d.l=1; d.x=x+Math.cos(a)*0.05; d.z=z+Math.sin(a)*0.05; d.y=lvl+0.02; d.vx=Math.cos(a)*o+vx*0.45; d.vz=Math.sin(a)*o+vz*0.45; d.vy=(1.3+1.7*Math.random())*Math.sqrt(pw); }
}
/* how high the surface stands at a point: the swell, and any rings passing (the same sums as the pond's shader) */
function surfAt(x,z){ let y=0.02*(Math.sin(x*1.3+T*0.9)+Math.sin(z*1.7-T*0.7+x*0.6)); const R=pondU.uRip.value;
  for(let i=0;i<RIP_N;i++){ const r=R[i], age=T-r.z; if(age<0||age>5) continue; const dd=Math.hypot(x-r.x,z-r.y), fr=age*1.25, w=ss(fr+0.25,fr-0.1,dd)*ss(fr-1.6,fr-0.3,dd);
    y+=0.07*r.w*Math.exp(-age*0.75)/(1+dd*0.6)*w*Math.sin(dd*9-age*11.25); }
  return y; }
/* soft light off the water, so the garden is not lost in the dark */
const glowL=[0,1,2].map(()=>{ const l=new THREE.PointLight(0xA8F0E6,0,11,1.5); LG.add(l); return l; });

/* the made things: bonsai, cairn, lantern, ring, standing stones; each a small group that grows in place */
const barkMat=new THREE.MeshStandardMaterial({color:0x3a2d24,roughness:0.9,flatShading:true});
const padGeo=jitterGeo(new THREE.IcosahedronGeometry(1,1),0.25,5.5);
const padMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.85,flatShading:true});
function tubeTaper(pts,r0,r1,seg){ const c=new THREE.CatmullRomCurve3(pts), g=new THREE.TubeGeometry(c,seg,r0,6), p=g.attributes.position, ring=7, q=new V3();
  for(let i=0;i<p.count;i++){ const u=Math.floor(i/ring)/seg; c.getPointAt(Math.min(1,u),q); const k=1+(r1/r0-1)*u; p.setXYZ(i,q.x+(p.getX(i)-q.x)*k,q.y+(p.getY(i)-q.y)*k,q.z+(p.getZ(i)-q.z)*k); }
  g.computeVertexNormals(); return{g,c}; }
function makeBonsai(kind,seed){
  const R=mulb(seed), g=new THREE.Group(), pads=[], pal=kind===0?PALB.pine:kind===1?PALB.maple:PALB.bloom;
  const lean=kind===2?0.5:kind===0?0.28:0.12, Ht=kind===1?1.45:1.6;
  const tp=[new V3(0,0,0),new V3(0.16,Ht*0.22,0.05),new V3(-0.1+lean*0.3,Ht*0.48,-0.04),new V3(0.12+lean*0.6,Ht*0.74,0.03),new V3(lean*0.9,Ht,0)];
  const tr=tubeTaper(tp,0.105,0.028,22); g.add(new THREE.Mesh(tr.g,barkMat));
  const pad=(p,r,fl)=>{ const m=new THREE.Mesh(padGeo,padMat.clone()); m.material.color.copy(pick(pal,R())).multiplyScalar(0.9+0.25*R()); m.position.copy(p); m.scale.set(r,r*fl,r*(0.85+0.3*R())); m.rotation.y=R()*TAU; m.userData.s=m.scale.clone(); m.userData.y=p.y; g.add(m); pads.push(m); };
  const flat=kind===1?0.6:0.36;
  [[0.42,-1,0.62],[0.6,1,0.5],[0.78,-1,0.42]].forEach(([t,sd,L],i)=>{ const o=tr.c.getPointAt(t), a=(sd>0?0.3:Math.PI+0.3)+(R()-0.5)*0.9, len=L*(0.85+0.3*R()), drop=kind===0&&i===0?-0.22:0.1;
    const e=o.clone().add(new V3(Math.cos(a)*len,drop,Math.sin(a)*len)), m=o.clone().lerp(e,0.5).add(new V3(0,0.1,0));
    g.add(new THREE.Mesh(tubeTaper([o,m,e],0.04,0.014,8).g,barkMat)); pad(e.clone().add(new V3(0,0.07,0)),0.36-0.05*i+0.06*R(),flat);
    if(kind!==0||i>0) pad(o.clone().lerp(e,0.55).add(new V3(0,0.16,0)),0.22+0.05*R(),flat); });
  pad(tp[4].clone().add(new V3(0,0.08,0)),0.33,flat+0.08);
  pads.sort((a,b)=>a.position.y-b.position.y);
  return{g,pads};
}
const relicMat=new THREE.MeshStandardMaterial({color:0x76736d,roughness:0.92,flatShading:true});
function makeLantern(){
  const g=new THREE.Group(), cyl=(r0,r1,h,y,n)=>{ const m=new THREE.Mesh(new THREE.CylinderGeometry(r0,r1,h,n||6),relicMat); m.position.y=y+h/2; g.add(m); return m; };
  cyl(0.2,0.25,0.1,0); cyl(0.07,0.09,0.5,0.1); cyl(0.2,0.12,0.07,0.6);
  const fire=new THREE.Mesh(new THREE.BoxGeometry(0.17,0.17,0.17),new THREE.MeshBasicMaterial({color:0xFFC98A,toneMapped:false,transparent:true,opacity:0})); fire.position.y=0.76; g.add(fire);
  [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(([a,b])=>{ const m=new THREE.Mesh(new THREE.BoxGeometry(0.035,0.19,0.035),relicMat); m.position.set(a*0.095,0.765,b*0.095); g.add(m); });
  const roof=new THREE.Mesh(new THREE.ConeGeometry(0.34,0.17,6),relicMat); roof.position.y=0.945; g.add(roof);
  const cap=new THREE.Mesh(new THREE.SphereGeometry(0.045,8,6),relicMat); cap.position.y=1.05; g.add(cap);
  const glow=glowSpr(0xFFB070,1.3,0); glow.position.y=0.78; g.add(glow);
  return{g,fire,glow};
}
function makeRing(){
  const g=new THREE.Group(), t=jitterGeo(new THREE.TorusGeometry(0.78,0.12,6,16),0.2,8.8);
  const m=new THREE.Mesh(t,relicMat); m.position.y=0.42; m.rotation.set(0,0,0.1); g.add(m);
  const line=new THREE.Mesh(new THREE.TorusGeometry(0.66,0.008,4,48,Math.PI*1.1),neonMat(CYAN,0)); line.position.y=0.42; line.rotation.z=-0.4; g.add(line);
  return{g,line};
}
function makeStones(){
  const g=new THREE.Group();
  [[0,0,1.25,0.2,0.05],[0.55,0.25,0.85,0.16,-0.09],[-0.35,0.5,0.55,0.14,0.07]].forEach(([x,z,h,r,ln],i)=>{
    const m=new THREE.Mesh(jitterGeo(new THREE.CylinderGeometry(r*0.6,r,h,5,3),0.3,i*3.1+0.7),relicMat); m.position.set(x,h/2-0.05,z); m.rotation.set(ln,i*1.3,ln*0.7); g.add(m); });
  return{g};
}
const pine=makeBonsai(0,11), maple=makeBonsai(1,23), bloom=makeBonsai(2,37), lantern=makeLantern(), sring=makeRing(), stones=makeStones();
[pine,maple,bloom,lantern,sring,stones].forEach(o=>{ o.g.visible=false; LG.add(o.g); });
/* where they stand, as an angle round from the fall and a distance in outline units; when they come */
const SITES={cairn:{phi:0.62,k:1.98,born:260},ring:{phi:1.92,k:1.97,born:400},pine:{phi:2.55,k:1.93,born:230},lantern:{phi:-2.85,k:2.02,born:290},
  maple:{phi:-1.95,k:1.95,born:330},stones:{phi:-1.22,k:2.0,born:460},bloom:{phi:-0.58,k:1.9,born:430}};

const fullW=()=>(lastV.length>8?3.9:plan.E[plan.back].len*shellAt(100))*0.67;   /* the fall's width at 100 h */
let reedsB=[], rocksB=[], leavesB=[], lotusB=[], lowSpots=[], hitA=[0,0], hitB=[0,0], hitN=[0,0], pillars=[];
const lvlAt=h=>0.05+0.3*ss(115,150,h);
const hitDist=(x,z)=>{ const dx=hitB[0]-hitA[0], dz=hitB[1]-hitA[1], t=clamp(((x-hitA[0])*dx+(z-hitA[1])*dz)/(dx*dx+dz*dz||1),0,1); return Math.hypot(x-hitA[0]-dx*t,z-hitA[1]-dz*t); };
const koiAt=(q,u)=>{ const r=wallDist(lastV,u)*(q.lane+0.05*Math.sin(u*3+q.ph)); return[Math.sin(u)*r,Math.cos(u)*r]; };
/* is the water ahead clear enough to leap: nothing standing in the way, open water to leave from and to land in */
function clearAhead(q){ const r0=wallDist(lastV,q.u)*q.lane;
  for(let d=0.3;d<=3.0;d+=0.3){ const p=koiAt(q,q.u+q.dir*d/r0), x=p[0], z=p[1], end=d<0.7||d>2.0;
    if(hitDist(x,z)<1.7) return false;
    if(Object.values(SITES).some(S=>Math.hypot(S.x-x,S.z-z)<1.0)) return false;
    if(rocksB.some(o=>Math.hypot(o.x-x,o.z-z)<o.s+0.3)) return false;
    if(end&&leavesB.some(l=>Math.hypot(l.x-x,l.z-z)<l.s+0.12)) return false; }
  return true; }
function buildBelow(V){
  const R=mulb(Math.floor(plan.E[plan.back].ang*1000)+V.length*77), bA=plan.E[plan.back].ang, wd=a=>wallDist(V,a);
  const at=(phi,k)=>{ const a=bA+phi, r=wd(a)*k; return[Math.sin(a)*r,Math.cos(a)*r]; };
  /* the tray: floor, rim, a tapering underside */
  { const P=[]; ringQuads(P,V,0.001,0,KIN,0); ringQuads(P,V,KIN,0,KIN,0.5); ringQuads(P,V,KIN,0.5,KT,0.5); ringQuads(P,V,KT,0.5,KT,-0.22);
    ringQuads(P,V,KT,-0.22,KT*0.5,-0.85); ringQuads(P,V,KT*0.5,-0.85,0.001,-1.0); tray.geometry.dispose(); tray.geometry=geoOf(P);
    const Q=[]; ringQuads(Q,V,KT-0.19/RM.R,0.504,KT-0.14/RM.R,0.504); trayRim.geometry.dispose(); trayRim.geometry=geoOf(Q);
    const W=[],WK=[], kk=KIN-0.004; for(let i=0;i<V.length;i++){ const a=V[i], b=V[(i+1)%V.length]; W.push(0,0,0, b[0]*kk,0,b[1]*kk, a[0]*kk,0,a[1]*kk); WK.push(0,kk,kk); }
    pond.geometry.dispose(); pond.geometry=geoOf(W); pond.geometry.setAttribute('aK',new THREE.Float32BufferAttribute(WK,1));
    const U=[]; ringQuads(U,V,KR*0.6,0,KR*0.615,0); underRing.geometry.dispose(); underRing.geometry=geoOf(U); underRing.position.y=-0.565; }
  /* pillars under the room's corners (four of them on a round room) */
  pillarG.traverse(m=>{ if(m.geometry) m.geometry.dispose(); }); pillarG.clear(); pillars=[];
  const step=V.length>8?4:V.length===8?2:1;
  for(let i=0;i<V.length;i+=step){ const v=V[i], k=KR*0.86, g=new THREE.Group(); g.position.set(v[0]*k,-0.56,v[1]*k); g.rotation.y=Math.atan2(v[0],v[1]);
    const m=new THREE.Mesh(new THREE.BoxGeometry(0.17,1,0.17),RM.mats.plinthMat); m.position.y=-0.5; g.add(m);
    const sm=new THREE.Mesh(new THREE.BoxGeometry(0.02,1,0.02),RM.mats.seamMat); sm.position.set(0,-0.5,0.09); g.add(sm);
    pillarG.add(g); pillars.push(g); }
  /* where the fall lands */
  const fp=backPath(shellAt(100),fullW()*0.92,-0.36-0.34), a=fp[0], b=fp[fp.length-1];
  hitA=[a.x,a.z]; hitB=[b.x,b.z]; hitN=[-plan.E[plan.back].nx,-plan.E[plan.back].nz];
  pondU.uA.value.set(hitA[0],hitA[1]); pondU.uB.value.set(hitB[0],hitB[1]);
  const hitD=(x,z)=>{ const dx=hitB[0]-hitA[0], dz=hitB[1]-hitA[1], t=clamp(((x-hitA[0])*dx+(z-hitA[1])*dz)/(dx*dx+dz*dz||1),0,1); return Math.hypot(x-hitA[0]-dx*t,z-hitA[1]-dz*t); };
  /* rocks */
  rocksB=[];
  const rock=(x,z,s,born,y,c,fl)=>rocksB.push({x,z,y:y!=null?y+s*0.28:0.33-s*0.1,s,born,v:Math.floor(R()*3),ry:R()*TAU,rx:(R()-0.5)*0.35,sx:0.9+0.4*R(),sy:(fl||1)*(0.6+0.3*R()),sz:0.9+0.3*R(),c:c||pick(PALB.rock,R())});
  for(let i=0;i<7;i++){ const t=(i+0.5)/7+(R()-0.5)*0.1, o=0.05+0.75*R()*R(), big=i===2||i===5;
    rock(hitA[0]+(hitB[0]-hitA[0])*t+hitN[0]*o,hitA[1]+(hitB[1]-hitA[1])*t+hitN[1]*o,big?0.55+0.25*R():0.2+0.22*R(),126+i*3); }
  const islet=(key,n,sz)=>{ const S=SITES[key], p=at(S.phi,S.k); S.x=p[0]; S.z=p[1];
    for(let i=0;i<n;i++){ const a=R()*TAU, d=i?0.35+0.3*R():0; rock(p[0]+Math.cos(a)*d,p[1]+Math.sin(a)*d,i?sz*(0.4+0.3*R()):sz,S.born-14+i*2); }
    S.top=0.33+sz*0.42; };
  islet('pine',4,0.62); islet('maple',3,0.52); islet('bloom',3,0.5); islet('lantern',2,0.36); islet('ring',1,0.3); islet('stones',2,0.34);
  ['pine','maple','bloom'].forEach(k=>{ const S=SITES[k]; rock(S.x,S.z,0.42,S.born-4,S.top-0.16,pick(PALB.moss,R()),0.45); });
  { const S=SITES.cairn, p=at(S.phi,S.k); S.x=p[0]; S.z=p[1]; let y=0.26; [0.34,0.26,0.2,0.15,0.1].forEach((s,i)=>{ rocksB.push({x:p[0]+(R()-0.5)*0.05,z:p[1]+(R()-0.5)*0.05,y:y+s*0.3,s,born:S.born+i*5,v:i%3,ry:R()*TAU,rx:0,sx:1.1,sy:0.55,sz:1,c:pick(PALB.rock,R())}); y+=s*0.62; }); S.top=y; }
  for(let i=0,t=0;i<9&&t<200;t++){ const p=at(R()*TAU,1.5+0.8*R()); if(hitD(p[0],p[1])<1.2||Object.values(SITES).some(S=>Math.hypot(S.x-p[0],S.z-p[1])<1.4)) continue; i++; rock(p[0],p[1],0.1+0.16*R(),135+110*R()); }
  /* lotus leaves, in a few loose rafts; a flower on some */
  leavesB=[]; lotusB=[];
  const rafts=[at(2.05,1.72),at(-2.4,1.78),at(-1.55,2.12),at(1.15,1.8),at(3.0,2.1),at(-0.3,1.2)];
  for(let t=0;t<900&&leavesB.length<44;t++){ const c=rafts[Math.floor(R()*rafts.length)], a=R()*TAU, d=1.5*Math.sqrt(R()), x=c[0]+Math.cos(a)*d, z=c[1]+Math.sin(a)*d, s=0.2+0.26*R()*R()+0.06;
    const rr=Math.hypot(x,z), k=rr/wd(Math.atan2(x,z)); if(k>KIN-(s+0.1)/RM.R||hitD(x,z)<1.5) continue;
    if(Object.values(SITES).some(S=>Math.hypot(S.x-x,S.z-z)<0.95+s)||leavesB.some(l=>Math.hypot(l.x-x,l.z-z)<(l.s+s)*0.92)||rocksB.some(o=>Math.hypot(o.x-x,o.z-z)<o.s+s)) continue;
    leavesB.push({x,z,s,ry:R()*TAU,tilt:(R()-0.5)*0.12,c:pick(PALB.leaf,R()).clone().multiplyScalar(0.9+0.25*R()),born:200+110*(leavesB.length/44)+10*R()}); }
  leavesB.filter(l=>l.s>0.3&&Math.hypot(l.x,l.z)>wd(Math.atan2(l.x,l.z))*KR*1.05).slice(0,7).forEach((l,i)=>lotusB.push({l,ox:0.12,oz:-0.1,ry:R()*TAU,s:0.26+0.08*R(),c:pick(PALB.bloom,R()).clone().lerp(col(0xffffff),0.25*R()),born:300+i*24}));
  /* the made things, each on its rock */
  const put=(o,key,ry)=>{ const S=SITES[key]; o.g.position.set(S.x,S.top,S.z); o.g.rotation.y=ry!=null?ry:Math.atan2(-S.x,-S.z); };
  put(pine,'pine',bA+1.2); put(maple,'maple',bA-0.4); put(bloom,'bloom',bA+2.6); put(lantern,'lantern'); put(sring,'ring',Math.atan2(SITES.ring.x,SITES.ring.z)+Math.PI/2+0.35); put(stones,'stones');
  sring.g.position.y=0; stones.g.position.y=0.02;
  /* reeds, a clump by some of the rocks; the soft lights off the water */
  reedsB=[]; [['pine',2.2],['lantern',0.6],['stones',4.0],['ring',1.4],['maple',5.2]].forEach(([key,a0])=>{ const S=SITES[key];
    for(let i=0;i<8;i++){ const a=a0+(R()-0.5)*1.1, d=0.5+0.3*R(), x=S.x+Math.cos(a)*d, z=S.z+Math.sin(a)*d; if(Math.hypot(x,z)>wd(Math.atan2(x,z))*(KIN-0.06)) continue;
      reedsB.push({x,z,h:0.75+0.7*R(),ry:R()*TAU,lean:(R()-0.5)*0.25,born:S.born+12+i*2}); } });
  [1.25,-1.6,3.1].forEach((phi,i)=>{ const q=at(phi,1.9); glowL[i].position.set(q[0],1.6,q[1]); });
}
const _bm=new THREE.Matrix4(), _bq=new THREE.Quaternion(), _bs=new V3(), _bp=new V3(), _be=new THREE.Euler();
const _bq2=new THREE.Quaternion(), _up=new V3(0,1,0), _ke=new THREE.Euler(0,0,0,'YXZ');
function placeBelow(h,s){
  const on=h>=99.99; LG.visible=pillarG.visible=on; underRing.visible=on;
  /* the view drops and pulls back a little, to hold both levels */
  const drop=ss(100,114,h); RM.dy=-2.1*drop; RM.dk=1+0.7*drop;
  underL.intensity=34*ss(102,112,h); fallL.intensity=4.5*ss(113.5,120,h); underRing.material.opacity=0.55*ss(100,106,h);
  fall2.visible=fall2B.visible=spray.visible=false; spoutG.visible=false; mist2.forEach(m=>{ m.material.opacity=0; });
  if(!on){ lampL.intensity=0; return; }
  /* the tray lowers from under the floor, widening as it goes */
  const g1=ss(100,112,h), fy=-(0.62+(DEEP-0.62)*g1), ts=KR*0.9/KT+(1-KR*0.9/KT)*g1; LG.position.y=fy; trayG.scale.set(ts,0.35+0.65*g1,ts);
  pillars.forEach(p=>{ p.scale.y=Math.max(0.02,-0.56-fy-0.02); });
  const lvl=lvlAt(h), wl=h>=115;
  pond.visible=wl; pond.position.y=lvl; pondU.uFall.value=ss(114.5,118,h);
  /* the fall goes on down from the foot of the back wall */
  if(h>=111){ spoutG.visible=true;
    const W=Math.max(0.5,fallW)*0.92, k=W.toFixed(3)+'|'+lastV.length; if(spoutG.userData.k!==k){ spoutG.userData.k=k; spoutG.children.forEach(m=>m.geometry.dispose()); spoutG.clear();
      const sp=backPath(s,W+0.16,-0.17), se=backPath(s,W+0.16,-0.34); for(let i=0;i<sp.length-1;i++){ segBox(sp[i],sp[i+1],0.36,0.07,-0.075,RM.mats.plinthMat,spoutG); segBox(se[i],se[i+1],0.02,0.014,-0.036,RM.mats.seamMat,spoutG); } } }
  if(h>=113){ const W=Math.max(0.5,fallW)*0.92, top=-0.04, full=fy+lvl, g=ss(113,115.5,h), bot=top+(full-top)*g;
    fall2.visible=fall2B.visible=true; fall2.geometry.dispose(); fall2.geometry=stripGeo(backPath(s,W,-0.36),W,top,bot,20,0.36*Math.sqrt(g));
    fall2B.geometry.dispose(); fall2B.geometry=stripGeo(backPath(s,W*1.03,-0.34),W*1.03,top,bot,20,0.27*Math.sqrt(g));
    [fall2,fall2B].forEach(m=>{ m.material.uniforms.uH.value=top-bot; m.material.uniforms.uW.value=W; });
    const mx=(hitA[0]+hitB[0])/2, mz=(hitA[1]+hitB[1])/2, mo=ss(115,121,h); fallL.position.set(mx+hitN[0]*0.6,full+0.7,mz+hitN[1]*0.6);
    mist2.forEach((m,i)=>{ const t=i===0?0.5:i===1?0.18:0.82; m.position.set(hitA[0]+(hitB[0]-hitA[0])*t+hitN[0]*0.25,full+0.3,hitA[1]+(hitB[1]-hitA[1])*t+hitN[1]*0.25); m.material.opacity=(i?0.1:0.16)*mo; m.scale.setScalar((i?1.5:2.3)*(0.7+W*0.22)); });
    spray.visible=mo>0; }
  /* rocks rise out of the water */
  const rn=[0,0,0];
  for(const r of rocksB){ const g=ss(r.born,r.born+8,h); if(g<=0) continue; const m=rockM[r.v];
    _bp.set(r.x,r.y-(r.s+0.4)*(1-g),r.z); _bq.setFromEuler(_be.set(r.rx,r.ry,0)); _bs.set(r.s*r.sx,r.s*r.sy,r.s*r.sz); _bm.compose(_bp,_bq,_bs); m.setMatrixAt(rn[r.v],_bm); m.setColorAt(rn[r.v],r.c); rn[r.v]++; }
  rockM.forEach((m,i)=>{ m.count=rn[i]; m.instanceMatrix.needsUpdate=true; if(m.instanceColor) m.instanceColor.needsUpdate=true; });
  /* which rocks stand in the water, and how wide at the waterline (for the foam round them) */
  { const big=[]; for(const r of rocksB){ const g=ss(r.born+3,r.born+8,h); if(g<=0||!wl) continue; const rv=r.s*r.sy*0.85, dz=lvl-r.y; if(Math.abs(dz)>=rv) continue;
      big.push([r.x,r.z,r.s*Math.max(r.sx,r.sz)*0.92*Math.sqrt(1-(dz/rv)*(dz/rv)),g]); }
    big.sort((a,b)=>b[2]-a[2]); pondU.uRock.value.forEach((v,i)=>{ const q=big[i]; if(q) v.set(q[0],q[1],q[2],q[3]); else v.set(0,0,0,0); }); }
  pondU.uRoomR.value=RM.R*KR; pondU.uRoomH.value=Math.max(0.5,-0.56-(fy+lvl));
  glowL.forEach(l=>{ l.position.y=lvl+1.3; l.intensity=16*ss(115,150,h); });
  /* reeds come up by the rocks (the leaves and flowers are set each frame, in runBelow: they ride the water) */
  let n=0;
  for(const r of reedsB){ const g=ss(r.born,r.born+12,h); if(g<=0) continue; _bp.set(r.x,0.12,r.z); _bq.setFromEuler(_be.set(r.lean,r.ry,r.lean*0.6)); _bs.set(1,r.h*g,1); _bm.compose(_bp,_bq,_bs); reedM.setMatrixAt(n,_bm); n++; }
  reedM.count=n; reedM.instanceMatrix.needsUpdate=true;
  /* bonsai grow slowly, pad by pad; the relics settle in */
  [[pine,'pine'],[maple,'maple'],[bloom,'bloom']].forEach(([o,k])=>{ const b=SITES[k].born, g=ss(b,b+55,h); o.g.visible=g>0.001; o.g.scale.setScalar(0.2+0.8*g);
    o.pads.forEach((p,i)=>{ const q=ss(b+6+i*5,b+26+i*5,h); p.visible=q>0.001; p.scale.copy(p.userData.s).multiplyScalar(q); }); });
  { const b=SITES.lantern.born, g=ss(b-4,b,h); lantern.g.visible=g>0.001; lantern.g.scale.set(1,g,1); lantern.lit=ss(b+1,b+3,h); }
  { const b=SITES.ring.born, g=ss(b,b+10,h); sring.g.visible=g>0.001; sring.g.position.y=-1.3*(1-g); sring.line.material.opacity=0.5*ss(b+12,b+16,h); }
  { const b=SITES.stones.born, g=ss(b,b+10,h); stones.g.visible=g>0.001; stones.g.position.y=0.02-1.4*(1-g); }
  /* where the lower workers go */
  lowSpots=[]; const add=(x,y,z,born)=>{ if(h>=born) lowSpots.push([x,fy+y,z]); };
  Object.entries(SITES).forEach(([k,S])=>add(S.x,(S.top||0)+(k==='pine'||k==='maple'||k==='bloom'?1.5:1.0),S.z,S.born+10));
  leavesB.forEach((l,i)=>{ if(i%6===0) add(l.x,lvl+0.5,l.z,l.born+8); }); add((hitA[0]+hitB[0])/2+hitN[0]*1.4,lvl+0.9,(hitA[1]+hitB[1])/2+hitN[1]*1.4,122); add(0,1.6,0,104);
}
function runBelow(dt){
  if(!LG.visible) return; const h=hours, fy=LG.position.y, lvl=lvlAt(h);
  /* spray thrown up where the fall lands */
  if(spray.visible){ for(let i=0;i<SPR_N;i++){ const sp=0.7+0.9*hash(i*3.1), p=(T*sp+hash(i*7.3))%1, t=hash(i*1.7+Math.floor(T*sp+hash(i*7.3))*0.37), v=0.5+0.7*hash(i*5.9), o=(0.05+0.75*p*v)*(hash(i*2.3)<0.25?-0.4:1);
      sprPos[i*3]=hitA[0]+(hitB[0]-hitA[0])*t+hitN[0]*o; sprPos[i*3+1]=fy+lvl+0.02+(1.5*p-1.9*p*p)*0.75*v; sprPos[i*3+2]=hitA[1]+(hitB[1]-hitA[1])*t+hitN[1]*o;
      const b=(1-p)*0.75; sprCol[i*3]=0.8*b; sprCol[i*3+1]=0.95*b; sprCol[i*3+2]=b; }
    sprGeo.attributes.position.needsUpdate=true; sprGeo.attributes.color.needsUpdate=true; }
  /* the lantern's flame */
  const lit=lantern.g.visible?(lantern.lit||0):0, fl=0.9+0.1*Math.sin(T*7.3)*Math.sin(T*3.1);
  lantern.fire.material.opacity=lit; lantern.glow.material.opacity=0.42*lit*fl; lampL.intensity=9*lit*fl;
  if(lit) lampL.position.set(lantern.g.position.x,fy+lantern.g.position.y+0.8,lantern.g.position.z);
  /* koi, slow, just under the surface; now and then one darts, leaps clear and comes down with a splash */
  const nk=h<172?0:Math.max(2,Math.round(KOI_N*ss(172,420,h))), JD=0.95, JV=1.9; koiM.count=nk; koiU.uLvl.value=lvl;
  if(nk&&h>=185){
    jumpIn-=dt; if(jumpIn<=0){ const q=KOI[Math.floor(Math.random()*nk)]; jumpIn=0.4;
      if(q.jt<0&&q.wind<=0&&clearAhead(q)){ q.wind=0.5; q.jh=(0.42+0.3*Math.random())*q.size; jumpIn=5+9*Math.random(); } }
    sipIn-=dt; if(sipIn<=0){ const q=KOI[Math.floor(Math.random()*nk)]; if(q.jt<0&&q.wind<=0) addRip(q.x,q.z,0.3); sipIn=2.5+4*Math.random(); } }
  const fa=koiGeo.attributes.aFish;
  for(let i=0;i<nk;i++){ const q=KOI[i], act=q.wind>0||q.jt>=0; q.b+=((act?1:0)-q.b)*Math.min(1,dt*(act?7:2.2));
    q.u+=q.dir*(q.sp+(JV/(wallDist(lastV,q.u)*q.lane)-q.sp)*q.b)*dt; q.tail+=dt*(3+15*q.b);
    const p0=koiAt(q,q.u), p1=koiAt(q,q.u+0.02*q.dir), yaw=Math.atan2(p1[0]-p0[0],p1[1]-p0[1]); q.x=p0[0]; q.z=p0[1];
    let y=lvl-0.055+0.012*Math.sin(T*0.7+q.ph), pitch=0;
    if(q.wind>0){ q.wind-=dt; if(q.wind<=0){ q.jt=0; splash(q.x,q.z,0.55,Math.sin(yaw)*JV,Math.cos(yaw)*JV,lvl); } }
    else if(q.jt>=0){ q.jt+=dt; const p=q.jt/JD;
      if(p>=1){ q.jt=-1; splash(q.x,q.z,1,Math.sin(yaw)*JV*0.5,Math.cos(yaw)*JV*0.5,lvl); }
      else { y+=q.jh*4*p*(1-p)+0.03; pitch=-Math.atan2(q.jh*4*(1-2*p)/JD,JV); } }
    _bp.set(q.x,y,q.z); _bq.setFromEuler(_ke.set(pitch,yaw,0)); _bs.setScalar(q.size); _bm.compose(_bp,_bq,_bs); koiM.setMatrixAt(i,_bm);
    fa.setXYZW(i,q.tail+q.ph,q.ph,1+0.9*q.b,0); }
  koiM.instanceMatrix.needsUpdate=true; fa.needsUpdate=true;
  /* the splash: drops fall back, the crown settles */
  for(let i=0;i<DROP_N;i++){ const d=DROPS[i]; if(d.l>0){ d.vy-=6.5*dt; d.x+=d.vx*dt; d.y+=d.vy*dt; d.z+=d.vz*dt; d.l-=dt*0.8; if(d.y<lvl&&d.vy<0) d.l=0; }
    const b=d.l>0?Math.min(1,d.l*2.5):0; drPos[i*3]=d.x; drPos[i*3+1]=d.l>0?d.y:-50; drPos[i*3+2]=d.z; drCol[i*3]=0.85*b; drCol[i*3+1]=0.97*b; drCol[i*3+2]=b; }
  drGeo.attributes.position.needsUpdate=true; drGeo.attributes.color.needsUpdate=true;
  CROWNS.forEach(c=>{ const a=(T-c.t0)/0.7; if(a<0||a>=1){ c.m.visible=false; return; } c.m.visible=true; const e=1-(1-a)*(1-a);
    c.m.scale.set((0.09+0.3*e)*c.pw,Math.max(0.001,0.5*c.pw*Math.pow(Math.sin(Math.PI*Math.min(1,a*1.15)),0.8)),(0.09+0.3*e)*c.pw); c.m.material.uniforms.uA.value=(1-a)*0.9; });
  /* lotus leaves ride the water: they lift and tip with the swell and with every ring that passes, and drift a little */
  let n=0;
  for(let i=0;i<leavesB.length;i++){ const l=leavesB[i], g=ss(l.born,l.born+9,h); if(g<=0){ l.y=null; continue; }
    const x=l.x+0.05*Math.sin(T*0.17+i*1.3), z=l.z+0.05*Math.cos(T*0.13+i*2.1), y0=surfAt(x,z), sx=(surfAt(x+0.2,z)-y0)/0.2, sz=(surfAt(x,z+0.2)-y0)/0.2;
    l.wx=x; l.wz=z; l.y=lvl+0.012+Math.max(-0.006,y0*0.7+0.014);
    _bp.set(x,l.y,z); _bq.setFromEuler(_be.set(sz*2.5,0,-sx*2.5)).multiply(_bq2.setFromAxisAngle(_up,l.ry+0.1*Math.sin(T*0.11+i))); _bs.set(l.s*g,1,l.s*g); _bm.compose(_bp,_bq,_bs); leafM.setMatrixAt(n,_bm); leafM.setColorAt(n,l.c); n++; }
  leafM.count=n; leafM.instanceMatrix.needsUpdate=true; if(leafM.instanceColor) leafM.instanceColor.needsUpdate=true;
  n=0; lotusGlow.forEach(sp=>{ sp.material.opacity=0; });
  for(const f of lotusB){ const g=ss(f.born,f.born+14,h), l=f.l; if(g<=0||l.y==null) continue; const x=l.wx+f.ox, z=l.wz+f.oz, y=l.y+0.04;
    _bp.set(x,y,z); _bq.setFromEuler(_be.set(0.05*Math.sin(T*0.6+f.ry),f.ry,0.05*Math.cos(T*0.5+f.ry))); _bs.set(f.s*(0.3+0.7*g),f.s*(0.5+0.5*g),f.s*(0.3+0.7*g)); _bm.compose(_bp,_bq,_bs);
    lotusM.setMatrixAt(n,_bm); lotusM.setColorAt(n,f.c); const sp=lotusGlow[n]; if(sp){ sp.position.set(x,y+0.11,z); sp.material.opacity=0.16*g; } n++; }
  lotusM.count=n; lotusM.instanceMatrix.needsUpdate=true; if(lotusM.instanceColor) lotusM.instanceColor.needsUpdate=true;
  /* the bonsai stir */
  [pine,maple,bloom].forEach((o,i)=>{ if(!o.g.visible) return; o.g.rotation.z=0.016*Math.sin(T*0.5+i*2.1); o.g.rotation.x=0.012*Math.sin(T*0.37+i*1.3);
    o.pads.forEach((pd,j)=>{ pd.position.y=pd.userData.y+0.012*Math.sin(T*0.9+j*1.7+i); }); });
  pondU.uLamp.value.set(lantern.g.position.x,lantern.g.position.z,0,lit*fl);
  /* fireflies; mist lying on the water */
  const nf=Math.round(LF_N*ss(215,330,h)); lfGeo.setDrawRange(0,nf);
  for(let i=0;i<nf;i++){ const a=hash(i*1.9)*TAU+T*(hash(i*4.3)-0.5)*0.08, r=wallDist(lastV,a)*(1.15+1.1*hash(i*2.7))+Math.sin(T*0.3+i)*0.3, ph=hash(i*6.1)*TAU;
    lfPos[i*3]=Math.sin(a)*r; lfPos[i*3+1]=lvl+0.3+1.5*hash(i*3.3)+Math.sin(T*0.5+ph)*0.2; lfPos[i*3+2]=Math.cos(a)*r;
    const b=0.06+0.94*Math.pow(Math.max(0,Math.sin(T*(0.5+hash(i*5.7))+ph)),10); lfCol[i*3]=0.9*b; lfCol[i*3+1]=b; lfCol[i*3+2]=0.6*b; }
  lfGeo.attributes.position.needsUpdate=true; lfGeo.attributes.color.needsUpdate=true;
  const mo=ss(460,490,h); pmist.forEach((q,i)=>{ const a=q.a+T*q.sp, r=wallDist(lastV,a)*q.k; q.s.position.set(Math.sin(a)*r,lvl+0.35,Math.cos(a)*r); q.s.material.opacity=mo*(0.035+0.015*Math.sin(T*0.2+i)); });
}

/* ---------- putting it together ---------- */
function rebuild(){
  const V=RM.V; if(!V||!V.length) return;
  if(V!==lastV){ lastV=V; plan=planFor(V); seedMoss(V); ringKey=''; bedKey=''; buildNooks(); buildTrees(); buildBelow(V); workers.forEach(w=>{ w.goal=null; }); }
  const h=hours, s=shellAt(h);
  RM.shellG.scale.set(s,1,s);
  buildRings(V,h); placeMoss(V,h,s); buildBeds(h,s); placeBlades(h,s); placeWater(h,s); placeSign(h,s);
  placeTrees(h,s); placeNooks(h,s); placePad(h,s); placeBelow(h,s);
  dirty=false;
}
/* a light that is off is taken out of the scene, so the room's surfaces do not pay for it until its stage comes */
const LAMPS=[underL,fallL,lampL,...glowL];
function update(dt,t){
  T+=dt; bladeU.uTime.value=T; waterU.uTime.value=T;
  if(RM.V!==lastV) dirty=true;
  if(dirty) rebuild();
  if(ringTip.visible) ringTip.material.opacity=0.6+0.35*Math.sin(T*5);
  trees.forEach(tr=>{ if(tr.g.visible) tr.leaves.rotation.y=Math.sin(T*0.4+tr.ph)*0.03; });
  runWorkers(dt,t); runFlies(); runSign(dt); runCraft(dt); runTraffic(); runBelow(dt);
  LAMPS.forEach(l=>{ const v=l.intensity>0.001; if(l.visible!==v) l.visible=v; });
  if(Lab) Lab.tick(dt);
}
function set(h){ h=clamp(+h||0,0,MAXH); if(h!==hours){ hours=h; dirty=true; } }

/* ---------- the lab's panel (grow-lab.html only) ---------- */
const STAGES=[[0,'the room as it is'],[0.01,'a ring of light, traced each hour'],[3,'moss at the table’s foot'],[5,'a worker'],
  [8,'beds along the walls · fireflies · the walls move out'],[12,'a neon sign: the rhoom’s name'],[15,'water down the back wall · a second worker'],
  [20,'the first tree'],[28,'a second tree'],[30,'the walls move out again'],[35,'rooms within, one by one'],[36,'a third tree'],[40,'a third worker'],
  [50,'a stone terrace outside · the tall fronds climb'],[58,'a lantern skiff comes and goes'],[60,'the walls move out a last time'],[70,'traffic in the distance'],
  [100,'the room is complete · a tray of stone lowers beneath it'],[113,'the fall breaks through to below'],[115,'water gathers'],[126,'rocks where the water lands'],[150,'a worker below'],
  [172,'koi; now and then one leaps'],[200,'lotus leaves'],[215,'fireflies below'],[230,'a bonsai pine on its rock'],[260,'a cairn'],[290,'a stone lantern, lit'],
  [300,'the first lotus opens · a second worker below'],[330,'a maple'],[400,'a ring of stone'],[430,'a blossom tree by the fall'],
  [460,'standing stones · mist on the water'],[500,'complete']];
const Lab=window.RH_GROW_LAB?(()=>{
  const css=document.createElement('style'); css.textContent=`
    #growLab{position:fixed;left:16px;top:76px;z-index:30;width:min(300px,calc(100vw - 32px));
      background:rgba(8,10,16,.72);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid rgba(191,227,255,.16);
      border-radius:14px;padding:12px 16px 10px;font-family:var(--mono,Kanit,sans-serif);color:#E9EFF7;text-transform:uppercase}
    #growLab .r{display:flex;align-items:center;gap:10px}
    #growLab b{font-weight:400;font-size:9px;letter-spacing:.3em;color:#A9B6C6}
    #growLab .v{font-size:15px;letter-spacing:.04em;margin-left:auto;font-variant-numeric:tabular-nums}
    #growLab .v i{display:block;margin:2px 0 0;font-style:normal;font-size:7.5px;letter-spacing:.2em;color:#A9B6C6;text-align:right}
    #growLab input{flex:1;accent-color:#BFE3FF;margin:10px 0 8px}
    #growLab button{font:inherit;font-size:8px;letter-spacing:.14em;color:#cfd8e4;background:transparent;border:1px solid rgba(191,227,255,.22);
      border-radius:999px;padding:5px 8px;cursor:pointer;text-transform:uppercase}
    #growLab button:hover,#growLab button.on{border-color:rgba(191,227,255,.6);color:#fff}
    #growLab .st{font-size:8px;letter-spacing:.16em;color:#A9B6C6;margin-top:8px;line-height:1.7}
    #growLab .st em{font-style:normal;color:#FFB070}`;
  document.head.appendChild(css);
  const el=document.createElement('div'); el.id='growLab';
  el.innerHTML='<div class="r"><b>grow lab</b><span class="v" id="glH"></span></div>'+
    '<input type="range" id="glS" min="0" max="1" step="0.0005">'+
    '<div class="r"><button id="glM">− 1 h</button><button id="glP">+ 1 h</button><button id="glP10">+ 10 h</button><button id="glPlay">play</button>'+
    '<button id="glShape" style="margin-left:auto">shape</button></div><div class="st" id="glSt"></div>';
  document.body.appendChild(el);
  const $=id=>document.getElementById(id), S=$('glS');
  /* the slider is logarithmic: the first hours get as much room as the last tens */
  const toH=x=>Math.pow(MAXH+1,x)-1, toX=h=>Math.log(h+1)/Math.log(MAXH+1);
  let play=false, shown=-1;
  const paint=()=>{ if(Math.abs(shown-hours)<1e-6) return; shown=hours; S.value=toX(hours);
    $('glH').innerHTML=(hours<10?hours.toFixed(1):Math.round(hours))+' H';
    let k=0; STAGES.forEach(([h0],i)=>{ if(hours>=h0) k=i; }); const nxt=STAGES[k+1];
    $('glSt').innerHTML='<em>●</em> '+STAGES[k][1]+(nxt?'<br>○ '+nxt[1]+' · at '+nxt[0]+' h':''); };
  S.addEventListener('input',()=>{ play=false; $('glPlay').classList.remove('on'); set(Math.round(toH(+S.value)*100)/100); paint(); });
  $('glM').onclick=()=>{ set(Math.max(0,hours-1)); paint(); };
  $('glP').onclick=()=>{ set(hours+1); paint(); };
  $('glP10').onclick=()=>{ set(hours+10); paint(); };
  $('glPlay').onclick=()=>{ play=!play; if(play&&hours>=MAXH-0.01) set(0); $('glPlay').classList.toggle('on',play); };
  $('glShape').onclick=()=>{ RM.setShape((RM.shape+1)%4); };
  el.addEventListener('keydown',e=>e.stopPropagation());
  paint();
  return{tick(dt){ if(play){ const x=Math.min(1,toX(hours)+dt/60); set(toH(x)); if(x>=1){ play=false; $('glPlay').classList.remove('on'); } } paint(); }};
})():null;

return{set,update,get hours(){ return hours; },G,LG,leap(){ jumpIn=0; },get T(){ return T; },skip(sec){ T+=sec; }};
};
