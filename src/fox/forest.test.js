import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {forestTree,meshTriangles} from './forestModels.js';
import {placeForest} from './forestLayout.js';
import {grove} from './world.js';
const tiers=['low','balanced','high'];
const expected={
  low:[107,164776,'cc4a2fb010331c11c26d5ffef1b0d445e4739e54f935c6a39a8b799852569b24'],
  balanced:[151,255908,'c01293d1146a6b70cdf1bbf96a7862295adfaf1267bab508253fb2f38a27b88c'],
  high:[196,354330,'40756a836da45cef2e26edf18136f12a573f91067382ae8aa037c27983fa240f']
};
function digest(value){return createHash('sha256').update(JSON.stringify(value)).digest('hex');}
function placementDigest(value){return createHash('sha256').update(JSON.stringify(value,(_,v)=>typeof v==='number'?Math.round(v*1e6)/1e6:v)).digest('hex');}
test('Tree placement matches the prior checkpoint exactly, including mushrooms and scale',()=>{
  for(const q of tiers){const f=placeForest(q);assert.equal(placementDigest([f.trees,f.fungi]),expected[q][2]);assert.equal(f.trees.flat().length,expected[q][0]);assert.equal(f.foreground.flat().length,grove.length);for(let i=0;i<3;i++)assert.deepEqual(f.trees[i],[...f.background[i],...f.foreground[i]]);}
});
test('Forest generator is deterministic for every tier and variant',()=>{
  for(const q of tiers)for(let i=0;i<3;i++)for(let v=0;v<2;v++)assert.equal(digest(forestTree(i,q,v)),digest(forestTree(i,q,v)));
  assert.notEqual(digest(forestTree(1,'low',0)),digest(forestTree(1,'low',1)));
  assert.throws(()=>forestTree(3));
});
test('All branch and leaf vertices have finite attributes and unit normals',()=>{
  for(const q of tiers)for(let i=0;i<3;i++)for(let v=0;v<2;v++)for(const [name,m] of Object.entries(forestTree(i,q,v))){
    const size=m.position.length/3;assert.ok(size>0&&size%3===0);assert.equal(m.normal.length,size*3);assert.equal(m.color.length,size*3);assert.equal(m.uv.length,size*2);
    for(const a of Object.values(m))assert.ok(a.every(Number.isFinite));
    for(let k=0;k<m.normal.length;k+=3)assert.ok(Math.abs(Math.hypot(...m.normal.slice(k,k+3))-1)<1e-7);
    assert.ok(m.color.every(c=>c>0&&c<1.4));if(name==='leaves')assert.ok(m.uv.every(x=>x>=0&&x<=1));
  }
});
test('Geometry triangles have nonzero area and consistent winding',()=>{
  for(const q of tiers)for(let i=0;i<3;i++)for(let v=0;v<2;v++)for(const m of Object.values(forestTree(i,q,v))){
    for(let j=0;j<m.position.length;j+=9){const p=m.position.slice(j,j+9),u=p.slice(3,6).map((x,k)=>x-p[k]),w=p.slice(6,9).map((x,k)=>x-p[k]);const c=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];assert.ok(Math.hypot(...c)>1e-10);assert.ok(c.reduce((a,x,k)=>a+x*(m.normal[j+k]+m.normal[j+k+3]+m.normal[j+k+6]),0)>0);}
  }
});
test('Tree bounds preserve root alignment and limit the playable canopy envelope',()=>{
  for(const q of tiers)for(let i=0;i<3;i++)for(let v=0;v<2;v++){
    const model=forestTree(i,q,v);let min=Infinity,max=-Infinity;
    for(const m of Object.values(model))for(let j=0;j<m.position.length;j+=3){const [x,y,z]=m.position.slice(j,j+3);min=Math.min(min,y);max=Math.max(max,y);assert.ok(Math.hypot(x,z)<.56);}
    assert.ok(min>-.025&&min<.015);assert.ok(max>.94&&max<1.23);
    assert.ok(model.leaves.position.filter((_,k)=>k%3===1).every(y=>y>.10));
  }
});
test('Triangle counts are bounded for the actual world instances and higher detail is progressive',()=>{
  for(let i=0;i<3;i++){
    const sizes=tiers.map(q=>Object.values(forestTree(i,q)).reduce((n,m)=>n+meshTriangles(m),0));assert.ok(sizes[0]<sizes[1]&&sizes[1]<sizes[2]);
  }
  for(const q of tiers){let count=0;const f=placeForest(q);for(let i=0;i<3;i++)for(const [tier,v,group] of [[q,0,f.foreground[i]],['low',1,f.background[i]]])count+=group.length*Object.values(forestTree(i,tier,v)).reduce((n,m)=>n+meshTriangles(m),0);assert.equal(count,expected[q][1]);assert.ok(count<=360000);}
});
test('Four texture assets are included in the explicit Vite production allowlist',()=>{
  const config=readFileSync(new URL('../../vite.config.js',import.meta.url),'utf8');
  for(const name of ['bark.jpg','birch.jpg','broadleaf.png','needles.png']){
    assert.ok(config.includes(`"woodland/forest/${name}"`));const b=readFileSync(new URL(`../../public/woodland/forest/${name}`,import.meta.url));assert.ok(b.length>10000&&b.length<350000);
    if(name.endsWith('.png')){assert.equal(b.subarray(1,4).toString(),'PNG');assert.equal(b.readUInt32BE(16),512);assert.equal(b.readUInt32BE(20),512);assert.equal(b[25],6);}else assert.equal(b.readUInt16BE(0),0xffd8);
  }
});
