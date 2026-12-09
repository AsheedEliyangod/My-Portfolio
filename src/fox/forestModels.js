// Original procedural tree models. Units match the normalized legacy tree assets.
// This module has no renderer dependencies, so geometry contracts are testable in Node.
import { randomSeed } from './world.js';
const tau = Math.PI * 2;
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const mul=(a,s)=>a.map(v=>v*s);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>mul(a,1/(Math.hypot(...a)||1));
const mix=(a,b,t)=>add(mul(a,1-t),mul(b,t));
const frame=axis=>{const u=norm(cross(axis,Math.abs(axis[1])>.94?[1,0,0]:[0,1,0]));return [u,cross(axis,u)];};
const mesh=()=>({position:[],normal:[],uv:[],color:[]});
function tri(m,vertices,normals,uvs,colors){for(let i=0;i<3;i++){m.position.push(...vertices[i]);m.normal.push(...normals[i]);m.uv.push(...uvs[i]);m.color.push(...colors[i]);}}
function tapered(m,points,radii,sides,seed,root=false){
  const rings=[],dist=[0];
  let previousU=null;
  for(let i=1;i<points.length;i++)dist.push(dist.at(-1)+Math.hypot(...sub(points[i],points[i-1])));
  for(let i=0;i<points.length;i++){
    const axis=norm(sub(points[Math.min(i+1,points.length-1)],points[Math.max(0,i-1)]));
    let u=previousU?norm(sub(previousU,mul(axis,dot(previousU,axis)))):frame(axis)[0];
    if(Math.hypot(...u)<.5)u=frame(axis)[0];
    previousU=u;
    const v=cross(axis,u),ring=[];
    for(let k=0;k<=sides;k++){
      const a=(k%sides)/sides*tau,radial=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));
      const ridge=1+.09*Math.sin(a*3+seed)+.06*Math.cos(a*5+seed+i*.28);
      const radius=radii[i]*ridge;
      const tint=(root?.82:.93)+.055*Math.sin(a*2+seed)+.025*Math.cos(a*5+seed);
      ring.push({p:add(points[i],mul(radial,radius)),n:radial,uv:[k/sides,dist[i]*3.4+seed*.11],c:[tint,tint,tint]});
    }
    rings.push(ring);
  }
  const emit=(a,b,c)=>tri(m,[a.p,b.p,c.p],[a.n,b.n,c.n],[a.uv,b.uv,c.uv],[a.c,b.c,c.c]);
  for(let i=1;i<rings.length;i++)for(let k=0;k<sides;k++){
    const a=rings[i-1][k],b=rings[i-1][k+1],c=rings[i][k+1],d=rings[i][k];emit(a,b,c);emit(a,c,d);
  }
  // Close both ends (small root and branch tips must not show holes).
  for(const i of [0,rings.length-1]){
    const normal=norm(i===0?sub(points[0],points[1]):sub(points[i],points[i-1]));
    for(let k=0;k<sides;k++){
      const a=rings[i][k+(i===0?1:0)],b=rings[i][k+(i===0?0:1)];
      tri(m,[points[i],a.p,b.p],[normal,normal,normal],[[.5,.5],a.uv,b.uv],[a.c,a.c,b.c]);
    }
  }
}
// Each foliage spray is a three-dimensional plane, not a camera-facing billboard.
// The transparent atlas describes individual leaves/needles on a branchlet.
function spray(m,base,direction,length,width,angle,tint){
  const d=norm(direction),[u,v]=frame(d),right=add(mul(u,Math.cos(angle)),mul(v,Math.sin(angle))),n=norm(cross(right,d));
  const points=[add(base,mul(right,-width*.5)),add(base,mul(right,width*.5)),add(add(base,mul(d,length)),mul(right,width*.5)),add(add(base,mul(d,length)),mul(right,-width*.5))];
  const uv=[[0,0],[1,0],[1,1],[0,1]],col=[tint*.88,tint*.88,tint,tint].map(s=>[s,s,s]);
  for(const ids of [[0,1,2],[0,2,3]])tri(m,ids.map(i=>points[i]),ids.map(()=>n),ids.map(i=>uv[i]),ids.map(i=>col[i]));
}
export const forestTiers=Object.freeze({low:{sides:6,sprays:2,twigs:1},balanced:{sides:9,sprays:3,twigs:2},high:{sides:11,sprays:4,twigs:3}});
export function forestTree(species,quality='balanced',variant=0){
  if(!Number.isInteger(species)||species<0||species>2)throw new Error('Unknown forest species');
  const {sides,sprays,twigs}=forestTiers[quality]??forestTiers.balanced;
  const random=randomSeed(8527+species*471+variant*733),bark=mesh(),leaves=mesh();
  const lean=()=> (random()-.5)*.026;
  const trunk=[[0,0,0],[lean(),.16,lean()],[lean(),.34,lean()],[lean(),.55,lean()],[lean(),.76,lean()],[lean(),.94,lean()],[.013,1.01,.008]];
  const base=species===0?.036:species===1?.043:.033;
  tapered(bark,trunk,[base*1.15,base*.81,base*.68,base*.49,base*.30,base*.13,.0017],sides,random()*9);
  for(let i=0;i<5;i++){
    const a=i*tau/5+random()*.43,r=.075+random()*.033;
    tapered(bark,[[Math.cos(a)*r,.006,Math.sin(a)*r],[Math.cos(a)*r*.43,.047,Math.sin(a)*r*.43],[0,.135+random()*.04,0]],[.0024,base*.51,base*.65],Math.max(5,sides-2),random()*7,true);
  }
  const cluster=(start,end,length,width,tint)=>{
    const d=sub(end,start),roll=random()*tau;
    for(let j=0;j<sprays;j++){
      const a=roll+j*Math.PI/sprays,offset=(random()-.5)*.035;
      const p=add(start,[offset,0,-offset]);
      spray(leaves,p,add(d,[(random()-.5)*.065,(random()-.5)*.05,(random()-.5)*.065]),length*(.88+random()*.22),width*(.84+random()*.26),a,tint*(.91+random()*.16));
    }
  };
  if(species===0){
    // Whorls taper toward the crown; the side branches are visible between needle sprays.
    for(let tier=0;tier<7;tier++){
      const t=tier/7,y=.29+t*.69,reach=.265*(1-t)*(.92+random()*.16),count=tier>4?4:6;
      for(let j=0;j<count;j++){
        const a=j*tau/count+tier*1.13+random()*.24,dir=[Math.cos(a),0,Math.sin(a)];
        const start=[0,y+.038,0],mid=add(mul(dir,reach*.48),[0,y-.014,0]),tip=add(mul(dir,reach),[0,y+.025+random()*.02,0]);
        tapered(bark,[start,mid,tip],[.010*(1-t*.63),.005*(1-t*.62),.0015],Math.max(5,sides-3),random()*8);
        for(let k=0;k<=twigs;k++){
          const f=.28+k*.62/Math.max(1,twigs),p=mix(mid,tip,f),angle=a+(k%2?-.58:.58),d=[Math.cos(angle),.42+random()*.28,Math.sin(angle)];
          cluster(p,add(p,d),reach*(.64-.22*f)+.044,reach*.83+.043,.74+t*.19+random()*.12);
        }
        // Inner spray fills the center without a solid cone silhouette.
        cluster(mix(start,mid,.32),add(mid,[0,.09,0]),reach*.8+.025,reach*.92+.03,.73+t*.14);
      }
    }
    cluster([.01,.88,0],[.01,1,0],.15,.13,.98);
  } else {
    const count=species===1?11:10;
    for(let i=0;i<count;i++){
      const t=i/(count-1),a=i*2.399+variant*.51+random()*.33,dir=[Math.cos(a),0,Math.sin(a)];
      const y=.38+t*.45,reach=(species===1?.255:.218)*(1-t*.64)*(.83+random()*.28);
      const start=[0,y-.065,0],mid=add(mul(dir,reach*.51),[0,y+.054,0]),tip=add(mul(dir,reach),[0,y+.115,0]);
      tapered(bark,[start,mid,tip],[.017*(1-t*.66),.008*(1-t*.55),.0019],Math.max(5,sides-2),random()*8);
      for(let j=0;j<=twigs;j++){
        const f=.27+j*.64/Math.max(1,twigs),p=mix(mid,tip,f),a2=a+(j%2?-.89:.83),end=add(p,[Math.cos(a2)*.073,.052+random()*.025,Math.sin(a2)*.073]);
        tapered(bark,[p,end],[.004,.0012],5,random()*7);
        cluster(end,add(end,[Math.cos(a2),.75,Math.sin(a2)]),.19-t*.044,.205-t*.06,.79+t*.12+random()*.14);
        cluster(p,add(p,[Math.cos(a2)*.25,1,Math.sin(a2)*.25]),.188-t*.045,.186-t*.04,.78+t*.14);
      }
      cluster(tip,add(tip,[dir[0],.7,dir[2]]),.17,.19,.95);
    }
    for(let i=0;i<3;i++)cluster([0,.85+i*.025,0],[Math.cos(i*2.1)*.42,1,Math.sin(i*2.1)*.42],.19,.17,.94);
  }
  return {bark,leaves};
}
export const meshTriangles=mesh=>mesh.position.length/9;
