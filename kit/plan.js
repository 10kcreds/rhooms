/* kit/plan.js — the bridge and its journey hologram (view lab, round 8, 28 Nov 2026)
   Between journeys you stand back on a bridge, a big window ahead. On the console two curved panes are the journey
   module (SIGNALS / HISTORY on the left, the JOURNEY on the right); once a place is picked, the place itself turns
   above the console. Nothing else is projected.
   The bridge is the one realistic finish, kept light on the GPU: rounded edges, real-ish surfaces (canvas bump and
   roughness maps), one shadowed key light whose shadow is drawn once (again only if the rhoom turns), and the room's
   own reflections: a cube photo of the bridge taken from the console, twice (the second picks up the first's light,
   so walls glow a little with bounced light), blurred into the image light. No mirror floor, no area lights, nothing
   from a CDN. Detail: 0 simpler (walls, window, console), 1 more (coloured bands, pillars, side desks, floor light runs).
   C: the room's console (window.RH_CON). O: {J, dir(sig,out), choose(i), roomWrap, scene, renderer, globe(sig,t,dt)->texture, hex(), $}.
   Rig space: the console's middle at the origin, +z the rhoom's heading (the window); seen from behind, screen right is -x. */
window.RhoomsPlan=function(THREE,C,O){
'use strict';
const TAU=Math.PI*2, V3=THREE.Vector3, clamp=(v,a,b)=>v<a?a:v>b?b:v, ss=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
const RND=Math.random, FONT="Kanit, ui-monospace, Menlo, monospace", MONO="ui-monospace, Menlo, monospace";
const TOP=0.43;                                         /* the hologram is built over a table top at this height */

/* ================= the hologram's light: calm. A faint buzz, scanlines, and only now and then a short small stutter ================= */
const HU={uTime:{value:0},uGlitch:{value:0},uBuzz:{value:1},uColor:{value:new THREE.Color(0.75,0.88,1)},uBase:{value:0},uTop:{value:2},uFade:{value:1}};
const HV=`uniform float uTime,uGlitch,uBase,uTop; varying float vH; varying vec3 vW;
  float h1(float n){ return fract(sin(n)*43758.5453); }
  void main(){ vec4 wp=modelMatrix*vec4(position,1.0);
    float r=h1(floor(wp.y*9.0)*17.3+floor(uTime*18.0)*3.1); wp.x+=uGlitch*(r-0.5)*0.05*step(0.6,r);
    vW=wp.xyz; vH=clamp((wp.y-uBase)/max(0.01,uTop-uBase),0.0,1.0); gl_Position=projectionMatrix*viewMatrix*wp; }`;
const HF=`uniform vec3 uColor; uniform float uTime,uGlitch,uAlpha,uBuzz,uFade; varying float vH; varying vec3 vW;
  void main(){ float scan=0.86+0.14*sin(vW.y*220.0-uTime*5.0);
    float fade=smoothstep(0.0,0.05,vH)*(1.0-smoothstep(0.88,1.0,vH));
    gl_FragColor=vec4(uColor,uAlpha*fade*scan*uBuzz*uFade);
    #include <colorspace_fragment>
  }`;
const lineMat=a=>new THREE.ShaderMaterial({uniforms:Object.assign({},HU,{uAlpha:{value:a}}),vertexShader:HV,fragmentShader:HF,
  transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide});
function lines(arr,a){ const gg=new THREE.BufferGeometry(); gg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(arr),3));
  const l=new THREE.LineSegments(gg,lineMat(a)); l.frustumCulled=false; return l; }
const circ=(arr,r,y,n,a0=0,a1=TAU,dash=0)=>{ for(let i=0;i<n;i++){ if(dash&&i%dash===dash-1) continue; const a=a0+(a1-a0)*i/n, b=a0+(a1-a0)*(i+1)/n; arr.push(Math.sin(a)*r,y,Math.cos(a)*r,Math.sin(b)*r,y,Math.cos(b)*r); } return arr; };
const PTV=`uniform float uBase,uTop,uSize; attribute float aB; varying float vH,vB;
  void main(){ vec4 wp=modelMatrix*vec4(position,1.0); vH=clamp((wp.y-uBase)/max(0.01,uTop-uBase),0.0,1.0); vB=aB;
    vec4 mv=viewMatrix*wp; gl_PointSize=max(1.0,uSize*500.0/-mv.z); gl_Position=projectionMatrix*mv; }`;
const PTF=`uniform vec3 uColor; uniform float uAlpha,uBuzz,uFade; varying float vH,vB;
  void main(){ float d=length(gl_PointCoord-0.5), a=smoothstep(0.5,0.1,d);
    float fade=smoothstep(0.0,0.05,vH)*(1.0-smoothstep(0.88,1.0,vH));
    gl_FragColor=vec4(uColor*1.2,a*uAlpha*vB*fade*uBuzz*uFade);
    #include <colorspace_fragment>
  }`;
function pts(pos,br,size,a){ const gg=new THREE.BufferGeometry(); gg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(pos),3));
  gg.setAttribute('aB',new THREE.BufferAttribute(new Float32Array(br),1));
  const p=new THREE.Points(gg,new THREE.ShaderMaterial({uniforms:Object.assign({},HU,{uAlpha:{value:a},uSize:{value:size}}),vertexShader:PTV,fragmentShader:PTF,
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending})); p.frustumCulled=false; return p; }

/* panes: a canvas in hologram light — the room's colour breathed into it, fine moving lines, a band that climbs now and then,
   a hair of colour split, soft edges. The canvas is straight alpha, so its colour is weighed by it */
const PV=`uniform float uTime,uGlitch; varying vec2 vUv; varying vec3 vW;
  float h1(float n){ return fract(sin(n)*43758.5453); }
  void main(){ vUv=uv; vec4 wp=modelMatrix*vec4(position,1.0);
    float r=h1(floor(wp.y*9.0)*17.3+floor(uTime*18.0)*3.1); wp.x+=uGlitch*(r-0.5)*0.05*step(0.6,r);
    vW=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`;
