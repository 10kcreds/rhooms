/* kit/core.js: the black hole at the galaxy's core (core lab, 10 Nov 2026).
   Traced per pixel and scale-free: everything is in horizon radii, so one shader serves any size.
   Light bends round it, the disk's far side lifts over the top, the side turning toward you is brighter.
   Seen from far off, the whole disk is kept as a point of light however small it gets.
   RhoomsCore(THREE,{sky,gain,linear}) gives {scene,cam,U,set(camera,rel,t,pxH)}: draw `scene` with `cam` (a full-screen pass).
   rel = the camera's place relative to the hole, in horizon radii; the disk lies flat in the hole's x-z plane.
   sky:false leaves the background black (the room draws its own stars); gain dims or brightens it (U.uGain);
   linear:true hands back light levels for a scene that tones its own picture (the room), not screen colours.
   Two looks (U.uLook): 0 = traced amber, 1 = the sound visualiser's horizon (kit/viz.js): its colour ramp, spiral streaks and hot rim.
   toneMap:true (U.uExp = the room's exposure) gives finished screen colours, for a plain full-screen layer.
   env: a cube map of the sky round the camera (the room's own stars and nebula); when U.uEnvOn is 1 the trace bends it too.
   Adds window.RhoomsCore. */
window.RhoomsCore=function(THREE,opt){
'use strict';
opt=opt||{};
const RIN=3, ROUT=15, RF=34;
const U={uCam:{value:new THREE.Vector3()},uR:{value:new THREE.Vector3()},uU:{value:new THREE.Vector3()},uF:{value:new THREE.Vector3()},
  uTan:{value:0.5},uAsp:{value:1},uT:{value:0},uPx:{value:0.001},uSky:{value:opt.sky===false?0:1},uGain:{value:opt.gain||1},uLin:{value:opt.linear?1:0},
  uLook:{value:opt.look||0},uTM:{value:opt.toneMap?1:0},uExp:{value:1},uEnv:{value:opt.env||null},uEnvOn:{value:opt.env?1:0},uEnvK:{value:1},
  uHot:{value:new THREE.Color(0xffffff)},uM1:{value:new THREE.Color(0xff7733)},uM2:{value:new THREE.Color(0xff4477)},
  uM3:{value:new THREE.Color(0x7744ff)},uOut:{value:new THREE.Color(0x4477ff)}};
const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms:U,depthTest:false,depthWrite:false,
  vertexShader:'varying vec2 vP; void main(){ vP=position.xy; gl_Position=vec4(position.xy,0.0,1.0); }',
  fragmentShader:`
precision highp float;
varying vec2 vP;
uniform vec3 uCam,uR,uU,uF; uniform float uTan,uAsp,uT,uPx,uSky,uGain,uLin,uLook,uEnvOn,uEnvK,uTM,uExp;
uniform samplerCube uEnv; uniform vec3 uHot,uM1,uM2,uM3,uOut;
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
}
/* env: the room's own sky, added as it is (it is already in the room's light levels) */
/* toneMap: finish the hole the way three.js finishes the room (its ACES curve at the room's exposure, then sRGB),
   so it can be laid down as plain screen colours with the room's sky, which is already in screen colours */
vec3 rrt(vec3 v){ vec3 a=v*(v+0.0245786)-0.000090537; vec3 b=v*(0.983729*v+0.4329510)+0.238081; return a/b; }
vec3 aces(vec3 c){ c*=uExp/0.6;
  c=mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777)*c; c=rrt(c);
  c=mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602)*c; return clamp(c,0.0,1.0); }
vec3 srgb(vec3 c){ return mix(pow(c,vec3(0.41666))*1.055-0.055,c*12.92,vec3(lessThanEqual(c,vec3(0.0031308)))); }
vec4 outCol(vec3 col,vec3 env){ vec3 c=1.0-exp(-col*1.25*uGain);
  c=uTM>0.5?srgb(aces(c)):uLin>0.5?c:pow(c,vec3(1.0/2.2)); return vec4(c+env,1.0); }
vec3 envAt(vec3 d){ return uEnvOn>0.5?textureCube(uEnv,d).rgb*uEnvK:vec3(0.0); }
const float RIN=${RIN.toFixed(1)}, ROUT=${ROUT.toFixed(1)}, RF=${RF.toFixed(1)};
vec3 h33(vec3 p){ p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))); return fract(sin(p)*43758.5453); }
float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  float a=h33(i).x, b=h33(i+vec3(1,0,0)).x, c=h33(i+vec3(0,1,0)).x, d=h33(i+vec3(1,1,0)).x;
  float e=h33(i+vec3(0,0,1)).x, g=h33(i+vec3(1,0,1)).x, h=h33(i+vec3(0,1,1)).x, k=h33(i+vec3(1,1,1)).x;
  return mix(mix(mix(a,b,f.x),mix(c,d,f.x),f.y),mix(mix(e,g,f.x),mix(h,k,f.x),f.y),f.z); }
float fbm(vec3 p){ float s=0.0, a=0.5; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.07+vec3(3.1,1.7,5.3); a*=0.5; } return s; }
/* the sky behind: the galaxy's heart is crowded, so more stars than the room's sky, and a faint dust */
vec3 sky(vec3 d){
  vec3 c=vec3(0.0);
  for(int L=0;L<3;L++){ float S=70.0+float(L)*110.0; vec3 p=d*S, i=floor(p), f=fract(p), h=h33(i+float(L)*19.7);
    if(h.x>0.9){ vec3 sp=0.2+0.6*h33(i+3.7); float r=length(f-sp), w=0.07+0.05*h.z;
      vec3 tint=mix(vec3(0.65,0.78,1.0),vec3(1.0,0.82,0.62),h.y);
      c+=tint*exp(-r*r/(w*w))*(0.35+1.3*pow(h.z,3.0)); } }
  float n=fbm(d*2.4+vec3(4.0)), m=fbm(d*5.0+vec3(9.0));
  c+=vec3(0.16,0.09,0.2)*pow(n,3.0)*0.5+vec3(0.25,0.14,0.08)*pow(m,4.0)*0.35;
  return c; }
/* the disk: hottest near the inside edge, warm amber to deep ember out to the rim, streaked as it turns */
vec4 disk(vec3 q,vec3 v){
  float r=length(q.xz); if(r<RIN||r>ROUT) return vec4(0.0);
  float ang=atan(q.z,q.x), w=sqrt(0.5/(r*r*r));
  float a2=ang+uT*w*6.0;
  vec3 sp=vec3(cos(a2)*r,sin(a2)*r,0.0);
  float n=fbm(vec3(sp.xy*0.9,r*0.35))*0.7+fbm(vec3(cos(a2)*2.5,sin(a2)*2.5,log(r)*9.0+uT*0.02))*0.5;
  float x=(r-RIN)/(ROUT-RIN);
  float edge=smoothstep(0.0,0.04,x)*smoothstep(1.0,0.55,x);
  float T=pow(RIN/r,0.75)*pow(max(1.0-sqrt(RIN/r)*0.92,0.0),0.25)*2.4;
  /* moving toward you: brighter and whiter; away: dimmer and redder */
  vec3 vel=sqrt(0.5/r)*normalize(vec3(-q.z,0.0,q.x));
  float bn=dot(vel,-normalize(v)), gam=inversesqrt(1.0-dot(vel,vel)), g=1.0/(gam*(1.0-bn));
  g*=sqrt(max(1.0-1.0/r,0.0));
  float I=pow(g,3.0)*T*T*(0.35+0.9*n)*edge;
  float t=clamp(T*g*0.9,0.0,1.2);
  vec3 col=mix(vec3(0.6,0.07,0.04),vec3(1.0,0.32,0.08),smoothstep(0.05,0.4,t));
  col=mix(col,vec3(1.0,0.6,0.28),smoothstep(0.4,0.85,t));
  col=mix(col,vec3(1.0,0.88,0.72),smoothstep(0.95,1.3,t));
  float a=clamp(edge*(0.35+0.7*n)*1.1,0.0,0.95);
  if(uLook>0.5){
    /* the visualiser's disk, colour for colour: blue-violet at the inner edge, through pink and orange to white at the rim,
       streaked along a spiral; brightest inside. Kept: the side turning toward you is brighter */
    float nr=smoothstep(RIN,ROUT,r), A=ang;
    vec2 uv=q.xz/ROUT*0.5+0.5;
    float spiral=A*3.0-(1.0/(nr+0.1))*2.0, Tm=uT;
    vec2 nuv=vec2(uv.x+Tm*0.22*(2.0/(r/ROUT*8.0*0.3+1.0))+sin(spiral)*0.1,uv.y*0.8+cos(spiral)*0.1);
    float m=snoise(vec3(nuv*2.5,Tm*0.15))*0.45+snoise(vec3(nuv*7.5+0.8,Tm*0.22))*0.35+snoise(vec3(nuv*15.0+1.5,Tm*0.3))*0.2;
    m=(m+1.0)*0.5;
    vec3 c=uOut; c=mix(c,uM3,smoothstep(0.0,0.25,nr)); c=mix(c,uM2,smoothstep(0.2,0.55,nr));
    c=mix(c,uM1,smoothstep(0.5,0.75,nr)); c=mix(c,uHot,smoothstep(0.7,0.95,nr));
    c*=(0.5+m);
    float bb=((1.0-nr)*3.5+0.5)*(0.3+m*2.2)*(sin(Tm*1.8+nr*12.0+A*2.0)*0.15+0.85);
    float al=clamp(1.3*(0.2+m*0.9)*smoothstep(0.0,0.15,nr)*(1.0-smoothstep(0.85,1.0,nr)),0.0,1.0);
    return vec4(c*bb*pow(g,2.0)*0.55,al*0.92); }
  return vec4(col*I*1.25,a); }
void main(){
  vec3 dir=normalize(uF+uR*vP.x*uTan*uAsp+uU*vP.y*uTan);
  vec3 p=uCam, v=dir;
  vec3 col=vec3(0.0); float al=0.0; bool hit=false;
  float D=length(p);
  /* seen from far, the whole disk is a point of light: keep it there however small */
  float th=acos(clamp(dot(dir,-normalize(uCam)),-1.0,1.0)), thd=ROUT/D;
  float sg=max(thd*0.45,uPx*1.3), pk=clamp(thd/(uPx*3.0),0.3,1.0);
  vec3 gl=vec3(1.0,0.66,0.38)*(exp(-th*th/(2.0*sg*sg))*1.6*pk+exp(-th/(sg*7.0))*0.07*pk)*(1.0-smoothstep(6.0,14.0,thd/uPx));
  /* far off: a straight line until the ray is near; one that never comes near is only bent a little */
  float tb=-dot(p,v), b=length(p+v*max(tb,0.0));
  if(D>RF){
    if(tb<0.0||b>RF){
      vec3 toC=normalize(-p), side=normalize(toC-v*dot(toC,v)+1e-6);
      float bend=b>1e-3?2.0/b:0.0;
      v=normalize(v+side*bend*float(tb>0.0));
      col=sky(v)*uSky+gl;
      gl_FragColor=outCol(col,envAt(v)); return;
    }
    p=p+v*(tb-sqrt(RF*RF-b*b));
  }
  vec3 cr=cross(p,v); float h2=dot(cr,cr);
  for(int i=0;i<360;i++){
    float r=length(p);
    if(r<1.0){ hit=true; break; }
    float dt=clamp(0.09*(r-0.95),0.012,1.4);
    vec3 acc=-1.5*h2*p/pow(r,5.0);
    vec3 v2=v+acc*dt, p2=p+v2*dt;
    if(p.y*p2.y<0.0){ float t=p.y/(p.y-p2.y); vec4 d=disk(mix(p,p2,t),v2);
      col+=(1.0-al)*d.rgb*d.a; al+=(1.0-al)*d.a; if(al>0.985) break; }
    p=p2; v=v2;
    if(r>RF+2.0&&dot(p,v)>0.0) break;
  }
  vec3 env=vec3(0.0);
  if(!hit){ col+=(1.0-al)*sky(normalize(v))*uSky; env=(1.0-al)*envAt(normalize(v)); }
  /* the visualiser's hot rim: light skimming the edge of the shadow (the photon ring at b = 2.6 horizon radii) */
  if(uLook>0.5){ float b0=sqrt(h2), e=b0-2.598;
    float f=e>0.0?exp(-e/0.45):exp(-e*e/0.004);
    col+=vec3(1.0,0.4,0.1)*f*(sin(uT*2.5)*0.15+0.85)*1.6; }
  col+=gl;
  gl_FragColor=outCol(col,env);
}`}));
mesh.frustumCulled=false;
const scene=new THREE.Scene(); scene.add(mesh);
const cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
/* point the trace through a camera: its place (rel, horizon radii), its turn, its lens */
function set(camera,rel,t,pxH){
  const e=camera.matrixWorld.elements;
  U.uCam.value.copy(rel);
  U.uR.value.set(e[0],e[1],e[2]); U.uU.value.set(e[4],e[5],e[6]); U.uF.value.set(-e[8],-e[9],-e[10]);
  U.uTan.value=Math.tan(camera.fov*Math.PI/360); U.uAsp.value=camera.aspect; U.uT.value=t; U.uPx.value=2*U.uTan.value/pxH;
}
return{scene,cam,U,set,RIN,ROUT,RF};
};
