import test from "node:test";
import assert from "node:assert/strict";
import { detailPlacements, detailBudget, detailClear, contactWeight, bodyShadowOpacity, signDimensions, railSpan } from "./detailLayout.js";
import { blocked, crystals, ground, landmarks, meadow, spawn } from "./world.js";
import { pondRadius, trailDistance } from "./visualLayout.js";
const tiers=["low","balanced","high"];
const rows=q=>Object.values(detailPlacements(q)).flat();
test("Detail dressing deterministic with hard quality budgets",()=>{
  for(const q of tiers){assert.deepEqual(detailPlacements(q),detailPlacements(q));assert.equal(rows(q).length,detailBudget[q]);}
});
test("All new dressing centers clear trails, pond, landmarks, spawn, crystals and obstacles",()=>{
  for(const q of tiers)for(const [x,y,z,sx,sy,sz,angle,tint] of rows(q)){
    assert.ok([x,y,z,sx,sy,sz,angle].every(Number.isFinite));assert.ok(sx>0&&sy>0&&sz>0);assert.match(tint,/^#[a-f0-9]{6}$/i);
    assert.ok(detailClear(x,z));assert.ok(!blocked(x,z,.36));assert.ok(trailDistance(x,z)>=1.72);assert.ok(pondRadius(x,z)>=1.22);
    assert.ok(Math.hypot(x-spawn[0],z-spawn[1])>1.9);assert.ok(crystals.every(([cx,cz])=>Math.hypot(x-cx,z-cz)>1.15));
    assert.ok(landmarks.every(s=>Math.hypot(x-s.x,z-s.z)>1.45));assert.ok(Math.abs(y-ground(x,z))<.04);
  }
});
test("No added decoration centers crowd closer than 0.39 units",()=>{
  for(const q of tiers){const r=rows(q);for(let i=0;i<r.length;i++)for(let j=i+1;j<r.length;j++)assert.ok(Math.hypot(r[i][0]-r[j][0],r[i][2]-r[j][2])>=.39-1e-9);}
});
test("New meadow flower groups stay at the edge; ferns stay out of the rabbit chase space",()=>{
  for(const q of tiers){const e=detailPlacements(q);assert.ok(e.bloom.length>0);for(const [x,,z] of e.bloom){assert.ok(x>meadow.minX&&x<meadow.maxX&&z>meadow.minZ&&z<meadow.maxZ);assert.ok(z-meadow.minZ<1.8||meadow.maxZ-z<1.8);}for(const [x,,z] of e.fern)assert.ok(x<=meadow.minX||x>=meadow.maxX||z<=meadow.minZ||z>=meadow.maxZ);}
});
test("Foot and body contact shadows are clamped, monotonic and responsive to height correction",()=>{
  assert.equal(contactWeight(-.03),1);assert.equal(contactWeight(0),1);assert.equal(contactWeight(.19),0);assert.equal(contactWeight(1),0);assert.equal(contactWeight(NaN),0);assert.equal(contactWeight(0,0),0);
  assert.ok(contactWeight(.02+.04)<contactWeight(.02));assert.equal(bodyShadowOpacity(0),1);assert.equal(bodyShadowOpacity(2),.24);
  for(let h=0;h<2;h+=.01){assert.ok(contactWeight(h+.01)<=contactWeight(h));assert.ok(bodyShadowOpacity(h+.01)<=bodyShadowOpacity(h));}
});
test("Both sign faces are outside the slab and the post does not cover the main text",()=>{
  for(const w of [1.58,1.82,2.2])for(const y of [.94,1.15,1.3]){const b=signDimensions(w,y);assert.ok(b.front>b.center+b.depth/2);assert.ok(b.back<b.center-b.depth/2);assert.ok(b.postHeight<y-.1);assert.ok(b.postHeight>0);}
});
test("Sloped rails meet both posts along X and Z",()=>{
  for(const [x,z,nx,nz] of [[-24.7,-5.3,-23.3,-5.3],[23.9,8.2,23.9,9.6],[13,14.4,14.4,14.4]]){
    const r=railSpan(x,z,nx,nz),half=r.length*.5,dx=Math.cos(r.yaw)*Math.cos(r.slope)*half,dz=-Math.sin(r.yaw)*Math.cos(r.slope)*half,dy=Math.sin(r.slope)*half;
    assert.ok(Math.hypot(r.x-dx-x,r.z-dz-z,r.y-dy-ground(x,z)-.54)<1e-9);
    assert.ok(Math.hypot(r.x+dx-nx,r.z+dz-nz,r.y+dy-ground(nx,nz)-.54)<1e-9);
  }
});
