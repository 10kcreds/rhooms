/* Rhooms planets: the destination worlds (from planet-lab.html, the hybrid look). One copy, shared by
   the labs and the room. A plain script; it adds RhoomsPlanets(THREE), which returns PlanetKit:
   call PlanetKit() once per planet on show, each with its own little scene drawn into its own image.
   Split out of arrival-lab.html, 7 Nov 2026. */
window.RhoomsPlanets=function(THREE){
const V3=THREE.Vector3, TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ss=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
function rng(seed){ return()=>{ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed);
  t=t+Math.imul(t^t>>>7,61|t)^t; return((t^t>>>14)>>>0)/4294967296; }; }
const C=h=>new THREE.Color(h);
function radial(stops,size){
  const c=document.createElement('canvas'); c.width=c.height=size||128;
  const x=c.getContext('2d'), g=x.createRadialGradient(c.width/2,c.height/2,0,c.width/2,c.height/2,c.width/2);
  stops.forEach(s=>g.addColorStop(s[0],s[1])); x.fillStyle=g; x.fillRect(0,0,c.width,c.height);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t;
}
const GLOW=radial([[0,'rgba(255,255,255,1)'],[0.22,'rgba(255,255,255,0.72)'],[0.55,'rgba(255,255,255,0.18)'],[1,'rgba(255,255,255,0)']],160);
const SOFT=radial([[0,'rgba(255,255,255,0.9)'],[0.5,'rgba(255,255,255,0.22)'],[1,'rgba(255,255,255,0)']],256);

/* ================================================================ planets (from planet-lab.html, hybrid look)
   One kit per planet on show: each has its own little scene, drawn into its own image. */
