import { BoxGeometry, CylinderGeometry, DodecahedronGeometry, IcosahedronGeometry, SphereGeometry, BufferGeometry, Float32BufferAttribute, Color, Vector3, Quaternion } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { randomSeed } from "./world.js";

// Bake painted parts into one draw per silhouette, including the little highlights.
class Sculpture {
  parts = [];
  add(geometry, position, scale, tint, rotation = [0, 0, 0]) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (g !== geometry) geometry.dispose();
    g.deleteAttribute("uv");
    g.scale(...scale); g.rotateX(rotation[0]); g.rotateY(rotation[1]); g.rotateZ(rotation[2]); g.translate(...position);
    // Project procedural surface grain by the dominant normal axis, preserving
    // consistent UV attributes even for hand-built leaves and roofs.
    const points=g.attributes.position, normals=g.attributes.normal, uv=[];
    for(let i=0;i<points.count;i++) {
      const nx=Math.abs(normals.getX(i)), ny=Math.abs(normals.getY(i)), nz=Math.abs(normals.getZ(i));
      const x=points.getX(i), y=points.getY(i), z=points.getZ(i);
      uv.push(nx>ny&&nx>nz?z:x,ny>nx&&ny>nz?z:y);
    }
    g.setAttribute("uv",new Float32BufferAttribute(uv,2));
    const rgb = new Color(tint);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
    g.setAttribute("color", new Float32BufferAttribute(colors, 3));
    this.parts.push(g);
  }
  box(p, s, c, rot) { this.add(new BoxGeometry(), p, s, c, rot); }
  rock(p, s, c, rot) { this.add(new DodecahedronGeometry(1), p, s, c, rot); }
  canopy(p, s, c, rot, seed, detailed) {
    const g = new IcosahedronGeometry(1, detailed ? 2 : 1);
    const a = g.attributes.position;
    for (let i=0;i<a.count;i++) {
      const x=a.getX(i), y=a.getY(i), z=a.getZ(i);
      const r=1+.11*Math.sin(x*8+seed)*Math.cos(z*7-y*4)+.055*Math.sin(y*13+z*7+seed);
      a.setXYZ(i,x*r,y*r,z*r);
    }
    // Icosahedron normals provide a soft foliage silhouette instead of flat blocks.
    this.add(g,p,s,c,rot);
  }
  tube(a, b, base, tip, c, sides = 7) {
    const lower = new Vector3(...a), upper = new Vector3(...b);
    const diff = upper.clone().sub(lower);
    const g = new CylinderGeometry(tip, base, diff.length(), sides);
    g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), diff.normalize()));
    this.add(g, lower.lerp(upper, .5).toArray(), [1, 1, 1], c);
  }
  finish() {
    const merged = mergeGeometries(this.parts);
    this.parts.forEach(g => g.dispose());
    return merged;
  }
}

