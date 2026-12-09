// CPU-side mesh/visibility audit. Does not measure WebGL draw time or FPS.
import { fileURLToPath } from 'node:url';
import { forestTree, meshTriangles } from '../src/fox/forestModels.js';
import { placeForest } from '../src/fox/forestLayout.js';
import { architectureModel } from '../src/fox/architectureModels.js';
import { createCameraRig, updateCameraRig } from '../src/fox/cameraRig.js';
import { createGame } from '../src/fox/game.js';
import { ground, blocked, landmarks } from '../src/fox/world.js';
import { forestSectors, indexStaticMesh } from '../src/fox/meshIndex.js';
const sub=(a,b)=>a.map((v,i)=>v-b[i]), add=(a,b)=>a.map((v,i)=>v+b[i]), scale=(a,s)=>a.map(v=>v*s);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), norm=a=>scale(a,1/(Math.hypot(...a)||1));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function sphere(values){
  const p=Float32Array.from(values),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<p.length;i++){const k=i%3;min[k]=Math.min(min[k],p[i]);max[k]=Math.max(max[k],p[i]);}
  const c=scale(add(min,max),.5);let r=0;
  for(let i=0;i<p.length;i+=3)r=Math.max(r,Math.hypot(p[i]-c[0],p[i+1]-c[1],p[i+2]-c[2]));
  return {c,r:r+.015}; // same wind margin as Woodland.jsx
}
function transform(s,e){
  const [x,y,z,sx,sy,sz,a]=e,[cx,cy,cz]=s.c;
  return {c:[x+cx*sx*Math.cos(a)+cz*sz*Math.sin(a),y+cy*sy,z-cx*sx*Math.sin(a)+cz*sz*Math.cos(a)],r:s.r*Math.max(sx,sy,sz)};
}
function union(a,b){
  if(!a)return b;
  const d=sub(b.c,a.c),l=Math.hypot(...d);
  if(a.r>=l+b.r)return a;if(b.r>=l+a.r)return b;
  const r=(l+a.r+b.r)/2;return {c:add(a.c,scale(d,(r-a.r)/l)),r};
}
function frustum(pos,aim,fov,aspect){
  const f=norm(sub(aim,pos)),r=norm(cross(f,[0,1,0])),u=cross(r,f),v=Math.tan(fov*Math.PI/360),h=v*aspect;
  return s=>{const a=sub(s.c,pos),z=dot(a,f);return z+s.r>=.11&&z-s.r<=105&&Math.abs(dot(a,r))<=z*h+s.r*Math.hypot(1,h)&&Math.abs(dot(a,u))<=z*v+s.r*Math.hypot(1,v);};
}
function viewpoints(){
  const cameras=[];
  for(const [w,h] of [[1440,900],[844,390],[1920,1080],[568,320]]){
    for(const [x,z] of [[0,10],...landmarks.map(l=>[l.x,l.z+2.6]),[22,20],[-25,21],[27,-23]]){
      if(blocked(x,z))continue;
      for(let j=0;j<12;j++){
        const g=createGame();Object.assign(g.player,{x,z,y:ground(x,z),angle:j*Math.PI/6,look:j*Math.PI/6});
        Object.assign(g.view,{yaw:j*Math.PI/6+Math.PI,pitch:.24,snap:true});
        const {position,aim}=updateCameraRig(createCameraRig(),g.player,g.view,1/60,w,true);
        cameras.push(frustum(Object.values(position),Object.values(aim),w<680?55:49,w/h));
      }
    }
  }return cameras;
}
function forestGroups(quality,sectors){
  const f=placeForest(quality),out=[];
  for(let i=0;i<3;i++)for(const [tier,v,entries] of [[quality,0,f.foreground[i]],['low',1,f.background[i]]]){
    const chunks=forestSectors(entries,sectors);
    for(const m of Object.values(forestTree(i,tier,v))){
      const s=sphere(m.position),tri=meshTriangles(m);
      for(const es of chunks){const instances=es.map(e=>transform(s,e));out.push({s:instances.reduce(union,null),instances,tri:tri*es.length});}
    }
  }return out;
}
function studyVisibility(groups,cameras){
  let triangles=0,calls=0,peakCalls=0,missed=0;
  for(const camera of cameras){let count=0;for(const g of groups){
    if(camera(g.s)){count++;triangles+=g.tri;}
    else if(g.instances.some(camera))missed++;
  }calls+=count;peakCalls=Math.max(peakCalls,count);}
  return {meanTriangles:Math.round(triangles/cameras.length),meanCalls:+(calls/cameras.length).toFixed(2),peakCalls,missed,groups:groups.length,totalTriangles:groups.reduce((n,g)=>n+g.tri,0)};
}
function meshBytes(data){
  let before=0,after=0,vertices=0,unique=0;
  for(const m of data){const indexed=indexStaticMesh(m);before+=Object.values(m).reduce((n,a)=>n+a.length*4,0);after+=Object.values(indexed.attributes).reduce((n,a)=>n+a.byteLength,indexed.indices.byteLength);vertices+=m.position.length/3;unique+=indexed.attributes.position.length/3;}
  return {before,after,vertices,unique,reduction:+(100*(1-after/before)).toFixed(2)};
}
export function performanceReport(){
  const cameras=viewpoints(),rows=[];
  for(const q of ['low','balanced','high']){
    const forest=[];
    for(let i=0;i<3;i++)for(const [tier,v] of [[q,0],['low',1]])forest.push(...Object.values(forestTree(i,tier,v)));
    const architecture=landmarks.filter(s=>s.kind!=='sign').flatMap(s=>Object.values(architectureModel(s,q)));
    rows.push({quality:q,forestBuffers:meshBytes(forest),architectureBuffers:meshBytes(architecture),
      original:studyVisibility(forestGroups(q,1),cameras),optimized:studyVisibility(forestGroups(q,q==='low'?1:4),cameras)});
  }
  return {scope:'Analytical CPU-side geometry and conservative camera-frustum estimates, not measured GPU performance.',views:cameras.length,rows};
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1])console.log(JSON.stringify(performanceReport(),null,2));
