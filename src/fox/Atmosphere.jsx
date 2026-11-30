import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferGeometry, Float32BufferAttribute, Object3D, DoubleSide } from "three";
import { ground, randomSeed } from "./world.js";

export function Windmill({ geometry, moving }) {
  const rotor = useRef();
  useFrame((_,dt) => { if (moving) rotor.current.rotation.z -= Math.min(dt,.1)*.48; });
  return <mesh ref={rotor} name="Mill sails" position={[0,2.78,1.04]} geometry={geometry}>
    <meshLambertMaterial vertexColors />
  </mesh>;
}

function butterflyWing() {
  const geo=new BufferGeometry();
  geo.setAttribute("position",new Float32BufferAttribute([
    0,0,0, .08,.015,.085,.13,.012,.025, 0,0,0,.13,.012,.025,.062,0,-.053,
    0,0,0,.062,0,-.053,.035,0,-.08
  ],3));
  geo.computeVertexNormals(); return geo;
}

const pockets = [[-5,12],[-16,-6],[13,9],[5,-12],[21,9]].map(([x,z])=>[x,z,ground(x,z)]);
export function WoodlandLife({game,quality}) {
  const leaves=useRef(), butterflies=useRef(), dust=useRef();
  const count=quality==="high" ? 22 : 12;
  const wing=useMemo(butterflyWing,[]);
  useEffect(()=>()=>wing.dispose(),[wing]);
  const state=useMemo(()=>{
    const random=randomSeed(714);
    const seeds=Array.from({length:count},(_,i)=>({phase:random()*7,rate:.19+random()*.24,home:pockets[i%pockets.length]}));
    return {object:new Object3D(),seeds,puffs:Array.from({length:12},()=>({age:1,x:0,y:0,z:0})),next:0,air:false,distance:0,time:0};
  },[count]);
  useFrame(()=>{
    const p=game.player,t=p.time,dt=Math.min(.1,Math.max(0,t-state.time));
    if(t<state.time){state.puffs.forEach(v=>v.age=1);state.distance=0;state.air=false;}
    state.time=t;
    const o=state.object;
    for(let i=0;i<count;i++){
      const {phase,rate,home}=state.seeds[i], cycle=(t*rate*.4+phase)%1;
      const x=home[0]+Math.sin(phase+t*.5)*.8+cycle*1.7,z=home[1]+Math.cos(phase*2+t*.32)*.7;
      o.position.set(x,home[2]+2.8*(1-cycle)+.18,z);
      o.rotation.set(t*.95+phase,phase+t*.73,t*.6+phase);
      const size=.095*Math.min(1,cycle*12,(1-cycle)*9);
      o.scale.set(size*.48,size,size*.2);o.updateMatrix();leaves.current.setMatrixAt(i,o.matrix);
    }
    leaves.current.instanceMatrix.needsUpdate=true;
    for(let i=0;i<3;i++){
      const home=pockets[i+1],phase=t*.74+i*2.6;
      o.position.set(home[0]+Math.sin(phase)*1.3,home[2]+.73+.29*Math.sin(phase*1.8),home[1]+Math.cos(phase*.81)*1.2);
      const visible=Math.min(1,Math.max(0,Math.sin(t*.15+i*2.2)*7));
      for(const side of [-1,1]){
        o.scale.set(side*visible,visible,visible);
        o.rotation.set(.15*Math.sin(phase),phase,side*(.48+.45*Math.sin(t*21+i)),"YXZ");
        o.updateMatrix();butterflies.current.setMatrixAt(i*2+(side+1)/2,o.matrix);
      }
    }
    butterflies.current.instanceMatrix.needsUpdate=true;
    const landed=state.air && p.onGround;
    state.air=!p.onGround;
    state.distance+=p.onGround && p.speed>5.2 ? p.speed*dt : 0;
    const emit=landed ? 4 : state.distance>.72 ? 1 : 0;
    if(emit)state.distance=0;
    for(let i=0;i<emit;i++){
      const k=state.next++%state.puffs.length,v=state.puffs[k];
      const offset=(k%2 ? .13 : -.13)+Math.sin(k*1.7)*.06;
      v.x=p.x-.35*Math.sin(p.angle)+offset*Math.cos(p.angle);
      v.z=p.z-.35*Math.cos(p.angle)-offset*Math.sin(p.angle);
      v.y=ground(v.x,v.z)+.055;v.age=0;
    }
    state.puffs.forEach((v,i)=>{
      v.age=Math.min(1,v.age+dt*2.4);
      o.position.set(v.x+v.age*.09,v.y+v.age*.23,v.z);
      o.rotation.set(.1,i*1.23,.2);o.scale.setScalar(.09*(1-v.age));
      o.updateMatrix();dust.current.setMatrixAt(i,o.matrix);
    });
    dust.current.instanceMatrix.needsUpdate=true;
  });
  return <>
    <instancedMesh name="Drifting leaves" ref={leaves} frustumCulled={false} args={[undefined,undefined,count]}>
      <octahedronGeometry args={[1,0]} /><meshLambertMaterial color="#b7a666" />
    </instancedMesh>
    <instancedMesh name="Meadow butterflies" ref={butterflies} frustumCulled={false} args={[wing,undefined,6]}>
      <meshBasicMaterial color="#f1bb73" side={DoubleSide} />
    </instancedMesh>
    <instancedMesh name="Paw dust" ref={dust} frustumCulled={false} args={[undefined,undefined,12]}>
      <icosahedronGeometry args={[1,0]} /><meshLambertMaterial color="#d7be94" transparent opacity={.55} depthWrite={false} />
    </instancedMesh>
  </>;
}

export function LanternPool() {
  return <group>
    <mesh position={[1.04,1.86,1.35]}><boxGeometry args={[.225,.325,.235]} /><meshBasicMaterial color="#ffe4a5" toneMapped={false} /></mesh>
    <mesh position={[1.04,.17,1.36]} rotation={[-Math.PI/2,0,0]}>
    <planeGeometry args={[1.95,1.65]}/>
    <shaderMaterial transparent depthWrite={false} polygonOffset polygonOffsetFactor={-2}
      vertexShader={`varying vec2 coords; void main(){coords=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
      fragmentShader={`varying vec2 coords; void main(){float light=max(0.,1.-2.*length(coords-.5));gl_FragColor=vec4(1.,.65,.24,.26*light*light);
      #include <colorspace_fragment>
      }`} />
  </mesh></group>;
}