function PlanetKit(){
  const scene=new THREE.Scene(), QS={has:()=>false}, look='hybrid'; let arrK=1;
const DEST=[
  {name:'TIDE',biome:'ocean',seed:11,   kind:'ocean world',   line:'A COLD BLUE SKIN OF CURRENTS OVER A ROSE CRYSTAL HEART.',
   cols:['#0A2A78','#19B8FF','#C8F6FF'], core:'ico',  coreCols:['#FF2FB8','#FF8AD8','#FFFFFF'], skin:'lat',  spin:0.06},
  {name:'EMBER',biome:'forge',seed:22,  kind:'forge world',   line:'A SCORCHED SHELL AROUND A YELLOW STAR OF FACETS, LOOPS OF FIRE RISING OFF IT.',
   cols:['#5A0A18','#FF4A1C','#FFB23C'], core:'oct',  coreCols:['#FFB000','#FFE070','#FFF4C8'], skin:'geo',  spin:0.05,
   fields:[{type:'arcs',c:['#FF3A1C','#FFB23C','#FFF0C0']}]},
  {name:'HALCYON',biome:'gas',seed:33,kind:'ringed giant',  line:'TEAL AND PEARL BANDS, A GOLD HEART, AND A RING IN LANES.',
   cols:['#08343A','#2CEBC4','#FFE9B0'], core:'dod',  coreCols:['#FF9A2C','#FFD08A','#FFFFFF'], skin:'lat',  spin:0.035, ring:['#FFB65A','#2CEBC4','#B58CFF']},
  {name:'VESPER',biome:'crystal',seed:44, kind:'night world',   line:'A VIOLET NET WITH A CYAN SPARK INSIDE, A SWIRL OF DUST ROUND IT.',
   cols:['#24095A','#8A3BFF','#FF7AF0'], core:'tet',  coreCols:['#00F0FF','#9AF8FF','#FFFFFF'], skin:'geo',  spin:0.045,
   fields:[{type:'disk',c:['#00E0FF','#8A3BFF','#FF7AF0']}]},
  {name:'VERDANCE',biome:'ocean',seed:55,kind:'garden world', line:'A GREEN SKIN THAT GLINTS, A MAGENTA CUBE BENEATH, MOTES IN ORBIT.',
   cols:['#06301A','#39FF14','#E6FFB0'], core:'box',  coreCols:['#FF1FD2','#FF9AE8','#FFFFFF'], skin:'lat',  spin:0.055,
   fields:[{type:'swarm',c:['#39FF14','#E6FFB0','#FF9AE8']}]}
];

/* ---------------------------------------------------------------- the generator
   One number in, one planet out, always the same planet for the same number. */
function hex(h,s,l,maxY){ /* hsl -> #rrggbb, darkened until it is no brighter than maxY */
  h=((h%360)+360)%360;
  const f=(L)=>{ const a=s*Math.min(L,1-L), g=n=>{ const k=(n+h/30)%12; return L-a*Math.max(-1,Math.min(k-3,9-k,1)); }; return[g(0),g(8),g(4)]; };
  let c=f(l); for(let i=0;i<20&&maxY&&(0.2126*c[0]+0.7152*c[1]+0.0722*c[2])>maxY;i++){ l*=0.94; c=f(l); }
  return '#'+c.map(v=>Math.round(clamp(v,0,1)*255).toString(16).padStart(2,'0')).join('');
}
const HUES=[[15,'RED'],[38,'ORANGE'],[55,'GOLD'],[80,'LIME'],[140,'GREEN'],[172,'TEAL'],[195,'CYAN'],[225,'BLUE'],[255,'INDIGO'],[280,'VIOLET'],[310,'MAGENTA'],[340,'ROSE'],[361,'RED']];
const hueName=h=>{ h=((h%360)+360)%360; return HUES.find(x=>h<x[0])[1]; };
const SOLID={ico:'CRYSTAL',oct:'STAR OF FACETS',dod:'TWELVE-SIDED HEART',tet:'SPARK',box:'CUBE'};
const SYL=['ka','ve','lo','ri','tha','mor','sel','dra','quen','ny','os','ae','lun','ix','pe','zar','cy','on','umb','ra','tes','vi','hal','cor','ei','nd','su','rel','ost','a','e','io'];
function gen(seed){
  let x=seed+0x9E3779B9|0; x=Math.imul(x^x>>>16,0x85EBCA6B); x=Math.imul(x^x>>>13,0xC2B2AE35); x^=x>>>16;
  const r=rng(x), pick=a=>a[Math.floor(r()*a.length)];
  let nm=''; for(let t=0;t<30;t++){ nm=''; const ns=2+(r()<0.35?1:0); for(let i=0;i<ns;i++) nm+=pick(SYL);
    if(nm.length>=4&&nm.length<=9&&!/[aeiouy]{3}|[^aeiouy]{3}|([aeiouy])\1|(.)\2\2/.test(nm)) break; }
  nm=nm.toUpperCase(); if(r()<0.22) nm+=' '+pick(['II','III','IV','VII','IX']);
  /* palette: a skin hue, then a core hue that answers it */
  const h=r()*360, warm=(h<70||h>320);
  const cols=[hex(h+(r()-0.5)*30,0.9,0.16,0.05), hex(h,1,0.55,0.62), hex(h+(r()-0.5)*110,0.9,0.84,0.85)];
  const harm=pick([180,150,210,120,240,180]), hc=h+harm+(r()-0.5)*40;
  const coreCols=[hex(hc,1,0.56,0.5), hex(hc+8,1,0.76,0.72), hex(hc,1,0.95,0.92)];
  const third=h+(harm>180?-1:1)*(60+r()*40);
  const skin=pick(['lat','geo','band']), dust=pick(['even','even','bands','lands','lands']), core=pick(['ico','oct','dod','tet','box']);
  const D={name:nm,cols,coreCols,skin,dust,core,spin:0.03+r()*0.035,coreK:0.38+r()*0.16,seed};
  /* extras: a ring or a disk (never both), and sometimes a second field */
  const fc=[hex(h,1,0.55,0.6),hex(third,1,0.7,0.75),hex(hc,1,0.85,0.85)];
  const roll=r(); const fields=[];
  if(roll<0.18) D.ring=[hex(h+20,1,0.6,0.6),hex(third,1,0.6,0.6),hex(hc,1,0.75,0.75)];
  else if(roll<0.36) fields.push({type:'disk',c:fc});
  if(r()<0.5) fields.push({type:pick(['rise','arcs','swarm','swarm']),c:pick([fc,[cols[1],cols[2],coreCols[1]],[coreCols[0],coreCols[1],cols[2]]])});
  D.fields=fields;
  /* words */
  const has=t=>fields.some(f=>f.type===t);
  D.kind=D.ring?'ringed giant':dust==='bands'?'banded giant':dust==='lands'?pick(['continent world','island world','shelf world'])
    :has('arcs')?'storm world':has('rise')?'venting world':has('swarm')?'shepherd world':has('disk')?'disc world':pick(['quiet world','glass world','still world']);
  const pat={even:'SKIN',bands:'BANDED SKIN',lands:'SKIN OF LANDS'}[dust];
  const an=w=>(/^[AEIOU]/.test(w)?'AN ':'A ')+w;
  let line=an(hueName(h)+' '+pat)+' OVER '+an(hueName(hc)+' '+SOLID[core]);
  const tail=[]; if(D.ring) tail.push('A RING IN LANES'); if(has('disk')) tail.push('A SWIRL OF DUST ROUND IT');
  if(has('rise')) tail.push('EMBERS DRIFTING OFF IT'); if(has('arcs')) tail.push('LOOPS OF LIGHT RISING OFF IT'); if(has('swarm')) tail.push('MOTES IN ORBIT');
  D.line=line+(tail.length?', '+tail.join(', '):'')+'.';
  return D;
}
const planetAt=i=>i<DEST.length?DEST[i]:gen(i);
const R=1;
const T={value:0}, PX={value:600}, ARR={value:0}, LDIR={value:new V3(-0.62,0.42,0.66).normalize()};
const CHUNK=`uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2; uniform float uAxis; uniform float uR; uniform float uLit;
  uniform float uA; uniform float uK; uniform float uArr; uniform float uTime; uniform vec3 uL;
  vec3 grad(vec3 p){ float t=uAxis<0.5?clamp(p.y/uR*0.5+0.5,0.0,1.0):clamp((length(p.xz)/uR-1.45)/0.85,0.0,1.0);
    return t<0.5?mix(uC0,uC1,t*2.0):mix(uC1,uC2,t*2.0-1.0); }
  float shade(vec3 p){ vec3 n=normalize(p); vec3 nw=normalize(mat3(modelMatrix)*n);
    float d=clamp(dot(nw,uL),0.0,1.0); float f=normalize(normalMatrix*n).z;
    float back=f<0.0?mix(1.0,0.3,clamp(-f*3.0,0.0,1.0)):1.0;
    float lit=mix(1.0,0.3+1.0*d,uLit); float rim=pow(1.0-abs(f),3.0)*0.55*uLit;
    return (lit+rim)*back; }`;
function uni(o,A){ return{uC0:{value:C(o.c[0])},uC1:{value:C(o.c[1])},uC2:{value:C(o.c[2])},uAxis:{value:o.axis||0},uR:{value:o.r||R},
  uLit:{value:o.lit},uA:A,uK:{value:o.k},uArr:ARR,uTime:T,uL:LDIR,uPx:PX,uSize:{value:o.size||0.012}}; }
function dustMat(o,A){
  const hy=!!o.hy, U=hy?Object.assign(solidUni(o.hy,A),uni(o,A)):uni(o,A);
  return new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:CHUNK+(hy?NOISE+FEAT:'float feat(vec3 d){ return 1.0; }')+`uniform float uPx; uniform float uSize; attribute vec4 aR; varying vec3 vCol;
      void main(){
        /* a fifth of the dust glints: dark most of the time, then a sharp spike */
        float s=aR.x<0.2+0.12*uArr?pow(abs(sin(uTime*(0.6+aR.y*1.7)+aR.z*60.0)),14.0):0.0;
        float fe=feat(position);
        float b=shade(position)*(0.5+0.5*aR.w)*(1.0+0.28*uArr)*(1.0+3.2*s)*fe;
        vCol=grad(position)*b*uA*uK;
        vec4 mv=modelViewMatrix*vec4(position,1.0);
        float ps=uSize*(0.7+aR.w*0.9)*(1.0+1.4*s)*(0.75+0.25*min(fe,1.6))*uPx/(-mv.z);
        gl_PointSize=max(1.0,ps); vCol*=min(1.0,ps*ps);   /* smaller than a pixel: dimmer, not bigger */
        gl_Position=projectionMatrix*mv; }`,
    fragmentShader:`varying vec3 vCol; void main(){ float r=length(gl_PointCoord-0.5)*2.0; if(r>1.0) discard;
      gl_FragColor=vec4(vCol*exp(-r*r*3.5)*(1.0-r)*1.7,1.0); }`});
}
function lineMat(o,A){
  return new THREE.ShaderMaterial({uniforms:uni(o,A),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:CHUNK+`varying vec3 vCol;
      void main(){ vCol=grad(position)*shade(position)*uA*uK*(1.0+0.3*uArr);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader:`varying vec3 vCol; void main(){ gl_FragColor=vec4(vCol,1.0); }`});
}
/* floating fields: every point is placed by the shader from its random numbers and the time */
const FIELD={disk:0,rise:1,arcs:2,swarm:3};
function fieldMat(o,A,seed){
  const u=uni(o,A); u.uMode={value:FIELD[o.type]}; u.uSeed={value:(seed%997)*0.137}; u.uN={value:o.n||1};
  return new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:CHUNK+`uniform float uPx; uniform float uSize; uniform float uMode; uniform float uSeed; uniform float uN;
      attribute vec4 aR; attribute vec4 aS; varying vec3 vCol;
      float h1(float n){ return fract(sin(n*127.1+uSeed*3.7)*43758.5453); }
      vec3 sph(float u,float v){ float z=u*2.0-1.0, a=v*6.28318, s=sqrt(max(0.0,1.0-z*z)); return vec3(cos(a)*s,z,sin(a)*s); }
      vec3 rotA(vec3 p,vec3 ax,float a){ return p*cos(a)+cross(ax,p)*sin(a)+ax*dot(ax,p)*(1.0-cos(a)); }
      vec3 g3(float t){ t=clamp(t,0.0,1.0); return t<0.5?mix(uC0,uC1,t*2.0):mix(uC1,uC2,t*2.0-1.0); }
      void main(){
        vec3 p; float b=1.0, t=0.0, sz=1.0;
        if(uMode<0.5){
          /* disk: a swirl, the inside turning faster than the outside, breathing up and down */
          float u=aR.x, rr=uR*(1.3+1.5*pow(u,1.2)), w=0.32*pow(1.3*uR/rr,1.5);
          float a=aR.y*6.28318+uTime*w, br=1.0+0.012*sin(uTime*0.8+aR.z*30.0);
          float th=(aR.z-0.5)*(0.03+0.12*u)*uR*(1.0+0.3*sin(uTime*1.4+aR.w*20.0+rr*3.0));
          p=vec3(cos(a)*rr*br,th,sin(a)*rr*br);
          t=u; b=(0.6+0.4*sin(uTime*(1.0+aS.x*2.0)+aS.y*40.0))*(1.0-0.45*u);
        } else if(uMode<1.5){
          /* rise: embers leave the skin, curl a little, and fade */
          float life=fract(uTime*0.11*(0.6+aR.y*0.8)+aR.x);
          vec3 d=rotA(sph(aR.z,aR.w),vec3(0.0,1.0,0.0),life*0.9);
          p=d*uR*(1.03+life*1.5);
          t=life; b=pow(1.0-life,2.0)*smoothstep(0.0,0.06,life)*1.7; sz=1.0-life*0.55;
        } else if(uMode<2.5){
          /* arcs: loops between two points on the skin; each loop lives a while, fades, and reappears elsewhere */
          float n=floor(aR.x*uN);
          float cyc=uTime*0.05*(0.7+h1(n*3.1)*0.6)+h1(n*7.7), env=sin(3.14159*fract(cyc));
          float k=n+floor(cyc)*17.0;
          vec3 A=sph(0.1+0.8*h1(k*1.3),h1(k*2.9));
          vec3 tg=normalize(cross(A,abs(A.y)<0.9?vec3(0.0,1.0,0.0):vec3(1.0,0.0,0.0))); tg=rotA(tg,A,h1(k*9.1)*6.28318);
          float span=0.22+0.38*h1(k*5.3), s=fract(uTime*0.16*(0.6+aR.y)+aR.z), arc=sin(3.14159*s);
          float hgt=uR*(0.12+0.38*h1(k*4.4))*arc;
          p=normalize(rotA(A,tg,span*s))*(uR+hgt)+(aS.xyz-0.5)*0.025*uR;
          t=hgt/(uR*0.5); b=pow(arc,1.2)*env*1.7; sz=0.7+0.6*arc;
        } else {
          /* swarm: streams of motes, each stream on its own tilted orbit, bright at the head */
          float n=floor(aR.x*uN), rr=uR*(1.35+1.2*h1(n*1.7));
          vec3 ax=normalize(mix(vec3(0.0,1.0,0.0),sph(h1(n*2.3),h1(n*3.9)),0.55+0.4*h1(n*8.8)));
          vec3 e=normalize(cross(ax,abs(ax.y)<0.9?vec3(1.0,0.0,0.0):vec3(0.0,0.0,1.0)));
          float w=0.42*pow(1.35*uR/rr,1.5)*(h1(n*4.2)<0.2?-1.0:1.0);
          float a=uTime*w+h1(n*5.1)*6.28318-sign(w)*aR.y*(0.25+0.6*h1(n*8.2));
          p=rotA(e,ax,a)*rr+(aS.xyz-0.5)*uR*0.06*(0.25+aR.y);
          t=h1(n*6.6); b=pow(1.0-aR.y,1.6)*1.5; sz=1.0-0.5*aR.y;
        }
        float s=aR.w<0.15?pow(abs(sin(uTime*(0.7+aS.z*1.6)+aS.w*50.0)),14.0):0.0;
        vCol=g3(t)*shade(p)*b*uA*uK*(1.0+2.5*s);
        vec4 mv=modelViewMatrix*vec4(p,1.0);
        float ps=uSize*(0.7+aS.w*0.9)*sz*(1.0+1.2*s)*uPx/(-mv.z);
        gl_PointSize=max(1.0,ps); vCol*=min(1.0,ps*ps);
        gl_Position=projectionMatrix*mv; }`,
    fragmentShader:`varying vec3 vCol; void main(){ float r=length(gl_PointCoord-0.5)*2.0; if(r>1.0) discard;
      gl_FragColor=vec4(vCol*exp(-r*r*3.5)*(1.0-r)*1.7,1.0); }`});
}
function field(F,r,A,seed){
  const n={disk:9000,rise:3200,arcs:3600,swarm:3400}[F.type], P=new Float32Array(n*3), aR=new Float32Array(n*4), aS=new Float32Array(n*4);
  for(let i=0;i<n*4;i++){ aR[i]=r(); aS[i]=r(); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(P,3));
  g.setAttribute('aR',new THREE.BufferAttribute(aR,4)); g.setAttribute('aS',new THREE.BufferAttribute(aS,4));
  const m=new THREE.Points(g,fieldMat({type:F.type,c:F.c,lit:0.55,k:{disk:0.8,rise:0.9,arcs:1.0,swarm:1.0}[F.type],
    size:{disk:0.015,rise:0.02,arcs:0.018,swarm:0.017}[F.type],n:{arcs:9,swarm:26}[F.type]},A,seed));
  m.frustumCulled=false; return m;
}
/* ================================================================ the solid look
   The same planet as a lit body instead of a hologram: a noise surface in one of four
   biomes, a cloud layer, an atmosphere glow at the limb, and a ring the planet shadows.
   Biome and its numbers come from the planet's own seed, so a world looks the same every time. */
const NOISE=`vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;} vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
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
    return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3))); }
  float fbm(vec3 p){ float a=0.5,s=0.0; for(int i=0;i<5;i++){ s+=a*snoise(p); p=p*2.03+vec3(1.7,-0.4,2.3); a*=0.5; } return s; }`;
const BIOME={ocean:0,forge:1,gas:2,crystal:3};
const FEAT=`uniform float uType,uSea,uBandF; uniform vec3 uOff;
  float feat(vec3 p){ vec3 d=normalize(p), q=d+uOff;
    if(uType<0.5){ float h=fbm(q*1.6); return 0.12+0.85*smoothstep(uSea-0.015,uSea+0.015,h)+1.3*exp(-abs(h-uSea)*45.0); }
    if(uType<1.5){ float crust=snoise(q*3.2+vec3(uTime*0.01,0.0,0.0)), det=abs(snoise(q*9.5-vec3(0.0,uTime*0.02,0.0)));
      return 0.15+1.9*(1.0-smoothstep(0.03,0.16,det))*smoothstep(-0.3,0.5,crust); }
    if(uType<2.5){ float lat=asin(clamp(d.y,-1.0,1.0)); float flow=snoise(q*vec3(2.2,5.8,2.2)+vec3(uTime*0.012,0.0,uTime*0.008));
      return 0.25+1.25*smoothstep(-0.2,0.9,sin(lat*uBandF+flow*2.2)); }
    return 0.2+1.9*(1.0-smoothstep(0.025,0.14,abs(snoise(q*10.0+vec3(0.0,uTime*0.02,0.0))))); }`;
function solidSpec(D){
  if(D._solid) return D._solid;
  const r=rng((D.seed||D.name.length*7919)^0x5EED), c=new THREE.Color(D.cols[1]), hsl={}; c.getHSL(hsl);
  const warm=hsl.h<0.11||hsl.h>0.93;
  let b=D.biome||(D.dust==='lands'?'ocean':D.dust==='bands'||D.ring?'gas':warm?'forge':r()<0.5?'crystal':'ocean');
  return D._solid={type:BIOME[b],biome:b,sea:b==='ocean'?-0.08+r()*0.2:0,bandF:10+r()*16,off:new V3(r()*40,r()*40,r()*40),
    cloud:b==='ocean'?0.45+r()*0.5:b==='gas'?0:r()<0.3?0.3:0, bump:b==='gas'?0:b==='crystal'?0.5:b==='forge'?0.35:0.25};
}
function solidUni(D,A){ const S=solidSpec(D);
  return{uType:{value:S.type},uSea:{value:S.sea},uBandF:{value:S.bandF},uOff:{value:S.off},uBump:{value:S.bump},uCloud:{value:S.cloud},
    uC0:{value:C(D.cols[0])},uC1:{value:C(D.cols[1])},uC2:{value:C(D.cols[2])},uC3:{value:C(D.coreCols[0])},uC4:{value:C(D.coreCols[1])},
    uAtm:{value:C(D.cols[1]).lerp(C(D.cols[2]),0.35)},uL:LDIR,uA:A,uTime:T}; }
const SOLID_V=`varying vec3 vD; varying vec3 vLo; varying vec3 vVo; uniform vec3 uL;
  void main(){ vD=position; vec4 w=modelMatrix*vec4(position,1.0); mat3 inv=transpose(mat3(modelMatrix));
    vLo=normalize(inv*uL); vVo=normalize(inv*(cameraPosition-w.xyz)); gl_Position=projectionMatrix*viewMatrix*w; }`;
function surfaceMat(D,A,hy){
  const u=solidUni(D,A); u.uHy={value:hy?0.26:1};
  return new THREE.ShaderMaterial({uniforms:u,transparent:!!hy,depthWrite:!hy,blending:hy?THREE.AdditiveBlending:THREE.NormalBlending,
    vertexShader:SOLID_V,
    fragmentShader:NOISE+`uniform float uType,uSea,uBandF,uBump,uA,uTime,uHy; uniform vec3 uOff,uC0,uC1,uC2,uC3,uC4,uAtm;
      varying vec3 vD; varying vec3 vLo; varying vec3 vVo;
      vec3 facetDir(vec3 d){ vec3 st=floor(d*7.0+0.5)/7.0; return normalize(mix(d,st,0.68)); }
      float height(vec3 d){ vec3 q=d+uOff;
        if(uType<0.5) return max(fbm(q*1.6),uSea);
        if(uType<1.5) return fbm(q*2.6)-0.6*(1.0-smoothstep(0.03,0.16,abs(snoise(q*9.5))));
        if(uType<2.5) return 0.0;
        return snoise(facetDir(d)*4.7+uOff); }
      void main(){
        vec3 d=normalize(vD), q=d+uOff; vec3 base; vec3 em=vec3(0.0); float spec=0.0;
        if(uType<0.5){
          /* oceans and lands, ice at the poles */
          float h=fbm(q*1.6), land=smoothstep(uSea-0.015,uSea+0.015,h);
          vec3 ocean=mix(uC0*0.55,uC1*0.6,smoothstep(uSea-0.3,uSea,h));
          vec3 ground=mix(mix(uC2,uC3,0.35)*0.42,uC2*0.75,smoothstep(uSea+0.05,uSea+0.45,h))*(0.75+0.5*fbm(q*7.0));
          base=mix(ocean,ground,land); spec=1.0-land;
          float ice=smoothstep(0.8,0.88,abs(d.y)+0.07*fbm(q*3.0)); base=mix(base,mix(vec3(0.8,0.88,0.95),uC2,0.25),ice); spec*=1.0-ice;
          em=uC4*exp(-abs(h-uSea)*90.0)*0.35*(1.0-ice);          /* a thin glow along the coasts */
        } else if(uType<1.5){
          /* a dark crust cracked open, molten light in the cracks */
          float crust=snoise(q*3.2+vec3(uTime*0.01,0.0,0.0)), det=abs(snoise(q*9.5-vec3(0.0,uTime*0.02,0.0)));
          float crack=(1.0-smoothstep(0.03,0.16,det))*smoothstep(-0.3,0.5,crust);
          base=mix(uC0*0.18,uC0*0.55,crust*0.5+0.5);
          em=mix(uC1,uC2,crack)*crack*1.5+uC2*pow(max(0.0,snoise(q*17.0+uTime*0.08)),7.0)*0.8;
        } else if(uType<2.5){
          /* bands warped by flow, with storm cells */
          float lat=asin(clamp(d.y,-1.0,1.0));
          float flow=snoise(q*vec3(2.2,5.8,2.2)+vec3(uTime*0.012,0.0,uTime*0.008)), fine=snoise(q*vec3(3.0,12.0,3.0)-vec3(uTime*0.02,0.0,0.0));
          float b=sin(lat*uBandF+flow*2.2+fine*0.6);
          base=mix(uC0*0.6,uC1*0.62,b*0.5+0.5); base=mix(base,uC2*0.8,smoothstep(0.55,0.98,b)*0.55);
          float storm=smoothstep(0.5,0.9,snoise(q*4.3+vec3(0.0,uTime*0.01,0.0)))*(1.0-smoothstep(0.6,0.95,abs(d.y)));
          base=mix(base,uC3*0.8,storm*0.55); base*=mix(1.0,0.7,smoothstep(0.7,1.0,abs(d.y)));
        } else {
          /* flat facets with seams of light between them */
          vec3 fd=facetDir(d); float facet=floor((snoise(fd*4.7+uOff)*0.5+0.5)*7.0)/7.0;
          float seam=1.0-smoothstep(0.025,0.14,abs(snoise(q*10.0+vec3(0.0,uTime*0.02,0.0))));
          base=mix(uC0*0.35,uC1*0.7,facet); base=mix(base,uC2*0.8,smoothstep(0.6,0.96,facet)*0.6);
          em=uC3*seam*(0.5+0.9*smoothstep(0.5,0.95,abs(d.y))); spec=0.6;
        }
        /* bump: the normal tilts down the slope of the height */
        vec3 n=d;
        if(uBump>0.0){ vec3 t1=normalize(cross(d,vec3(0.0,1.0,0.001))), t2=cross(d,t1); float e=0.006, h0=height(d);
          float hx=height(normalize(d+t1*e)), hy=height(normalize(d+t2*e)); n=normalize(d-(t1*(hx-h0)+t2*(hy-h0))/e*uBump*0.06); }
        vec3 L=normalize(vLo), V=normalize(vVo);
        float ndl=dot(n,L), diff=max(ndl,0.0), term=smoothstep(-0.25,0.45,dot(d,L));
        vec3 c=base*(0.035+diff*1.1)*mix(0.25,1.0,term);
        c+=spec*pow(max(dot(n,normalize(L+V)),0.0),70.0)*0.55*uAtm*term;
        float fres=pow(1.0-max(dot(d,V),0.0),3.0);
        c+=uAtm*fres*0.55*(0.15+0.85*term);
        c+=em*(1.0-0.35*term);                                  /* what glows by itself shows on the night side too */
        gl_FragColor=vec4(c*uA*uHy,1.0); }`});
}
function cloudMat(D,A){
  return new THREE.ShaderMaterial({uniforms:solidUni(D,A),transparent:true,depthWrite:false,
    vertexShader:SOLID_V,
    fragmentShader:NOISE+`uniform float uCloud,uA,uTime; uniform vec3 uOff,uAtm; varying vec3 vD; varying vec3 vLo; varying vec3 vVo;
      void main(){ vec3 d=normalize(vD), q=d+uOff*1.3;
        float f=fbm(q*2.4+vec3(uTime*0.006,0.0,0.0)+0.4*fbm(q*5.0));
        float a=smoothstep(0.05,0.45,f)*uCloud*(1.0-0.6*smoothstep(0.75,1.0,abs(d.y)));
        float l=max(dot(d,normalize(vLo)),0.0);
        vec3 c=mix(vec3(1.0),uAtm,0.18)*(0.03+1.0*l);
        float edge=pow(max(dot(d,normalize(vVo)),0.0),0.5);
        gl_FragColor=vec4(c,a*edge*uA); }`});
}
function atmoMat(D,A){
  /* lit from the side the sun is on, fading out from the limb */
  const u=solidUni(D,A); u.uRw={value:1}; u.uRa={value:1.12}; u.uCw={value:new V3()};
  return new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.BackSide,
    vertexShader:`varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader:`uniform vec3 uAtm,uL,uCw; uniform float uRw,uRa,uA; varying vec3 vW;
      void main(){ vec3 dir=normalize(vW-cameraPosition), oc=uCw-cameraPosition; float tc=dot(oc,dir);
        vec3 cp=cameraPosition+dir*tc-uCw; float b=length(cp);
        float k=1.0-smoothstep(uRw,uRw*uRa,b); k=pow(k,2.2);
        float lit=0.12+0.88*smoothstep(-0.35,0.6,dot(normalize(cp),uL));
        gl_FragColor=vec4(uAtm*k*lit*0.9*uA,1.0); }`});
}
function ringSolidMat(D,A){
  const u=solidUni(D,A); u.uR0={value:C(D.ring[0])}; u.uR1={value:C(D.ring[1])}; u.uR2={value:C(D.ring[2])}; u.uCw={value:new V3()}; u.uRw={value:1};
  return new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,side:THREE.DoubleSide,
    vertexShader:`varying vec3 vP; varying vec3 vW; void main(){ vP=position; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader:NOISE+`uniform vec3 uR0,uR1,uR2,uL,uCw,uOff; uniform float uRw,uA; varying vec3 vP; varying vec3 vW;
      void main(){ float r=length(vP.xy), u=clamp((r-1.45)/0.85,0.0,1.0);
        float lanes=0.45+0.55*pow(abs(sin(u*26.0)),0.6)*(0.7+0.3*snoise(vec3(u*60.0,uOff.x,0.0)));
        float gap=1.0-smoothstep(0.0,0.012,0.025-abs(u-0.585));
        float edge=smoothstep(0.0,0.05,u)*smoothstep(1.0,0.9,u);
        vec3 col=u<0.5?mix(uR0,uR1,u*2.0):mix(uR1,uR2,u*2.0-1.0);
        /* the planet's shadow across the ring */
        vec3 oc=uCw-vW; float t=dot(oc,uL); float sh=t>0.0?smoothstep(uRw*0.97,uRw*1.03,length(oc-uL*t)):1.0;
        float a=lanes*gap*edge*0.75;
        gl_FragColor=vec4(col*(0.08+0.92*sh)*0.85*uA,a*uA); }`});
}
function buildSolid(D,root,shell,A,hy){
  const S=solidSpec(D);
  const surf=new THREE.Mesh(new THREE.SphereGeometry(R,160,120),surfaceMat(D,A,hy)); shell.add(surf);
  let clouds=null;
  if(S.cloud>0&&!hy){ clouds=new THREE.Mesh(new THREE.SphereGeometry(R*1.018,128,96),cloudMat(D,A)); clouds.renderOrder=1; root.add(clouds); }
  const atmo=new THREE.Mesh(new THREE.SphereGeometry(R*1.12,96,64),atmoMat(D,A)); atmo.renderOrder=2; root.add(atmo);
  let ring=null;
  if(D.ring&&!hy){ ring=new THREE.Group(); ring.rotation.set(0.38,0,0.18); root.add(ring);
    const m=new THREE.Mesh(new THREE.RingGeometry(R*1.45,R*2.3,256,1),ringSolidMat(D,A)); m.rotation.x=-Math.PI/2; m.renderOrder=3; ring.add(m); }
  return{clouds,atmo,ring};
}

function points(pos,r,mat){
  const n=pos.length/3, aR=new Float32Array(n*4); for(let i=0;i<n*4;i++) aR[i]=r();
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('aR',new THREE.BufferAttribute(aR,4));
  const p=new THREE.Points(g,mat); p.frustumCulled=false; return p;
}
function lines(pos,mat){ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  const l=new THREE.LineSegments(g,mat); l.frustumCulled=false; return l; }
function solid(k,r){ return k==='ico'?new THREE.IcosahedronGeometry(r,0):k==='oct'?new THREE.OctahedronGeometry(r,0):k==='dod'?new THREE.DodecahedronGeometry(r,0)
  :k==='tet'?new THREE.TetrahedronGeometry(r,0):new THREE.BoxGeometry(r*1.2,r*1.2,r*1.2); }

function build(D,seed){
  const r=rng(seed), A={value:0}, root=new THREE.Group(), shell=new THREE.Group(), core=new THREE.Group();
  root.add(shell,core); scene.add(root);
  let heart=null, SO=null;
  const hy=look==='hybrid';
  if(look!=='holo') SO=buildSolid(D,root,shell,A,hy);
  if(look!=='solid'){
  /* skin: wire */
  const W=[];
  if(D.skin==='lat'){
    for(let i=1;i<10;i++){ const la=-Math.PI/2+i*Math.PI/10, y=Math.sin(la)*R, rr=Math.cos(la)*R;
      for(let j=0;j<96;j++){ const a=j/96*TAU, b=(j+1)/96*TAU; W.push(Math.cos(a)*rr,y,Math.sin(a)*rr,Math.cos(b)*rr,y,Math.sin(b)*rr); } }
    for(let m=0;m<12;m++){ const a=m/12*TAU;
      for(let j=0;j<48;j++){ const p=-Math.PI/2+j/48*Math.PI, q=p+Math.PI/48;
        W.push(Math.cos(p)*Math.cos(a)*R,Math.sin(p)*R,Math.cos(p)*Math.sin(a)*R,Math.cos(q)*Math.cos(a)*R,Math.sin(q)*R,Math.cos(q)*Math.sin(a)*R); } }
  } else if(D.skin==='band'){ /* gas-giant lines: many latitude rings, no meridians */
    for(let i=1;i<22;i++){ const la=-Math.PI/2+i*Math.PI/22, y=Math.sin(la)*R, rr=Math.cos(la)*R;
      for(let j=0;j<96;j++){ const a=j/96*TAU, b=(j+1)/96*TAU; W.push(Math.cos(a)*rr,y,Math.sin(a)*rr,Math.cos(b)*rr,y,Math.sin(b)*rr); } }
  } else { const e=new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(R,2)).attributes.position.array; for(let i=0;i<e.length;i+=3){ const v=new V3(e[i],e[i+1],e[i+2]).setLength(R); W.push(v.x,v.y,v.z); } }
  shell.add(lines(W,lineMat({c:D.cols,lit:1,k:hy?0.4:0.75},A)));
  /* skin: dust, a touch of depth either side of the surface */
  /* the dust can lie evenly, in latitude bands, or crowd into lands (a few random waves summed) */
  const waves=[]; for(let i=0;i<6;i++){ const d=new V3(r()-0.5,r()-0.5,r()-0.5).normalize(); waves.push([d,2+r()*4,r()*TAU]); }
  const bf=6+r()*10, bp=r()*TAU, thr=-0.2+r()*0.5;
  const keep=(x,y,z)=>{ if(D.dust==='bands') return r()<0.18+0.82*Math.pow(0.5+0.5*Math.sin(y*bf+bp+0.35*Math.sin(Math.atan2(z,x)*2)),2);
    if(D.dust==='lands'){ let f=0; for(const[d,k,p] of waves) f+=Math.sin((d.x*x+d.y*y+d.z*z)*k+p); return f/2.4>thr?true:r()<0.07; }
    return true; };
  const N=15000, P=new Float32Array(N*3);
  for(let i=0;i<N;){ const u=r()*2-1, a=r()*TAU, s=Math.sqrt(1-u*u), x=Math.cos(a)*s, z=Math.sin(a)*s;
    if(!keep(x,u,z)) continue; const rr=R*(0.985+r()*0.03);
    P[i*3]=x*rr; P[i*3+1]=u*rr; P[i*3+2]=z*rr; i++; }
  shell.add(points(P,r,dustMat({c:D.cols,lit:1,k:hy?0.72:1.0,size:0.02,hy:hy?D:null},A)));
  /* core: a different solid, edges plus dust on its faces crowding the corners */
  const CR=R*(D.coreK||0.46), G=solid(D.core,CR), E=new THREE.EdgesGeometry(G).attributes.position.array;
  core.add(lines(Array.from(E),lineMat({c:D.coreCols,lit:0.25,k:hy?0.26:1.25,r:CR},A)));
  const tri=G.toNonIndexed().attributes.position.array, area=[]; let tot=0; const a3=new V3(), b3=new V3(), c3=new V3();
  for(let i=0;i<tri.length;i+=9){ a3.fromArray(tri,i); b3.fromArray(tri,i+3); c3.fromArray(tri,i+6);
    tot+=b3.clone().sub(a3).cross(c3.clone().sub(a3)).length()/2; area.push(tot); }
  const M=4200, Q=new Float32Array(M*3), p=new V3();
  for(let i=0;i<M;i++){ const x=r()*tot; let f=area.findIndex(v=>v>=x); if(f<0) f=area.length-1;
    a3.fromArray(tri,f*9); b3.fromArray(tri,f*9+3); c3.fromArray(tri,f*9+6);
    let u=r(), v=r(); if(u+v>1){ u=1-u; v=1-v; }
    p.copy(a3).addScaledVector(b3.clone().sub(a3),u).addScaledVector(c3.clone().sub(a3),v);
    const corner=[a3,b3,c3][Math.floor(r()*3)]; p.lerp(corner,Math.pow(r(),3)*0.75);
    Q.set([p.x,p.y,p.z],i*3); }
  core.add(points(Q,r,dustMat({c:D.coreCols,lit:0.25,k:hy?0.13:0.95,r:CR,size:0.016},A)));
  heart=new THREE.Sprite(new THREE.SpriteMaterial({map:GLOW,color:C(D.coreCols[0]),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:0}));
  heart.scale.setScalar(R*0.9); if(hy) heart=null; else root.add(heart);
  }
  /* a faint halo in the planet's middle colour, behind everything */
  const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:SOFT,color:C(D.cols[1]),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:0}));
  halo.scale.setScalar(R*3.6); halo.renderOrder=-1; root.add(halo);
  /* ring: dust in lanes with a gap */
  let ring=SO?SO.ring:null;
  if(D.ring&&!ring){ ring=new THREE.Group(); root.add(ring); ring.rotation.set(0.38,0,0.18);
    const K=9000, Z=[]; while(Z.length<K*3){ const u=r(); const lane=0.35+0.65*Math.pow(Math.abs(Math.sin(u*26)),0.6);
      if(u>0.56&&u<0.61) continue; if(r()>lane) continue;
      const rr=R*(1.45+0.85*u), a=r()*TAU; Z.push(Math.cos(a)*rr,(r()-0.5)*0.025,Math.sin(a)*rr); }
    ring.add(points(Z,r,dustMat({c:D.ring,lit:0.6,k:1.0,axis:1,size:0.016},A))); }
  /* floating fields: arcs and embers ride the skin; disks and swarms keep their own plane */
  const orbit=new THREE.Group(); orbit.rotation.set(0.38,0,0.18); root.add(orbit);
  (D.fields||[]).forEach(F=>(F.type==='arcs'||F.type==='rise'?shell:orbit).add(field(F,r,A,seed)));
  return{D,root,shell,core,ring,orbit,heart,halo,SO,A,a:QS.has('snap')?1:0,goal:1,tilt:0.18+r()*0.2};
}

function step(P,dt,t){
  P.a+=(P.goal-P.a)*Math.min(1,dt*(P.goal?1.6:3)); P.A.value=ss(0,1,P.a);
  /* the skin turns one way; the core the other, three times faster, with a slow tumble */
  P.shell.rotation.y+=dt*P.D.spin; P.core.rotation.y-=dt*P.D.spin*3.2; P.core.rotation.x+=dt*P.D.spin*0.9;
  if(P.ring) P.ring.rotation.y+=dt*P.D.spin*0.5;
  P.orbit.rotation.y+=dt*P.D.spin*0.3;
  P.root.rotation.z=P.tilt; P.root.scale.setScalar(0.9+0.1*ss(0,1,P.a));
  if(P.heart) P.heart.material.opacity=P.A.value*(0.2+0.06*Math.sin(t*1.3)+0.12*arrK);
  P.halo.material.opacity=P.A.value*(P.SO?0.035:0.06+0.03*arrK);
  if(P.SO){ if(P.SO.clouds) P.SO.clouds.rotation.y+=dt*P.D.spin*1.25;
    /* the atmosphere and ring shadow need the planet's centre and size in the world */
    const s=P.root.scale.x; P.SO.atmo.material.uniforms.uCw.value.setFromMatrixPosition(P.root.matrixWorld); P.SO.atmo.material.uniforms.uRw.value=R*s;
    if(P.SO.ring){ const u=P.SO.ring.children[0].material.uniforms; u.uCw.value.setFromMatrixPosition(P.root.matrixWorld); u.uRw.value=R*s; } }
}
  ARR.value=1;
  return{scene,T,PX,ARR,LDIR,gen,planetAt,build,step};
}

return PlanetKit;
};