function firSkirt(random, radius, height) {
  const pos = [];
  const tri = (a, b, c) => pos.push(...a, ...b, ...c);
  const count = 11;
  const peak = [0, height, 0];
  for (let i = 0; i < count; i++) {
    const a = i * Math.PI * 2 / count, b = (i + 1) * Math.PI * 2 / count;
    const vertex = (t, r, y) => [Math.sin(t) * r, y, Math.cos(t) * r];
    const inner = vertex(a, radius * .65, .065);
    const spur = vertex((a+b)/2, radius * (.87 + random() * .23), -random() * .09);
    const next = vertex(b, radius * .65, .065);
    const ridge = vertex((a+b)/2, radius * .43, height * .58);
    tri(peak, inner, ridge); tri(inner, spur, ridge); tri(ridge, spur, next); tri(peak, ridge, next);
    tri(inner, next, spur);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}

export function tree(species, detailed = false, reduced = false) {
  const s = new Sculpture(), random = randomSeed(46 + species * 19);
  const bark = species === 2 ? "#b5a58d" : "#554236";
  const trunk = [[0,0,0],[.008,.18,-.006],[.028,.4,.01],[.005,.66,.026],[.025,.89,.015]];
  for (let i=0;i<trunk.length-1;i++) s.tube(trunk[i],trunk[i+1],.052-i*.010,.043-i*.009,bark, detailed ? 10 : 7);
  for(let i=0;i<6;i++) {
    const a=i*1.047+random()*.35, r=.08+random()*.045;
    s.tube([Math.sin(a)*r,.005,Math.cos(a)*r],[0,.15+random()*.05,0],.015,.033,i%2?bark:"#71604c",6);
  }
  if (!species) {
    const palette=["#264d43","#2d5a47","#38684d","#48774e","#58845a","#699367","#83a472"];
    for(let i=0;i<7;i++) {
      const r=.29-i*.034, h=.25+i*.088;
      s.add(firSkirt(random,r,.33-i*.018),[.013*Math.sin(i),h,0],[1,1,1],palette[i],[0,i*1.13,0]);
      for(let j=0;j<(detailed?5:reduced?1:3);j++) {
        const a=i*1.29+j*6.283/(detailed?5:reduced?1:3), x=Math.sin(a)*r*.62,z=Math.cos(a)*r*.62;
        s.tube([0,h+.13,0],[x*1.18,h+.02,z*1.18],.012,.003,bark,5);
        s.add(firSkirt(random,r*.41,.17-i*.009),[x,h-.014,z],[1,1,1],palette[Math.min(6,i+1)],[0,a,0]);
      }
    }
  } else {
    const palette=species===1?["#315c43","#416e49","#548051","#6a9055","#84a166"]:["#607742","#778a47","#8c9b54","#a6a660","#b9b774"];
    for(let i=0;i<8;i++) {
      const a=2.4*i,h=.46+i*.056,reach=.20*(1-i/12),x=Math.cos(a)*reach,z=Math.sin(a)*reach;
      const tip=[x,h+.055,z];
      s.tube([.015,h-.24,.01],tip,.023,.009,bark,7);
      s.canopy([x,h+.08,z],[.193,.125,.173],palette[i%3],[0,a,.13*Math.sin(i)],i,detailed);
      for(let k=0;k<(detailed?3:reduced?1:2);k++) {
        const r=a+k*2.1, q=.105+random()*.025;
        s.canopy([x+.105*Math.sin(r),h+.12+random()*.05,z+.10*Math.cos(r)],[q,.082,q*.91],palette[1+(i+k)%4],[0,r,0],i+k+5,false);
      }
    }
    if(species===2) for(let k=0;k<8;k++) {
      const a=k*2.38; s.box([Math.sin(a)*.046,.09+k*.063,Math.cos(a)*.046],[.037,.010,.014],"#776b56",[0,a,k*.09]);
    }
  }
  return s.finish();
}

function grassBlade(s, x, z, h, a, width, tint) {
  const pos=[], bend=h*.48, point=(t,side)=>[x+Math.sin(a)*bend*t*t+Math.cos(a)*width*(1-t)*side,h*t,z+Math.cos(a)*bend*t*t-Math.sin(a)*width*(1-t)*side];
  for(let i=0;i<3;i++) {
    const t=i/3,u=(i+1)/3, l=point(t,-1),r=point(t,1),nl=point(u,-1),nr=point(u,1);
    pos.push(...l,...r,...nr); if(i!==2)pos.push(...l,...nr,...nl);
  }
  const g=new BufferGeometry(); g.setAttribute("position",new Float32BufferAttribute(pos,3)); g.computeVertexNormals();
  s.add(g,[0,0,0],[1,1,1],tint);
}

// Folded leaf geometry with a raised midrib; used by instanced understory plants.
function leaf(s, base, tip, width, tint) {
  const a=new Vector3(...base),b=new Vector3(...tip),delta=b.clone().sub(a);
  const side=new Vector3(-delta.z,0,delta.x).normalize().multiplyScalar(width);
  const mid=a.clone().lerp(b,.54),l=mid.clone().add(side),r=mid.clone().sub(side);
  mid.y+=width*.26;
  const g=new BufferGeometry();g.setAttribute("position",new Float32BufferAttribute([...a.toArray(),...l.toArray(),...mid.toArray(),...mid.toArray(),...l.toArray(),...b.toArray(),...a.toArray(),...mid.toArray(),...r.toArray(),...mid.toArray(),...b.toArray(),...r.toArray()],3));g.computeVertexNormals();
  s.add(g,[0,0,0],[1,1,1],tint);
}

export function undergrowth(type, reduced = false) {
  const s = new Sculpture(), random=randomSeed(714);
  if(type === "shrub") {
    // Fill the silhouette with a compact core, then break it with leaf clusters.
    const palette=["#446b3c","#557a42","#698e4b","#7b9c55","#8ca961"];
    s.canopy([0,-.10,0],[.84,.76,.82],palette[0],[0,0,0],7,false);
    for(let i=0;i<(reduced?4:6);i++) {
      const a=i*2.399, r=.46+random()*.12;
      s.canopy([Math.sin(a)*r,.10+random()*.26,Math.cos(a)*r],[.45,.49,.41],palette[1+i%3],[0,a,0],i,false);
    }
    for(let i=0;i<(reduced?24:52);i++) {
      const a=i*2.399,r=.25+random()*.50,y=.10+random()*.59,x=Math.sin(a)*r,z=Math.cos(a)*r;
      leaf(s,[x,y-.15,z],[x+Math.sin(a)*.40,y+.12+random()*.16,z+Math.cos(a)*.40],.09+random()*.07,palette[1+i%4]);
    }
  } else if(type === "fern") {
    const palette=["#476c3c","#64874a","#7c9d54"];
    for(let i=0;i<(reduced?5:7);i++) {
      const a=i*2.399, dx=Math.sin(a),dz=Math.cos(a),len=.38+random()*.14;
      for(let j=1;j<=5;j++) {
        const t=j/6,x=dx*len*t,z=dz*len*t,y=.04+.26*Math.sin(t*2.3),w=.11*(1-t*.75);
        for(const side of [-1,1])leaf(s,[x,y,z],[x+dz*w*side+dx*.055,y+.027,z-dx*w*side+dz*.055],w*.34,palette[(i+j)%3]);
      }
      leaf(s,[dx*len*.75,.24,dz*len*.75],[dx*len,.20,dz*len],.022,palette[i%3]);
    }
  } else if (type === "mushroom") {
    for(let i=0;i<3;i++) {
      const x=(i-1)*.19, z=.10*Math.sin(i*3), h=.15+.055*i;
      s.tube([x,0,z],[x,h,z],.043,.028,"#f6dfb9");
      s.add(new SphereGeometry(1,9,4,0,Math.PI*2,0,Math.PI/2),[x,h,z],[h*.71,h*.53,h*.71],i%2?"#c27b46":"#b95137");
      for(let k=0;k<4;k++) s.rock([x+.065*Math.sin(k*2),h+h*.40,z+.065*Math.cos(k*2)],[.023,.012,.020],"#f8d9a4");
    }
  } else if (type === "grass" || type === "reed") {
    const reed=type==="reed", palette=["#466735","#5d7b3e","#77914b","#94a65d","#a5af70"];
    for(let i=0;i<(reed?10:18);i++) {
      const a=i*2.399,r=random()*.22,h=(.12+random()*.27)*(reed?1.7:1);
      grassBlade(s,Math.sin(a)*r,Math.cos(a)*r,h,a,.014+random()*.018,palette[i%5]);
    }
  } else {
    for (let i=0;i<(type==="flowers"?9:12);i++) {
      const a=i*2.4, r=random()*.25, h=.19+random()*.31;
      const x=Math.sin(a)*r,z=Math.cos(a)*r;
      const tip=[x+.13*Math.sin(a),h,z+.13*Math.cos(a)];
      s.tube([x,0,z],tip,type==="flowers"?.009:.033,.001,i%2?"#6f8c50":"#94a95d",3);
      if(type==="flowers") {
        const petal=["#fff2d4","#e9b0a8","#ede1aa"][i%3];
        const vertices = [];
        for (let j=0;j<5;j++) {
          const angle = j*Math.PI*2/5;
          const point = (offset,radius,lift) => [Math.cos(angle+offset)*radius,lift,Math.sin(angle+offset)*radius];
          vertices.push(...point(0,.012,0),...point(.40,.050,.018),...point(0,.069,.026),
            ...point(0,.012,0),...point(0,.069,.026),...point(-.40,.050,.018));
        }
        const petals = new BufferGeometry();
        petals.setAttribute("position",new Float32BufferAttribute(vertices,3)); petals.computeVertexNormals();
        s.add(petals,tip,[1,1,1],petal);
        s.tube([tip[0],h,tip[2]],[tip[0],h+.018,tip[2]],.019,.017,"#edb74d",4);
      }
    }
  }
  return s.finish();
}

export function gate() {
  const s = new Sculpture();
  for (const side of [-1,1]) {
    const x = side*.79;
    for(let i=0;i<5;i++) {
      const w=.71-i*.037;
      s.box([x+side*i*.017,.20+i*.365,-.80],[w,.355,.71],["#859287","#a0a799","#818c87"][i%3],[0,.06*side*i,.029*side]);
      if(i===2 || i===3) s.box([x,.21+i*.365,-.433],[.15,.13,.025],"#b1c5a8",[0,0,.785]);
    }
    s.rock([x-side*.14,.17,-.38],[.50,.28,.34],"#829165");
    for(let k=0;k<3;k++) {
      s.rock([x+side*.12*Math.sin(k*2),.08+k*.032,-.30+.10*k],[.15,.07,.11],k%2?"#657950":"#77885e");
    }
    for(let k=0;k<3;k++) s.box([x+side*.14,.48+k*.43,-.428],[.08,.09,.022],"#65736a",[0,0,side*.25]);
    s.box([x,1.92,-.80],[.81,.21,.85],"#b2b6a1");
  }
  s.box([0,2.22,-.80],[2.51,.41,.79],"#929e90",[0,.025,-.033]);
  s.box([.11,2.48,-.81],[2.20,.14,.67],"#778a64",[0,-.035,-.027]);
  for(let i=-2;i<=2;i++) s.box([i*.29,2.22,-.39],[.115,.115,.028],"#c4c7a6",[0,0,Math.PI/4]);
  return s.finish();
}

export function observatory() {
  const s=new Sculpture();
  s.tube([0,.05,-.55],[0,.18,-.55],1.71,1.71,"#6d756c",20);
  s.tube([0,.18,-.55],[0,.44,-.55],1.64,1.52,"#697c75",20);
  s.tube([0,.44,-.55],[0,2.45,-.55],1.46,1.34,"#456663",24);
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6, x=Math.sin(a), z=Math.cos(a);
    s.box([1.37*x,1.55,-.55+1.37*z],[.50,.95,.07],"#a1d5c6",[0,a,0]);
    s.box([1.425*x,1.54,-.55+1.425*z],[.46,.035,.037],"#b19a70",[0,a,0]);
    s.box([1.425*x,1.55,-.55+1.425*z],[.035,.91,.037],"#a48c61",[0,a,0]);
    s.box([1.50*x,.47,-.55+1.50*z],[.48,.085,.085],"#a68f67",[0,a,0]);
    s.tube([1.45*x,.40,-.55+1.45*z],[1.36*x,2.5,-.55+1.36*z],.053,.043,"#d5b77e",6);
  }
  for(const h of [.55,2.24,2.55]) s.tube([0,h,-.55],[0,h+.10,-.55],1.52,1.52,"#c29760",12);
  s.add(new SphereGeometry(1,32,14,0,Math.PI*2,0,Math.PI/2),[0,2.65,-.55],[1.57,1.36,1.57],"#528d8a");
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6;
    for(let j=0;j<8;j++) {
      const p=t=>[1.59*Math.cos(t)*Math.sin(a),2.65+1.38*Math.sin(t),-.55+1.59*Math.cos(t)*Math.cos(a)];
      s.tube(p(j*Math.PI/16),p((j+1)*Math.PI/16),.025,.022,"#cead77",5);
    }
  }
  s.tube([0,3.5,-.55],[1.0,4.52,-.12],.19,.25,"#3d5558",12);
  s.tube([.91,4.42,-.16],[1.06,4.58,-.09],.28,.28,"#c79b5d",12);
  s.tube([1.06,4.58,-.09],[1.077,4.60,-.085],.218,.218,"#9eddd5",12);
  s.box([0,.87,.885],[.64,1.03,.10],"#3d453d");
  s.box([0,1.45,.92],[.83,.09,.16],"#c1a271");
  for(const side of [-1,1]) s.box([side*.36,.88,.94],[.075,1.15,.15],"#b3986f");
  s.box([.20,.9,.95],[.055,.055,.065],"#e3bf76");
  return s.finish();
}
