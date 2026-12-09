// Presentation-only atmosphere. Sky pixels use the same world direction as the key light.
import { ground, grove, randomSeed } from './world.js';

const TAU = Math.PI * 2;
const clamp = (v, a=0, b=1) => Math.max(a, Math.min(b,v));
const mix = (a,b,t) => a+(b-a)*t;
const blend = (a,b,t) => a.map((v,i)=>mix(v,b[i],t));
const ease = (a,b,v) => {const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
const normalized = v => {const length=Math.hypot(...v);return v.map(x=>x/length);};
const rgb = hex => [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));

export const atmosphereMoods = Object.freeze({
  golden: Object.freeze({ label:'Golden hour', fog:'#c4c9ac', near:14, far:66, horizon:'#c4c9ac', zenith:'#5987a9', ground:'#7c876e', cloud:'#fff2d6', glow:'#ffe6b2', sun:'#fff7de', key:'#ffe2b8', keyIntensity:2.65, sunPosition:[-26,22,-19], skyFill:'#e0efff', groundFill:'#968366', fillIntensity:1.05, bounce:'#c5ddff', bounceIntensity:.48, mist:.10, cloudAmount:.80, waterReflection:.72 }),
  clear: Object.freeze({ label:'Clear day', fog:'#b8cdd0', near:21, far:76, horizon:'#b8cdd0', zenith:'#4d8bbf', ground:'#788d78', cloud:'#f2f7f4', glow:'#f8edce', sun:'#fffce9', key:'#fff0d4', keyIntensity:2.85, sunPosition:[-22,34,-16], skyFill:'#d8edff', groundFill:'#89916c', fillIntensity:1.18, bounce:'#d3e8ff', bounceIntensity:.36, mist:.03, cloudAmount:.58, waterReflection:.80 }),
  mist: Object.freeze({ label:'Misty morning', fog:'#baccc0', near:8, far:45, horizon:'#baccc0', zenith:'#819ba9', ground:'#839a87', cloud:'#e9ece2', glow:'#f2e1bd', sun:'#f9efdc', key:'#ffe8c9', keyIntensity:1.85, sunPosition:[-25,17,-23], skyFill:'#dbeaf0', groundFill:'#9b9c85', fillIntensity:1.40, bounce:'#d1e6e7', bounceIntensity:.34, mist:.38, cloudAmount:.94, waterReflection:.58 }),
  original: Object.freeze({ label:'Original', fog:'#b2c2b2', near:17, far:64, horizon:'#b2c2b2', zenith:'#789ab0', ground:'#819077', cloud:'#fff1de', glow:'#ffe0b9', sun:'#fff0bc', key:'#ffe0b9', keyIntensity:2.62, sunPosition:[-24,30,-19], skyFill:'#deebff', groundFill:'#998769', fillIntensity:1.07, bounce:'#c9e3ff', bounceIntensity:.51, mist:0, cloudAmount:0, waterReflection:0 }),
});
export const defaultAtmosphere = Object.freeze({ mood:'golden', motion:true });
export function atmospherePreferences(value, reduced=false) {
  const v=value??{};
  return {mood:typeof v.mood==='string'&&Object.hasOwn(atmosphereMoods,v.mood)?v.mood:defaultAtmosphere.mood,
    motion:typeof v.motion==='boolean'?v.motion:!reduced};
}
const STORAGE='ae-fox-atmosphere-v1';
export function loadAtmosphere() {
  let reduced=false;
  try {reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false;}catch{}
  try {return atmospherePreferences(JSON.parse(globalThis.localStorage?.getItem(STORAGE)??'null'),reduced);}catch{return atmospherePreferences(null,reduced);}
}
export function saveAtmosphere(value) {try{globalThis.localStorage?.setItem(STORAGE,JSON.stringify(atmospherePreferences(value)));}catch{}}
export function atmosphereBudget(quality, mood, motion=true) {
  const level=quality==='high'?2:quality==='balanced'?1:0;
  const modern=mood!=='original';
  return {width:level?1024:512,height:level?512:256,particles:modern&&motion?[0,42,84][level]:0,reflection:modern&&level>0};
}
export function sunDirection(mood) {return normalized((atmosphereMoods[mood]??atmosphereMoods.golden).sunPosition);}
// Equirectangular convention used by Three.js: atan(z,x), asin(y), bottom row = south.
export function skyDirection(u,v) {
  const a=(u-.5)*TAU, h=(v-.5)*Math.PI, c=Math.cos(h);
  return [Math.cos(a)*c,Math.sin(h),Math.sin(a)*c];
}
function hash(x,y) {let n=Math.imul(x,374761393)+Math.imul(y,668265263)|0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;}
function noise(x,y) {
  const ix=Math.floor(x),iy=Math.floor(y),u=ease(0,1,x-ix),v=ease(0,1,y-iy);
  return mix(mix(hash(ix,iy),hash(ix+1,iy),u),mix(hash(ix,iy+1),hash(ix+1,iy+1),u),v);
}
// Ridges have continuous longitude and remain below the high-altitude sky.
function ridge(a,layer) {
  const phase=layer*1.61;
  return .028+layer*.029+.046*(.5+.5*Math.sin(3*a+phase))+.023*Math.sin(7*a+phase*2)+.016*Math.sin(13*a-phase)+.008*Math.sin(29*a+phase);
}
function skySampler(mood) {
  const p=atmosphereMoods[mood]??atmosphereMoods.golden, sun=sunDirection(mood);
  const horizon=rgb(p.horizon),zenith=rgb(p.zenith),groundColor=rgb(p.ground),cloud=rgb(p.cloud),glow=rgb(p.glow),disc=rgb(p.sun);
  const mountainColors=[blend(horizon,[72,105,100],.30*(1-p.mist)),blend(horizon,[68,99,94],.47*(1-p.mist)),blend(horizon,[61,87,79],.63*(1-p.mist))];
  return ([x,y,z])=>{
    let color= y<0 ? blend(horizon,groundColor,ease(0,.30,-y)) : blend(horizon,zenith,Math.pow(clamp(y),.58));
    const dot=clamp(x*sun[0]+y*sun[1]+z*sun[2],-1,1);
    const halo=Math.pow(Math.max(0,dot),7)*.43+Math.pow(Math.max(0,dot),64)*.32;
    color=blend(color,glow,clamp(halo));
    if(y>.015){
      // Project onto an imaginary overhead cloud plane; no panorama wrap seam.
      const px=x/(y+.30)*4.3,py=z/(y+.30)*4.3;
      const n=.57*noise(px,py)+.27*noise(px*2.1+13,py*2.1-7)+.11*noise(px*4.3,py*4.3)+.05*noise(px*8.5,py*8.5);
      const coverage=ease(.49,.72,n)*ease(.025,.15,y)*p.cloudAmount;
      color=blend(color,blend(cloud,glow,.19*Math.max(0,dot)),coverage*.81);
    }
    // Soft-edged distant silhouettes. Back ridges are taller, foreground ridges darker.
    const a=Math.atan2(z,x),h=Math.asin(clamp(y,-1,1));
    for(let i=0;i<3;i++){
      const height=ridge(a,2-i), mask=1-ease(height-.004,height+.004,h);
      const fade=ease(-.19,-.025,h)*(1-p.mist*.45);
      color=blend(color,mountainColors[i],mask*fade);
    }
    const sunMask=ease(Math.cos(.022),Math.cos(.010),dot);
    color=blend(color,disc,sunMask);
    return color.map(v=>Math.round(clamp(v,0,255)));
  };
}
export function sampleSky(mood, direction) {return skySampler(mood)(normalized(direction));}
export function buildSkyPixels(mood,width,height) {
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<2||height<2||width>1024||height>512)throw new RangeError('Sky texture dimensions');
  const sample=skySampler(mood), pixels=new Uint8Array(width*height*4);
  // Precompute longitude to avoid repeating trig at every pixel.
  const angles=Array.from({length:width},(_,x)=>[(x+.5)/width*TAU-Math.PI]).map(([a])=>[Math.cos(a),Math.sin(a)]);
  for(let row=0;row<height;row++){
    const h=((row+.5)/height-.5)*Math.PI,s=Math.sin(h),c=Math.cos(h);
    for(let col=0;col<width;col++){
      const [x,z]=angles[col], index=(row*width+col)*4;
      pixels.set(sample([x*c,s,z*c]),index);pixels[index+3]=255;
    }
  }
  return pixels;
}
// Continuous, bounded drift above walkable ground. These are not gameplay entities.
export function pollenSeeds(count) {
  if(!Number.isInteger(count)||count<0||count>84)throw new RangeError('Pollen budget');
  const rand=randomSeed(1906), homes=[...grove,[-3,6],[11,10],[15,8],[21,11],[5,-12]];
  return Array.from({length:count},(_,i)=>{
    const [hx,hz]=homes[(i*11)%homes.length];
    return {x:hx+(rand()-.5)*2.4,z:hz+(rand()-.5)*2.4,height:.65+rand()*1.9,phase:rand()*TAU,speed:.26+rand()*.29,radius:.24+rand()*.70};
  });
}
export function pollenPosition(seed,time) {
  const phase=seed.phase+time*seed.speed;
  const x=seed.x+seed.radius*Math.sin(phase),z=seed.z+seed.radius*.65*Math.cos(phase*1.37);
  return [x,ground(x,z)+seed.height+.28*Math.sin(phase*1.8),z];
}
// A normalized, periodic wave normal for a repeatable (linear) data texture.
export function waterNormal(u,v) {
  const x=TAU*u,y=TAU*v;
  const a=x*3+y*2,b=x*5-y*3,c=x*2-y*7;
  const dx=.19*Math.cos(a)+.085*Math.cos(b)+.045*Math.cos(c);
  const dy=.127*Math.cos(a)-.051*Math.cos(b)-.158*Math.cos(c);
  return normalized([-dx,-dy,1]);
}
export function waterOffset(seconds) {return [((seconds*.028)%1+1)%1,((seconds*.017)%1+1)%1];}
