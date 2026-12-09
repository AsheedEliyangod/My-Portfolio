import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { foxAssetPath } from "./foxAsset.js";

function read(name) {
  const bytes=readFileSync(new URL(`../../public/woodland/${name}`,import.meta.url));
  assert.equal(bytes.toString("ascii",0,4),"glTF");assert.equal(bytes.readUInt32LE(4),2);
  assert.equal(bytes.readUInt32LE(8),bytes.length);
  const length=bytes.readUInt32LE(12),d=JSON.parse(bytes.toString("utf8",20,20+length));
  const raw=bytes.subarray(28+length);assert.equal(d.buffers[0].byteLength,raw.length);
  for(const v of d.bufferViews)assert.ok((v.byteOffset??0)+v.byteLength<=raw.length);
  return {d,raw};
}
function accessor(a,id) {
  const v=a.d.accessors[id],b=a.d.bufferViews[v.bufferView],n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[v.type],size=v.componentType===5123?2:4;
  const values=[];for(let i=0;i<v.count;i++)for(let j=0;j<n;j++) {
    const k=(b.byteOffset??0)+(v.byteOffset??0)+i*(b.byteStride??n*size)+j*size;
    values.push(v.componentType===5123?a.raw.readUInt16LE(k):a.raw.readFloatLE(k));
  }return values;
}
const base=read("fox.glb"),refined=read("fox-refined.glb");
const old=base.d.meshes[0].primitives[0],mesh=refined.d.meshes[0].primitives[0],attr=mesh.attributes;
const p=accessor(refined,attr.POSITION),n=accessor(refined,attr.NORMAL),uv=accessor(refined,attr.TEXCOORD_0),j=accessor(refined,attr.JOINTS_0),w=accessor(refined,attr.WEIGHTS_0),f=accessor(refined,mesh.indices);
test("Refined fox is the default; classic is always selectable",()=>{
  assert.equal(foxAssetPath(),"/woodland/fox-refined.glb");assert.equal(foxAssetPath("?classicFox=1"),"/woodland/fox.glb");
  assert.equal(foxAssetPath("?classicFox=0"),"/woodland/fox-refined.glb");
});
test("GLB hierarchy, skeleton, bind matrices and every animation byte preserved",()=>{
  for(const key of ["nodes","scenes","skins","animations"])assert.deepEqual(refined.d[key],base.d[key]);
  assert.deepEqual(refined.raw.subarray(0,base.raw.length),base.raw);
  assert.deepEqual(refined.d.accessors.slice(0,base.d.accessors.length),base.d.accessors);
  assert.equal(refined.d.skins[0].joints.length,24);
});
test("Refined topology has 16x source triangles with no degenerate or out-of-range faces",()=>{
  assert.equal(f.length/3,9216);assert.equal(p.length/3,5162);assert.equal(f.length/3,16*base.d.accessors[old.attributes.POSITION].count/3);
  assert.ok(p.every(Number.isFinite));assert.ok(f.every(i=>i>=0&&i<p.length/3));
  for(let i=0;i<f.length;i+=3){const [a,b,c]=f.slice(i,i+3).map(k=>k*3),u=[p[b]-p[a],p[b+1]-p[a+1],p[b+2]-p[a+2]],v=[p[c]-p[a],p[c+1]-p[a+1],p[c+2]-p[a+2]];assert.ok(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-8);}
});
test("Every refined skin weight is normalized and references a valid joint",()=>{
  assert.equal(w.length,p.length/3*4);assert.equal(j.length,w.length);assert.ok(j.every(i=>i>=0&&i<24));assert.ok(w.every(i=>Number.isFinite(i)&&i>=0&&i<=1));
  for(let i=0;i<w.length;i+=4)assert.ok(Math.abs(w[i]+w[i+1]+w[i+2]+w[i+3]-1)<1e-6);
});
test("Refined normals and UVs are finite and texture channels are distinct",()=>{
  assert.equal(n.length,p.length);assert.ok(uv.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
  for(let i=0;i<n.length;i+=3)assert.ok(Math.abs(Math.hypot(n[i],n[i+1],n[i+2])-1)<1e-5);
  const material=refined.d.materials[0],maps=[material.pbrMetallicRoughness.baseColorTexture.index,material.normalTexture.index];assert.notEqual(maps[0],maps[1]);
  for(const id of maps){const im=refined.d.images[refined.d.textures[id].source],v=refined.d.bufferViews[im.bufferView];assert.equal(im.mimeType,"image/jpeg");assert.equal(refined.raw.readUInt16BE(v.byteOffset),0xffd8);}
});
test("Authored paw contact anchors survive in the refined mesh",()=>{
  const source=accessor(base,old.attributes.POSITION);
  function paws(a){const ids=[-1,-1,-1,-1];for(let i=0;i<a.length/3;i++){const s=Number(a[i*3]>0)+2*Number(a[i*3+2]>0);if(ids[s]<0||a[i*3+1]<a[ids[s]*3+1])ids[s]=i;}return ids.map(i=>a.slice(i*3,i*3+3));}
  const orig=paws(source);for(const v of orig){let min=Infinity;for(let i=0;i<p.length;i+=3)min=Math.min(min,Math.hypot(p[i]-v[0],p[i+1]-v[1],p[i+2]-v[2]));assert.ok(min<1e-4);}
  for(let i=0;i<4;i++)assert.ok(Math.abs(paws(p)[i][1]-orig[i][1])<1e-4);
});
test("Production build explicitly emits refined GLB and retains the classic asset",()=>{
  const s=readFileSync(new URL("../../vite.config.js",import.meta.url),"utf8");assert.ok(s.includes('"woodland/fox.glb", "woodland/fox-refined.glb"'));
  assert.ok(refined.raw.length<1_200_000);
});
