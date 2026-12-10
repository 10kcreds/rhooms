/* Rhooms world, 3D (sphere-lab, 9 Nov 2026): one galaxy shaped like a ball, the same for everyone.
   Every place has a real x, y, z in light-years (z is up). Space is cut into 1 LY cubes; what is in a cube
   comes from a hash of the seed and the cube's place, so nothing is stored and it is the same for every rhoom.
   Places come in small systems (3 to 7 bodies within about a third of a light-year), so short hops are there when you are
   at a place, and long empty stretches between systems. The galaxy is densest at its core and thins out to
   nothing at its rim, RG light-years from the centre (0,0,0).
   Same calls as kit/world.js, with z added: near(x,y,z,R), scan(x,y,z,o), cell(cx,cy,cz).
   Adds window.RhoomsWorld. */
window.RhoomsWorld=(function(){
const SEED=0x52484F4D;
const LYM=0.02;                      /* light-years a focus minute: 1.2 LY an hour */
const RANGE=180*LYM;                 /* a scan reaches as far as the longest trip: 3 h, 3.6 LY */
const QS=new URLSearchParams(location.search);
const RG=+(QS.get('rg')||1000);      /* the galaxy's radius: 1,000 LY = about 830 focus hours from the core to the rim */

function hash(a,b,c,d){
  let h=SEED^Math.imul(a|0,0x27D4EB2D)^Math.imul(b|0,0x165667B1)^Math.imul(c|0,0x9E3779B1)^Math.imul(d|0,0x85EBCA77);
  h=Math.imul(h^h>>>15,0x85EBCA6B); h=Math.imul(h^h>>>13,0xC2B2AE35); return (h^h>>>16)>>>0;
}
function rng(seed){ return()=>{ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed);
  t=t+Math.imul(t^t>>>7,61|t)^t; return((t^t>>>14)>>>0)/4294967296; }; }

/* ---------- shape: a ball, dense at the core, with slow lanes and voids through it ---------- */
const lat=(x,y,z)=>hash(x,y,z,99)/4294967296;
const sm=t=>t*t*(3-2*t);
function noise(x,y,z){ const ix=Math.floor(x), iy=Math.floor(y), iz=Math.floor(z), fx=sm(x-ix), fy=sm(y-iy), fz=sm(z-iz);
  const L=(a,b,t)=>a+(b-a)*t;
  return L(L(L(lat(ix,iy,iz),lat(ix+1,iy,iz),fx),L(lat(ix,iy+1,iz),lat(ix+1,iy+1,iz),fx),fy),
           L(L(lat(ix,iy,iz+1),lat(ix+1,iy,iz+1),fx),L(lat(ix,iy+1,iz+1),lat(ix+1,iy+1,iz+1),fx),fy),fz); }
const lanes=(x,y,z)=>0.68*noise(x/9,y/9,z/9)+0.32*noise(x/3.5+31.7,y/3.5-11.3,z/3.5+5.1);
/* regions about 150 LY across, busier or emptier by half: on a long voyage the galaxy changes every few dozen hours,
   not only between the core and the rim (on average they leave the spacing as it was) */
const region=(x,y,z)=>noise(x/150+71.3,y/150-23.9,z/150+47.1);
/* the galaxy's broad shape, with no lanes: what the chart shades when zoomed out */
function broad(x,y,z){ const r=Math.hypot(x,y,z)/RG; if(r>=1) return 0; return Math.pow(1-r*r,1.4)*(0.5+region(x,y,z)); }
/* 0..1 how full space is here: fullest at the core, fading out to 0 at the rim */
function field(x,y,z){ const b=broad(x,y,z); return b>0?b*(0.25+0.75*lanes(x,y,z)):0; }

/* ---------- a cube's contents: systems of a few bodies ---------- */
const cache=new Map();
function cell(cx,cy,cz){
  const key=cx+','+cy+','+cz; let c=cache.get(key); if(c) return c;
  c=[]; const f=field(cx+0.5,cy+0.5,cz+0.5);
  if(f>0){
    const r=rng(hash(cx,cy,cz,1)), ns=Math.floor(0.6*f+r());      /* systems in this cube: most cubes are empty space */
    let i=0;
    for(let s=0;s<ns;s++){
      const q=rng(hash(cx,cy,cz,s+7)), sx=cx+q(), sy=cy+q(), sz=cz+q(), nb=3+Math.floor(q()*5);
      for(let b=0;b<nb;b++){
        const u=q()*2-1, a=q()*Math.PI*2, rr=0.07+0.3*Math.pow(q(),0.7), w=Math.sqrt(1-u*u);
        const o={id:cx+':'+cy+':'+cz+':'+i,x:sx+Math.cos(a)*w*rr,y:sy+Math.sin(a)*w*rr,z:sz+u*rr*0.8,
          seed:5+(hash(cx,cy,cz,i+1013)%999000),sig:q(),rare:0};
        if(q()<0.002) o.rare=1+Math.floor(q()*3);
        if(o.rare) o.sig=0.9+o.sig*0.1;
        c.push(o); i++;
      }
    }
  }
  if(cache.size>60000) cache.clear();
  cache.set(key,c); return c;
}
/* a body can sit up to half a light-year outside its cube, so look one cube further */
function near(x,y,z,R){
  const out=[], x0=Math.floor(x-R-1), x1=Math.floor(x+R+1), y0=Math.floor(y-R-1), y1=Math.floor(y+R+1), z0=Math.floor(z-R-1), z1=Math.floor(z+R+1);
  for(let cx=x0;cx<=x1;cx++) for(let cy=y0;cy<=y1;cy++) for(let cz=z0;cz<=z1;cz++) for(const o of cell(cx,cy,cz)){
    const d=Math.hypot(o.x-x,o.y-y,o.z-z); if(d<=R) out.push(Object.assign({},o,{d})); }
  return out.sort((a,b)=>a.d-b.d);
}
function byId(id){ const p=String(id).split(':').map(Number); if(p.length<4) return null; return cell(p[0],p[1],p[2])[p[3]]||null; }

/* ---------- the scan: one place for each length of trip, loudest first; a band with nothing borrows further out ---------- */
const BANDS=[[10,20],[20,35],[35,55],[55,90],[90,180]];
function scan(x,y,z,o){
  o=o||{}; const seen=o.seen||new Set(), all=near(x,y,z,RANGE), picked=[], used=new Set();
  BANDS.forEach(([a,b],k)=>{
    let lo=a*LYM, hi=b*LYM, best=null;
    for(let tries=0;tries<3&&!best;tries++,hi+=0.25){
      for(const p of all){ if(p.d<lo||p.d>hi||p.d<0.02||used.has(p.id)||seen.has(p.id)) continue;
        const loud=p.sig+(p.rare&&k===4?1:0);
        if(!best||loud>best.loud) best={p,loud}; }
    }
    if(best){ used.add(best.p.id); picked.push(best.p); }
  });
  return picked;
}
/* somewhere to start: a place in a system, out in the galaxy (not at the core) */
function start(){
  for(let k=0;k<40;k++){
    const u=Math.random()*2-1, a=Math.random()*Math.PI*2, w=Math.sqrt(1-u*u), r=RG*(0.35+0.3*Math.random());
    const x=Math.cos(a)*w*r, y=Math.sin(a)*w*r, z=u*r, n=near(x,y,z,2);
    if(n.length) return{x:n[0].x,y:n[0].y,z:n[0].z};
  }
  return{x:0,y:0,z:0};
}

const minutes=d=>Math.max(1,Math.round(d/LYM));
const bearing=(fx,fy,tx,ty)=>{ const a=Math.atan2(tx-fx,ty-fy); return a<0?a+Math.PI*2:a; };   /* 0 = galactic north (+y), clockwise */
const deg=a=>String(Math.round(a*180/Math.PI)%360).padStart(3,'0')+'°';
const lyTxt=d=>(d<10?d.toFixed(2):d<100?d.toFixed(1):Math.round(d).toLocaleString('en-US'))+' LY';
const timeTxt=m=>m<60?m+' MIN':Math.floor(m/60)+' H'+(m%60?' '+String(m%60).padStart(2,'0'):'');

return{SEED,LYM,RANGE,RG,BANDS,hash,rng,field,broad,cell,near,byId,scan,start,minutes,bearing,deg,lyTxt,timeTxt,THREE_D:true};
})();