const PF=`uniform sampler2D map; uniform vec3 uColor; uniform float uTime,uBuzz,uA,uFade,uFlip,uPh,uEdge,uTint,uRound,uStraight;
  varying vec2 vUv; varying vec3 vW;
  void main(){ vec2 uv=vUv; if(uFlip>0.5) uv.x=1.0-uv.x;
    float ca=0.0009; vec4 c=texture2D(map,uv), cr=texture2D(map,uv+vec2(ca,0.0)), cb=texture2D(map,uv-vec2(ca,0.0));
    vec3 col=uStraight>0.5?vec3(cr.r*cr.a,c.g*c.a,cb.b*cb.a):pow(max(c.rgb,0.0),vec3(2.2));   /* a render target holds display values */
    vec3 hue=uColor/max(0.001,max(uColor.r,max(uColor.g,uColor.b)));
    col*=mix(vec3(1.0),hue,uTint);
    float scan=0.9+0.1*sin(vW.y*420.0-uTime*6.0);
    float sw=fract(uTime*0.09+uPh), sweep=0.35*exp(-pow((uv.y-sw*1.4+0.2)*16.0,2.0));
    float e=uEdge, edge=smoothstep(0.0,e,uv.x)*smoothstep(0.0,e,1.0-uv.x)*smoothstep(0.0,e*1.4,uv.y)*smoothstep(0.0,e*1.4,1.0-uv.y);
    if(uRound>0.5) edge=smoothstep(0.5,0.46,length(uv-0.5));
    gl_FragColor=vec4(col*(scan+sweep*c.a)*uBuzz*edge*uA*uFade,1.0);
    #include <colorspace_fragment>
  }`;
