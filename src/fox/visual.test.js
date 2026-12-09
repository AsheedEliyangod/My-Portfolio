import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { canDress, creaseNormals, pondMesh, pondRadius, trailDistance, waterPoint } from "./visualLayout.js";
import { bounds, ground, landmarks, trails } from "./world.js";

test("Decorations stay clear of every landmark, trail segment and map boundary",()=>{
  for(const s of landmarks) assert.equal(canDress(s.x,s.z),false,s.id);
  for(const path of trails) for(let i=1;i<path.length;i++) for(let j=0;j<=10;j++) {
    const t=j/10,x=path[i-1][0]*(1-t)+path[i][0]*t,z=path[i-1][1]*(1-t)+path[i][1]*t;
    assert.ok(trailDistance(x,z)<1e-8);assert.equal(canDress(x,z),false);
  }
  assert.equal(canDress(bounds.x,0),false);assert.equal(canDress(0,-bounds.z),false);
  assert.equal(canDress(2,2),true);
});
test("Pond is walkable presentation only, with clear shoreline and no decoration at its center",()=>{
  const c=waterPoint(0,0);assert.equal(pondRadius(c[0],c[2]),0);assert.equal(canDress(c[0],c[2]),false);
  for(let a=0;a<Math.PI*2;a+=.07) for(let r=0;r<=1;r+=.1) {
    const [x,y,z]=waterPoint(r,a);
    assert.ok(Math.abs(y-ground(x,z)-.034)<1e-9);assert.equal(canDress(x,z),false);
  }
});
test("Pond mesh has finite vertices, upward-facing triangles and a closed central fan",()=>{
  const {positions,radii,indices}=pondMesh();
  assert.equal(radii.length,973);assert.equal(indices.length/3,1840);
  assert.ok(positions.every(Number.isFinite));assert.equal(radii[0],0);
  assert.ok(indices.every(i=>i>=0&&i<radii.length));
  for(let i=0;i<indices.length;i+=3) {
    const [a,b,c]=indices.slice(i,i+3).map(v=>v*3);
    const nx=(positions[b+2]-positions[a+2])*(positions[c]-positions[a])-(positions[b]-positions[a])*(positions[c+2]-positions[a+2]);
    assert.ok(nx>1e-9,`invalid winding ${i/3}`);
  }
});
test("Crease smoothing retains hard edges and blends shallow angles without changing position data",()=>{
  const p=new Float32Array([0,0,0,1,0,0,0,1,0, 0,0,0,0,1,0,-1,0,.25, 0,0,0,0,0,1,0,1,0]);
  const before=p.slice(), n=creaseNormals(p);
  assert.deepEqual(p,before);assert.equal(n.length,p.length);
  assert.ok(n[0]>.05&&n[2]>.95);assert.ok(n[18]<-.99);
  for(let i=0;i<n.length;i+=3)assert.ok(Math.abs(Math.hypot(n[i],n[i+1],n[i+2])-1)<1e-6);
});
test("Actual fox GLB has 1728 non-indexed corners and finite normalized replacement normals",()=>{
  const b=readFileSync(new URL("../../public/woodland/fox.glb",import.meta.url));
  const jsonLength=b.readUInt32LE(12), gltf=JSON.parse(b.subarray(20,20+jsonLength).toString());
  const primitive=gltf.meshes[0].primitives[0], a=gltf.accessors[primitive.attributes.POSITION], v=gltf.bufferViews[a.bufferView];
  assert.equal(primitive.indices,undefined);assert.equal(a.count,1728);assert.equal(v.byteStride??12,12);assert.equal(a.componentType,5126);
  const start=20+jsonLength+8+(v.byteOffset??0)+(a.byteOffset??0);
  const p=new Float32Array(a.count*3);for(let i=0;i<p.length;i++)p[i]=b.readFloatLE(start+i*4);
  const before=p.slice(), n=creaseNormals(p);
  assert.deepEqual(p,before);assert.equal(n.length,p.length);
  for(let i=0;i<n.length;i+=3)assert.ok(Math.abs(Math.hypot(n[i],n[i+1],n[i+2])-1)<1e-5);
  assert.deepEqual(gltf.animations.map(a=>a.name).sort(),["Run","Survey","Walk"]);
});
