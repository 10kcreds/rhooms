/* Rhooms worlds (second pass, worlds lab 10 Nov 2026; in the room since 10 Nov). The first pass is backups/worlds.v1.js.
   RhoomsWorlds(THREE) returns WorldKit; WorldKit() gives {scene,T,PX,KEY,RIM,gen,build,step}, one per planet on show.
   WorldKit.look(seed) / RhoomsWorldNames.look(seed): name, kind, palette and line without building anything (chips, chart, dust);
   RhoomsWorldNames.titanLook(seed): the same place as a titan (build() switches to it when D.rare is set).
   - round worlds are spheres traced per pixel (exact soft edge at any size); relief is in the light
   - a world is a recipe: one of ten bodies x one of 16 neon palettes x its own numbers, plus moons, rings and particles
   - giants: 35% ringed; rings carry lanes, a gap, twinkling grains, the planet's shadow, and shade the planet in turn
   - particles on the GPU: dust rings, sparks, field arcs, trails, fireflies, prominences
   - titans: four set pieces (shattered, corona, hollow, storm)
   Planet radius 1 in its own scene; P.ext is how far its rings, moons and fields reach. Colour premultiplied, alpha 1 where solid. */
window.RhoomsWorldNames=(function(){
function hash(s){ let x=(s|0)+0x9E3779B9|0; x=Math.imul(x^x>>>16,0x85EBCA6B); x=Math.imul(x^x>>>13,0xC2B2AE35); return (x^x>>>16)>>>0; }
function rng(seed){ return()=>{ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed);
  t=t+Math.imul(t^t>>>7,61|t)^t; return((t^t>>>14)>>>0)/4294967296; }; }
const s2l=c=>c<0.04045?c*0.0773993808:Math.pow(c*0.9478672986+0.0521327014,2.4);
const l2s=c=>c<0.0031308?c*12.92:1.055*Math.pow(c,0.41666)-0.055;
function turn(hex,a){ const n=parseInt(hex.slice(1),16), r0=s2l((n>>16&255)/255), g0=s2l((n>>8&255)/255), b0=s2l((n&255)/255);
  const k=0.57735, ca=Math.cos(a), sa=Math.sin(a), d=(r0+g0+b0)*k;
  const r=r0*ca+(k*b0-k*g0)*sa+k*d*(1-ca), g=g0*ca+(k*r0-k*b0)*sa+k*d*(1-ca), b=b0*ca+(k*g0-k*r0)*sa+k*d*(1-ca);
  const h=v=>Math.round(Math.max(0,Math.min(255,l2s(Math.max(0,Math.min(1,v)))*255))).toString(16).padStart(2,'0');
  return '#'+h(r)+h(g)+h(b); }

/* the palettes: dark base, body, light, glow. Spread round the whole wheel */
const PALS=[
  {n:'abyss',      c:['#041634','#1466C8','#7FE8FF','#3CF2FF']},
  {n:'orchid',     c:['#1A0428','#8A1FC4','#F08CFF','#FF3DD6']},
  {n:'acid',       c:['#06200E','#2E8F2A','#C8FF6A','#9DFF2E']},
  {n:'gold',       c:['#241406','#A8641A','#FFD98A','#FFB52E']},
  {n:'mint',       c:['#04221E','#1FA88C','#B8FFE8','#3DFFC4']},
  {n:'coral',      c:['#2A0A10','#C2413C','#FFB49A','#FF6A5A']},
  {n:'frost',      c:['#0C1A2A','#6C9CC4','#F2FBFF','#9EF0FF']},
  {n:'rose',       c:['#22040F','#9C1848','#FF9EC4','#FF4D8D']},
  {n:'ultraviolet',c:['#0A0630','#4B2DC8','#B9A8FF','#7C5CFF']},
  {n:'ember',      c:['#1C0702','#A3350C','#FFB070','#FF7A1E']},
  {n:'lagoon',     c:['#04201F','#1E7C78','#E8D79A','#46E0C4']},
  {n:'venom',      c:['#12062A','#5D2A9E','#D9FF8A','#B6FF3A']},
  {n:'dusk',       c:['#200818','#B23A5C','#FFC08A','#FF8A4D']},
  {n:'arc',        c:['#050A1C','#2448A8','#CFE0FF','#4D8DFF']},
  {n:'jade',       c:['#061C14','#2C7A55','#FFC2DD','#FF6FB5']},
  {n:'citrine',    c:['#1C1A04','#8C8A18','#FFF7A8','#E6FF3D']}
];
/* the bodies. kind is what the label says; a giant is 'ringed giant' when it has one */
const BODIES=[
  {kind:'ocean world',  w:1,lines:['A COLD SEA UNDER DRIFTING CLOUD.','DEEP WATER, LIT FROM BELOW.','CURRENTS THAT CIRCLE THE WHOLE WORLD.','NO SHORE ANYWHERE ON IT.']},
  {kind:'furnace world',w:1,lines:['A CRUST CRACKED OPEN OVER FIRE.','RIVERS OF LIGHT ACROSS A BLACK SHELL.','IT GLOWS ON ITS NIGHT SIDE.']},
  {kind:'gas giant',    w:1.3,lines:['BANDS OF STORM UNDER A HIGH HAZE.','A SLOW GIANT OF WIND AND CLOUD.','WEATHER OLDER THAN THE STARS AROUND IT.']},
  {kind:'crystal world',w:0.8,lines:['FACETS THAT CATCH THE STARLIGHT.','A NET WITH LIGHT RUNNING IN ITS SEAMS.','GLASS PLAINS UNDER A THIN BRIGHT SKY.']},
  {kind:'cratered world',w:1,lines:['OLD GROUND, STRUCK A THOUSAND TIMES.','SOME OF ITS CRATERS STILL HOLD LIGHT.','NO AIR, ONLY SCARS.']},
  {kind:'shell world',  w:0.8,lines:['A CRACKED SHELL OVER A LIT HEART.','LIGHT RISES THROUGH THE BREAKS IN ITS CRUST.','TWO WORLDS, ONE INSIDE THE OTHER.']},
  {kind:'ember world',  w:0.8,lines:['A BURNT WORLD THAT WILL NOT GO OUT.','VENTS BREATHE SPARKS INTO THE DARK.','ASH PLAINS AND SMOULDERING PITS.']},
  {kind:'hollow world', w:0.5,lines:['A LATTICE OF STONE AROUND A STAR OF ITS OWN.','YOU CAN SEE STRAIGHT THROUGH IT.','SOMETHING SHINES AT ITS CENTRE.']},
  {kind:'veil world',   w:0.9,lines:['CLOUD ALL THE WAY DOWN.','LIGHTNING WALKS ITS NIGHT SIDE.','A STORM THAT NEVER ENDS.']},
  {kind:'ice world',    w:0.9,lines:['A FROZEN SEA, LINED WITH CRACKS.','CURTAINS OF LIGHT OVER THE POLES.','IT SHINES LIKE A COLD LAMP.']},
  /* mirror worlds are rolled on their own (below), so adding them left every other world as it was */
  {kind:'mirror world', w:0,lines:['A MIRROR SHELL WITH LIGHT IN EVERY EDGE.','INSIDE, THE LIGHT GOES ON FOREVER.','A LATTICE OF LIGHT THAT NEVER ENDS.']}
];
/* mirror worlds: lab only until approved (worlds-lab.html sets RH_WORLDS_LAB) */
const MIRROR=!!window.RH_WORLDS_LAB;
const RINGED={kind:'ringed giant',lines:['BANDS OF STORM, AND A RING IN LANES.','A SLOW GIANT WITH A WIDE PALE RING.','ITS RING CASTS A SHADOW ACROSS IT.']};
const KINDS=[...BODIES.map(b=>({kind:b.kind})),{kind:RINGED.kind}];
const RING_SHARE=0.35, WSUM=BODIES.reduce((a,b)=>a+b.w,0);
/* the name: two or three syllables, as the old planet kit made them (kit/planets.js), now and then a numeral */
const SYL=['ka','ve','lo','ri','tha','mor','sel','dra','quen','ny','os','ae','lun','ix','pe','zar','cy','on','umb','ra','tes','vi','hal','cor','ei','nd','su','rel','ost','a','e','io'];
function name(seed){
  let x=seed+0x9E3779B9|0; x=Math.imul(x^x>>>16,0x85EBCA6B); x=Math.imul(x^x>>>13,0xC2B2AE35); x^=x>>>16;
  const r=rng(x), pick=a=>a[Math.floor(r()*a.length)];
  let nm=''; for(let t=0;t<30;t++){ nm=''; const ns=2+(r()<0.35?1:0); for(let i=0;i<ns;i++) nm+=pick(SYL);
    if(nm.length>=4&&nm.length<=9&&!/[aeiouy]{3}|[^aeiouy]{3}|([aeiouy])\1|(.)\2\2/.test(nm)) break; }
  nm=nm.charAt(0).toUpperCase()+nm.slice(1); if(r()<0.22) nm+=' '+pick(['II','III','IV','VII','IX']);
  return nm;
}
const looks=new Map();
function look(seed){
  let L=looks.get(seed); if(L) return L;
  const r=rng(hash(seed)^0x51ED27);
  let u=r()*WSUM, b=0; while(b<BODIES.length-1&&u>=BODIES[b].w){ u-=BODIES[b].w; b++; }
  if(MIRROR&&rng(hash(seed)^0xB0B5)()<0.05) b=10;
  const pi=Math.floor(r()*PALS.length), hue=(r()-0.5)*0.28, pal=PALS[pi].c.map(c=>turn(c,hue));
  const off=[r()*80-40,r()*80-40,r()*80-40];
  let P=[0,0,0,0], Q=[0,0,0,0], ring=null;
  if(b===0) P=[0, r()*0.22, 0.3+r()*0.9, 0];
  if(b===1) P=[2.4+r()*1.8, r(), 0, 0];
  if(b===2){ P=[8+r()*18, 0.4+r()*1.4, 0.4+r()*0.6, 0];
    if(r()<0.6){ const la=(r()-0.5)*1.1, lo=r()*Math.PI*2; Q=[Math.cos(la)*Math.cos(lo),Math.sin(la),Math.cos(la)*Math.sin(lo),0.12+r()*0.16]; }
    if(r()<RING_SHARE){ const ri=1.25+r()*0.3; ring=[ri, Math.min(2.15,ri+0.35+r()*0.5), r()*100, 30+r()*60]; } }
  if(b===3) P=[2.6+r()*2.4, 0, 0, 0];
  if(b===4) P=[2.6+r()*1.6, r()<0.5?0.12+r()*0.18:0, 0, 0];          /* crater scale, share of craters that glow */
  if(b===5) P=[2.0+r()*1.5, 0.03+r()*0.05, 0.88+r()*0.05, 0];          /* plate scale, crack width, inner radius */
  if(b===6) P=[2.8+r()*2.2, r(), 0, 0];                                     /* vent spacing, vent size */
  if(b===7) P=[8+r()*6, 0.022+r()*0.02, 0, 0];                      /* lattice scale, bar thickness */
  if(b===8) P=[0, 0, 0, 0];
  if(b===10) P=[Math.floor(r()*5), r()<0.45?1:0, 0.36+r()*0.12, 0];   /* shape, a turning shape inside (the tesseract), its size */
  if(b===9) P=[3+r()*3, 0.68+r()*0.2, 0.6+r()*0.8, 0];                 /* crack scale, aurora latitude, aurora strength */
  /* a thin ring now and then on a smaller world */
  if(!ring&&[0,4,5,9].includes(b)&&r()<0.08){ const ri=1.3+r()*0.2; ring=[ri,ri+0.15+r()*0.2,r()*100,60+r()*50]; }
  /* a second, tilted ring on a quarter of the ringed giants */
  let ring2=null; if(b===2&&ring&&r()<0.25){ const ri=1.2+r()*0.35; ring2=[ri,ri+0.12+r()*0.14,r()*100,50+r()*60,0.35+r()*0.5]; }
  /* moons: a third of worlds, half the giants; one to three */
  const moons=[]; if(b!==7&&r()<(b===2?0.5:0.3)){ const n=1+Math.floor(r()*r()*3);
    for(let i=0;i<n;i++) moons.push({size:0.06+r()*0.09,d:1.5+i*0.22+r()*0.15,inc:(r()-0.5)*0.7,ph:r()*6.283,sp:(0.05+r()*0.1)*(r()<0.15?-1:1),tone:r()}); }
  /* particles: a dust ring, sparks from vents, motes on field lines, a trail shed away from the sun, fireflies inside */
  const f=rng(hash(seed)^0xF00D), fx={};
  if(!ring&&b!==7&&f()<(b===2?0.3:0.15)){ const ri=1.32+f()*0.3; fx.dust=[ri,ri+0.12+f()*0.3]; }
  if(b===6) fx.motes=1500; else if(b===1&&f()<0.4) fx.motes=800; else if(b===4&&P[1]>0&&f()<0.5) fx.motes=400;
  if((b===9&&f()<0.5)||(b===1&&f()<0.25)||(b===2&&f()<0.15)) fx.arcs=1.55+f()*0.35;
  if((b===6&&f()<0.4)||(b===8&&f()<0.25)||(b===0&&f()<0.15)) fx.trail=1;
  if(b===5||b===7) fx.swarm=b===7?900:1000;
  const B=ring&&b===2?RINGED:BODIES[b];
  let ext=ring?ring[1]+0.05:1.3; if(ring2) ext=Math.max(ext,ring2[1]+0.05); moons.forEach(m=>ext=Math.max(ext,m.d+m.size+0.05));
  if(fx.dust) ext=Math.max(ext,fx.dust[1]+0.05); if(fx.arcs) ext=Math.max(ext,fx.arcs+0.05);
  L={preset:b,body:b,pal:pi,palName:PALS[pi].n,hue,off,P,Q,ringR:ring,ring:!!ring,ring2,moons,fx,
    kind:B.kind,base:pal[0],mid:pal[1],light:pal[2],glow:pal[3],cols:[pal[1],pal[3],pal[2]],
    spin:0.03+r()*0.04,tilt:(r()-0.5)*0.5,open:0.18+r()*0.4,
    name:name(seed),line:B.lines[Math.floor(r()*B.lines.length)],ext};
  if(looks.size>4000) looks.clear(); looks.set(seed,L); return L;
}
/* titans: their own set pieces, never seen on an ordinary world. Same name and palette as the place's look */
const TITANS=[
  {kind:'shattered titan',lines:['A WORLD BROKEN OPEN AROUND ITS FIRE.','ITS PIECES STILL DRIFT APART, SLOWLY.','THE CORE SHINES THROUGH THE GAPS.']},
  {kind:'corona titan',   lines:['A WORLD WEARING A CROWN OF LIGHT.','ARCS OF FIRE LEAP FROM ITS SURFACE.','IT BURNS LIKE A SMALL SUN.']},
  {kind:'hollow titan',   lines:['A CAGE OF STONE AROUND A STAR.','TWO SHELLS, TURNING AGAINST EACH OTHER.','IT BREATHES, VERY SLOWLY.']},
  {kind:'storm titan',    lines:['ONE STORM, WIDER THAN WORLDS.','AN EYE THAT HAS NEVER CLOSED.','TWO RINGS, AND MOONS IN ITS WEATHER.']}
];
const tlooks=new Map();
function titanLook(seed){
  let T=tlooks.get(seed); if(T) return T;
  const L=look(seed), r=rng(hash(seed)^0x717A), k=Math.floor(r()*4), fx={};
  let body, P=[0,0,0,0], Q=[0,0,0,0], ringR=null, ring2=null, moons=[], ext=1.3;
  if(k===0){ body=12; P=[0,0,0,1.6]; fx.dust=[1.5,1.95]; fx.motes=1400; ext=2.0; }
  if(k===1){ body=12; P=[0,0,0,0.75]; fx.arcs=2.2+r()*0.2; fx.loops=1600; fx.motes=1200; ext=fx.arcs+0.1; }
  if(k===2){ body=7; P=[8+r()*4, 0.028+r()*0.01, 1, 0]; fx.swarm=2000; fx.dust=[1.4,1.85]; ext=1.9; }
  if(k===3){ body=2; P=[14+r()*10, 0.8+r()*0.8, 0.7+r()*0.3, 0];
    const la=(r()<0.5?1:-1)*(0.15+r()*0.2), lo=r()*6.283; Q=[Math.cos(la)*Math.cos(lo),Math.sin(la),Math.cos(la)*Math.sin(lo),0.42+r()*0.1];
    const ri=1.3+r()*0.15; ringR=[ri,ri+0.55+r()*0.2,r()*100,40+r()*40]; ring2=[1.22+r()*0.2,0,r()*100,60+r()*40,0.4+r()*0.4]; ring2[1]=ring2[0]+0.12+r()*0.1;
    const n=2+Math.floor(r()*2); for(let i=0;i<n;i++) moons.push({size:0.07+r()*0.07,d:2.05+i*0.17,inc:(r()-0.5)*0.5,ph:r()*6.283,sp:0.04+r()*0.06,tone:r()});
    ext=2.05+(n-1)*0.17+0.2; }
  const B=TITANS[k];
  T=Object.assign({},L,{rare:1,titan:k,body,preset:body,P,Q,ringR,ring:!!ringR,ring2,moons,fx,kind:B.kind,line:B.lines[Math.floor(r()*B.lines.length)],ext,spin:L.spin*0.6});
  if(tlooks.size>500) tlooks.clear(); tlooks.set(seed,T); return T;
}
const TITAN='titan';
return{KINDS,BODIES,PALS,TITANS,look,titanLook,name,hash,TITAN};
})();

