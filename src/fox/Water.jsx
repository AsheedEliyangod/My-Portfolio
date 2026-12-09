import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferGeometry, Float32BufferAttribute, Color, CanvasTexture, RepeatWrapping, NoColorSpace } from "three";
import { pondMesh } from "./visualLayout.js";
import { waterNormal, waterOffset } from "./atmosphere.js";

// A shallow ground-following wetland with a feathered edge. It remains walkable.
function surfaceGeometry() {
  const {positions:points,radii,indices}=pondMesh(), colors=[], uv=[];
  const deep=new Color("#548e88"), edge=new Color("#8c9870"), pigment=new Color();
  for(let i=0;i<radii.length;i++) {
    const r=radii[i]; uv.push(points[i*3]*.35,points[i*3+2]*.35);
    pigment.copy(deep).lerp(edge,Math.max(0,(r-.60)/.40));
    colors.push(pigment.r,pigment.g,pigment.b,Math.min(1,(1-r)*9));
  }
  const geo=new BufferGeometry();
  geo.setAttribute("position",new Float32BufferAttribute(points,3));
  geo.setAttribute("uv",new Float32BufferAttribute(uv,2));
  geo.setAttribute("color",new Float32BufferAttribute(colors,4));
  geo.setIndex(indices);geo.computeVertexNormals(); return geo;
}
function rippleMap(classic) {
  const canvas=document.createElement("canvas"); canvas.width=canvas.height=128;
  const ctx=canvas.getContext("2d"), data=ctx.createImageData(128,128);
  for(let y=0;y<128;y++)for(let x=0;x<128;x++) {
    const u=x/128*Math.PI*2,v=y/128*Math.PI*2;
    const dx=.17*Math.cos(u*3+v*2)+.075*Math.cos(u*5-v*3);
    const dy=.11*Math.cos(u*3+v*2)-.10*Math.cos(u*5-v*3);
    const i=(y*128+x)*4;
    const normal=classic?[dx,dy,250/127.5-1]:waterNormal(x/128,y/128);
    for(let k=0;k<3;k++)data.data[i+k]=Math.round((normal[k]*.5+.5)*255);data.data[i+3]=255;
  }
  ctx.putImageData(data,0,0);
  const t=new CanvasTexture(canvas);t.colorSpace=NoColorSpace;t.wrapS=t.wrapT=RepeatWrapping;return t;
}
export function PondSurface({quality,sky=null,reflection=0,motion=true,paused=false,classic=false}) {
  const geo=useMemo(surfaceGeometry,[]), map=useMemo(()=>rippleMap(classic),[classic]), elapsed=useRef(0);
  useEffect(()=>()=>geo.dispose(),[geo]);useEffect(()=>()=>map.dispose(),[map]);
  useFrame((_,dt)=>{if(quality!=="low"&&motion&&!paused) {elapsed.current+=Math.min(Math.max(0,dt),.1);map.offset.set(...waterOffset(elapsed.current));}});
  return <mesh name="Shallow woodland pond" geometry={geo} receiveShadow renderOrder={2}>
    <meshStandardMaterial vertexColors color="#e1f0df" transparent depthWrite={false} opacity={.94} roughness={classic?.28:.22} metalness={classic?.10:.04} envMap={sky} envMapIntensity={reflection} normalMap={quality!=="low"?map:null} normalScale={classic?[.55,.55]:[.72,.72]} side={0} />
  </mesh>;
}
