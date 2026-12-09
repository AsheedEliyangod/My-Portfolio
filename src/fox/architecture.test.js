import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { architectureModel, atlasUV, surfaces } from './architectureModels.js';
import { landmarks, obstacles, ground } from './world.js';
const spots=landmarks.filter(s=>s.kind!=='sign'), tiers=['low','balanced','high'];
const triangles=m=>Object.values(m).reduce((n,p)=>n+p.position.length/9,0);
const each=(fn)=>{for(const q of tiers)for(const s of spots)fn(architectureModel(s,q),s,q);};
const bounds=m=>{const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const p of Object.values(m))for(let i=0;i<p.position.length;i++){lo[i%3]=Math.min(lo[i%3],p.position[i]);hi[i%3]=Math.max(hi[i%3],p.position[i]);}return{lo,hi};};
test('Architecture supports every existing building and is deterministic',()=>{
  assert.equal(spots.length,10);assert.equal(spots.filter(s=>s.kind==='cabin').length,7);
  each((m,s,q)=>{assert.deepEqual(m,architectureModel(s,q));assert.ok(m.solid.position.length>0);assert.equal(m.glass.position.length>0,s.kind!=='stone');});
});
test('All architecture mesh attributes are finite and consistent',()=>each(m=>{
  for(const p of Object.values(m)){assert.equal(p.position.length%9,0);assert.equal(p.position.length,p.normal.length);assert.equal(p.position.length,p.color.length);assert.equal(p.uv.length,p.position.length*2/3);for(const a of Object.values(p))assert.ok(a.every(Number.isFinite));assert.ok(p.color.every(x=>x>=0&&x<=1));}
}));
test('Nondegenerate triangles have consistent normals and winding',()=>each(m=>{
  for(const p of Object.values(m))for(let i=0;i<p.position.length;i+=9){const a=p.position.slice(i,i+3),b=p.position.slice(i+3,i+6).map((v,j)=>v-a[j]),c=p.position.slice(i+6,i+9).map((v,j)=>v-a[j]),d=[b[1]*c[2]-b[2]*c[1],b[2]*c[0]-b[0]*c[2],b[0]*c[1]-b[1]*c[0]];assert.ok(Math.hypot(...d)>1e-10);for(let j=0;j<3;j++){const normal=p.normal.slice(i+3*j,i+3*j+3);assert.ok(Math.abs(Math.hypot(...normal)-1)<1e-8);assert.ok(normal.reduce((n,v,k)=>n+v*d[k],0)>0);}}
}));
test('Atlas UVs stay within one padded tile per triangle, with glass isolated',()=>each(m=>{
  const pad=10/256;
  const tile=(u,v)=>{assert.ok(u>=0&&u<=1&&v>=0&&v<=1);const x=Math.floor(u*4),y=Math.floor(v*2);assert.ok(u*4-x>=pad-1e-9&&u*4-x<=1-pad+1e-9);assert.ok(v*2-y>=pad-1e-9&&v*2-y<=1-pad+1e-9);return (1-y)*4+x;};
  for(const [kind,p] of Object.entries(m))for(let i=0;i<p.uv.length;i+=6){const t=tile(p.uv[i],p.uv[i+1]);assert.equal(t,tile(p.uv[i+2],p.uv[i+3]));assert.equal(t,tile(p.uv[i+4],p.uv[i+5]));assert.equal(t===surfaces.glass,kind==='glass');}
  for(const key of Object.keys(surfaces))assert.equal(tile(...atlasUV(key,.5,.5)),surfaces[key]);
}));
test('Replacement geometry stays within existing obstacle envelopes',()=>each((m,s)=>{
  const o=obstacles.find(o=>o[0]===s.x&&o[1]===s.z-(s.kind==='stone'?.6:.55));assert.ok(o);const {lo,hi}=bounds(m);const offset=o[1]-s.z;
  assert.ok(lo[0]>=-o[2]-1e-8&&hi[0]<=o[2]+1e-8, s.id);assert.ok(lo[2]>=offset-o[3]-1e-8&&hi[2]<=offset+o[3]+1e-8,s.id);
  assert.ok(lo[1]>=-.30&&lo[1]<=0&&hi[1]>2.5&&hi[1]<5,s.id);
}));
test('Foundation extends below the sampled terrain at each landmark',()=>each((m,s)=>{
  const {lo}=bounds(m),floor=ground(s.x,s.z),scale=s.kind==='cabin'?1.13:1;
  const rx=s.kind==='stone'?1.1:s.kind==='lab'?1.6:1.52,rz=s.kind==='stone'?.46:s.kind==='lab'?1.6:1.34;
  for(let i=0;i<24;i++){const a=i*Math.PI/12,x=Math.cos(a)*rx,z=(s.kind==='stone'?-.66:-.55)+Math.sin(a)*rz;assert.ok(lo[1]*scale<=ground(s.x+x,s.z+z)-floor+.015,s.id);}
}));
test('Architecture budgets bound total geometry and preserve a lighter mobile preset',()=>{
  const sums=tiers.map(q=>spots.reduce((n,s)=>n+triangles(architectureModel(s,q)),0));assert.deepEqual(sums,[30204,47484,47484]);assert.ok(sums[0]<sums[1]*.67);assert.ok(sums[1]<50000);
});
test('Both texture maps are present and explicitly included in production assets',()=>{
  const config=readFileSync(new URL('../../vite.config.js',import.meta.url),'utf8');
  for(const name of ['landmarks.jpg','landmarks-bump.jpg']){assert.ok(config.includes(`"woodland/architecture/${name}"`));const b=readFileSync(new URL(`../../public/woodland/architecture/${name}`,import.meta.url));assert.equal(b.readUInt16BE(0),0xffd8);assert.ok(b.length>10000&&b.length<200000);}
});
