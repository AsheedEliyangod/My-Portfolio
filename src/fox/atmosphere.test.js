import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { atmosphereMoods, atmospherePreferences, atmosphereBudget, loadAtmosphere, saveAtmosphere, skyDirection, sunDirection, sampleSky, buildSkyPixels, pollenSeeds, pollenPosition, waterNormal, waterOffset } from './atmosphere.js';
import { ground,bounds } from './world.js';

const moods=['golden','clear','mist'];
test('Atmosphere preferences reject invalid presets and respect reduced motion defaults',()=>{
  assert.deepEqual(atmospherePreferences(null),{mood:'golden',motion:true});
  assert.deepEqual(atmospherePreferences(undefined,true),{mood:'golden',motion:false});
  assert.deepEqual(atmospherePreferences({mood:'__proto__',motion:'yes'}),{mood:'golden',motion:true});
  assert.deepEqual(atmospherePreferences({mood:'mist',motion:true},true),{mood:'mist',motion:true});
  assert.deepEqual(atmospherePreferences({mood:'original',motion:false}),{mood:'original',motion:false});
});
test('Saved appearance settings round-trip, with safe recovery from malformed or unavailable storage',()=>{
  const prior=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  let saved=null;
  try{
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>saved,setItem:(_,v)=>{saved=v;}}});
    saveAtmosphere({mood:'clear',motion:false});assert.deepEqual(loadAtmosphere(),{mood:'clear',motion:false});
    saved='{bad-json';assert.equal(loadAtmosphere().mood,'golden');
    Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('blocked');}});
    assert.equal(loadAtmosphere().mood,'golden');assert.doesNotThrow(()=>saveAtmosphere({mood:'mist'}));
  } finally{if(prior)Object.defineProperty(globalThis,'localStorage',prior);else delete globalThis.localStorage;}
});
test('Presets maintain a bounded quality budget and Classic preserves the prior lighting',()=>{
  assert.deepEqual(atmosphereBudget('low','golden'),{width:512,height:256,particles:0,reflection:false});
  assert.deepEqual(atmosphereBudget('balanced','golden'),{width:1024,height:512,particles:42,reflection:true});
  assert.equal(atmosphereBudget('high','mist').particles,84);
  assert.equal(atmosphereBudget('high','clear',false).particles,0);
  assert.equal(atmosphereBudget('high','original').reflection,false);
  assert.equal(atmosphereBudget('high','original').particles,0);
  const original=atmosphereMoods.original;
  assert.deepEqual([original.fog,original.near,original.far,original.keyIntensity,original.sunPosition],['#b2c2b2',17,64,2.62,[-24,30,-19]]);
  for(const m of Object.values(atmosphereMoods))assert.ok(m.near>0&&m.near<m.far&&m.far<105);
});
test('Visible sky sun and actual directional light share the same world orientation',()=>{
  for(const mood of moods){
    const d=sunDirection(mood),p=atmosphereMoods[mood].sunPosition;
    assert.ok(Math.abs(Math.hypot(...d)-1)<1e-12);
    assert.ok(d.every((v,i)=>Math.abs(v-p[i]/Math.hypot(...p))<1e-12));
    const u=Math.atan2(d[2],d[0])/(2*Math.PI)+.5,v=Math.asin(d[1])/Math.PI+.5;
    assert.ok(skyDirection(u,v).every((x,i)=>Math.abs(x-d[i])<1e-12));
    const sun=sampleSky(mood,d),opposite=sampleSky(mood,[-d[0],d[1],-d[2]]);
    assert.ok(sun.reduce((a,x)=>a+x,0)>opposite.reduce((a,x)=>a+x,0)+80);
  }
});
test('Panorama colors are finite, seamless in longitude and deterministic',()=>{
  for(const mood of moods){
    for(let y=0;y<=40;y++){
      const a=sampleSky(mood,skyDirection(0,y/40)),b=sampleSky(mood,skyDirection(1,y/40));
      assert.ok(a.every((v,i)=>Number.isFinite(v)&&v>=0&&v<=255&&Math.abs(v-b[i])<=1));
    }
    const a=buildSkyPixels(mood,64,32);assert.deepEqual(a,buildSkyPixels(mood,64,32));
    assert.equal(a.length,64*32*4);assert.ok(a.filter((_,i)=>i%4===3).every(x=>x===255));
  }
  assert.notDeepEqual(buildSkyPixels('mist',32,16),buildSkyPixels('clear',32,16));
  assert.throws(()=>buildSkyPixels('clear',2048,1024),RangeError);
});
test('Baked skies are included in Vite output and match the generator with correct vertical orientation',()=>{
  const config=readFileSync(new URL('../../vite.config.js',import.meta.url),'utf8');
  for(const mood of moods)for(const w of [512,1024]){
    const name=`woodland/atmosphere/${mood}-${w}.png`,b=readFileSync(new URL('../../public/'+name,import.meta.url));
    assert.ok(config.includes(`"${name}"`));assert.equal(b.readUInt32BE(16),w);assert.equal(b.readUInt32BE(20),w/2);assert.equal(b[25],2);
    let pos=8,idat=[];while(pos<b.length){const len=b.readUInt32BE(pos),type=b.toString('ascii',pos+4,pos+8);if(type==='IDAT')idat.push(b.subarray(pos+8,pos+8+len));pos+=12+len;}
    const h=w/2,stride=w*3+1,raw=inflateSync(Buffer.concat(idat));assert.equal(raw.length,stride*h);
    for(const row of [0,Math.floor(h*.25),Math.floor(h*.45),h-1]){
      assert.equal(raw[row*stride],1);const rgb=new Uint8Array(w*3);
      for(let i=0;i<rgb.length;i++)rgb[i]=(raw[row*stride+1+i]+(i>=3?rgb[i-3]:0))&255;
      for(const col of [0,Math.floor(w*.1),Math.floor(w*.6),w-1]){
        const expected=sampleSky(mood,skyDirection((col+.5)/w,1-(row+.5)/h));
        assert.ok(expected.every((v,i)=>Math.abs(v-rgb[col*3+i])<=1),name);
      }
    }
  }
});
test('Pollen is deterministic and stays above terrain and within world bounds throughout motion',()=>{
  const seeds=pollenSeeds(84);assert.deepEqual(seeds,pollenSeeds(84));assert.deepEqual(pollenSeeds(42),seeds.slice(0,42));
  assert.throws(()=>pollenSeeds(85),RangeError);
  for(let t=0;t<=180;t+=.75)for(const s of seeds){const [x,y,z]=pollenPosition(s,t);assert.ok([x,y,z].every(Number.isFinite));assert.ok(Math.abs(x)<bounds.x&&Math.abs(z)<bounds.z);assert.ok(y-ground(x,z)>.3&&y-ground(x,z)<3);}
});
test('Pond wave normals are unit length, upward-facing and tile continuously; texture motion wraps safely',()=>{
  for(let i=0;i<=128;i++)for(let j=0;j<=32;j++){
    const u=i/128,v=j/32,n=waterNormal(u,v);
    assert.ok(Math.abs(Math.hypot(...n)-1)<1e-12);assert.ok(n[2]>.88);
    assert.ok(n.every((x,k)=>Math.abs(x-waterNormal(u+1,v)[k])<1e-12));
    assert.ok(n.every((x,k)=>Math.abs(x-waterNormal(u,v+1)[k])<1e-12));
  }
  for(const t of [0,1,12,999,1e6])assert.ok(waterOffset(t).every(x=>x>=0&&x<1));
  assert.deepEqual(waterOffset(0),[0,0]);
});