function Pane(geo,W,H,opt={}){
  const cv=document.createElement('canvas'); cv.width=W; cv.height=H; const cx=cv.getContext('2d');
  const tex=new THREE.CanvasTexture(cv); tex.colorSpace=THREE.SRGBColorSpace; tex.anisotropy=8;
  const m=new THREE.Mesh(geo,new THREE.ShaderMaterial({uniforms:{map:{value:tex},uTime:HU.uTime,uGlitch:HU.uGlitch,uBuzz:HU.uBuzz,uColor:HU.uColor,uFade:HU.uFade,
    uA:{value:opt.a??1},uFlip:{value:opt.flip?1:0},uPh:{value:RND()},uEdge:{value:opt.edge??0.02},uTint:{value:opt.tint??0.35},uRound:{value:opt.round?1:0},uStraight:{value:opt.rt?0:1}},
    vertexShader:PV,fragmentShader:PF,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));
  m.frustumCulled=false; m.renderOrder=5;
  return {m,cv,cx,tex,W,H,hits:[],flip:!!opt.flip};
}

/* ================= the hologram: only the place, turning, and the two panes ================= */
const g=new THREE.Group();
/* the place itself, turning above the console once it is picked: the world from the voyage's own planet kit, in a cage of light */
const GY=TOP+1.45, GR=0.5;   /* centred in the gap between the panes */
const globeG=new THREE.Group(); globeG.position.y=GY; g.add(globeG);
const globeP=Pane(new THREE.PlaneGeometry(GR*2.6,GR*2.6),8,8,{round:true,tint:0.12,a:1.3,edge:0.001,rt:true});
globeG.add(globeP.m);
const cage=new THREE.Group(); globeG.add(cage);
{ const a=[]; for(let j=1;j<8;j++){ const p=j/8*Math.PI; circ(a,Math.sin(p)*GR*1.1,Math.cos(p)*GR*1.1,72,0,TAU,2); }
  for(let i=0;i<12;i++){ const q=i/12*TAU; for(let j=0;j<24;j++){ if(j%3===2) continue; const p=j/24*Math.PI, r=(j+1)/24*Math.PI, R=GR*1.1;
    a.push(Math.sin(q)*Math.sin(p)*R,Math.cos(p)*R,Math.cos(q)*Math.sin(p)*R,Math.sin(q)*Math.sin(r)*R,Math.cos(r)*R,Math.cos(q)*Math.sin(r)*R); } }
  cage.add(lines(a,0.13)); }
const orbA=lines(circ([],GR*1.5,0,160,0,TAU,3),0.4); const orbAG=new THREE.Group(); orbAG.rotation.set(0.35,0,0.12); orbAG.add(orbA); globeG.add(orbAG);
const orbB=lines(circ([],GR*1.68,0,160),0.22); const orbBG=new THREE.Group(); orbBG.rotation.set(-0.2,0,-0.3); orbBG.add(orbB); globeG.add(orbBG);
const gStem=lines([0,TOP+0.01,0, 0,GY-GR*1.15,0],0.35); g.add(gStem);
const gNoise=pts((()=>{ const p=[]; for(let i=0;i<900;i++){ const y=1-i/899*2, s=Math.sqrt(1-y*y), a=i*2.39996; p.push(Math.cos(a)*s*GR,y*GR,Math.sin(a)*s*GR); } return p; })(),
  new Array(900).fill(0).map(()=>0.3+RND()*0.7),0.006,0.8); globeG.add(gNoise);
let globeK=0;
/* the panes: on a curve round where you stand (so they face you square), either side of the console and the place,
   from 5 to 23 degrees off centre and about 400 px tall at rest; a smoked glass behind each, so the light reads over the stars */
const EYEZ=-6.4, PR=4.5, PH=1.45, PY=2.03, PA0=0.095, PA1=0.395, PA=PA1-PA0;
const paneGeo=(th,r=PR)=>new THREE.CylinderGeometry(r,r,PH,48,1,true,th,PA);
const left=Pane(paneGeo(PA0),1000,1040,{flip:true,a:1,edge:0.012}); left.m.position.set(0,PY,EYEZ); g.add(left.m);
const right=Pane(paneGeo(-PA1),1000,1040,{flip:true,a:1,edge:0.012}); right.m.position.set(0,PY,EYEZ); g.add(right.m);
const smoke=new THREE.MeshBasicMaterial({color:0x04070C,transparent:true,opacity:0.5,depthWrite:false,side:THREE.DoubleSide});
[PA0,-PA1].forEach(th=>{ const m=new THREE.Mesh(paneGeo(th,PR+0.02),smoke); m.position.set(0,PY,EYEZ); m.renderOrder=4; g.add(m); });
[PA0,-PA1].forEach(th=>{ const a=[], P=q=>[Math.sin(q)*PR,Math.cos(q)*PR+EYEZ];
  [PY-PH/2-0.02,PY+PH/2+0.02].forEach(y=>{ for(let i=0;i<32;i++){ const [x0,z0]=P(th+PA*i/32), [x1,z1]=P(th+PA*(i+1)/32); a.push(x0,y,z0,x1,y,z1); } });
  g.add(lines(a,0.3)); });

/* ================= the panes' faces ================= */
let tab='sig', hover=null;
const S=()=>O.J, $=O.$;
const nameOf=d=>d.unknown?(d.rare?'strong signal':'unknown signal'):(d.name||'signal');
const lenTxt=m=>{ m=Math.round(m); return m<60?m+' MIN':Math.floor(m/60)+'H'+(m%60?' '+String(m%60).padStart(2,'0')+'M':''); };
const lyTxt=v=>(v<10?v.toFixed(2):v<100?v.toFixed(1):Math.round(v))+' LY';
const colOf=d=>d.unknown?(d.rare?'#FFD98A':'#D8E6F5'):(d.hue||'#9FE3FF');
const kindOf=d=>d.unknown?(d.rare?'STRONG SIGNAL':'UNKNOWN'):((d.rare?'TITAN · ':'')+String(d.kind||'')).toUpperCase();
const sigs=()=>{ const J=S(); return J?(J.sig||[]).map((d,i)=>({d,i})).filter(o=>o.d.lit>=0):[]; };
const isHv=(P,a)=>hover&&hover.p===P&&hover.act===a;
const thumbs=new Map();
function thumbImg(d){ if(d.unknown||!O.thumb) return null; const k=d.seed+'|'+(d.rare?1:0); let im=thumbs.get(k);
  if(!im){ const u=O.thumb(d); if(!u) return null; im=new Image(); im.src=u; thumbs.set(k,im); } return im.complete&&im.naturalWidth?im:null; }
/* every pane: corner brackets, a ruler down each side, a faint dotted field, a header rule with ticks. Type is big: the pane is
   about 400 px tall on screen, so 1 canvas px is ~0.4 screen px; nothing smaller than 30 */
function frame(P,title,sub){ const {cx,W,H}=P; cx.clearRect(0,0,W,H);
  cx.fillStyle='rgba(150,210,255,.04)'; cx.fillRect(0,0,W,H);
  cx.fillStyle='rgba(200,235,255,.08)'; for(let y=60;y<H-40;y+=48) for(let x=60;x<W-40;x+=48) cx.fillRect(x,y,2,2);
  cx.strokeStyle='rgba(225,244,255,.85)'; cx.lineWidth=4; const k=50;
  [[0,0,1,1],[W,0,-1,1],[0,H,1,-1],[W,H,-1,-1]].forEach(([x,y,sx,sy])=>{ cx.beginPath(); cx.moveTo(x+sx*6,y+sy*(k+6)); cx.lineTo(x+sx*6,y+sy*6); cx.lineTo(x+sx*(k+6),y+sy*6); cx.stroke(); });
  cx.lineWidth=2; cx.strokeStyle='rgba(200,235,255,.3)';
  for(let y=100;y<H-70;y+=24){ const L=y%120===4?20:10; cx.beginPath(); cx.moveTo(14,y); cx.lineTo(14+L,y); cx.moveTo(W-14,y); cx.lineTo(W-14-L,y); cx.stroke(); }
  cx.font='500 62px '+FONT; cx.fillStyle='#F6FCFF'; cx.fillText(title,56,108);
  if(sub){ cx.font='400 34px '+FONT; cx.fillStyle='rgba(215,240,255,.8)'; cx.fillText(sub,58,158); }
  cx.fillStyle='rgba(215,240,255,.45)'; cx.fillRect(56,184,W-112,3); for(let x=56;x<=W-56;x+=36) cx.fillRect(x,184,3,(x-56)%180===0?16:8); }
function btn(P,x,y,w,h,label,on,act,lit){ const {cx}=P, hv=on&&isHv(P,act);
  cx.lineWidth=4; cx.strokeStyle=on?(hv?'rgba(255,255,255,1)':lit?'rgba(230,250,255,.95)':'rgba(200,238,255,.75)'):'rgba(190,235,255,.22)';
  cx.fillStyle=on?(hv?'rgba(170,230,255,.34)':lit?'rgba(170,230,255,.2)':'rgba(170,230,255,.07)'):'rgba(0,0,0,0)';
  const c=20; cx.beginPath(); cx.moveTo(x+c,y); cx.lineTo(x+w,y); cx.lineTo(x+w,y+h-c); cx.lineTo(x+w-c,y+h); cx.lineTo(x,y+h); cx.lineTo(x,y+c); cx.closePath(); cx.fill(); cx.stroke();
  cx.font='500 '+Math.round(h*0.36)+'px '+FONT; cx.textAlign='center'; cx.fillStyle=on?'#F6FCFF':'rgba(220,240,255,.32)';
  cx.fillText(label,x+w/2,y+h*0.63); cx.textAlign='left'; if(on) P.hits.push({x,y,w,h,act}); }
function tabs(P){ const {cx}=P; let x=P.W-56;
  [['history','hist'],['signals','sig']].forEach(([l,k])=>{ cx.font='500 30px '+FONT; const w=cx.measureText(l.toUpperCase()).width+44, on=tab===k, hv=isHv(P,'t'+k);
    cx.lineWidth=3; cx.strokeStyle=on?'rgba(235,250,255,.95)':hv?'rgba(230,250,255,.65)':'rgba(200,235,255,.32)'; cx.strokeRect(x-w,62,w,60);
    if(on){ cx.fillStyle='rgba(170,230,255,.18)'; cx.fillRect(x-w,62,w,60); }
    cx.fillStyle=on?'#fff':'rgba(215,240,255,.7)'; cx.fillText(l.toUpperCase(),x-w+22,103); P.hits.push({x:x-w,y:62,w,h:60,act:'t'+k}); x-=w+12; }); }
const fit=(cx,txt,w)=>{ txt=String(txt); if(cx.measureText(txt).width<=w) return txt; while(txt.length>1&&cx.measureText(txt+'…').width>w) txt=txt.slice(0,-1); return txt+'…'; };
function drawLeft(t){ const P=left, {cx,W,H}=P; P.hits=[]; const J=S(); if(!J) return;
  const RY=206, RH=160;
  if(tab==='sig'){ const L=sigs(); frame(P,'SIGNALS',L.length?L.length+' HEARD · PICK ONE':'NOTHING HEARD YET'); tabs(P);
    if(!L.length){ cx.font='400 40px '+FONT; cx.fillStyle='rgba(215,240,255,.7)'; cx.fillText('SCAN TO LISTEN FOR',56,290); cx.fillText('PLACES TO GO',56,340);
      for(let i=0;i<3;i++){ cx.strokeStyle='rgba(200,235,255,.12)'; cx.lineWidth=2; cx.strokeRect(48,390+i*(RH+8),W-96,RH-12); } }
    L.slice(0,5).forEach(({d,i},k)=>{ const y=RY+k*(RH+8), pick=J.chosen===i, hv=isHv(P,'s'+i), col=colOf(d);
      if(pick||hv){ cx.fillStyle=pick?'rgba(170,230,255,.15)':'rgba(170,230,255,.07)'; cx.fillRect(44,y,W-88,RH); }
      cx.strokeStyle=pick?'rgba(240,252,255,.8)':'rgba(200,235,255,.2)'; cx.lineWidth=pick?3:2; cx.strokeRect(44,y,W-88,RH);
      if(pick){ cx.fillStyle=col; cx.fillRect(44,y,10,RH); }
      const im=thumbImg(d), ccx=124, ccy=y+RH/2; if(im){ cx.save(); cx.beginPath(); cx.arc(ccx,ccy,50,0,TAU); cx.clip(); cx.drawImage(im,ccx-50,ccy-50,100,100); cx.restore();
        cx.strokeStyle='rgba(230,250,255,.55)'; cx.lineWidth=2; cx.beginPath(); cx.arc(ccx,ccy,56,0,TAU); cx.stroke(); }
      else { cx.fillStyle=col; cx.globalAlpha=0.9; cx.beginPath(); cx.arc(ccx,ccy,d.unknown?12:28,0,TAU); cx.fill(); cx.globalAlpha=1; }
      cx.textAlign='right'; cx.font='500 50px '+FONT; cx.fillStyle=col; const tw=cx.measureText(lenTxt(d.min)).width; cx.fillText(lenTxt(d.min),W-70,y+70);
      cx.font='400 32px '+FONT; cx.fillStyle='rgba(215,240,255,.72)'; const dz=d.z||0; cx.fillText(lyTxt(d.d)+(Math.abs(dz)<0.05?'':dz>0?' ▲':' ▼'),W-70,y+122); cx.textAlign='left';
      cx.font=(pick?'600 ':'500 ')+'52px '+FONT; cx.fillStyle=pick?'#fff':'rgba(240,250,255,.95)'; cx.fillText(fit(cx,nameOf(d).toUpperCase(),W-70-tw-36-200),200,y+72);
      cx.font='400 32px '+FONT; cx.fillStyle='rgba(215,240,255,.72)'; cx.fillText(fit(cx,kindOf(d),W-70-200-200),200,y+122);
      P.hits.push({x:44,y,w:W-88,h:RH,act:'s'+i}); });
  } else { const tr=(J.nav&&J.nav.trail)||[]; frame(P,'HISTORY',tr.length?tr.length+' PLACES · '+lyTxt(J.nav.ly||0):'NO PLACES YET'); tabs(P);
    tr.slice(-5).reverse().forEach((s,k)=>{ const y=RY+k*(RH+8), col=s.hue||'#9FE3FF', ccy=y+RH/2;
      cx.fillStyle=col; cx.globalAlpha=0.85; cx.beginPath(); cx.arc(124,ccy,24,0,TAU); cx.fill(); cx.globalAlpha=1;
      if(k<4){ cx.strokeStyle='rgba(200,235,255,.3)'; cx.lineWidth=3; cx.beginPath(); cx.moveTo(124,ccy+32); cx.lineTo(124,ccy+RH-24); cx.stroke(); }
      const d=new Date(s.at||Date.now()); cx.textAlign='right'; cx.font='500 44px '+FONT; cx.fillStyle='rgba(230,248,255,.92)'; cx.fillText(lenTxt(s.got||s.min||0),W-70,y+70);
      cx.font='400 32px '+FONT; cx.fillStyle='rgba(215,240,255,.65)'; cx.fillText(d.toLocaleDateString('en-GB',{day:'numeric',month:'short'}).toUpperCase(),W-70,y+122); cx.textAlign='left';
      cx.font='500 50px '+FONT; cx.fillStyle='rgba(240,250,255,.95)'; cx.fillText(fit(cx,String(s.name||'').toUpperCase(),W-460),200,y+72);
      cx.font='400 32px '+FONT; cx.fillStyle='rgba(215,240,255,.7)'; cx.fillText(fit(cx,String(s.kind||'').toUpperCase(),W-460),200,y+122); }); }
  P.tex.needsUpdate=true; }
function drawRight(t){ const P=right, {cx,W,H}=P; P.hits=[]; const J=S(); if(!J) return;
  const mode=J.mode, c=J.chosen>=0?J.sig[J.chosen]:null, guest=J.guest, pre=c&&mode!=='trip';
  const tm=($('pomTime')&&$('pomTime').textContent)||'', md=(($('pomMode')&&$('pomMode').textContent)||'').toUpperCase();
  frame(P,'JOURNEY',mode==='trip'&&J.dest?'TO '+String(J.dest.name||'').toUpperCase():mode==='break'&&J.arrived?'AT '+String(J.arrived.name||'').toUpperCase():'AT REST');
  const big=pre?(c.min<60?String(Math.round(c.min)):lenTxt(c.min)):tm;
  cx.font='300 230px '+FONT; cx.fillStyle='#F6FCFF'; cx.fillText(fit(cx,big,W-100),46,420);
  cx.font='500 38px '+FONT; cx.fillStyle='rgba(215,240,255,.85)'; cx.fillText(pre?(c.min<60?'MINUTES · THE TRIP':'THE TRIP'):md,56,480);
  if(pre){ cx.font='600 64px '+FONT; cx.fillStyle=colOf(c); cx.fillText(fit(cx,nameOf(c).toUpperCase(),W-112),54,572);
    cx.font='400 36px '+FONT; cx.fillStyle='rgba(220,242,255,.82)'; cx.fillText(fit(cx,kindOf(c)+'  ·  '+lyTxt(c.d),W-112),56,624); }
  else if(mode!=='trip'){ cx.font='400 40px '+FONT; cx.fillStyle='rgba(215,240,255,.7)'; cx.fillText(sigs().length?'PICK A PLACE FROM SIGNALS':'SCAN, THEN PICK A PLACE',56,590); }
  const by=670, bh=130, bw=(W-112-28)/2;
  if(mode==='trip') btn(P,56,by,W-112,bh,'STOP',!guest,'stop');
  else { btn(P,56,by,bw,bh,'SCAN',!guest,'scan'); btn(P,56+bw+28,by,bw,bh,'SET OFF',!!c&&!guest,'go',!!c); }
  const tl=$('tlines'), ls=tl?[...tl.querySelectorAll('p')].slice(0,3).map(p=>p.textContent):[];
  cx.fillStyle='rgba(200,235,255,.3)'; cx.fillRect(56,836,W-112,3);
  cx.font='400 34px '+MONO;
  ls.forEach((l,k)=>{ cx.fillStyle='rgba(220,242,255,'+(0.92-k*0.22)+')'; cx.fillText(fit(cx,String(l).toUpperCase(),W-112),56,890+k*48); });
  if(!ls.length){ cx.fillStyle='rgba(220,242,255,.5)'; cx.fillText('> STANDING BY',56,890); }
  P.tex.needsUpdate=true; }

/* ================= the place, turning ================= */
const _cq=new THREE.Quaternion(), _wq=new THREE.Quaternion();
function placeGlobe(camera,t,dt){
  const J=S(); _cq.copy(g.getWorldQuaternion(_wq)).invert().multiply(camera.quaternion);
  const c=J&&J.chosen>=0&&J.mode!=='trip'?J.sig[J.chosen]:null;
  globeK+=((c?1:0)-globeK)*Math.min(1,dt*3);
  globeG.visible=gStem.visible=globeK>0.02; globeG.scale.setScalar(0.6+0.4*ss(0,1,globeK));
  if(globeG.visible){ const tex=c&&!c.unknown&&O.globe?O.globe(c,t,dt):null;
    globeP.m.visible=!!tex; if(tex) globeP.m.material.uniforms.map.value=tex; gNoise.visible=!tex;
    globeP.m.material.uniforms.uA.value=1.3*globeK; globeP.m.quaternion.copy(_cq);
    cage.rotation.y=t*0.12; orbA.rotation.y=t*0.3; orbB.rotation.y=-t*0.18; gNoise.rotation.y=t*0.2; }
}

/* ================= the bridge ================= */
const rig=new THREE.Group(); O.roomWrap.add(rig);           /* rides with the rhoom, so it turns to the course */
rig.add(g); g.position.set(0,1.105-TOP,0);                 /* the hologram stands on the console's lens */
let detail=+(new URLSearchParams(location.search).get('detail')||0)?1:0;
let envG=null, envTick=null, holoLight=null, keyLight=null, envTex=null, envDirty=true, saved=null, active=false;
const _rm=new THREE.Matrix4();
function canvasMap(w,h,draw,srgb){ const c=document.createElement('canvas'); c.width=w; c.height=h; draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; if(srgb) t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=8; return t; }
const noise=(x,w,h,a)=>{ const d=x.getImageData(0,0,w,h); for(let i=0;i<d.data.length;i+=4){ const n=(RND()-0.5)*a; d.data[i]+=n; d.data[i+1]+=n; d.data[i+2]+=n; } x.putImageData(d,0,0); };
/* a box with every edge rounded, so each catches a thin line of light; its faces mapped once across (one panel per box) */
function rbox(w,h,d,r=0.035){ r=Math.min(r,w*0.45,h*0.45,d*0.45); const iw=w/2-r, ih=h/2-r, e=0.0005, s=new THREE.Shape();
  s.moveTo(-iw+e,-ih); s.lineTo(iw-e,-ih); s.absarc(iw-e,-ih+e,e,-Math.PI/2,0); s.lineTo(iw,ih-e); s.absarc(iw-e,ih-e,e,0,Math.PI/2);
  s.lineTo(-iw+e,ih); s.absarc(-iw+e,ih-e,e,Math.PI/2,Math.PI); s.lineTo(-iw,-ih+e); s.absarc(-iw+e,-ih+e,e,Math.PI,Math.PI*1.5);
  const gg=new THREE.ExtrudeGeometry(s,{depth:Math.max(0.001,d-2*r),bevelEnabled:true,bevelSize:r,bevelThickness:r,bevelSegments:3,curveSegments:3});
  gg.translate(0,0,-(d-2*r)/2); const p=gg.attributes.position, uv=gg.attributes.uv;
  for(let i=0;i<p.count;i++) uv.setXY(i,p.getX(i)/w+0.5,p.getY(i)/h+0.5);
  gg.computeVertexNormals(); return gg; }
const PAL={wall:0xF3F5F7, wall2:0xE3E7EC, accent:0xE7765B, teal:0x2FB4A6, trim:0x22272E, floor:0x3A4048, metal:0xB4BCC6, glow:0xF2F7FF, cool:0x8FD8FF};   /* cool white, not cream */
/* the window: a chamfered opening, wide and tall, nothing across it */
const WZ=7.5, WX=7.0, WY0=0.75, WY1=7.25, CH=1.1;
function buildBridge(more){
  const G=new THREE.Group(), maps={
    bump:canvasMap(512,512,(x,w,h)=>{ x.fillStyle='#808080'; x.fillRect(0,0,w,h); noise(x,w,h,10);
      x.strokeStyle='#303030'; x.lineWidth=5; x.strokeRect(2,2,w-4,h-4); x.strokeStyle='#5a5a5a'; x.lineWidth=2; x.beginPath(); x.moveTo(0,h*0.62); x.lineTo(w,h*0.62); x.stroke();
      x.fillStyle='#3a3a3a'; [[24,24],[w-24,24],[24,h-24],[w-24,h-24]].forEach(([a,b])=>{ x.beginPath(); x.arc(a,b,5,0,TAU); x.fill(); }); }),
    rough:canvasMap(256,256,(x,w,h)=>{ x.fillStyle='#8a8a8a'; x.fillRect(0,0,w,h); noise(x,w,h,40); for(let i=0;i<40;i++){ x.fillStyle='rgba(60,60,60,'+RND()*0.2+')'; x.fillRect(RND()*w,RND()*h,RND()*60,1); } }),
    floorBump:canvasMap(512,512,(x,w,h)=>{ x.fillStyle='#808080'; x.fillRect(0,0,w,h); noise(x,w,h,8); x.strokeStyle='#2a2a2a'; x.lineWidth=3;
      for(let i=0;i<=4;i++){ x.beginPath(); x.moveTo(i*w/4,0); x.lineTo(i*w/4,h); x.stroke(); x.beginPath(); x.moveTo(0,i*h/4); x.lineTo(w,i*h/4); x.stroke(); } }),
    brushed:canvasMap(256,256,(x,w,h)=>{ x.fillStyle='#777'; x.fillRect(0,0,w,h); for(let i=0;i<500;i++){ x.fillStyle='rgba('+(RND()<0.5?'255,255,255':'0,0,0')+','+RND()*0.06+')'; x.fillRect(0,RND()*h,w,1); } })};
  const mats={};
  const mat=k=>mats[k]||(mats[k]=(()=>{
    if(k==='glow'||k==='cool') return new THREE.MeshBasicMaterial({color:new THREE.Color(k==='glow'?PAL.glow:PAL.cool).multiplyScalar(1.25),toneMapped:false});
    const metal=k==='metal'||k==='trim', o={color:PAL[k],roughness:{wall:0.62,wall2:0.7,accent:0.5,teal:0.45,trim:0.35,floor:0.55,metal:0.28}[k],metalness:metal?0.85:0.02,envMapIntensity:1};
    if(k==='wall'||k==='wall2'||k==='accent'||k==='teal') Object.assign(o,{bumpMap:maps.bump,bumpScale:1.2,roughnessMap:maps.rough});
    if(k==='floor') Object.assign(o,{bumpMap:maps.floorBump,bumpScale:1.0,roughnessMap:maps.rough,clearcoat:0.5,clearcoatRoughness:0.25});
    if(metal) o.roughnessMap=maps.brushed;
    return k==='floor'?new THREE.MeshPhysicalMaterial(o):new THREE.MeshStandardMaterial(o); })());
  const add=(geo,k,x,y,z,rx=0,ry=0,rz=0,shadow=true)=>{ const m=new THREE.Mesh(geo,mat(k)); m.position.set(x,y,z); m.rotation.set(rx,ry,rz);
    if(shadow&&k!=='glow'&&k!=='cool'){ m.castShadow=true; m.receiveShadow=true; } G.add(m); return m; };
  const box=(w,h,d,k,x,y,z,ry=0,sh=true,r)=>add(rbox(w,h,d,r),k,x,y,z,0,ry,0,sh);
  const flat=(w,h,d,k,x,y,z,ry=0)=>add(new THREE.BoxGeometry(w,h,d),k,x,y,z,0,ry,0,false);   /* light strips: too thin to round */
  /* floor and dais */
  const fl=add(new THREE.PlaneGeometry(22,20),'floor',0,0,2,-Math.PI/2); fl.castShadow=false;
  ['bumpMap','roughnessMap'].forEach(k=>{ const t=fl.material[k]; if(t){ t.repeat.set(5,5); t.needsUpdate=true; } });
  add(new THREE.CylinderGeometry(2.4,2.5,0.12,96),'trim',0,0.06,0);
  add(new THREE.TorusGeometry(2.45,0.02,8,160),'cool',0,0.12,0,-Math.PI/2,0,0,false);
  /* the console: a turned pedestal (its rim rounded), a broad top, a lit ring, the lens, inlaid ticks */
  const prof=[[0,0],[1.05,0],[1.1,0.03],[1.1,0.1],[0.64,0.34],[0.52,0.62],[0.9,0.84],[1.26,0.885],[1.3,0.92],[1.29,0.955],[1.22,0.97],[0,0.97]].map(p=>new THREE.Vector2(p[0],p[1]));
  add(new THREE.LatheGeometry(prof,96),'metal',0,0.12,0);
  add(new THREE.CylinderGeometry(1.18,1.18,0.012,96),'trim',0,1.095,0);
  add(new THREE.TorusGeometry(1.26,0.014,8,160),'glow',0,1.09,0,-Math.PI/2);
  add(new THREE.CircleGeometry(0.3,64),'cool',0,1.104,0,-Math.PI/2);
  for(let i=0;i<12;i++){ const a=(i+0.5)/12*TAU; add(new THREE.BoxGeometry(0.02,0.004,0.3),i%3?'trim':'glow',Math.sin(a)*0.82,1.103,Math.cos(a)*0.82,0,a,0,false); }
  /* the front: a wall with the window cut out, a deep bevelled frame, a sill with a light run */
  const win=(g0=0)=>{ const x0=-WX-g0,x1=WX+g0,y0=WY0-g0,y1=WY1+g0,c=CH+g0*0.41; return [[x0+c,y0],[x1-c,y0],[x1,y0+c],[x1,y1-c],[x1-c,y1],[x0+c,y1],[x0,y1-c],[x0,y0+c]]; };
  const shp=(p,h)=>{ const s=new THREE.Shape(p.map(q=>new THREE.Vector2(q[0],q[1]))); if(h) s.holes.push(new THREE.Path(h.map(q=>new THREE.Vector2(q[0],q[1])).reverse())); return s; };
  const fw=add(new THREE.ShapeGeometry(shp([[-11,0],[11,0],[11,8],[-11,8]],win(0.35))),'trim',0,0,WZ+0.05); fw.material.side=THREE.DoubleSide;
  add(new THREE.ExtrudeGeometry(shp(win(0.4),win(0)),{depth:0.6,bevelEnabled:true,bevelSize:0.05,bevelThickness:0.05,bevelSegments:4}),'trim',0,0,WZ-0.55);
  add(new THREE.ShapeGeometry(shp(win(0.03),win(0))),'cool',0,0,WZ-0.6,0,0,0,false).material.side=THREE.DoubleSide;
  box(WX*2+0.6,0.22,0.9,'trim',0,WY0-0.11,WZ-0.75,0,true,0.05); flat(WX*2-0.6,0.012,0.02,'cool',0,WY0+0.005,WZ-1.21);
  /* the walls: panels in two tones running toward the window, a kick light at the foot, upper panels */
  [-1,1].forEach(s=>{
    const N=more?5:4, L=12.4/N;
    for(let i=0;i<N;i++){ const z=-3.6+L*(i+0.5), x=s*(8.5-i*0.12), ry=-s*(Math.PI/2-0.04);
      box(L-0.06,3.0,0.25,i%2?'wall2':'wall',x,1.9,z,ry);
      if(more) box(L-0.06,0.55,0.27,i%3===1?'teal':'accent',x,3.75,z,ry); else box(L-0.06,0.55,0.25,'wall2',x,3.75,z,ry);
      box(L-0.06,0.4,0.3,'trim',x,0.2,z,ry);
      flat(L-0.2,0.035,0.29,'glow',x,0.42,z,ry);
      box(L-0.06,3.6,0.25,'wall2',x,5.9,z,ry); }
    if(more){ box(0.7,8,0.7,'trim',s*7.95,4,WZ-0.6,0,true,0.06); flat(0.06,6.5,0.72,'cool',s*(7.95-0.36),4,WZ-0.6);
      /* a low desk either side (no screens: the panes are the only displays) */
      const sx=s*4.6, sz=3.2, ry=s*0.5;
      box(1.9,0.95,0.85,'trim',sx,0.475,sz,ry); box(2.0,0.06,0.95,'metal',sx,0.98,sz,ry,true,0.02);
      flat(0.06,0.012,8.5,'cool',s*1.3,0.006,3.4); flat(0.25,0.01,8.5,'trim',s*1.3,0.004,3.4); }
  });
  const ce=add(new THREE.PlaneGeometry(22,20),'wall2',0,8,2,Math.PI/2); ce.castShadow=false;
  [-2.6,0,2.6].forEach(x=>flat(0.35,0.05,12,'glow',x,7.96,1.5));
  /* contact shadows: soft dark pools under the console (and the desks), and a darkening where the walls meet the floor */
  const ao=canvasMap(128,128,(x,w,h)=>{ const gr=x.createRadialGradient(64,64,0,64,64,64); gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(0.6,'rgba(255,255,255,.5)'); gr.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle=gr; x.fillRect(0,0,w,h); });
  const aoL=canvasMap(4,64,(x,w,h)=>{ const gr=x.createLinearGradient(0,0,0,h); gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle=gr; x.fillRect(0,0,w,h); });
  aoL.wrapS=aoL.wrapT=THREE.ClampToEdgeWrapping;
  const pool=(r,x,z,o)=>{ const m=new THREE.Mesh(new THREE.PlaneGeometry(r*2,r*2),new THREE.MeshBasicMaterial({color:0,alphaMap:ao,transparent:true,opacity:o,depthWrite:false}));
    m.rotation.x=-Math.PI/2; m.position.set(x,0.125,z); G.add(m); };
  pool(1.9,0,0,0.75); if(more) [-1,1].forEach(s=>pool(1.4,s*4.6,3.2,0.6));
  /* a strip on the floor, dark on its wall side (rz turns which side that is) */
  const edge=(len,x,z,rz,o)=>{ const m=new THREE.Mesh(new THREE.PlaneGeometry(len,1.1),new THREE.MeshBasicMaterial({color:0,alphaMap:aoL,transparent:true,opacity:o,depthWrite:false}));
    m.rotation.set(-Math.PI/2,0,rz); m.position.set(x,0.004,z); G.add(m); };
  [-1,1].forEach(s=>edge(12.6,s*7.75,2.6,-s*Math.PI/2,0.55));
  edge(22,0,WZ-0.5,Math.PI,0.5);
  return {G,mats};
}
function lightsFor(G,more){
  const add=l=>{ G.add(l); if(l.target) G.add(l.target); return l; };
  add(new THREE.HemisphereLight(0xDCE6FF,0x1E2026,0.3));
  [-2.6,2.6].forEach(x=>{ const sp=add(new THREE.SpotLight(0xF4F8FF,110,22,0.9,0.6,1.6)); sp.position.set(x,7.6,0.5); sp.target.position.set(x*0.4,0,1.2); });
  /* the key: the one light that casts a shadow, drawn once (and again only if the rhoom turns) */
  const key=add(new THREE.SpotLight(0xFFFFFF,140,18,0.55,0.55,1.5)); key.position.set(-1.2,7.6,-1.6); key.target.position.set(0,0.9,0.4);
  key.castShadow=true; key.shadow.mapSize.set(1024,1024); key.shadow.bias=-0.0004; key.shadow.normalBias=0.02; key.shadow.camera.near=1; key.shadow.camera.far=20;
  key.shadow.autoUpdate=false; key.shadow.needsUpdate=true; keyLight=key;
  /* the window's cold: a broad light in from the glass */
  const w=add(new THREE.DirectionalLight(0xB4CCF0,0.85)); w.position.set(0,5,10); w.target.position.set(0,0,0);
  const hl=add(new THREE.PointLight(0xA8E6FF,2.2,6,2)); hl.position.set(0,2.3,0); holoLight=hl;
  if(more) [-1,1].forEach(s=>{ const p=add(new THREE.PointLight(0xEEF4FF,3,6,1.8)); p.position.set(s*7,0.6,1); });
}
/* shafts of light from the window (no dust: specks in front of the walls read as stars) */
function extras(G){
  const shaftMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
    uniforms:{uT:HU.uTime,uC:{value:new THREE.Color(0x7FA8E0)}},
    vertexShader:'varying vec2 vU; varying vec3 vW; void main(){ vU=uv; vW=(modelMatrix*vec4(position,1.0)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.0); }',
    fragmentShader:`uniform float uT; uniform vec3 uC; varying vec2 vU; varying vec3 vW;
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ float e=smoothstep(0.0,0.35,vU.x)*smoothstep(1.0,0.65,vU.x); float l=smoothstep(0.0,0.25,vU.y)*smoothstep(1.0,0.5,vU.y);
        float m=0.6+0.4*n(vec2(vU.x*6.0,vW.y*1.5-uT*0.15));
        gl_FragColor=vec4(uC*0.06*e*l*m,1.0); }`});
  [[-4,0.2],[0,0],[4,-0.2]].forEach(([x,r])=>{ const m=new THREE.Mesh(new THREE.PlaneGeometry(3,9),shaftMat); m.position.set(x,2.6,4.6); m.rotation.set(-0.95,r,0); G.add(m); });
  return null;
}
function setDetail(n){
  n=n?1:0; if(envG&&n===detail) return; detail=n;
  if(envG){ rig.remove(envG); envG.traverse(o=>{ if(o.geometry) o.geometry.dispose(); if(o.material){ const m=o.material; ['map','bumpMap','roughnessMap','alphaMap'].forEach(k=>m[k]&&m[k].dispose&&m[k].dispose()); m.dispose(); } }); }
  const B=buildBridge(!!n); lightsFor(B.G,!!n); envTick=extras(B.G);
  envG=B.G; rig.add(envG); envDirty=true; _rm.identity(); }
