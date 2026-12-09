import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, ConeGeometry, SphereGeometry, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { ground } from "./world.js";
import { contactTexture } from "./contactTexture.js";
import { bodyShadowOpacity } from "./detailLayout.js";

const dusk = "#382d31";

function part(color, position, scale, tilt = 0, ear = false) {
  return { color, position, scale, tilt, ear };
}

function bake(parts) {
  const shapes = parts.map(({ color, position, scale, tilt, ear }) => {
    const shape = ear ? new ConeGeometry(1, 2, 5) : new SphereGeometry(1, 18, 12);
    shape.scale(...scale);
    shape.rotateZ(tilt);
    shape.translate(...position);
    const tint = new Color(color), pigment = new Color();
    const attribute = shape.attributes.position.clone();
    for (let i = 0; i < attribute.count; i++) {
      const x=attribute.getX(i)-position[0],y=attribute.getY(i)-position[1],z=attribute.getZ(i)-position[2];
      const mottling=.025*Math.sin(x*77+y*43)*Math.cos(z*63-y*57);
      pigment.copy(tint).multiplyScalar(1+mottling+.09*Math.max(-1,Math.min(1,y/Math.max(.01,scale[1]))));
      attribute.setXYZ(i,pigment.r,pigment.g,pigment.b);
    }
    shape.setAttribute("color", attribute);
    return shape;
  });
  const geometry = mergeGeometries(shapes);
  shapes.forEach((shape) => shape.dispose());
  return geometry;
}

export function Rabbit({ rabbit }) {
  const mesh = useRef();
  const ears = useRef(), paws = useRef(), shadow=useRef();
  const shade=useMemo(contactTexture,[]);
  useEffect(()=>()=>shade.dispose(),[shade]);
  const rig = useMemo(() => {
    const body = [
      part(rabbit.color,[0,.24,-.08],[.21,.24,.32]),
      part(rabbit.color,[0,.38,.19],[.16,.175,.16]),
      part("#fff0da",[0,.25,-.363],[.095,.09,.085]),
      part("#dfc9b1",[0,.331,.319],[.117,.074,.077]),
      part("#98716c",[0,.351,.391],[.033,.024,.020]),
      part("#e5d9c7",[0,.20,.135],[.151,.147,.19])
    ];
    const pinnae = [], feet = [];
    for (const side of [-1,1]) {
      body.push(part(rabbit.color,[side*.146,.20,-.14],[.117,.167,.164]),
        part("#e7d1bc",[side*.049,.328,.354],[.057,.047,.046]),
        part(dusk,[side*.123,.416,.279],[.038,.041,.029]),
        part("#fff4dc",[side*.139,.431,.294],[.009,.009,.007]));
      pinnae.push(part(rabbit.color,[side*.078,.117,-.016],[.063,.172,.048],-side*.22),
        part("#d59e9e",[side*.081,.13,.011],[.038,.121,.032],-side*.22));
      feet.push(part(rabbit.color,[side*.15,0,-.10],[.084,.053,.16]),
        part("#ddc7af",[side*.108,.007,.17],[.049,.056,.10]));
    }
    return [body,pinnae,feet].map(bake);
  }, [rabbit.color]);
  useEffect(() => () => rig.forEach(g => g.dispose()), [rig]);
  useFrame(() => {
    const node = mesh.current;
    node.visible = rabbit.sleep <= 0;
    shadow.current.visible=node.visible;
    if (!node.visible) return;
    const drive = Math.min(1,rabbit.speed/3), wave = Math.sin(rabbit.phase);
    node.position.set(rabbit.x,rabbit.y,rabbit.z);
    const floor=ground(rabbit.x,rabbit.z);
    shadow.current.position.set(rabbit.x,floor+.045,rabbit.z);
    shadow.current.rotation.set(-Math.PI/2,0,rabbit.angle);
    shadow.current.material.opacity=.72*bodyShadowOpacity((rabbit.y-floor)*2.5);
    node.rotation.set(drive*Math.cos(rabbit.phase)*.16,rabbit.angle,0,"YXZ");
    const sniff = (1-drive)*Math.sin(rabbit.phase*1.8) * .022;
    node.scale.set(1-sniff*.3,1+drive*wave*.07+sniff,1+drive*wave*.10);
    ears.current.rotation.set(-.12-drive*.66+.08*Math.sin(rabbit.phase*.55),.15*Math.sin(rabbit.phase*.43),.065*Math.sin(rabbit.phase*.68));
    paws.current.position.z = drive * (.038 + Math.cos(rabbit.phase) * .075);
    paws.current.rotation.x = drive*wave*.65;
  });
  return <>
    <mesh ref={shadow} rotation={[-Math.PI/2,0,0]} visible={false}>
      <planeGeometry args={[.65,.95]} /><meshBasicMaterial map={shade} transparent depthWrite={false} />
    </mesh>
    <group ref={mesh}>
    <mesh geometry={rig[0]}><meshStandardMaterial vertexColors roughness={.88} /></mesh>
    <mesh ref={ears} position={[0,.48,.17]} geometry={rig[1]}><meshStandardMaterial vertexColors roughness={.88} /></mesh>
    <mesh ref={paws} position={[0,.06,0]} geometry={rig[2]}><meshStandardMaterial vertexColors roughness={.88} /></mesh>
  </group>
  </>;
}

export function CatchBurst({ game }) {
  const group = useRef();
  const points = useMemo(() => Array.from({ length: 6 }, (_, i) => new Vector3(Math.cos(i * Math.PI / 3), 0, Math.sin(i * Math.PI / 3))), []);
  useFrame(() => {
    const event = game.feedback;
    const node = group.current;
    const elapsed = event ? game.player.time - event.time : 2;
    node.visible = Boolean(event && elapsed >= 0 && elapsed < .55);
    if (!node.visible) return;
    node.position.set(event.x, ground(event.x, event.z) + .4, event.z);
    node.children.forEach((spark, i) => {
      const direction = points[i];
      spark.position.set(direction.x * (elapsed * 1.8), elapsed * (1.25 + i % 3 * .35), direction.z * (elapsed * 1.8));
      spark.scale.setScalar(1 - elapsed / .55);
    });
  });
  return <group ref={group} visible={false}>
    {points.map((_, i) => <mesh key={i}><octahedronGeometry args={[.085, 0]} /><meshBasicMaterial color={i % 2 ? "#fff3ba" : "#efbf68"} /></mesh>)}
  </group>;
}