window.RhoomsWorlds=function(THREE){
const Names=window.RhoomsWorldNames;

const COMMON=`
uniform vec3 uOff;
vec3 mod289(vec3 x){ return x-floor(x*(1.0/289.0))*289.0; }
vec4 mod289(vec4 x){ return x-floor(x*(1.0/289.0))*289.0; }
vec4 permute(vec4 x){ return mod289(((x*34.0)+1.0)*x); }
vec4 taylorInvSqrt(vec4 r){ return 1.79284291400159-0.85373472095314*r; }
float saturate(float v){ return clamp(v,0.0,1.0); }
float snoise(vec3 v){
  v+=uOff;
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx); vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g;
  vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy); vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx; vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_); vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw); vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3))); p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m*=m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
float fbm4(vec3 p){ float s=0.0,a=0.5; for(int i=0;i<4;i++){ s+=a*snoise(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=0.5; } return s*1.07; }
vec3 hash33(vec3 p){ p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))); return fract(sin(p)*43758.5453123); }
/* nearest and second-nearest cell distances */
vec2 vor(vec3 x){ vec3 i=floor(x), f=fract(x); float d1=8.0, d2=8.0;
  for(int a=-1;a<=1;a++) for(int b=-1;b<=1;b++) for(int c=-1;c<=1;c++){ vec3 g=vec3(float(a),float(b),float(c)); vec3 r=g+hash33(i+g)*0.9-f; float d=dot(r,r);
    if(d<d1){ d2=d1; d1=d; } else if(d<d2) d2=d; }
  return vec2(sqrt(d1),sqrt(d2)); }
vec3 rotAx(vec3 v,vec3 k,float a){ float c=cos(a), s=sin(a); return v*c+cross(k,v)*s+k*dot(k,v)*(1.0-c); }
/* tone: keeps hue and saturation (neon stays neon), only the very brightest go toward white */
vec3 toScreen(vec3 c){ c=max(c,vec3(0.0)); float m=max(max(c.r,c.g),c.b); float k=m>1e-5?(1.0-exp(-m*1.35))/m:1.35;
  vec3 o=c*k; o=mix(o,vec3(max(max(o.r,o.g),o.b)),smoothstep(1.4,4.0,m)*0.5); return pow(o,vec3(1.0/2.2)); }
uniform vec4 uRing;   /* inner, outer (planet radii), seed, lane frequency; outer 0 = none */
float ringDens(float r){ if(uRing.y<=0.0) return 0.0; float x=(r-uRing.x)/(uRing.y-uRing.x); if(x<0.0||x>1.0) return 0.0;
  float e=smoothstep(0.0,0.05,x)*smoothstep(1.0,0.88,x);
  float l1=0.5+0.5*sin(r*uRing.w+sin(r*7.0+uRing.z)*1.5), l2=0.5+0.5*sin(r*uRing.w*2.7+uRing.z*2.0);
  float gp=0.2+fract(uRing.z*0.37)*0.6, g=1.0-0.93*exp(-pow((x-gp)/0.028,2.0));
  return e*g*(0.22+0.5*l1+0.28*l2); }
`;

/* each body: albedo, light of its own, shine, and a height for the relief */
const BODY=`
uniform float uK; uniform vec3 uB,uM,uL,uG; uniform vec4 uP,uQ;
struct Srf{ vec3 alb; vec3 emi; vec3 nite; float spec; float h; };
Srf srf0(){ Srf o; o.alb=vec3(0.0); o.emi=vec3(0.0); o.nite=vec3(0.0); o.spec=0.0; o.h=0.0; return o; }
Srf ocean(vec3 d,float t){ Srf o=srf0();
  vec3 w=vec3(snoise(d*1.4+vec3(0.0,t*0.02,0.0)),snoise(d*1.4+vec3(5.2,1.3,t*0.02)),0.0);
  float cur=fbm4(d*2.3+w*0.7+vec3(t*0.01,0.0,0.0));
  vec3 c=mix(uB*0.7,uM,smoothstep(-0.55,0.55,cur));
  c=mix(c,uG*0.55,smoothstep(0.45,0.85,cur)*0.35);
  float st=snoise(d*vec3(5.0,11.0,5.0)+w*1.2+vec3(0.0,0.0,t*0.03)); c+=uG*0.08*pow(max(st,0.0),3.0);
  float cl=fbm4(d*vec3(3.2,5.5,3.2)+w*1.4+vec3(t*0.025,0.0,0.0)); float cov=smoothstep(0.6-uP.y,0.88-uP.y*0.5,cl*0.5+0.5)*0.85;
  o.alb=mix(c,mix(uL,vec3(1.0),0.35)*0.85,cov*0.9); o.spec=(1.0-cov)*0.8; o.h=cov*0.004;
  float polar=smoothstep(0.55,0.95,abs(d.y)), wave=0.5+0.5*sin(atan(d.z,d.x)*7.0+snoise(d*6.0+t*0.1)*2.0+t*0.3);
  o.emi=uG*polar*pow(wave,3.0)*0.7*uP.z; return o; }
Srf furnace(vec3 d,float t){ Srf o=srf0();
  vec2 v=vor(d*uP.x+vec3(snoise(d*3.0)*0.25,0.0,0.0)); float e=v.y-v.x;
  float crust=fbm4(d*3.0);
  float crack=1.0-smoothstep(0.0,0.05+0.08*uP.y,e);
  float fine=(1.0-smoothstep(0.0,0.07,abs(snoise(d*11.0+vec3(0.0,t*0.02,0.0)))))*smoothstep(-0.2,0.6,crust)*0.6;
  float heat=max(crack,fine), pulse=0.75+0.25*sin(t*0.8+snoise(d*4.0)*4.0);
  o.alb=mix(uB*0.4,uM*0.45,smoothstep(-0.6,0.8,crust))*(1.0-heat*0.85);
  o.emi=mix(uG,uL*1.3,heat*heat)*heat*1.7*pulse+uG*pow(max(snoise(d*18.0+t*0.1),0.0),6.0)*0.8;
  o.h=smoothstep(0.0,0.14,e)*0.025+crust*0.012; o.spec=0.12; return o; }
Srf giant(vec3 d,float t){ Srf o=srf0();
  vec3 dd=d; float r=99.0;
  if(uQ.w>0.0){ vec3 sc=normalize(uQ.xyz); r=length(d-sc)/uQ.w; dd=rotAx(d,sc,exp(-r*r)*3.2+exp(-r*r*4.0)*2.0); }
  float warp=fbm4(dd*vec3(1.8,4.5,1.8)+vec3(t*0.012,0.0,-t*0.01));
  float y=dd.y+warp*uP.y*0.035, bands=y*uP.x;
  float v=0.5+0.5*sin(bands+sin(bands*0.37+1.3)*1.6), v2=0.5+0.5*sin(bands*2.7+warp*1.2);
  float fine=snoise(dd*vec3(3.0,48.0,3.0)+vec3(t*0.02,0.0,0.0));
  vec3 c=mix(uB,uM,smoothstep(0.1,0.65,v)); c=mix(c,uL,smoothstep(0.5,0.95,v*v2)*uP.z); c+=uG*0.12*smoothstep(0.85,1.0,v2)*(1.0-v);
  c*=0.9+0.12*fine;
  float core=exp(-r*r*2.2), eye=exp(-pow((r-0.9)*2.4,2.0));
  c=mix(c,uL,core*0.55); c+=uG*eye*0.3;
  c*=mix(1.0,0.6,smoothstep(0.72,1.0,abs(d.y)));
  o.alb=c; o.emi=uG*core*0.12; o.spec=0.05; o.h=0.0; return o; }

/* craters: a bowl and a raised rim round each cell's point; some hold light */
vec2 craterF(vec3 x,float share){ vec3 i=floor(x), f=fract(x); float h=0.0, g=0.0;
  for(int a=-1;a<=1;a++) for(int b=-1;b<=1;b++) for(int c=-1;c<=1;c++){ vec3 cg=vec3(float(a),float(b),float(c)); vec3 hh=hash33(i+cg);
    float R=0.16+0.3*hh.z, q=length(cg+hh*0.8+0.1-f)/R;
    if(q<1.8){ h+=((q<1.0?(q*q-1.0)*0.7:0.0)+exp(-pow((q-1.0)*3.2,2.0))*0.35)*R; if(hh.y<share&&q<0.8) g=max(g,1.0-q/0.8); } }
  return vec2(h,g); }
Srf cratered(vec3 d,float t){ Srf o=srf0();
  vec2 c1=craterF(d*uP.x,uP.y), c2=craterF(d*uP.x*3.1+7.0,uP.y*0.6);
  float n=fbm4(d*2.2), h=c1.x+c2.x*0.45;
  vec3 a=mix(uB*1.5,mix(uM,uL,0.3)*0.75,smoothstep(-0.5,0.6,n));
  a*=0.75+0.5*saturate(h*3.0+0.6);
  o.alb=a; o.h=(c1.x/uP.x+c2.x/(uP.x*3.1))*0.35+n*0.008; o.spec=0.03;
  float g=max(c1.y,c2.y*0.8);
  o.emi=mix(uG,uL*1.2,g*g)*g*g*1.5*(0.85+0.15*sin(t*1.3+d.x*20.0)); return o; }
Srf ember(vec3 d,float t){ Srf o=srf0();
  float ash=fbm4(d*2.6);
  vec2 v=vor(d*uP.x); float zone=smoothstep(-0.45,0.35,snoise(d*1.8+3.0)), vr=(0.16+0.14*uP.y)*(0.55+0.6*zone);
  float vent=(1.0-smoothstep(0.0,vr,v.x))*zone, halo=exp(-v.x*v.x*12.0)*zone;
  float vein=(1.0-smoothstep(0.0,0.045,abs(snoise(d*6.0+vec3(t*0.01,0.0,0.0)))))*smoothstep(0.1,0.6,ash);
  float flick=0.72+0.28*sin(t*2.3+v.x*30.0)*sin(t*1.7+d.y*9.0);
  o.alb=mix(uB*0.3,uM*0.3,smoothstep(-0.5,0.7,ash));
  o.emi=mix(uG,uL*1.4,vent*vent)*vent*1.8*flick+uG*halo*0.3*flick+uG*vein*0.5;
  o.nite=uG*0.1*smoothstep(0.0,0.8,ash);
  o.h=-vent*0.012+ash*0.008; o.spec=0.05; return o; }
Srf veil(vec3 d,float t){ Srf o=srf0();
  vec3 q=rotAx(d,vec3(0.0,1.0,0.0),t*0.02*(1.0+d.y*d.y*2.5));
  vec3 w=vec3(fbm4(q*2.0+vec3(t*0.02,0.0,0.0)),fbm4(q*2.0+vec3(3.1,t*0.015,1.7)),0.0);
  float cl=fbm4(q*vec3(1.3,2.6,1.3)+w*1.1)+sin(q.y*5.0+w.x*3.0)*0.18, cl2=snoise(q*5.0+w*2.0-vec3(t*0.03,0.0,0.0));
  float v=smoothstep(-0.7,0.8,cl+cl2*0.08);
  o.alb=mix(uM*0.6,mix(uL,vec3(1.0),0.15),v); o.alb=mix(o.alb,uG*0.5,smoothstep(0.55,0.95,v)*0.25);
  o.h=v*0.01; o.spec=0.04;
  /* lightning: now and then a cloud cell lights from inside, seen on the night side */
  vec3 x=d*6.0+11.0, i=floor(x), f=fract(x); float fl=0.0, k=floor(t*3.0);
  for(int a=-1;a<=1;a++) for(int b=-1;b<=1;b++) for(int c=-1;c<=1;c++){ vec3 g=vec3(float(a),float(b),float(c)); vec3 r=g+hash33(i+g)-f;
    vec3 hh=hash33(i+g+k*1.37); fl+=step(0.94,hh.x)*exp(-dot(r,r)*9.0)*(0.55+0.45*sin(t*37.0+hh.y*6.0)); }
  o.nite=mix(uL,vec3(1.0),0.5)*fl*1.8+uG*0.05*v; return o; }
/* a burning core: the shattered titan's heart, and the corona titan's whole face */
Srf coreS(vec3 d,float t){ Srf o=srf0();
  float f=fbm4(d*3.0+vec3(0.0,t*0.08,0.0)), g=snoise(d*8.0-vec3(t*0.15,0.0,t*0.1)), gr=abs(snoise(d*16.0+t*0.05));
  float hot=smoothstep(-0.4,0.8,f+g*0.3);
  o.emi=mix(uG*0.9,mix(uL,vec3(1.0),0.45)*1.8,hot)*(0.85+0.3*smoothstep(0.0,0.2,gr))*uP.w;
  o.alb=uG*0.05; return o; }
Srf ice(vec3 d,float t){ Srf o=srf0();
  float n=fbm4(d*3.0);
  float l1=1.0-smoothstep(0.0,0.035,abs(snoise(d*uP.x))), l2=1.0-smoothstep(0.0,0.025,abs(snoise(d*uP.x*2.3+5.0))), lin=max(l1,l2*0.7);
  vec3 a=mix(mix(uL,vec3(1.0),0.5),mix(uM,uL,0.5),smoothstep(-0.4,0.7,n)*0.6);
  o.alb=mix(a,uM*0.8,lin*0.75); o.h=-lin*0.006+n*0.006; o.spec=0.5;
  float lon=atan(d.z,d.x), cur=0.5+0.5*sin(lon*5.0+snoise(d*3.0+vec3(0.0,t*0.08,0.0))*3.0+t*0.25);
  float band=exp(-pow((abs(d.y)-uP.y)/0.07,2.0));
  o.emi=uG*band*cur*cur*1.4*uP.z+uG*lin*0.12; return o; }
`;

const LIGHT=`
uniform float uTime,uA; uniform vec3 uKey,uRim,uAir; uniform vec4 uAirS;
vec3 bumpN(vec3 p,vec3 n,float h){ vec3 dpx=dFdx(p), dpy=dFdy(p); float dhx=dFdx(h), dhy=dFdy(h);
  vec3 r1=cross(dpy,n), r2=cross(n,dpx); float det=dot(dpx,r1); vec3 g=sign(det)*(dhx*r1+dhy*r2); return normalize(abs(det)*n-g); }
vec3 shade(Srf o,vec3 p,vec3 ng,vec3 C,float s,vec3 Nr,float sharp){
  vec3 L=normalize(uKey), V=normalize(cameraPosition-p);
  float fac=saturate(dot(ng,V));
  vec3 n=normalize(mix(ng,bumpN(p,ng,o.h*s),smoothstep(0.03,0.25,fac)));
  float ndlG=dot(ng,L), ndl=dot(n,L), term=smoothstep(-0.12,0.42,ndlG);
  /* the ring's shadow on the planet */
  float rs=1.0; float den=dot(L,Nr);
  if(uRing.y>0.0&&abs(den)>1e-3){ float tt=-dot(p-C,Nr)/den; if(tt>0.0) rs=1.0-0.78*ringDens(length(p+L*tt-C)/s); }
  float diff=saturate(ndl*0.85+0.15)*term*rs;
  float limb=mix(0.55,1.0,pow(fac,0.4));
  vec3 c=o.alb*(0.025+1.3*diff)*limb;
  c+=o.alb*saturate(dot(ng,normalize(uRim)))*0.1;
  vec3 H=normalize(L+V); c+=mix(uL,vec3(1.0),0.6)*pow(saturate(dot(normalize(mix(ng,n,0.3)),H)),sharp)*o.spec*term*rs*0.9;
  c+=o.emi*(1.0+0.7*(1.0-term))+o.nite*(1.0-term)*(1.0-term);
  c+=uAir*pow(1.0-fac,2.6)*(0.1+1.1*smoothstep(-0.3,0.5,ndlG))*uAirS.z;
  c+=uAir*term*(1.0-term)*0.25*uAirS.z;
  return c; }
`;

/* the round worlds: a sphere traced per pixel inside a slightly bigger mesh, so the edge is exactly round and soft */
const ROUND_V=`varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const ROUND_F=COMMON+BODY+LIGHT+`
uniform mat4 modelMatrix,projectionMatrix; varying vec3 vW;
uniform vec4 uF[64]; uniform vec4 uNb[128]; uniform float uFN; uniform mat3 uIR;
/* mirror worlds: a near-round solid of flat mirror faces (planes n.p<=w), a light along every edge */
float mEdge(vec3 p,int f,float k){ vec3 nf=uF[f].xyz; float m=1e3;
  for(int h=0;h<2;h++){ vec4 nb=uNb[f*2+h];
    for(int q=0;q<4;q++){ float jf=nb[q]; if(jf<0.0) break; vec4 Pj=uF[int(jf+0.5)]; float c=dot(nf,Pj.xyz);
      m=min(m,(Pj.w*k-dot(p,Pj.xyz))*inversesqrt(max(1.0-c*c,1e-4))); } }
  return m; }
vec4 mSpan(vec3 o,vec3 r,float k){ float tn=-1e9, tf=1e9, fn=0.0, ff=0.0;
  for(int i=0;i<64;i++){ if(float(i)>=uFN) break; vec4 P=uF[i]; float dn=dot(r,P.xyz), dist=P.w*k-dot(o,P.xyz);
    if(abs(dn)<1e-7){ if(dist<0.0) tn=1e9; continue; }
    float tt=dist/dn; if(dn<0.0){ if(tt>tn){ tn=tt; fn=float(i); } } else if(tt<tf){ tf=tt; ff=float(i); } }
  return vec4(tn,tf,fn,ff); }
float latt1(vec3 q,float sc,float th){ return max(abs(length(q)-0.9)-0.1,(abs(dot(sin(q*sc),cos(q.zxy*sc)))/sc-th)*0.6); }
float latt(vec3 q,float sc,float th){ float a=latt1(q,sc,th); if(uP.z<0.5) return a;
  vec3 q2=rotAx(q,vec3(0.0,1.0,0.0),-uTime*0.09); float s2=sc*1.5;
  return min(a,max(abs(length(q2)-0.52)-0.07,(abs(dot(sin(q2*s2),cos(q2.zxy*s2)))/s2-th*0.85)*0.6)); }
void main(){
  vec3 C=modelMatrix[3].xyz; float s=length(modelMatrix[0].xyz);
  vec3 rd=normalize(vW-cameraPosition), oc=cameraPosition-C; float tca=-dot(oc,rd);
  float b=length(oc+rd*tca)/s, fw=max(fwidth(b),1e-5);
  float cov=1.0-smoothstep(1.0-fw,1.0+fw*0.6,b);
  float bh=min(b,0.99995); vec3 p=cameraPosition+rd*(tca-s*sqrt(1.0-bh*bh));
  mat3 Mi=transpose(mat3(modelMatrix));
  vec3 ng=normalize(p-C), d=normalize(Mi*ng), Nr=normalize(modelMatrix[1].xyz);
  float t=uTime, A=cov; vec3 c; vec3 pd=p;
  if(uK>9.5&&uK<10.5){
    /* mirror: trace into the solid; from outside a dark steel frame and smoked glass, inside the edge lights
       reflect face to face into an endless lattice. Optionally a second, turning solid inside (the tesseract) */
    vec3 ro=Mi*(cameraPosition-C)/(s*s), rb=normalize(Mi*rd);
    vec4 sp=mSpan(ro,rb,1.0); float m=sp.y-sp.x, covM=smoothstep(0.0,max(fwidth(m),1e-5)*1.5,m);
    if(m<=0.0||sp.y<0.0){ gl_FragDepth=1.0; gl_FragColor=vec4(0.0); return; }
    vec3 q=ro+rb*sp.x; int f=int(sp.z+0.5); vec3 nw=normalize(mat3(modelMatrix)*uF[f].xyz), V=-rd, L=normalize(uKey);
    float e0=mEdge(q,f,1.0), frame=1.0-smoothstep(0.016,0.024,e0);
    float fres=pow(1.0-saturate(dot(nw,V)),3.0), spec=pow(saturate(dot(nw,normalize(L+V))),140.0);
    vec3 steel=vec3(0.86,0.88,0.9)*(0.16+0.95*saturate(dot(nw,L)))+vec3(1.0)*spec*0.5+vec3(0.8)*fres*0.2;   /* white frame */
    vec3 acc=vec3(0.0), o=q, r=rb; float w=0.95; bool tess=uP.y>0.5; int B=tess?7:10;
    vec3 hotC=mix(uL,vec3(1.0),0.35)*1.6;
    for(int bn=0;bn<10;bn++){ if(bn>=B||w<0.06) break;
      vec4 X=mSpan(o,r,1.0); float tx=X.y; int fx=int(X.w+0.5);
      if(tess){ vec3 oi=uIR*o, ri=uIR*r; vec4 I=mSpan(oi,ri,uP.z);
        if(I.x<I.y&&I.y>0.0&&I.x<tx){
          if(I.x>0.0){ float ei=mEdge(oi+ri*I.x,int(I.z+0.5),uP.z); acc+=w*uG*(exp(-ei/0.006)*2.2+exp(-ei/0.035)*0.3); }
          if(I.y<tx){ float ej=mEdge(oi+ri*I.y,int(I.w+0.5),uP.z); acc+=w*uG*(exp(-ej/0.006)*1.6+exp(-ej/0.035)*0.22); } } }
      vec3 h=o+r*tx; float ee=mEdge(h,fx,1.0), dk=float(bn)/float(B);
      vec3 tc=mix(hotC,uG*1.3,smoothstep(0.0,0.35,dk))*mix(1.0,0.55,dk);
      acc+=w*(tc*(1.0-smoothstep(0.006,0.012,ee))*1.8+tc*exp(-ee/0.03)*0.07+uB*0.012);
      r=reflect(r,uF[fx].xyz); o=h; w*=0.72; }
    c=mix(acc+vec3(1.0)*(spec*0.35+fres*0.06),steel,frame);
    pd=C+mat3(modelMatrix)*q;
    vec4 cm=projectionMatrix*viewMatrix*vec4(pd,1.0);
    gl_FragDepth=clamp((cm.z/cm.w)*0.5+0.5,0.0,1.0);
    gl_FragColor=vec4(toScreen(c)*covM*uA,covM*uA); return;
  }
  if(uK>6.5&&uK<7.5){
    /* hollow: march the lattice from where the ray enters, lit by the sun and by the star at its centre */
    vec3 rb=normalize(Mi*rd), q=d; float tt=0.0, hit=0.0, th=uP.y*(1.0+0.12*sin(t*0.35)), sc=uP.x;
    float tEnd=max(0.0,-2.0*dot(d,rb));
    for(int i=0;i<80;i++){ q=d+rb*tt; float sd=latt(q,sc,th); if(sd<0.0015){ hit=1.0; break; } tt+=max(sd,0.004); if(tt>tEnd) break; }
    float tc=-dot(d,rb), bc=length(d+rb*max(tc,0.0));
    float cr=uP.z>0.5?0.2:0.15, core=smoothstep(cr,cr-0.03,bc), halo=exp(-bc*bc*7.0/(cr*cr/0.0225))*0.6+exp(-bc*bc*60.0)*0.9;
    vec3 coreC=mix(uG,mix(uL,vec3(1.0),0.5),core)*(core*2.0+halo)*(0.9+0.1*sin(t*1.1));
    if(hit>0.5){ vec2 e=vec2(0.003,0.0);
      vec3 nb=normalize(vec3(latt(q+e.xyy,sc,th)-latt(q-e.xyy,sc,th),latt(q+e.yxy,sc,th)-latt(q-e.yxy,sc,th),latt(q+e.yyx,sc,th)-latt(q-e.yyx,sc,th)));
      vec3 nw=normalize(mat3(modelMatrix)*nb); pd=C+mat3(modelMatrix)*q;
      float r=length(q), sun=saturate(dot(nw,normalize(uKey))), cl=saturate(dot(nb,-normalize(q)));
      float n=snoise(q*7.0);
      vec3 alb=mix(uB*1.4,uM*0.8,0.5+0.5*n);
      c=alb*(0.03+1.2*sun*smoothstep(0.75,1.0,r))+uG*cl*1.6/(0.25+r*r*4.0)+uG*0.25*pow(1.0-saturate(dot(nw,normalize(cameraPosition-pd))),3.0);
      if(tt>tc&&tc>0.0) c+=coreC;
    } else { c=coreC; A=cov*saturate(core+halo*0.85); pd=p; }
    c+=uAir*pow(1.0-saturate(dot(ng,normalize(cameraPosition-p))),3.0)*0.25*hit;
    if(hit<0.5){ gl_FragDepth=1.0; gl_FragColor=vec4(toScreen(c)*cov*uA,A*uA); return; }
  } else if(uK>4.5&&uK<5.5){
    /* shell: a crust in plates; through the cracks, the lit world inside, seen at its own depth as the shell turns */
    vec2 v=vor(d*uP.x+vec3(snoise(d*2.0)*0.3,0.0,0.0)); float e=v.y-v.x, w=uP.y;
    float crack=1.0-smoothstep(w,w+0.025,e), crust=fbm4(d*3.0);
    Srf o=srf0(); o.alb=mix(uB*1.0,uM*0.55,smoothstep(-0.5,0.7,crust))*(0.55+0.45*smoothstep(w,w+0.14,e));
    o.h=smoothstep(w,w+0.12,e)*0.02+crust*0.006; o.spec=0.15; o.emi=uG*(1.0-smoothstep(w,w+0.08,e))*0.4;
    c=shade(o,p,ng,C,s,Nr,40.0);
    float ri=uP.z; vec3 inner=uB*0.15; vec3 pin=p;
    if(b<ri){ vec3 pi=cameraPosition+rd*(tca-s*sqrt(ri*ri-b*b)); vec3 di=normalize(Mi*(pi-C));
      vec2 vi=vor(di*uP.x+vec3(snoise(di*2.0)*0.3,0.0,0.0)); float open=1.0-smoothstep(w*1.7,w*1.7+0.06,vi.y-vi.x);
      float f=fbm4(di*3.0+vec3(0.0,t*0.05,0.0)), f2=snoise(di*9.0-vec3(t*0.1,0.0,0.0));
      vec3 lit=mix(uG*0.9,uL*1.6,smoothstep(0.0,0.8,f+f2*0.3))*(0.75+0.25*sin(t*0.9+f*6.0));
      inner=mix(uB*0.2+uG*0.12,lit,open); pin=pi; }
    crack*=smoothstep(ri,ri-0.1,b);
    c=mix(c,inner,crack); if(crack>0.5) pd=pin;
  } else {
    Srf o=srf0();
    if(uK<0.5) o=ocean(d,t); else if(uK<1.5) o=furnace(d,t); else if(uK<2.5) o=giant(d,t);
    else if(uK<4.5) o=cratered(d,t); else if(uK<6.5) o=ember(d,t); else if(uK<8.5) o=veil(d,t); else if(uK<9.5) o=ice(d,t); else o=coreS(d,t);
    c=shade(o,p,ng,C,s,Nr,uK<0.5?160.0:uK>8.5?90.0:40.0);
  }
  vec4 cl=projectionMatrix*viewMatrix*vec4(pd,1.0);
  gl_FragDepth=cov>0.0?clamp((cl.z/cl.w)*0.5+0.5,0.0,1.0):1.0;
  gl_FragColor=vec4(toScreen(c)*A*uA,A*uA); }`;

/* moons: small, plain, lit by the same sun, in the planet's shadow when they pass behind it */
const MOON_F=COMMON+`
uniform mat4 modelMatrix; uniform float uA,uTone; uniform vec3 uKey,uB,uM,uL,uPc; varying vec3 vW,vP;
void main(){ vec3 n=normalize(vP), nw=normalize(mat3(modelMatrix)*n), L=normalize(uKey);
  float k=snoise(n*3.0+uTone*20.0)*0.5+snoise(n*9.0)*0.25;
  vec3 alb=mix(mix(uB*1.6,uM*0.8,uTone),mix(uL*0.6,vec3(0.6),0.4),saturate(k*0.6+0.3));
  vec3 oc=vW-uPc; float bb=dot(oc,L), sh=bb<0.0?smoothstep(0.95,1.05,length(oc-L*bb)):1.0;
  float dif=saturate(dot(nw,L)*0.9+0.1)*sh;
  vec3 c=alb*(0.02+1.3*dif);
  gl_FragColor=vec4(toScreen(c)*uA,uA); }`;

/* crystal: a real faceted shell, flat light per facet, light running in the seams */
const FACET_V=COMMON+`varying vec3 vW,vD;
void main(){ vec3 d=normalize(position); float r=1.0+0.07*snoise(d*1.7)+0.035*snoise(d*4.1);
  vD=d; vec4 w=modelMatrix*vec4(d*r,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const FACET_F=COMMON+BODY+LIGHT+`
uniform mat4 modelMatrix; varying vec3 vW,vD;
void main(){
  vec3 C=modelMatrix[3].xyz; float s=length(modelMatrix[0].xyz), t=uTime;
  vec3 ng=normalize(cross(dFdx(vW),dFdy(vW))); if(dot(ng,cameraPosition-vW)<0.0) ng=-ng;
  vec3 nb=normalize(transpose(mat3(modelMatrix))*ng), d=normalize(vD);
  float hv=clamp(0.5+0.6*snoise(nb*1.6)+0.25*(hash33(floor(nb*37.0)+floor(uOff)).x-0.5),0.0,1.0);
  Srf o=srf0(); o.h=0.0; o.spec=1.0;
  o.alb=mix(uB*1.2,uM,hv); o.alb=mix(o.alb,uL*0.8,smoothstep(0.82,0.95,hv)*0.5);
  vec2 v=vor(d*uP.x+uOff*0.05); float seam=1.0-smoothstep(0.0,0.06,v.y-v.x);
  float flow=0.5+0.5*sin(t*0.7-v.x*14.0), polar=smoothstep(0.55,0.97,abs(d.y));
  o.emi=uG*seam*(0.35+0.9*flow)*0.9+uG*pow(polar,4.0)*0.35;
  vec3 V=normalize(cameraPosition-vW); float fac=saturate(dot(ng,V));
  o.alb+= (0.5+0.5*cos(6.2832*(vec3(0.0,0.33,0.67)+fac*1.3+hv)))*uL*0.12;   /* thin-film sheen */
  vec3 c=shade(o,vW,ng,C,s,normalize(modelMatrix[1].xyz),220.0);
  gl_FragColor=vec4(toScreen(c)*uA,uA); }`;

/* the air: analytic, by how close each ray passes the planet: a tight bright rim and a wide faint haze */
const AIR_F=COMMON+`
uniform mat4 modelMatrix; uniform float uA; uniform vec3 uKey,uAir; uniform vec4 uAirS; varying vec3 vW;
void main(){ vec3 C=modelMatrix[3].xyz; float s=length(modelMatrix[0].xyz);
  vec3 rd=normalize(vW-cameraPosition), oc=cameraPosition-C; float tca=-dot(oc,rd); vec3 cp=oc+rd*tca; float b=length(cp)/s;
  float x=max(b-1.0,0.0), g=uAirS.x*exp(-x/0.022)+uAirS.y*exp(-x/0.085);
  g*=1.0-smoothstep(1.2,1.34,b); g+=uAirS.w*exp(-x/0.28)*(1.0-smoothstep(1.5,1.88,b));
  float lit=smoothstep(-0.45,0.55,dot(normalize(cp),normalize(uKey)));
  gl_FragColor=vec4(toScreen(uAir*g*(0.08+lit*1.1))*uA,0.0); }`;

const RING_F=COMMON+`
uniform mat4 modelMatrix; uniform float uA,uTime; uniform vec3 uKey,uB,uM,uL,uG; varying vec2 vL; varying vec3 vW;
void main(){ float r=length(vL), dens=ringDens(r);
  float x=(r-uRing.x)/(uRing.y-uRing.x);
  vec3 c=mix(uM,uL,smoothstep(0.15,0.95,x*0.7+0.3*(0.5+0.5*sin(r*31.0+uRing.z))));
  c=mix(c,uB*1.6,0.35*(1.0-dens)); c+=uG*pow(0.5+0.5*sin(r*77.0+uRing.z*3.0),14.0)*0.55;
  float grain=0.85+0.3*fract(sin(dot(floor(vL*260.0),vec2(12.9898,78.233)))*43758.5453);
  vec3 C=modelMatrix[3].xyz; float s=length(modelMatrix[0].xyz); vec3 L=normalize(uKey);
  vec3 oc=vW-C; float bb=dot(oc,L), perp=length(oc-L*bb)/s; float sh=bb<0.0?smoothstep(0.96,1.04,perp):1.0;
  vec3 N=normalize(modelMatrix[2].xyz), V=normalize(cameraPosition-vW);
  float lit=0.3+0.7*abs(dot(N,L)), fs=pow(saturate(dot(-V,L)),6.0)*0.6;
  c*=lit*sh*(1.0+fs)*grain;
  float a=clamp(dens*0.9,0.0,0.92);
  gl_FragColor=vec4(toScreen(c)*a*uA,a*uA); }`;

/* particles: every kind in one program, moved on the GPU from per-grain numbers. Additive light only.
   0 dust/ring grains on their orbits (inner ones faster), lit by the sun, dark in the planet's shadow, some twinkle
   1 sparks rising from the surface, hot then cooling, looping   2 motes running along field lines, pole to pole
   3 a trail shed away from the sun   4 fireflies inside (shell, hollow) */
const PTS_V=`
uniform float uTime,uMode,uPX,uA,uRise; uniform vec3 uKey,uB,uM,uL,uG,uAway;
attribute vec4 pa; attribute vec4 pb; varying vec3 vC; varying float vAl;
vec3 sph(float la,float lo){ return vec3(cos(la)*cos(lo),sin(la),cos(la)*sin(lo)); }
vec3 rotAx(vec3 v,vec3 k,float a){ float c=cos(a), s=sin(a); return v*c+cross(k,v)*s+k*dot(k,v)*(1.0-c); }
void main(){
  float t=uTime, al=1.0, sz=pb.x; vec3 p, col;
  if(uMode<0.5){ float ang=pa.y+t*0.2*pow(pa.x,-1.5); p=vec3(cos(ang)*pa.x,pa.z,sin(ang)*pa.x);
    float tw=pb.y>0.0?0.25+0.75*pow(0.5+0.5*sin(t*(1.2+pb.y*2.5)+pb.y*40.0),10.0)*1.6:1.0;
    col=mix(uM,uL,pb.z)+uG*step(0.88,pb.z)*0.8; al=pb.w*tw; }
  else if(uMode<1.5){ float life=fract(t*pa.w+pa.z); vec3 d=sph(pa.x,pa.y+life*pb.y*0.3);
    p=d*(1.0+(life*0.06+life*life*0.32)*uRise); col=mix(mix(uL,vec3(1.0),0.3)*1.6,uG,smoothstep(0.0,0.45,life));
    al=smoothstep(0.0,0.06,life)*(1.0-life)*(1.0-life); sz*=1.0-life*0.5; }
  else if(uMode<2.5){ float lat0=acos(sqrt(1.0/pa.x)), s=fract(pa.z+t*pa.w), la=mix(-lat0,lat0,s), r=pa.x*cos(la)*cos(la);
    p=r*sph(la,pa.y); float pulse=pow(0.5+0.5*sin(s*6.2832*2.0-t*1.6+pb.y*1.7),6.0);
    col=mix(uG,mix(uL,vec3(1.0),0.3),pulse*0.6)*(0.9+pulse*1.4); al=smoothstep(0.0,0.06,s)*smoothstep(1.0,0.94,s)*(0.3+0.7*pulse); }
  else if(uMode<3.5){ float life=fract(t*pa.w+pa.z); vec3 d=sph(pa.x,pa.y); d=normalize(d-uAway*dot(d,uAway)*0.9);
    p=d*(1.0+life*pb.y*0.45)+uAway*(life*1.6+0.05); col=mix(uM,uG,0.55)*1.1;
    al=smoothstep(0.0,0.05,life)*(1.0-life)*(1.0-life)*0.9; sz*=1.0+life*1.6; }
  else if(uMode>4.5){ float s=fract(pa.w*t+pb.w), th=s*3.14159; vec3 b0=sph(pa.x,pa.y);
    vec3 T=rotAx(normalize(cross(b0,vec3(0.0,1.0,0.0))+vec3(1e-4)),b0,pb.y);
    p=normalize(b0+T*cos(th)*pa.z)*(1.0+pa.z*1.5*sin(th)); col=mix(uG,mix(uL,vec3(1.0),0.4),pow(sin(th),3.0))*1.7; al=sin(th)*0.9; }
  else { float a=pa.y+t*pa.w, la=pa.z+sin(t*pa.w*1.7+pa.y)*0.35; p=pa.x*sph(la,a);
    col=mix(mix(uL,vec3(1.0),0.4),uG,pb.z*0.6)*2.0; al=0.3+0.7*pow(0.5+0.5*sin(t*(1.5+pb.y*3.0)+pb.y*20.0),3.0); }
  vec4 w=modelMatrix*vec4(p,1.0); vec3 C=(modelMatrix*vec4(0.0,0.0,0.0,1.0)).xyz; float sc=length(modelMatrix[0].xyz);
  vec3 L=normalize(uKey), oc=w.xyz-C; float bb=dot(oc,L), sh=bb<0.0?smoothstep(0.95*sc,1.05*sc,length(oc-L*bb)):1.0;
  if(uMode<0.5) col*=0.12+0.88*sh*(0.45+0.55*abs(L.y)+0.3);
  vec4 mv=viewMatrix*w; gl_Position=projectionMatrix*mv;
  float ps=sz*uPX/max(-mv.z,1e-3); gl_PointSize=clamp(ps,1.5,40.0);
  vC=col; vAl=al*min(1.0,ps/1.5)*uA; }`;
const PTS_F=COMMON+`varying vec3 vC; varying float vAl;
void main(){ vec2 q=gl_PointCoord*2.0-1.0; float r2=dot(q,q); if(r2>1.0) discard;
  float a=(exp(-r2*5.0)+exp(-r2*22.0)*0.6)*vAl; gl_FragColor=vec4(toScreen(vC)*a,0.0); }`;
/* the shattered titan's crust: one mesh of shards that drift and tumble on the GPU; their broken faces lit by the core */
const SHARD_V=COMMON+`attribute vec3 aCen; attribute vec4 aRnd; attribute float aSide; uniform float uTime; varying vec3 vW,vD; varying float vSide;
void main(){ float t=uTime; vec3 ax=normalize(aRnd.yzw-0.5+vec3(1e-3));
  float ang=sin(t*0.07+aRnd.y*6.0)*0.3*aRnd.x+t*0.03*(aRnd.z-0.5);
  float drift=aRnd.x*(0.8+0.2*sin(t*0.06+aRnd.w*6.0));
  vec3 p=aCen*(1.0+drift)+rotAx(position,ax,ang);
  vD=normalize(aCen+position); vSide=aSide; vec4 w=modelMatrix*vec4(p,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const SHARD_F=COMMON+`uniform mat4 modelMatrix; uniform float uTime,uA; uniform vec3 uKey,uB,uM,uL,uG; varying vec3 vW,vD; varying float vSide;
void main(){ vec3 ng=normalize(cross(dFdx(vW),dFdy(vW))); if(dot(ng,cameraPosition-vW)<0.0) ng=-ng;
  vec3 C=modelMatrix[3].xyz; float s=length(modelMatrix[0].xyz), r=length(vW-C)/s; vec3 toC=normalize(C-vW);
  float n=fbm4(vD*4.0), sun=saturate(dot(ng,normalize(uKey))*0.9+0.1), coreL=saturate(dot(ng,toC))/(0.35+r*r*1.5);
  vec3 rock=mix(uB*1.0,uM*0.35,0.5+0.5*n);
  vec3 hot=mix(uG,mix(uL,vec3(1.0),0.4),saturate(n*0.5+0.5));
  vec3 c=rock*(0.02+1.2*sun)*(1.0-vSide*0.7)+hot*coreL*(vSide>0.5?2.4:0.25);
  gl_FragColor=vec4(toScreen(c)*uA,uA); }`;
function shardGeo(rnd){
  const base=new THREE.IcosahedronGeometry(1,2), pos=base.attributes.position, jit=new Map(), v=new THREE.Vector3();
  const V=i=>{ v.fromBufferAttribute(pos,i); const k=v.x.toFixed(3)+','+v.y.toFixed(3)+','+v.z.toFixed(3);
    if(!jit.has(k)) jit.set(k,v.clone().add(new THREE.Vector3(rnd()-0.5,rnd()-0.5,rnd()-0.5).multiplyScalar(0.1)).normalize()); return jit.get(k).clone(); };
  const P=[],CEN=[],RND=[],SIDE=[];
  for(let f=0;f<pos.count/3;f++){ const a=V(f*3),b=V(f*3+1),c=V(f*3+2); if(rnd()<0.24) continue;
    const cen=a.clone().add(b).add(c).divideScalar(3), R=[0.1+rnd()*0.3,rnd(),rnd(),rnd()], ri=0.84+rnd()*0.05;
    const ai=a.clone().multiplyScalar(ri), bi=b.clone().multiplyScalar(ri), ci=c.clone().multiplyScalar(ri);
    const tri=(p,q,r,side)=>{ for(const w of [p,q,r]){ P.push(w.x-cen.x,w.y-cen.y,w.z-cen.z); CEN.push(cen.x,cen.y,cen.z); RND.push(...R); SIDE.push(side); } };
    tri(a,b,c,0); tri(ai,ci,bi,1);
    for(const [p,q,pi,qi] of [[a,b,ai,bi],[b,c,bi,ci],[c,a,ci,ai]]){ tri(p,pi,q,1); tri(q,pi,qi,1); } }
  base.dispose();
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('aCen',new THREE.Float32BufferAttribute(CEN,3));
  g.setAttribute('aRnd',new THREE.Float32BufferAttribute(RND,4)); g.setAttribute('aSide',new THREE.Float32BufferAttribute(SIDE,1)); g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),2); return g; }
/* mirror worlds' flare: the vertex shader finds the face that best throws the sun towards the viewer and puts a small,
   soft flare on it; it slides from face to face as the world turns */
const MFLARE_V=`uniform vec4 uF[64]; uniform float uFN; uniform vec3 uKey; varying vec2 vQ; varying float vG;
void main(){ vec3 L=normalize(uKey), C=modelMatrix[3].xyz; mat3 M=mat3(modelMatrix); float best=0.0; vec3 bp=C;
  for(int i=0;i<64;i++){ if(float(i)>=uFN) break; vec3 n=normalize(M*uF[i].xyz), pc=C+M*(uF[i].xyz*uF[i].w), V=normalize(cameraPosition-pc);
    if(dot(n,V)<0.08) continue; float g=smoothstep(0.86,0.995,dot(reflect(-V,n),L)); if(g>best){ best=g; bp=pc; } }
  vG=best; vQ=position.xy; vec4 mv=viewMatrix*vec4(bp,1.0); mv.xy+=position.xy*length(modelMatrix[0].xyz)*0.75; gl_Position=projectionMatrix*mv; }`;
const MFLARE_F=`uniform vec3 uL; uniform float uA; varying vec2 vQ; varying float vG;
void main(){ vec2 q=vQ; float r=length(q); vec2 d=vec2(q.x+q.y,q.x-q.y)*0.7071;
  float f=exp(-r*r*160.0)*0.85+exp(-r*r*16.0)*0.07
    +(exp(-abs(q.y)*110.0)*exp(-abs(q.x)*5.0)+exp(-abs(q.x)*110.0)*exp(-abs(q.y)*5.0))*0.28
    +(exp(-abs(d.y)*160.0)*exp(-abs(d.x)*9.0)+exp(-abs(d.x)*160.0)*exp(-abs(d.y)*9.0))*0.12
    +exp(-pow((r-0.38)*45.0,2.0))*0.035;
  vec3 c=mix(vec3(1.0),uL,0.25)*f*vG*0.8*uA*(1.0-smoothstep(0.85,1.0,r));
  gl_FragColor=vec4(pow(1.0-exp(-c),vec3(1.0/2.2)),0.0); }`;
const AIRS=[[0.7,0.16,0.55,0],[0.42,0.14,0.4,0],[0.5,0.18,0.45,0],[0.38,0.08,0.35,0],[0.06,0.02,0.08,0],[0.3,0.1,0.3,0],[0.42,0.18,0.38,0],[0.3,0.14,0.2,0],[0.8,0.28,0.7,0],[0.75,0.22,0.6,0],[0,0,0,0]];
const KINDS=Names.KINDS, look=Names.look;
const col=h=>new THREE.Color(h);
const PHI=(1+Math.sqrt(5))/2;
const sgn=v=>{ const o=[]; for(const x of v[0]?[v[0],-v[0]]:[0]) for(const y of v[1]?[v[1],-v[1]]:[0]) for(const z of v[2]?[v[2],-v[2]]:[0]) o.push([x,y,z]); return o; };
const cyc=v=>[[v[0],v[1],v[2]],[v[2],v[0],v[1]],[v[1],v[2],v[0]]].flatMap(sgn);
const DIRS={cube:cyc([1,0,0]),octa:sgn([1,1,1]),rd:cyc([1,1,0]),ico:cyc([0,1,PHI]),dod:[...sgn([1,1,1]),...cyc([0,1/PHI,PHI])],
  idd:[...cyc([0,0,PHI]),...cyc([0.5,PHI/2,PHI*PHI/2])]};
{ const ic=DIRS.ico, ti=[]; for(let i=0;i<12;i++) for(let j=i+1;j<12;j++){ const a=ic[i], b=ic[j];
    if(Math.abs(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])-2)<1e-6) for(const f of [1/3,2/3]) ti.push(a.map((x,k)=>x+(b[k]-x)*f)); } DIRS.ti=ti; }
/* the solids, picked for roundness (insphere / circumsphere 0.84-0.92): 60 triangles; pentagons, squares and triangles (62);
   pentagons and rhombi (42); squares and triangles (26, the cheapest) */
const SOLIDS=[[['ti',1]],[['ico',1],['dod',1],['idd',0.97]],[['idd',1],['ico',0.975]],[['cube',0.97],['octa',0.97],['rd',1]],[['idd',1],['dod',0.985]]];
const solids=new Map();
function solid(k){
  if(solids.has(k)) return solids.get(k);
  const P=[]; SOLIDS[k%SOLIDS.length].forEach(([n,h])=>DIRS[n].forEach(d=>{ const l=Math.hypot(...d); P.push([d[0]/l,d[1]/l,d[2]/l,h]); }));
  /* corners: every three planes that meet inside all the others */
  const V=[], det=(a,b,c)=>a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0]);
  for(let i=0;i<P.length;i++) for(let j=i+1;j<P.length;j++) for(let k2=j+1;k2<P.length;k2++){ const a=P[i],b=P[j],c=P[k2], D=det(a,b,c); if(Math.abs(D)<1e-9) continue;
    const x=[a[3],b[3],c[3]], v=[det([x[0],a[1],a[2]],[x[1],b[1],b[2]],[x[2],c[1],c[2]])/D,det([a[0],x[0],a[2]],[b[0],x[1],b[2]],[c[0],x[2],c[2]])/D,det([a[0],a[1],x[0]],[b[0],b[1],x[1]],[c[0],c[1],x[2]])/D];
    if(P.every(p=>p[0]*v[0]+p[1]*v[1]+p[2]*v[2]<=p[3]+1e-7)) V.push(v); }
  const R=Math.max(...V.map(v=>Math.hypot(...v)));
  /* keep only planes that are real faces, and scale so the corners touch the sphere */
  const on=p=>V.map((v,i)=>Math.abs(p[0]*v[0]+p[1]*v[1]+p[2]*v[2]-p[3])<1e-6?i:-1).filter(i=>i>=0);
  const Pk=P.filter(p=>on(p).length>=3), Vs=Pk.map(on);
  const F=Pk.map(p=>new THREE.Vector4(p[0],p[1],p[2],p[3]/R*0.998));
  /* each face's neighbours (sharing an edge): the only planes its edges can come from. Up to 8, -1 for none */
  const NB=[]; Vs.forEach((a,i)=>{ const nb=[]; Vs.forEach((b,j)=>{ if(j!==i&&a.filter(x=>b.includes(x)).length>=2) nb.push(j); });
    while(nb.length<8) nb.push(-1); NB.push(new THREE.Vector4(nb[0],nb[1],nb[2],nb[3]),new THREE.Vector4(nb[4],nb[5],nb[6],nb[7])); });
  const out={F,NB,n:F.length}; while(F.length<64) F.push(new THREE.Vector4(0,0,0,1)); while(NB.length<128) NB.push(new THREE.Vector4(-1,-1,-1,-1)); solids.set(k,out); return out; }

const _q=new THREE.Quaternion(), _e=new THREE.Euler(), _m4=new THREE.Matrix4();
function WorldKit(){
  const scene=new THREE.Scene(), T={value:0}, PX={value:600}, KEY={value:new THREE.Vector3(-0.70,0.55,0.85).normalize()}, RIM={value:new THREE.Vector3(0.65,-0.25,-0.70).normalize()};
  function gen(seed){ const L=look(seed); return Object.assign({seed},L,{cols:L.cols.slice()}); }
  function build(D){
    if(D.rare&&D.titan==null) D=Object.assign({},Names.titanLook(D.seed||1),{seed:D.seed});
    const ringR=D.ringR, shattered=D.titan===0;
    const air=D.body===9?col(D.glow):col(D.mid).lerp(col(D.glow),0.5);
    const U={uTime:T,uKey:KEY,uRim:RIM,uA:{value:1},uPX:PX,uAway:{value:new THREE.Vector3(1,0,0)},uK:{value:D.body},uOff:{value:new THREE.Vector3(...D.off)},
      uB:{value:col(D.base)},uM:{value:col(D.mid)},uL:{value:col(D.light)},uG:{value:col(D.glow)},uAir:{value:air},
      uP:{value:new THREE.Vector4(...D.P)},uQ:{value:new THREE.Vector4(...D.Q)},uAirS:{value:new THREE.Vector4(...(D.titan===1?[1.3,0.6,1.0,0.5]:D.titan===0?[1.0,0.5,0.8,0.6]:D.rare?AIRS[D.body].map((x,i)=>i===3?0.18:x*1.2):AIRS[D.body]))},uRise:{value:1},uIR:{value:new THREE.Matrix3()},
      uRing:{value:new THREE.Vector4(...(ringR||[0,0,0,0]))}};
    if(D.body===10){ const so=solid(D.P[0]); U.uF={value:so.F}; U.uFN={value:so.n}; U.uNb={value:so.NB}; }
    const root=new THREE.Group(), body=new THREE.Group(); root.add(body); scene.add(root);
    const pre={transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor};
    const add={transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor};
    const airM=new THREE.Mesh(new THREE.IcosahedronGeometry(D.rare?1.9:1.36,8),new THREE.ShaderMaterial(Object.assign({uniforms:U,side:THREE.BackSide,
      vertexShader:ROUND_V,fragmentShader:AIR_F},add)));
    airM.renderOrder=0;
    /* the shattered titan: the round world becomes its core, small and burning, inside the shards */
    const coreG=new THREE.Group(); if(shattered){ coreG.scale.setScalar(0.42); body.add(coreG); coreG.add(airM); } else body.add(airM);
    const facet=D.body===3;
    const surf=new THREE.Mesh(facet?new THREE.IcosahedronGeometry(1,3):new THREE.IcosahedronGeometry(1.04,10),new THREE.ShaderMaterial(Object.assign({uniforms:U,
      vertexShader:facet?FACET_V:ROUND_V,fragmentShader:facet?FACET_F:ROUND_F},pre,{depthWrite:true})));
    surf.renderOrder=1; (shattered?coreG:body).add(surf);
    if(shattered){ const sr=((x)=>()=>{ x=x+0x6D2B79F5|0; let q=Math.imul(x^x>>>15,1|x); q=q+Math.imul(q^q>>>7,61|q)^q; return((q^q>>>14)>>>0)/4294967296; })((D.seed||1)*31+7);
      const sh=new THREE.Mesh(shardGeo(sr),new THREE.ShaderMaterial(Object.assign({uniforms:U,vertexShader:SHARD_V,fragmentShader:SHARD_F,side:THREE.DoubleSide},pre,{depthWrite:true})));
      sh.renderOrder=1; sh.frustumCulled=false; body.add(sh); }
    if(D.body===10){ const fl=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial(Object.assign({uniforms:U,vertexShader:MFLARE_V,fragmentShader:MFLARE_F},add,{depthTest:false})));
      fl.renderOrder=4; fl.frustumCulled=false; body.add(fl); }
    let ring=null;
    if(ringR){
      ring=new THREE.Mesh(new THREE.RingGeometry(ringR[0],ringR[1],256,4),new THREE.ShaderMaterial(Object.assign({uniforms:U,side:THREE.DoubleSide,depthWrite:false,
        vertexShader:'varying vec2 vL; varying vec3 vW; void main(){ vL=position.xy; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
        fragmentShader:RING_F},pre)));
      ring.rotation.x=-Math.PI/2; ring.renderOrder=2; body.add(ring);
    }
    const ringMat=(R,U2)=>new THREE.ShaderMaterial(Object.assign({uniforms:U2,side:THREE.DoubleSide,depthWrite:false,
      vertexShader:'varying vec2 vL; varying vec3 vW; void main(){ vL=position.xy; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader:RING_F},pre));
    /* the second ring: tilted across the first */
    if(D.ring2){ const R=D.ring2, U2=Object.assign({},U,{uRing:{value:new THREE.Vector4(R[0],R[1],R[2],R[3])}});
      const r2=new THREE.Mesh(new THREE.RingGeometry(R[0],R[1],256,2),ringMat(R,U2)); r2.rotation.set(-Math.PI/2+R[4],0,0.3); r2.renderOrder=2; root.add(r2); }
    /* moons */
    const moons=(D.moons||[]).map(m=>{ const MU=Object.assign({},U,{uTone:{value:m.tone},uPc:{value:new THREE.Vector3()}});
      const me=new THREE.Mesh(new THREE.IcosahedronGeometry(m.size,4),new THREE.ShaderMaterial(Object.assign({uniforms:MU,
        vertexShader:'varying vec3 vW,vP; void main(){ vP=position; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
        fragmentShader:MOON_F},pre,{depthWrite:true})));
      me.renderOrder=1; const piv=new THREE.Group(); piv.rotation.x=m.inc; piv.add(me); root.add(piv); return{m,me,MU}; });
    /* particles */
    const pr=((x)=>()=>{ x=x+0x6D2B79F5|0; let q=Math.imul(x^x>>>15,1|x); q=q+Math.imul(q^q>>>7,61|q)^q; return((q^q>>>14)>>>0)/4294967296; })((D.seed||1)*7919);
    const fx=D.fx||{}, systems=[];
    const sys=(mode,n,fill,parent)=>{ const A=new Float32Array(n*4), B=new Float32Array(n*4), Pz=new Float32Array(n*3);
      for(let i=0;i<n;i++) fill(A,B,i*4);
      const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(Pz,3)); g.setAttribute('pa',new THREE.BufferAttribute(A,4)); g.setAttribute('pb',new THREE.BufferAttribute(B,4));
      g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),4);
      const m=new THREE.Points(g,new THREE.ShaderMaterial(Object.assign({uniforms:Object.assign({},U,{uMode:{value:mode}}),vertexShader:PTS_V,fragmentShader:PTS_F},add)));
      m.renderOrder=3; m.frustumCulled=false; parent.add(m); systems.push(m); return m; };
    const ringGrains=(ri,ro,n,clumpy)=>(A,B,i)=>{ let r; do{ r=ri+(ro-ri)*pr(); }while(clumpy&&pr()>0.35+0.65*Math.pow(Math.sin(r*37.0),2));
      A[i]=r; A[i+1]=pr()*6.2832; A[i+2]=(pr()-0.5)*0.012; B[i]=0.006+pr()*0.008; B[i+1]=pr()<0.12?pr()+0.01:0; B[i+2]=pr(); B[i+3]=0.35+pr()*0.5; };
    if(ringR) sys(0,1100,(A,B,i)=>{ ringGrains(ringR[0],ringR[1],0,false)(A,B,i); B[i+1]=pr()+0.01; B[i+3]=0.5+pr()*0.5; },root);
    if(fx.dust) sys(0,2600,ringGrains(fx.dust[0],fx.dust[1],2600,true),root);
    if(fx.motes) sys(1,fx.motes,(A,B,i)=>{ A[i]=Math.asin(pr()*2-1); A[i+1]=pr()*6.2832; A[i+2]=pr(); A[i+3]=0.05+pr()*0.12; B[i]=0.01+pr()*0.014; B[i+1]=(pr()-0.5)*2; },shattered?coreG:body);
    if(shattered) systems[systems.length-1].material.uniforms.uRise={value:4.2};
    if(fx.loops){ const NL=16, per=fx.loops/NL; sys(5,fx.loops,(A,B,i)=>{ const k=i/4, line=Math.floor(k/per), lr=((x)=>()=>{ x=x+0x6D2B79F5|0; let q=Math.imul(x^x>>>15,1|x); q=q+Math.imul(q^q>>>7,61|q)^q; return((q^q>>>14)>>>0)/4294967296; })(line*977+(D.seed|0));
      A[i]=Math.asin(lr()*1.6-0.8); A[i+1]=lr()*6.2832; A[i+2]=0.08+lr()*0.2; A[i+3]=0.04+lr()*0.05; B[i]=0.01+pr()*0.01; B[i+1]=lr()*6.2832; B[i+3]=(k%per)/per+pr()*0.01; },body); }
    if(fx.arcs){ const NL=10, per=150, sp=0.025+pr()*0.02; sys(2,NL*per,(A,B,i)=>{ const k=i/4, line=Math.floor(k/per), j=k%per;
      A[i]=1.18+(fx.arcs-1.18)*(0.55+0.45*Math.sin(line*2.4)); A[i+1]=line/NL*6.2832+(pr()-0.5)*0.02; A[i+2]=j/per+(pr()-0.5)*0.004; A[i+3]=sp; B[i]=0.007+pr()*0.005; B[i+1]=line; },body); }
    if(fx.trail) sys(3,1400,(A,B,i)=>{ A[i]=Math.asin(pr()*2-1); A[i+1]=pr()*6.2832; A[i+2]=pr(); A[i+3]=0.025+pr()*0.03; B[i]=0.012+pr()*0.016; B[i+1]=pr(); },root);
    if(fx.swarm) sys(4,fx.swarm,(A,B,i)=>{ A[i]=D.body===7?0.22+pr()*0.5:D.P[2]+0.012+pr()*(0.985-D.P[2]-0.012); A[i+1]=pr()*6.2832; A[i+2]=Math.asin(pr()*2-1); A[i+3]=(0.05+pr()*0.12)*(pr()<0.5?-1:1);
      B[i]=0.018+pr()*0.016; B[i+1]=pr(); B[i+2]=pr(); },body);
    root.rotation.x=D.open;
    return{D,root,body,ring,U,moons,systems,a:1,goal:1,tilt:D.tilt,ext:D.ext};
  }
  function step(P,dt,t){
    P.a+=(P.goal-P.a)*Math.min(1,dt*1.6); P.U.uA.value=Math.min(1,P.a*1.05);
    P.body.rotation.y+=dt*P.D.spin; P.root.rotation.z=P.tilt;
    if(P.D.body===10&&P.D.P[1]>0.5){ _e.set(t*0.11,t*0.17,t*0.05); _m4.makeRotationFromEuler(_e); P.U.uIR.value.setFromMatrix4(_m4); }
    P.root.updateMatrixWorld(); _q.copy(P.root.quaternion).invert(); P.U.uAway.value.copy(KEY.value).negate().applyQuaternion(_q).normalize();
    for(const o of P.moons){ const a=o.m.ph+t*o.m.sp; o.me.position.set(Math.cos(a)*o.m.d,0,Math.sin(a)*o.m.d); o.MU.uA.value=P.U.uA.value; P.root.getWorldPosition(o.MU.uPc.value); }
  }
  return{scene,T,PX,KEY,RIM,gen,build,step};
}
WorldKit.look=look;
WorldKit.KINDS=KINDS;
WorldKit.PALS=Names.PALS;
WorldKit.titanLook=Names.titanLook;
WorldKit.TITANS=Names.TITANS;
return WorldKit;
};