/* the bridge's own reflections: a cube photo from beside the console, twice, blurred into the image light.
   8-bit on purpose: lighter, and a half-float cube target left every lit surface blank on a software renderer */
let pmrem=null;
function capture(){ const r=O.renderer, sc=O.scene;
  if(!pmrem) pmrem=new THREE.PMREMGenerator(r);
  const crt=new THREE.WebGLCubeRenderTarget(128,{type:THREE.UnsignedByteType}), cam=new THREE.CubeCamera(0.05,40,crt);
  rig.localToWorld(cam.position.set(0,2.4,-1.2));   /* no parent: it places itself */
  const gv=g.visible; g.visible=false; let tex=null, prev=null;
  try{ sc.environment=null;
    for(let pass=0;pass<2;pass++){ cam.update(r,sc); const rt=pmrem.fromCubemap(crt.texture);
      if(prev) prev.dispose(); prev=rt; tex=rt.texture; sc.environment=tex; } }
  finally{ g.visible=gv; crt.dispose(); }
  if(envTex&&envTex!==tex) envTex.dispose(); envTex=tex; envDirty=false; }
/* walls are walls. The room's scene still holds the sky and some of the rhoom's own effects, outside the bridge:
   - the sky's far layers (the soft star field, the nebula, the planets' dark cards) are drawn ignoring depth, which off the bridge
     lets them sit over the rhoom; here they are depth-tested, so only the window shows them
   - the rhoom's near effects (its floating dust, its glow) sit right inside the bridge and read as stars on the floor; here they are hidden
   Checked again every second for layers made later; everything is put back as it was when you leave */
