import test from 'node:test';
import assert from 'node:assert/strict';
import { indexStaticMesh, forestSectors } from './meshIndex.js';
import { forestTree } from './forestModels.js';
import { placeForest } from './forestLayout.js';
import { architectureModel } from './architectureModels.js';
import { landmarks } from './world.js';
import { adaptBudget, createAdaptiveBudget, createFrameWindow, clearFrameWindow, frameLoopMode, qualityDpr, recordFrame } from './performance.js';
import { performanceReport } from '../../scripts/performance08.mjs';
const qualities=['low','balanced','high'];
function exact(data){
  const {attributes,indices}=indexStaticMesh(data);
  assert.equal(indices.length,data.position.length/3);
  assert.ok(indices instanceof Uint16Array);
  for(const [name,values] of Object.entries(data)){
    const size=name==='uv'?2:3,original=new Uint32Array(Float32Array.from(values).buffer),result=new Uint32Array(attributes[name].buffer);
    for(let i=0;i<indices.length;i++)for(let k=0;k<size;k++)assert.equal(result[indices[i]*size+k],original[i*size+k],name);
  }
}
test('Lossless indexing preserves every forest triangle corner, including normals, UV and color bits',()=>{
  for(const q of qualities)for(let i=0;i<3;i++)for(let v=0;v<2;v++)for(const m of Object.values(forestTree(i,q,v)))exact(m);
});
test('Lossless indexing preserves every architectural triangle corner and material seam',()=>{
  for(const q of qualities)for(const spot of landmarks.filter(s=>s.kind!=='sign'))for(const m of Object.values(architectureModel(spot,q)))exact(m);
});
test('Indexing preserves separate attribute seams and signed zero',()=>{
  const m={position:[0,0,0,0,0,0,-0,0,0],normal:[0,1,0,0,1,0,0,1,0],color:[1,1,1,1,1,1,1,1,1],uv:[0,0,1,0,0,0]};
  const index=indexStaticMesh(m);assert.equal(index.attributes.position.length,9);exact(m);
  assert.throws(()=>indexStaticMesh({position:[1,2]}),RangeError);
});
test('Spatial sectors preserve every tree transform and ordering inside each sector without duplication',()=>{
  for(const q of qualities){const f=placeForest(q);for(const entries of [...f.foreground,...f.background]){
    for(const count of [1,4]){const chunks=forestSectors(entries,count);assert.ok(chunks.length<=count);const all=chunks.flat();assert.equal(all.length,entries.length);assert.equal(new Set(all).size,entries.length);assert.ok(entries.every(e=>all.includes(e)));}
  }}
});
test('CPU geometry audit reduces buffer bytes and estimated visible triangle work without losing visible instances',()=>{
  const report=performanceReport();assert.equal(report.views,768);
  for(const row of report.rows){
    assert.ok(row.forestBuffers.reduction>35);assert.ok(row.architectureBuffers.reduction>20);
    assert.equal(row.original.totalTriangles,row.optimized.totalTriangles);assert.equal(row.optimized.missed,0);
    if(row.quality==='low')assert.deepEqual(row.original,row.optimized);
    else{assert.ok(row.optimized.meanTriangles<row.original.meanTriangles*.75);assert.ok(row.optimized.groups<=48);}
  }
});
test('Frame statistics accurately count frame intervals and distinguish p95 and p99',()=>{
  const w=createFrameWindow();let sample;
  for(let i=0;i<100;i++){const next=recordFrame(w,i<94?.01:i<99?.02:1.5);if(next)sample=next;}
  // 94 * 10ms + 5 * 20ms + 1 * 1500ms = 2.54 seconds.
  assert.equal(sample.count,100);assert.ok(Math.abs(sample.seconds-2.54)<1e-9);assert.equal(sample.p95,20);assert.equal(sample.p99,20);assert.equal(sample.max,1500);
  assert.ok(Math.abs(sample.mean-25.4)<1e-9);assert.equal(w.samples.length,0);assert.equal(recordFrame(w,NaN),null);assert.equal(recordFrame(w,-1),null);
});
test('Pause and visibility policies preserve startup and stop continuous hidden/paused rendering',()=>{
  assert.equal(frameLoopMode({hidden:false,paused:true,ready:false}),'always');
  assert.equal(frameLoopMode({hidden:false,paused:true,ready:true}),'demand');
  assert.equal(frameLoopMode({hidden:true,paused:false,ready:true}),'never');
  assert.equal(frameLoopMode({hidden:false,paused:false,ready:true}),'always');
  const w=createFrameWindow();recordFrame(w,1);clearFrameWindow(w);assert.equal(w.elapsed,0);assert.equal(w.samples.length,0);
});
const slow={fps:20,p95:60},fast={fps:60,p95:17},middle={fps:48,p95:24};
test('Auto resolution requires sustained slowdown, then cooldown and sustained recovery',()=>{
  let s=createAdaptiveBudget(false,2);const start=s.dpr;
  s=adaptBudget(s,slow,false,2);assert.equal(s.dpr,start);
  s=adaptBudget(s,middle,false,2);assert.equal(s.slow,0);
  s=adaptBudget(s,slow,false,2);s=adaptBudget(s,slow,false,2);assert.ok(s.dpr<start);const lower=s.dpr;
  for(let i=0;i<2;i++)s=adaptBudget(s,fast,false,2);assert.equal(s.dpr,lower);
  for(let i=0;i<4;i++)s=adaptBudget(s,fast,false,2);assert.equal(s.dpr,lower);
  s=adaptBudget(s,fast,false,2);assert.equal(s.dpr,start);
});
test('Slow auto mode reaches Low, never exceeds native DPR, and does not repeatedly rebuild geometry',()=>{
  for(const mobile of [true,false])for(const native of [.4,.8,1,2,3]){
    let s=createAdaptiveBudget(mobile,native);for(let i=0;i<80;i++)s=adaptBudget(s,slow,mobile,native);
    assert.equal(s.tier,'low');assert.ok(s.dpr>0&&s.dpr<=qualityDpr('low',native));
    for(let i=0;i<80;i++)s=adaptBudget(s,fast,mobile,native);
    assert.equal(s.tier,'low');assert.equal(s.dpr,qualityDpr('low',native));
    assert.equal(adaptBudget(s,{fps:NaN,p95:4},mobile,native),s);
  }
});
test('Mobile tolerates sustainable 30 FPS rather than treating it as a failed 60 FPS target',()=>{
  let s=createAdaptiveBudget(true,2);for(let i=0;i<20;i++)s=adaptBudget(s,{fps:30,p95:34},true,2);assert.equal(s.dpr,.8);assert.equal(s.tier,'low');
  assert.equal(qualityDpr('high',1),1);assert.equal(qualityDpr('balanced',2),1.1);assert.equal(qualityDpr('high',0),1);
});
