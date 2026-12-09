// Original procedural landmark models, in existing local coordinates.
// Renderer-independent so mesh and navigation envelope checks can run in Node.
import { randomSeed } from './world.js';
const TAU=Math.PI*2;
export const surfaces=Object.freeze({wood:0,plaster:1,stone:2,roof:3,copper:4,glass:5,iron:6,moss:7});
const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>mul(a,1/(Math.hypot(...a)||1));
const rotate=(p,a)=>[p[0]*Math.cos(a)-p[1]*Math.sin(a),p[0]*Math.sin(a)+p[1]*Math.cos(a),p[2]];
const lin=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
const rgb=h=>[1,3,5].map(i=>lin(parseInt(h.slice(i,i+2),16)/255));
const mesh=()=>({position:[],normal:[],uv:[],color:[]});
export function atlasUV(surface,u,v){
  const slot=surfaces[surface],pad=10/256;
  if(slot===undefined)throw new Error('Unknown architecture surface');
  return [(slot%4+pad+(1-2*pad)*u)/4,(1-Math.floor(slot/4)+pad+(1-2*pad)*v)/2];
}
class Model {
  solid=mesh(); glass=mesh();
  face(points,center,surface,tint,uvs=null){
    let normal=unit(cross(sub(points[1],points[0]),sub(points[2],points[0])));
    if(dot(normal,sub(points[0],center))<0){points=[...points].reverse(); if(uvs)uvs=[...uvs].reverse();normal=mul(normal,-1);}
    const target=surface==='glass'?this.glass:this.solid,color=rgb(tint);
    const tex=uvs|| (points.length===3?[[0,0],[1,0],[.5,1]]:[[0,0],[1,0],[1,1],[0,1]]);
    for(let i=1;i<points.length-1;i++)for(const j of [0,i,i+1]){
      target.position.push(...points[j]);target.normal.push(...normal);target.color.push(...color);target.uv.push(...atlasUV(surface,...tex[j]));
    }
  }
  // A convex polygon extruded along a direction (also used for chamfered stone blocks).
  prism(poly,offset,surface,tint){
    const top=poly.map(p=>add(p,offset)),center=mul([...poly,...top].reduce(add,[0,0,0]),1/(2*poly.length));
    // Triangulate caps using projected local UVs, avoiding mismatched n-gon UV arrays.
    const u=unit(sub(poly[1],poly[0])),n=unit(cross(u,sub(poly[2],poly[0]))),v=cross(n,u);
    const coords=poly.map(p=>[dot(p,u),dot(p,v)]),lo=[0,1].map(k=>Math.min(...coords.map(p=>p[k]))),hi=[0,1].map(k=>Math.max(...coords.map(p=>p[k])));
    const tex=coords.map(p=>p.map((x,k)=>(x-lo[k])/(hi[k]-lo[k]||1)));
    this.face(poly,center,surface,tint,tex);this.face(top,center,surface,tint,tex);
    for(let i=0;i<poly.length;i++){const j=(i+1)%poly.length;this.face([poly[i],poly[j],top[j],top[i]],center,surface,tint);}
  }
  box(p,s,surface,tint,angle=0,yaw=0){
    const [w,h,d]=s.map(v=>v/2),transform=v=>{const q=rotate(v,angle);return add(p,[q[0]*Math.cos(yaw)+q[2]*Math.sin(yaw),q[1],-q[0]*Math.sin(yaw)+q[2]*Math.cos(yaw)]);};
    const a=[[-w,-h,-d],[w,-h,-d],[w,h,-d],[-w,h,-d],[-w,-h,d],[w,-h,d],[w,h,d],[-w,h,d]].map(transform);
    for(const ids of [[0,1,2,3],[4,5,6,7],[0,4,7,3],[1,5,6,2],[0,1,5,4],[3,2,6,7]])this.face(ids.map(i=>a[i]),p,surface,tint);
  }
  block(p,s,tint,surface='stone',bevel=.035){
    const [w,h,d]=s.map(v=>v/2),b=Math.min(bevel,w*.28,h*.28);
    const poly=[[-w+b,-h],[w-b,-h],[w,-h+b],[w,h-b],[w-b,h],[-w+b,h],[-w,h-b],[-w,-h+b]].map(([x,y])=>add(p,[x,y,-d]));
    this.prism(poly,[0,0,2*d],surface,tint);
  }
  tube(a,b,r0,r1,surface,tint,sides=16){
    const axis=unit(sub(b,a)),u=unit(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0])),v=cross(axis,u),center=mul(add(a,b),.5);
    const ring=(p,r)=>Array.from({length:sides},(_,i)=>add(p,add(mul(u,r*Math.cos(i*TAU/sides)),mul(v,r*Math.sin(i*TAU/sides)))));
    const lo=ring(a,r0),hi=ring(b,r1);
    for(let i=0;i<sides;i++){const j=(i+1)%sides;this.face([lo[i],lo[j],hi[j],hi[i]],center,surface,tint);this.face([a,lo[i],lo[j]],center,surface,tint);this.face([b,hi[i],hi[j]],center,surface,tint);}
  }
  beam(a,b,width,depth,tint){const d=sub(b,a);this.box(mul(add(a,b),.5),[Math.hypot(d[0],d[1]),width,depth],'wood',tint,Math.atan2(d[1],d[0]));}
  finish(){return {solid:this.solid,glass:this.glass};}
}
const variants={
  cabin:{roof:'#775742',pitch:.69,wall:'wood',trim:'#65452e',shutter:'#557067'},
  'lost-light-1':{roof:'#8b5044',pitch:.77,wall:'plaster',trim:'#513a2d',shutter:'#6b4c3e'},
  'mythora-legends':{roof:'#637c59',pitch:.88,wall:'plaster',trim:'#594735',shutter:'#496d55'},
  curveshot:{roof:'#727b80',pitch:.69,wall:'wood',trim:'#634b32',shutter:'#617f87'},
  glitch:{roof:'#685c7b',pitch:.72,wall:'plaster',trim:'#51445a',shutter:'#52717a'},
  jam:{roof:'#596e82',pitch:.85,wall:'wood',trim:'#554938',shutter:'#917650'},
  slot:{roof:'#98685b',pitch:.64,wall:'plaster',trim:'#69473d',shutter:'#835c54'}
};
export function cabinModel(id,color,quality='balanced'){
  const cfg=variants[id];if(!cfg)throw new Error('Unknown cabin');
  const m=new Model(),random=randomSeed([...id].reduce((v,c)=>v*31+c.charCodeAt(0),7)>>>0),detail=quality!=='low';
  const xw=1.36,front=.65,back=-1.75,zmid=-.55,wallTop=2.26,ridge=wallTop+xw*cfg.pitch,roofRun=1.58;
  const timber=cfg.trim,wall=color;
  m.box([0,-.015,zmid],[3.05,.51,2.68],'stone','#9b998d');
  for(const sign of [-1,1])for(let row=0;row<2;row++)for(let i=0;i<7;i++){
    const z=back+.18+i*.34; m.block([sign*1.47,.085+row*.115,z],[.12,.108,.325],i%3===0?'#989489':'#b3ac9a');
  }
  for(const z of [front+.085,back-.085])for(let i=0;i<7;i++)m.block([-1.27+i*.422,.13,z],[.41,.21,.12],i%2?'#aaa496':'#979185');
  m.box([0,(wallTop+.24)/2,zmid],[xw*2,wallTop-.24,2.4],cfg.wall,wall);
  // True triangular gables close the roof volume (not stacked rectangular blocks).
  m.prism([[-xw,wallTop,back],[xw,wallTop,back],[0,ridge,back]],[0,0,2.4],'plaster','#d1bd9c');
  const window=(x,y,z,yaw,shutters=true)=>{
    const local=(a,b,c)=>[x+a*Math.cos(yaw)+c*Math.sin(yaw),y+b,z-a*Math.sin(yaw)+c*Math.cos(yaw)];
    const box=(a,b,c,s,mat,tint)=>m.box(local(a,b,c),s,mat,tint,0,yaw);
    box(0,0,.013,[.72,.79,.085],'wood',timber);
    box(0,0,.065,[.57,.64,.035],'glass','#bcae86');
    for(const s of [-1,1]){box(s*.30,0,.095,[.064,.72,.075],'wood','#b1926b');box(0,s*.34,.095,[.66,.066,.075],'wood','#b1926b');}
    box(0,0,.113,[.045,.66,.055],'wood',timber);box(0,.04,.113,[.58,.046,.055],'wood',timber);
    box(0,-.405,.11,[.82,.10,.23],'wood','#947250');
    if(shutters)for(const s of [-1,1]){box(s*.49,0,.045,[.24,.73,.075],'wood',cfg.shutter);if(detail)for(let j=0;j<5;j++)box(s*.49,-.25+j*.125,.091,[.21,.024,.022],'wood',timber);}
  };
  for(const z of [front,back]){
    const sign=z===front?1:-1;
    for(const s of [-1,1]){m.box([s*1.29,1.26,z+sign*.045],[.14,2.04,.12],'wood',timber);m.beam([s*1.32,wallTop,z+sign*.055],[0,ridge,z+sign*.055],.115,.11,timber);}
    m.box([0,wallTop,z+sign*.05],[2.72,.13,.13],'wood',timber);
    m.box([0,(wallTop+ridge)/2,z+sign*.055],[.12,ridge-wallTop,.12],'wood',timber);
    if(z===front){window(-.93,1.48,z,0,false);window(.93,1.48,z,0,false);}else{window(-.75,1.48,z,Math.PI,detail);window(.75,1.48,z,Math.PI,detail);}
  }
  for(const s of [-1,1]){
    window(s*xw,1.45,zmid,s*Math.PI/2,detail);
    m.box([s*(xw+.045),wallTop-.045,zmid],[.13,.13,2.4],'wood',timber);
    m.box([s*(xw+.04),.34,zmid],[.10,.11,2.42],'wood',timber);
    // Exposed timber frame and cladding at the side elevations.
    for(const z of [back+.09,front-.09])m.box([s*(xw+.045),1.25,z],[.13,2.01,.13],'wood',timber);
    if(detail && cfg.wall==='wood')for(let j=0;j<7;j++)m.box([s*(xw+.012),.48+j*.25,zmid],[.028,.024,2.36],'wood','#997450');
  }
  m.box([0,1.1,front+.055],[.78,1.72,.12],'wood','#493426');
  for(let i=0;i<5;i++)m.box([-.29+i*.145,1.10,front+.125],[.137,1.58,.042],'wood',i%2?'#91694a':'#79583c');
  for(const y of [.48,1.66])m.box([0,y,front+.161],[.72,.10,.052],'wood',timber);
  for(const s of [-1,1])m.box([s*.43,1.14,front+.12],[.105,1.90,.15],'wood',timber);
  m.box([0,2.05,front+.12],[.96,.13,.17],'wood',timber);
  m.box([.25,1.05,front+.179],[.082,.17,.032],'iron','#77705c');
  m.tube([.25,1.06,front+.19],[.25,1.06,front+.235],.044,.052,'copper','#e5b56f',8);
  m.block([0,.075,.88],[1.04,.15,.32],'#a5a194');m.block([0,.185,.81],[.96,.12,.34],'#b5b0a1');
  const angle=Math.atan(cfg.pitch),slopeLen=roofRun/Math.cos(angle);
  for(const s of [-1,1]){
    m.box([s*roofRun/2,ridge-roofRun/2*cfg.pitch,zmid],[slopeLen,.12,3.04],'wood',timber,-s*angle);
    // Start shingles at the eaves and step toward the ridge, overlapping courses.
    const rows=detail?8:5,cols=detail?12:8;
    for(let row=0;row<rows;row++)for(let col=-1;col<cols;col++){
      const step=roofRun/rows,run=(row+.5)*step,z0=-2.055+(col+(row%2?.5:0))*3.01/cols;
      const left=Math.max(-2.055,z0),right=Math.min(.955,z0+3.01/cols-.012);
      if(right-left<.04)continue;
      const offset=.112+random()*.009;
      const tint=shadeHex(cfg.roof,.84+random()*.30);
      m.box([s*(run+Math.sin(angle)*offset),ridge-run*cfg.pitch+Math.cos(angle)*offset,(left+right)/2],[step/Math.cos(angle)*1.13,.065,right-left],'roof',tint,-s*angle);
    }
    for(const z of [back-.18,front+.19])m.beam([s*1.60,ridge-1.60*cfg.pitch,z],[0,ridge,z],.14,.12,timber);
  }
  m.box([0,ridge+.13,zmid],[.22,.13,3.08],'roof',cfg.roof);
  // Masonry chimney with individual courses above the roof.
  const chimY=ridge-.86*cfg.pitch;
  m.box([.86,(2.1+chimY)/2,-1.12],[.35,chimY-2.1,.34],'stone','#9e9286');
  for(let row=0;row<5;row++){
    const y=chimY+row*.15; m.block([.86,y,-1.12],[.36,.145,.35],row%2?'#b7a08c':'#98897b','stone',.015);
  }
  m.block([.86,chimY+.76,-1.12],[.47,.13,.46],'#858079');
  if(id==='lost-light-1'||id==='curveshot'){
    m.box([1.03,1.96,front+.15],[.09,.08,.32],'iron','#5d4a39');
    m.box([1.03,1.76,front+.25],[.19,.28,.18],'glass','#e4c484');
    for(const y of [1.59,1.93])m.box([1.03,y,front+.25],[.26,.055,.25],'iron','#66523b');
    for(const x of [.93,1.13])m.box([x,1.76,front+.35],[.028,.30,.028],'iron','#66523b');
  }
  if(id==='mythora-legends'||id==='jam'){
    // Compact roof dormer: preserve the recognizable silhouette of these project houses.
    const x=-.73,z=-.92,y=ridge-.73*cfg.pitch;
    m.box([x,y+.16,z],[.66,.58,.70],'plaster','#bba68a');
    m.prism([[x-.33,y+.45,z-.35],[x+.33,y+.45,z-.35],[x,y+.70,z-.35]],[0,0,.70],'wood',timber);
    const a=Math.atan(.25/.33);
    for(const side of [-1,1])m.box([x+side*.185,y+.56,z],[.50,.09,.83],'roof',cfg.roof,-side*a);
    m.box([x,y+.24,z+.367],[.43,.38,.06],'wood',timber);
    m.box([x,y+.24,z+.405],[.32,.27,.035],'glass','#c7b38b');
    m.box([x,y+.24,z+.432],[.035,.27,.045],'wood',timber);
  }
  if(id==='lost-light-1'){
    const y=chimY+.89;
    m.box([.86,y+.16,-1.12],[.25,.28,.25],'glass','#e5c185');
    for(const x of [.72,1])for(const z of [-1.26,-.98])m.box([x,y+.16,z],[.035,.30,.035],'iron','#5c5147');
    m.block([.86,y+.34,-1.12],[.39,.10,.39],'#858079');
  }
  if(id==='curveshot')m.tube([0,2.78,.72],[0,2.78,1.04],.14,.095,'wood',timber,8);
  return m.finish();
}
function shadeHex(h,f){return '#'+[1,3,5].map(i=>Math.min(255,Math.round(parseInt(h.slice(i,i+2),16)*f)).toString(16).padStart(2,'0')).join('');}
export function gateModel(id,quality='balanced'){
  const m=new Model(),random=randomSeed(id==='skills'?771:945),z=-.66,depth=.68;
  const palette=['#b3b3a3','#a4a897','#c0bcab','#929b92'];
  for(const s of [-1,1]){
    m.block([s*.87,-.02,z],[.52,.52,.96],'#8d9282');
    for(let i=0;i<5;i++){
      const tint=palette[Math.floor(random()*palette.length)];
      m.block([s*.85+(random()-.5)*.035,.28+i*.285,z+(random()-.5)*.035],[.49,.27,depth],tint,'stone',.045);
      if(i%2===0){
        const px=s*.85-.10+random()*.10,py=.28+i*.285;
        // Irregular thin surface flecks instead of rectangular green plaques.
        const p=Array.from({length:7},(_,k)=>{const a=k*TAU/7,rr=.72+.26*random();return [px+.15*rr*Math.cos(a),py+.086*rr*Math.sin(a),z+depth/2+.027];});
        // Each triangle shares a central point; choose outward facing normal.
        for(let k=0;k<p.length;k++)m.face([[px,py,z+depth/2+.027],p[k],p[(k+1)%p.length]],[px,py,z],'moss','#778c64');
      }
    }
    m.block([s*.85,1.60,z],[.56,.15,.81],'#bcbca7');
  }
  // Radial wedge voussoirs leave a readable open arch silhouette. Collision stays as before.
  const inner=.61,outer=1.10,cy=1.66,n=quality==='low'?9:13;
  for(let i=0;i<n;i++){
    const a=i*Math.PI/n+.013,b=(i+1)*Math.PI/n-.013,point=(r,t)=>[Math.cos(t)*r,cy+Math.sin(t)*r,z-depth/2];
    m.prism([point(inner,a),point(outer,a),point(outer,b),point(inner,b)],[0,0,depth],palette[i%palette.length]==='#929b92'?'moss':'stone',palette[i%palette.length]);
  }
  // Central capstone and a small inlaid compass/skill emblem on each face.
  m.block([0,2.59,z],[.31,.34,.81],'#c3bb9f');
  for(const sign of [-1,1]){
    m.box([0,2.59,z+sign*.418],[.16,.16,.024],'copper','#c7ad74',Math.PI/4);
    for(const s of [-1,1])m.box([s*.85,1.05,z+sign*.354],[.12,.12,.025],'copper','#b4ad83',Math.PI/4);
  }
  return m.finish();
}
export function observatoryModel(quality='balanced'){
  const m=new Model(),n=quality==='low'?16:28,z=-.55,baseY=.42,roofY=2.56,r=1.47;
  m.tube([0,-.10,z],[0,.18,z],1.60,1.60,'stone','#a7a89a',n);
  m.tube([0,.18,z],[0,baseY,z],1.52,1.43,'stone','#939c91',n);
  m.tube([0,baseY,z],[0,roofY,z],1.32,1.31,'copper','#547976',n);
  for(const h of [.44,.71,2.27,2.51])m.tube([0,h,z],[0,h+.09,z],1.43,1.43,'copper','#c1a274',n);
  // Individual window panels with solid dark backing, riveted frames and mullions.
  for(let i=0;i<12;i++){
    const a=i*TAU/12,x=Math.sin(a),w=Math.cos(a),local=(u,y,rad)=>[x*rad+u*w,y,z+w*rad-u*x];
    if(i!==0){m.box(local(0,1.50,1.337),[.49,1.26,.065],'iron','#455c59',0,a);m.box(local(0,1.50,1.38),[.41,1.15,.035],'glass','#88b4ab',0,a);m.box(local(0,1.50,1.41),[.045,1.16,.05],'copper','#b59d76',0,a);m.box(local(0,1.52,1.41),[.44,.05,.05],'copper','#b59d76',0,a);}
    m.tube(local(.33,.45,1.36),local(.33,roofY,1.36),.045,.037,'copper','#bc9d6b',8);
    if(quality!=='low')for(const y of [.55,2.36])m.box(local(.33,y,1.405),[.065,.07,.045],'iron','#b6a37f',0,a);
  }
  m.box([0,1.20,.835],[.66,1.46,.12],'wood','#53615b');
  for(const x of [-.35,.35])m.box([x,1.2,.915],[.08,1.55,.13],'copper','#b69d72');
  m.box([0,1.98,.915],[.78,.09,.14],'copper','#b69d72');m.box([.22,1.10,.925],[.07,.11,.06],'copper','#e3bf7d');
  m.block([0,.15,.91],[.95,.24,.27],'#b1b2a0');
  // Hemispherical copper roof with continuous facets, contrasting raised ribs.
  const rings=quality==='low'?6:12,segments=quality==='low'?24:48,point=(a,b,rad=1)=>[r*rad*Math.cos(b)*Math.sin(a),roofY+1.34*rad*Math.sin(b),z+r*rad*Math.cos(b)*Math.cos(a)];
  const center=[0,roofY,z],colors=['#719d91','#648f86','#7da59a','#608981'];
  for(let j=0;j<rings;j++)for(let i=0;i<segments;i++){
    const a=i*TAU/segments,aa=(i+1)*TAU/segments,b=j*Math.PI/2/rings,bb=(j+1)*Math.PI/2/rings;
    const pts=[point(a,b),point(aa,b),point(aa,bb),point(a,bb)];
    m.face(j===rings-1?pts.slice(0,3):pts,center,'copper',colors[Math.floor(i/(segments/8))%colors.length]);
  }
  for(let i=0;i<8;i++)for(let j=0;j<rings;j++)m.tube(point(i*TAU/8,j*Math.PI/2/rings,1.015),point(i*TAU/8,(j+1)*Math.PI/2/rings,1.015),.019,.019,'copper','#d0ad77',6);
  m.tube([0,3.83,z],[0,4.02,z],.15,.12,'copper','#bba07a',12);
  // A stepped instrument tube with brass collars and a separate lens cap.
  const a=[-.35,3.40,z-.13],b=[.91,4.51,z+.35],axis=unit(sub(b,a));
  m.tube(a,b,.18,.21,'iron','#53696b',n);
  for(const t of [.13,.79,.96]){const p=add(a,mul(sub(b,a),t));m.tube(p,add(p,mul(axis,.095)),.235,.235,'copper','#c5a16b',n);}
  m.tube(b,add(b,mul(axis,.10)),.255,.255,'copper','#c5a16b',n);
  const lens=add(b,mul(axis,.106));m.tube(lens,add(lens,mul(axis,.012)),.204,.204,'glass','#83c5bf',n);
  return m.finish();
}
export function architectureModel(spot,quality='balanced'){
  if(spot.kind==='cabin')return cabinModel(spot.id,spot.color,quality);
  if(spot.kind==='lab')return observatoryModel(quality);
  if(spot.kind==='stone')return gateModel(spot.id,quality);
  throw new Error('Unknown architectural landmark');
}