const skyDT=new Map(), nearV=new Map(); let skyT=0;
const inRig=o=>{ for(let p=o;p;p=p.parent) if(p===rig) return true; return false; };
const _sp=new V3();
function skyDepth(on){
  if(!on){ skyDT.forEach((v,m)=>{ m.depthTest=v; }); skyDT.clear(); nearV.forEach((v,o)=>{ o.visible=v; }); nearV.clear(); return; }
  O.scene.traverse(o=>{ const ms=o.material; if(!ms||inRig(o)) return;
    (Array.isArray(ms)?ms:[ms]).forEach(m=>{ if(m.depthTest===false&&!skyDT.has(m)){ skyDT.set(m,false); m.depthTest=true; } });
    if((o.isPoints||o.isSprite)&&o.visible&&!nearV.has(o)){ const g=o.geometry; if(g&&!g.boundingSphere) g.computeBoundingSphere();
      const far=(g&&g.boundingSphere?g.boundingSphere.radius:0)>60||o.getWorldPosition(_sp).distanceTo(rig.getWorldPosition(new V3()))>40;
      if(!far){ nearV.set(o,true); o.visible=false; } } });
}
/* the look of the whole frame on the bridge: AgX, the bridge's image light, a breath of haze */
function look(){ const r=O.renderer, sc=O.scene;
  if(!saved) saved={tm:r.toneMapping,env:sc.environment,fog:sc.fog?sc.fog.density:null};
  r.toneMapping=active?THREE.AgXToneMapping:saved.tm;
  sc.environment=active&&envTex?envTex:saved.env;
  if(sc.fog&&saved.fog!=null) sc.fog.density=active?0.011:saved.fog; }
