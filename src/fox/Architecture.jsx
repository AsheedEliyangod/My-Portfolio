import { useEffect, useMemo } from 'react';
import { useLoader } from '@react-three/fiber';
import { BufferGeometry, BufferAttribute, Float32BufferAttribute, TextureLoader, SRGBColorSpace, NoColorSpace } from 'three';
import { architectureModel } from './architectureModels.js';
import { indexStaticMesh } from './meshIndex.js';

function geometry(data,optimized){
  if(!data.position.length)return null;
  const g=new BufferGeometry();
  const indexed=optimized?indexStaticMesh(data):null;
  for(const [key,values] of Object.entries(indexed?.attributes??data))g.setAttribute(key,new Float32BufferAttribute(values,key==='uv'?2:3));
  if(indexed)g.setIndex(new BufferAttribute(indexed.indices,1));
  g.computeBoundingSphere();
  return g;
}
// Shared atlas and bounded opaque batches: no transparent-window sorting or extra light passes.
export default function Architecture({spot,quality,children,optimized=true}){
  const [atlas,bump]=useLoader(TextureLoader,['/woodland/architecture/landmarks.jpg','/woodland/architecture/landmarks-bump.jpg']);
  useEffect(()=>{
    atlas.colorSpace=SRGBColorSpace;bump.colorSpace=NoColorSpace;
    atlas.anisotropy=bump.anisotropy=quality==='high'?8:quality==='balanced'?4:1;
    atlas.needsUpdate=bump.needsUpdate=true;
  },[atlas,bump,quality]);
  const parts=useMemo(()=>{
    const data=architectureModel(spot,quality);
    return {solid:geometry(data.solid,optimized),glass:geometry(data.glass,optimized)};
  },[spot.id,spot.kind,spot.color,quality,optimized]);
  useEffect(()=>()=>Object.values(parts).forEach(g=>g?.dispose()),[parts]);
  return <group scale={spot.kind==='cabin'?[1,1.13,1]:[1,1,1]}>
    <mesh castShadow receiveShadow geometry={parts.solid}>
      <meshStandardMaterial map={atlas} vertexColors roughness={.85} bumpMap={quality==='low'?null:bump} bumpScale={.015} />
    </mesh>
    {parts.glass&&<mesh receiveShadow geometry={parts.glass}>
      <meshStandardMaterial map={atlas} vertexColors roughness={.32} metalness={.08} emissive={spot.kind==='lab'?'#334d45':'#b38b51'} emissiveIntensity={.13} />
    </mesh>}
    {children}
  </group>;
}
