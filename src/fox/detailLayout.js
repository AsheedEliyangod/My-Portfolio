import { blocked, crystals, ground, grove, landmarks, meadow, randomSeed, spawn, trails } from "./world.js";
import { canDress } from "./visualLayout.js";

// All new dressing is small, decorative and kept clear of gameplay targets.
export const detailBudget = Object.freeze({low: 72, balanced: 180, high: 300});
const palette = ["#fcf1cf", "#e8efbc", "#d9e8b2", "#fff8e9"];
export function detailClear(x,z) {
  return canDress(x,z,1.72) && !blocked(x,z,.36) &&
    Math.hypot(x-spawn[0],z-spawn[1])>1.9 &&
    crystals.every(([cx,cz])=>Math.hypot(x-cx,z-cz)>1.15) &&
    landmarks.every(s=>Math.hypot(x-s.x,z-s.z)>1.45) &&
    grove.every(([tx,tz])=>Math.hypot(x-tx,z-tz)>.68);
}
export function detailPlacements(quality) {
  const max=detailBudget[quality]??detailBudget.balanced;
  const random=randomSeed(11027), entries={fern:[],leaf:[],pebble:[],bloom:[]}, used=[];
  const edges=trails.flatMap(path=>path.slice(1).map((b,i)=>[path[i],b]));
  for(let attempt=0;attempt<max*16 && used.length<max;attempt++) {
    let x,z;
    if(attempt%3===0) {
      // Dapple the outside of the rabbit paddock, leaving its chase space open.
      x=meadow.minX+.3+random()*(meadow.maxX-meadow.minX-.6);
      z=attempt%2?meadow.minZ+.4+random()*1.45:meadow.maxZ-.4-random()*1.45;
    } else {
      const [[ax,az],[bx,bz]]=edges[Math.floor(random()*edges.length)];
      const t=random(), len=Math.hypot(bx-ax,bz-az)||1;
      const offset=(1.86+random()*1.20)*(random()<.5?-1:1);
      x=ax+(bx-ax)*t+(bz-az)/len*offset;z=az+(bz-az)*t-(bx-ax)/len*offset;
    }
    if(!detailClear(x,z) || used.some(([a,b])=>Math.hypot(a-x,b-z)<.39))continue;
    const spin=random()*Math.PI*2, tint=palette[Math.floor(random()*palette.length)], size=.55+random()*.40;
    const inMeadow=x>meadow.minX&&x<meadow.maxX&&z>meadow.minZ&&z<meadow.maxZ;
    const meadowEdge=inMeadow&&(z-meadow.minZ<1.8||meadow.maxZ-z<1.8);
    const kind=used.length%5===0?"pebble":meadowEdge&&used.length%2===0?"bloom":used.length%3===0&&!inMeadow?"fern":"leaf";
    const y=ground(x,z);
    if(kind==="bloom") entries.bloom.push([x,y,z,size*.68,size*.53,size*.68,spin,tint]);
    if(kind==="fern") entries.fern.push([x,y,z,size,size*.85,size,spin,tint]);
    if(kind==="leaf") entries.leaf.push([x,y+.027,z,size*.14,.015,size*.065,spin,used.length%2?"#af8d54":"#80623c"]);
    if(kind==="pebble") entries.pebble.push([x,y+.024,z,size*.14,.039,size*.105,spin,used.length%2?"#8c8773":"#a29b80"]);
    used.push([x,z]);
  }
  return entries;
}

// Contact shadows track visual height, not animation phase or input state.
export function contactWeight(height, range=.19) {
  if(!Number.isFinite(height)||!Number.isFinite(range)||range<=0)return 0;
  const t=Math.max(0,Math.min(1,height/range));
  return (1-t)*(1-t);
}
export function bodyShadowOpacity(height) {
  return .24+.76*contactWeight(height,1.35);
}
// Both faces lie outside the wood slab, and the back reads normally, not mirrored.
export function signDimensions(width,y) {
  const height=width/4, center=.025, depth=.075, margin=.003;
  return {height,center,depth,front:center+depth/2+margin,back:center-depth/2-margin,postHeight:Math.max(.1,y-height/2+.018)};
}

// Slope-aware fence rails join neighboring posts without leaving a floating end.
export function railSpan(x,z,nextX,nextZ,clearance=.54) {
  const y=ground(x,z),nextY=ground(nextX,nextZ),distance=Math.hypot(nextX-x,nextZ-z);
  return {x:(x+nextX)*.5,y:(y+nextY)*.5+clearance,z:(z+nextZ)*.5,
    length:Math.hypot(distance,nextY-y),slope:Math.atan2(nextY-y,distance),yaw:Math.atan2(z-nextZ,nextX-x)};
}