setDetail(detail);

/* ================= picking ================= */
const ray=new THREE.Raycaster(), ndc=new THREE.Vector2();
function hitAt(x,y,camera){
  if(HU.uFade.value<0.6||!g.visible) return null;
  ndc.set(x/innerWidth*2-1,-(y/innerHeight)*2+1); ray.setFromCamera(ndc,camera);
  for(const h of ray.intersectObjects([left.m,right.m],false)){
    const P=h.object===left.m?left:right; if(!h.uv) continue;
    const u=P.flip?1-h.uv.x:h.uv.x, px=u*P.W, py=(1-h.uv.y)*P.H, r=P.hits.find(q=>px>=q.x&&px<=q.x+q.w&&py>=q.y&&py<=q.y+q.h);
    if(r) return {p:P,act:r.act}; }
  return null; }
function act(a){ if(!a) return false; const J=S(), click=id=>{ const b=$(id); if(b&&!b.disabled) b.click(); };
  if(a==='go'){ if(J.chosen>=0&&J.mode!=='trip') J.setOff(); }
  else if(a==='scan') click('pomScan'); else if(a==='stop') click('pomSkip');
  else if(a==='tsig'||a==='thist') tab=a.slice(1);
  else if(a[0]==='s'){ const i=+a.slice(1); if(J.chosen!==i) O.choose(i); }
  return true; }

