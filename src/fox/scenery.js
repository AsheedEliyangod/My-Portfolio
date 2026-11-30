import { BoxGeometry, CylinderGeometry, DodecahedronGeometry, SphereGeometry, BufferGeometry, Float32BufferAttribute, Color, Vector3, Quaternion } from "three";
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
    const rgb = new Color(tint);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
    g.setAttribute("color", new Float32BufferAttribute(colors, 3));
    this.parts.push(g);
  }
  box(p, s, c, rot) { this.add(new BoxGeometry(), p, s, c, rot); }
  rock(p, s, c, rot) { this.add(new DodecahedronGeometry(1), p, s, c, rot); }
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

export function tree(species) {
  const s = new Sculpture(), random = randomSeed(46 + species * 19);
  const bark = species === 2 ? "#d5c1a1" : "#655046";
  s.tube([0,0,0], [.04,.84,.02], .052, .019, bark);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.62;
    s.tube([Math.sin(a)*.092,.009,Math.cos(a)*.092],[0,.14,0],.023,.038,bark,5);
  }
  if (!species) {
    for (let i = 0; i < 6; i++) {
      const r = .30 - i * .038;
      s.add(firSkirt(random,r,.36-i*.018),[.013*Math.sin(i),.28+i*.098,0],[1,1,1],
        ["#254e4a","#306555","#39775a","#4e895f","#6a9a67","#8ca870"][i],[0,i*1.1,0]);
    }
  } else {
    const palette = species === 1 ? ["#397265","#498464","#639762","#82a265","#a0af70"] :
      ["#778e45","#94a34e","#b3b05b","#c8b968","#d7c778"];
    for (let i = 0; i < 8; i++) {
      const a = 2.4*i, h = .44+i*.055, reach = .21*(1-i/12);
      const x = Math.cos(a)*reach, z = Math.sin(a)*reach;
      s.tube([0,h-.23,0],[x,h+.055,z],.027,.012,bark,6);
      s.rock([x,h+.09,z],[.21,.13,.17],palette[i%3],[0,a,.1*Math.sin(i)]);
      for (let k=0;k<3;k++) {
        const r = a+k*2.1;
        s.rock([x+.11*Math.sin(r),h+.13+random()*.05,z+.095*Math.cos(r)],[.12,.088,.104],palette[1+(i+k)%4],[0,r,0]);
      }
    }
    if (species === 2) for(let k=0;k<5;k++) s.box([0,.09+k*.067,.037],[.052,.014,.015],"#7c7864",[0,0,k*.08]);
  }
  return s.finish();
}

export function undergrowth(type) {
  const s = new Sculpture(), random=randomSeed(714);
  if (type === "mushroom") {
    for(let i=0;i<3;i++) {
      const x=(i-1)*.19, z=.10*Math.sin(i*3), h=.15+.055*i;
      s.tube([x,0,z],[x,h,z],.043,.028,"#f6dfb9");
      s.add(new SphereGeometry(1,9,4,0,Math.PI*2,0,Math.PI/2),[x,h,z],[h*.71,h*.53,h*.71],i%2?"#c27b46":"#b95137");
      for(let k=0;k<4;k++) s.rock([x+.065*Math.sin(k*2),h+h*.40,z+.065*Math.cos(k*2)],[.023,.012,.020],"#f8d9a4");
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
    s.box([x,1.92,-.80],[.81,.21,.85],"#b2b6a1");
  }
  s.box([0,2.22,-.80],[2.51,.41,.79],"#929e90",[0,.025,-.033]);
  s.box([.11,2.48,-.81],[2.20,.14,.67],"#778a64",[0,-.035,-.027]);
  for(let i=-2;i<=2;i++) s.box([i*.29,2.22,-.39],[.115,.115,.028],"#c4c7a6",[0,0,Math.PI/4]);
  return s.finish();
}

export function observatory() {
  const s=new Sculpture();
  s.tube([0,.05,-.55],[0,.44,-.55],1.64,1.52,"#697c75",10);
  s.tube([0,.44,-.55],[0,2.45,-.55],1.46,1.34,"#47706e",10);
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6, x=Math.sin(a), z=Math.cos(a);
    s.box([1.37*x,1.55,-.55+1.37*z],[.50,.95,.07],"#a1d5c6",[0,a,0]);
    s.tube([1.45*x,.40,-.55+1.45*z],[1.36*x,2.5,-.55+1.36*z],.053,.043,"#d5b77e",6);
  }
  for(const h of [.55,2.24,2.55]) s.tube([0,h,-.55],[0,h+.10,-.55],1.52,1.52,"#c29760",12);
  s.add(new SphereGeometry(1,16,7,0,Math.PI*2,0,Math.PI/2),[0,2.65,-.55],[1.57,1.36,1.57],"#528d8a");
  for(let i=0;i<8;i++) {
    const a=i*Math.PI/4;
    for(let j=0;j<4;j++) {
      const p=t=>[1.59*Math.cos(t)*Math.sin(a),2.65+1.38*Math.sin(t),-.55+1.59*Math.cos(t)*Math.cos(a)];
      s.tube(p(j*Math.PI/8),p((j+1)*Math.PI/8),.025,.022,"#cead77",5);
    }
  }
  s.tube([0,3.5,-.55],[1.0,4.52,-.12],.19,.25,"#3d5558",12);
  s.tube([.91,4.42,-.16],[1.06,4.58,-.09],.28,.28,"#c79b5d",12);
  s.tube([1.06,4.58,-.09],[1.077,4.60,-.085],.218,.218,"#9eddd5",12);
  s.box([0,.87,.885],[.64,1.03,.10],"#3d453d");
  return s.finish();
}
