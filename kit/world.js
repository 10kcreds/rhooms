/* Rhooms world: one galaxy, the same for everyone, that exists whether you look or not.
   Space is cut into 1 light-year cells. What is in a cell comes from a hash of the galaxy's
   seed and the cell's place, so it is the same every time, for every rhoom, and nothing has
   to be stored. It never ends: any cell can be asked for.
   Units are light-years. A focus minute covers LYM of them (1.2 LY an hour, as the room counts).
   A plain script with no dependencies; it adds window.RhoomsWorld. Started 9 Nov 2026 (scan-lab). */
window.RhoomsWorld=(function(){
const SEED=0x52484F4D;               /* the galaxy's seed: change it and it is a different galaxy */
const LYM=0.02;                      /* light-years a focus minute */
const RANGE=180*LYM;                 /* a scan reaches as far as the longest trip: 3 h, 3.6 LY */

/* ---------- hashing: a cell's place in, a stable number out ---------- */
function hash(a,b,c){
  let h=SEED^Math.imul(a|0,0x27D4EB2D)^Math.imul(b|0,0x165667B1)^Math.imul(c|0,0x9E3779B1);
  h=Math.imul(h^h>>>15,0x85EBCA6B); h=Math.imul(h^h>>>13,0xC2B2AE35); return (h^h>>>16)>>>0;
}
function rng(seed){ return()=>{ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed);
  t=t+Math.imul(t^t>>>7,61|t)^t; return((t^t>>>14)>>>0)/4294967296; }; }

/* ---------- density: slow lanes and voids, so the map has a shape, not an even fog ---------- */
const lat=(x,y)=>hash(x,y,99)/4294967296;
const sm=t=>t*t*(3-2*t);
function noise(x,y){ const ix=Math.floor(x), iy=Math.floor(y), fx=sm(x-ix), fy=sm(y-iy);
  const a=lat(ix,iy), b=lat(ix+1,iy), c=lat(ix,iy+1), d=lat(ix+1,iy+1);
  return a+(b-a)*fx+(c-a)*fy+(a-b-c+d)*fx*fy; }
/* 0..1: two octaves, the broad one about 14 LY across */
const field=(x,y)=>0.68*noise(x/14,y/14)+0.32*noise(x/5+31.7,y/5-11.3);

/* ---------- a cell's contents ---------- */
const cache=new Map();
function cell(cx,cy){
  const key=cx+','+cy; let c=cache.get(key); if(c) return c;
  const r=rng(hash(cx,cy,1)), f=field(cx+0.5,cy+0.5);
  const dens=4+12*f*f;                                  /* places per square light-year: 4 in a void, 16 in a lane */
  const n=Math.floor(dens+r());
  c=[];
  for(let i=0;i<n;i++){
    const q=rng(hash(cx,cy,i+7));
    const o={id:cx+':'+cy+':'+i,x:cx+q(),y:cy+q(),
      z:0.004+q()*0.03,                                  /* a little above the plane: enough to lift it off the horizon */
      seed:5+(hash(cx,cy,i+1013)%999000),
      sig:q(),                                           /* how loud it is; a scan hears the loudest first */
      rare:0};
    if(q()<0.001) o.rare=1+Math.floor(q()*3);            /* one in a thousand is something more: a far scan hears one about one time in five */
    if(o.rare) o.sig=0.9+o.sig*0.1;                      /* and a rare one is always loud */
    c.push(o);
  }
  if(cache.size>40000) cache.clear();                   /* only ever a cache: everything can be made again */
  cache.set(key,c); return c;
}

/* everything within R light-years of (x,y), nearest first, each with its distance d */
function near(x,y,R){
  const out=[], x0=Math.floor(x-R), x1=Math.floor(x+R), y0=Math.floor(y-R), y1=Math.floor(y+R);
  for(let cx=x0;cx<=x1;cx++) for(let cy=y0;cy<=y1;cy++) for(const o of cell(cx,cy)){
    const d=Math.hypot(o.x-x,o.y-y); if(d<=R) out.push(Object.assign({},o,{d})); }
  return out.sort((a,b)=>a.d-b.d);
}
/* everything in a box (for the map) */
function box(x0,y0,x1,y1,fn){
  for(let cx=Math.floor(x0);cx<=Math.floor(x1);cx++) for(let cy=Math.floor(y0);cy<=Math.floor(y1);cy++) cell(cx,cy).forEach(fn);
}
function byId(id){ const p=String(id).split(':').map(Number); return cell(p[0],p[1])[p[2]]||null; }

/* ---------- the scan: five places, one for each length of trip ----------
   For each band of trip length, the loudest place in that ring that you are not already at
   and have not been to. Same spot, same answer: the galaxy does not reroll. A band with
   nothing in it borrows from the next ring out. Rare places like to be far. */
const BANDS=[[10,20],[20,35],[35,55],[55,90],[90,180]];
function scan(x,y,o){
  o=o||{}; const seen=o.seen||new Set(), all=near(x,y,RANGE), picked=[], used=new Set();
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

/* ---------- reading out ---------- */
const minutes=d=>Math.max(1,Math.round(d/LYM));
const bearing=(fx,fy,tx,ty)=>{ const a=Math.atan2(tx-fx,ty-fy); return a<0?a+Math.PI*2:a; };   /* 0 = galactic north (+y), clockwise */
const deg=a=>String(Math.round(a*180/Math.PI)%360).padStart(3,'0')+'°';
const lyTxt=d=>(d<10?d.toFixed(2):d<100?d.toFixed(1):Math.round(d).toLocaleString('en-US'))+' LY';
const timeTxt=m=>m<60?m+' MIN':Math.floor(m/60)+' H'+(m%60?' '+String(m%60).padStart(2,'0'):'');

return{SEED,LYM,RANGE,BANDS,hash,rng,field,cell,near,box,byId,scan,minutes,bearing,deg,lyTxt,timeTxt};
})();