/* ================= each frame ================= */
let tPane=0, gNext=9+RND()*9, gLeft=0, keyL='', keyR='';
/* the panes are big canvases: draw (and send to the GPU) only when what they show has changed */
const hvOf=P=>hover&&hover.p===P?hover.act:'';
const txt=id=>{ const e=$(id); return e?e.textContent:''; };
function paneKeys(){ const J=S(); if(!J) return ['',''];
  const tr=(J.nav&&J.nav.trail)||[];
  const l=[tab,hvOf(left),J.chosen,tr.length,sigs().map(o=>o.i+':'+o.d.min+':'+(thumbImg(o.d)?1:0)).join(',')].join('|');
  const tl=$('tlines'), ls=tl?[...tl.querySelectorAll('p')].slice(0,4).map(p=>p.textContent).join('/'):'';
  const r=[J.mode,J.chosen,J.guest,hvOf(right),txt('pomTime'),txt('pomMode'),J.dest&&J.dest.name,J.arrived&&J.arrived.name,ls].join('|');
  return [l,r]; }
const _hc=new THREE.Color(), _w=new THREE.Color(1,1,1), _wp=new V3();
return {
  ENVS:['bridge'], env:5, setEnv(){}, setDetail, get detail(){ return detail; }, panes:[left,right],
  /* where you stand: well back from the console, eyes level with the window, a slow drift side to side so it reads in depth */
  pose(t,pos,look){ const s=Math.sin(t*0.07)*0.06;
    O.roomWrap.localToWorld(pos.set(Math.sin(s)*-6.4,2.6,-Math.cos(s)*6.4)); O.roomWrap.localToWorld(look.set(0,2.45,3)); },
  update(camera,t,dt,e,on){
    const fade=on?1-ss(0.02,0.3,e):0; HU.uFade.value=fade;
    if(on!==active){ active=on; look(); skyT=0; if(!on){ skyDepth(false); C.room.visible=true; C.hide(false); } }
    window.RH_BR=on;
    rig.visible=on;
    if(!on) return;
    C.hide(false); C.room.visible=false;
    skyT-=dt; if(skyT<=0){ skyT=1; skyDepth(true); }
    /* the shadow is drawn again only when the rhoom has turned; the reflections once per build */
    rig.updateMatrixWorld(); if(keyLight&&!_rm.equals(rig.matrixWorld)){ _rm.copy(rig.matrixWorld); keyLight.shadow.needsUpdate=true; }
    if(envDirty){ try{ capture(); look(); }catch(err){ envDirty=false; console.error('plan: no reflections',err); } }
    if(envTick) envTick(dt);
    g.visible=fade>0.004;
    if(!g.visible) return;
    try{ _hc.set(O.hex()); }catch(err){ _hc.set(0xA8E6FF); } HU.uColor.value.copy(_hc).lerp(_w,0.45);
    if(holoLight) holoLight.color.copy(_hc).lerp(_w,0.3);
    smoke.opacity=0.5*HU.uFade.value; HU.uTime.value=t; HU.uBuzz.value=0.95+0.03*Math.sin(t*31)+0.02*Math.sin(t*7.7);
    if(gLeft>0){ gLeft-=dt; HU.uGlitch.value=1; } else { HU.uGlitch.value=0; gNext-=dt; if(gNext<=0){ gLeft=0.06+RND()*0.06; gNext=9+RND()*10; } }
    const wy=g.localToWorld(_wp.set(0,TOP,0)).y; HU.uBase.value=wy; HU.uTop.value=wy+3.4;
    placeGlobe(camera,t,dt);
    tPane-=dt; if(tPane<=0){ tPane=0.1; const [kl,kr]=paneKeys(); if(kl!==keyL){ keyL=kl; drawLeft(t); } if(kr!==keyR){ keyR=kr; drawRight(t); } }
  },
  hover(x,y,camera){ const h=hitAt(x,y,camera); const k=h&&h.act, was=hover&&hover.act; hover=h; if(k!==was) tPane=0; return !!h; },
  tap(x,y,camera){ const h=hitAt(x,y,camera); const r=act(h&&h.act); if(r) tPane=0; return r; }
};
};
