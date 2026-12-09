import { bounds, ground, landmarks, trails } from "./world.js";

export const pond = Object.freeze({ x: 22, z: 20, rx: 3.7, rz: 1.65 });
export function pondRadius(x, z) {
  return Math.hypot((x - pond.x) / pond.rx, (z - pond.z) / pond.rz);
}
export function trailDistance(x, z) {
  let best = Infinity;
  for (const path of trails) for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i-1], [bx, bz] = path[i];
    const dx = bx-ax, dz = bz-az;
    const t = Math.max(0, Math.min(1, ((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
    best = Math.min(best, Math.hypot(x-ax-dx*t,z-az-dz*t));
  }
  return best;
}
export function canDress(x, z, clearance = 1.55, shore = false) {
  if (Math.abs(x) > bounds.x-.3 || Math.abs(z) > bounds.z-.3) return false;
  if ((!shore && pondRadius(x,z) < 1.22) || trailDistance(x,z) < clearance) return false;
  return !landmarks.some(s => Math.abs(x-s.x) < (s.kind === "sign" ? .8 : 2.1) &&
    z > s.z-(s.kind === "sign" ? .8 : 2.4) && z < s.z+(s.kind === "sign" ? .8 : 2.05));
}
// A decorative shallow wetland overlay: never changes the simulation height field.
export function waterPoint(radius, angle) {
  const edge = 1 + .035*Math.sin(angle*5) + .026*Math.cos(angle*9);
  const x = pond.x + Math.cos(angle)*pond.rx*radius*edge;
  const z = pond.z + Math.sin(angle)*pond.rz*radius*edge;
  return [x, ground(x,z)+.034, z];
}

// Indexed, upward-facing radial mesh. A single center vertex avoids a pinhole.
export function pondMesh(segments=80,rings=12) {
  const positions=waterPoint(0,0), radii=[0], indices=[];
  for(let i=1;i<=rings;i++) for(let j=0;j<=segments;j++) {
    const r=i/rings, angle=j/segments*Math.PI*2;
    positions.push(...waterPoint(r,angle));radii.push(r);
    if(j) {
      const b=1+(i-1)*(segments+1)+j;
      if(i===1) indices.push(0,b,b-1);
      else {const a=b-segments-1;indices.push(a-1,a,b,a-1,b,b-1);}
    }
  }
  return {positions,radii,indices};
}

// Smooth duplicated triangle vertices without welding skin weights, UVs, or topology.
// The angular threshold retains intentional hard creases at the muzzle and ears.
export function creaseNormals(positions, threshold = .48) {
  if (positions.length % 9 !== 0) throw new Error("Expected non-indexed triangles");
  const normals = new Float32Array(positions.length), bins = new Map();
  for (let i=0;i<positions.length;i+=9) {
    const ax=positions[i+3]-positions[i], ay=positions[i+4]-positions[i+1], az=positions[i+5]-positions[i+2];
    const bx=positions[i+6]-positions[i], by=positions[i+7]-positions[i+1], bz=positions[i+8]-positions[i+2];
    const n=[ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx];
    const len=Math.hypot(...n); const unit=len>1e-10?n.map(v=>v/len):[0,1,0];
    const f={n,unit};
    for(let j=i;j<i+9;j+=3) {
      const k=[positions[j],positions[j+1],positions[j+2]].map(v=>Math.round(v*10000)).join(",");
      if(!bins.has(k)) bins.set(k,[]);
      bins.get(k).push({j,f});
    }
  }
  for(const vertices of bins.values()) for(const {j,f} of vertices) {
    const sum=[0,0,0];
    for(const {f:g} of vertices) {
      if(f.unit[0]*g.unit[0]+f.unit[1]*g.unit[1]+f.unit[2]*g.unit[2]<threshold) continue;
      for(let k=0;k<3;k++) sum[k]+=g.n[k];
    }
    const len=Math.hypot(...sum); normals.set(len>1e-10?sum.map(v=>v/len):f.unit,j);
  }
  return normals;
}
