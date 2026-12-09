import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import { BufferGeometry, BufferAttribute, DataTexture, TextureLoader, EquirectangularReflectionMapping, LinearFilter, RepeatWrapping, SRGBColorSpace, RGBAFormat, UnsignedByteType } from 'three';
import { atmosphereBudget, pollenSeeds, pollenPosition } from './atmosphere.js';

// The same LDR sky is visible and supplies environment lighting on the pond.
// No external asset, post-processing composer, extra scene render or new dependency.
export function useCinematicSky(quality,mood) {
  const {width}=atmosphereBudget(quality,mood);
  // Reuse the loader cache when changing presets. Do not dispose shared textures.
  const file=`/woodland/atmosphere/${mood==='original'?'golden':mood}-${width}.png`;
  const texture=useLoader(TextureLoader,file);
  useMemo(()=>{
    texture.name=`Woodland sky: ${file}`;
    texture.mapping=EquirectangularReflectionMapping;
    texture.colorSpace=SRGBColorSpace;texture.wrapS=RepeatWrapping;
    texture.minFilter=LinearFilter;texture.magFilter=LinearFilter;
    texture.generateMipmaps=false;texture.needsUpdate=true;
  },[texture,file]);
  return mood==='original'?null:texture;
}
function pollenSprite(){
  const n=32,pixels=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const r=Math.hypot((x+.5)/n*2-1,(y+.5)/n*2-1),i=(y*n+x)*4;
    pixels[i]=pixels[i+1]=pixels[i+2]=255;
    pixels[i+3]=Math.round(255*Math.pow(Math.max(0,1-r*r),2));
  }
  const t=new DataTexture(pixels,n,n,RGBAFormat,UnsignedByteType);
  t.minFilter=t.magFilter=LinearFilter;t.needsUpdate=true;return t;
}
export function Pollen({quality,mood,motion,paused}) {
  const {particles:count}=atmosphereBudget(quality,mood,motion);
  return count>0?<PollenField count={count} paused={paused}/>:null;
}
function PollenField({count,paused}){
  const elapsed=useRef(0);
  const seeds=useMemo(()=>pollenSeeds(count),[count]);
  const geo=useMemo(()=>{
    const g=new BufferGeometry(), data=new Float32Array(count*3);
    seeds.forEach((seed,i)=>data.set(pollenPosition(seed,0),i*3));
    g.setAttribute('position',new BufferAttribute(data,3));return g;
  },[count,seeds]);
  const map=useMemo(pollenSprite,[]);
  useEffect(()=>()=>geo.dispose(),[geo]);useEffect(()=>()=>map.dispose(),[map]);
  useFrame((_,dt)=>{
    if(paused)return;
    elapsed.current+=Math.min(.1,Math.max(0,dt));
    const position=geo.attributes.position;
    for(let i=0;i<count;i++)position.array.set(pollenPosition(seeds[i],elapsed.current),i*3);
    position.needsUpdate=true;
  });
  return <points name="Sunlit woodland pollen" geometry={geo} frustumCulled={false} raycast={()=>null}>
    <pointsMaterial map={map} size={.065} color="#ffe6b0" transparent opacity={.42} depthWrite={false} sizeAttenuation />
  </points>;
}
