import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture } from "three";
import { ground } from "./world.js";

function Shape({ type = "sphere", args = [1, 10, 8], position, rotation, scale, color }) {
  return (
    <mesh position={position} rotation={rotation} scale={scale}>
      {type === "cone" ? <coneGeometry args={args} /> : <sphereGeometry args={args} />}
      <meshStandardMaterial color={color} roughness={0.87} flatShading />
    </mesh>
  );
}

const orange = "#e08332";
const dark = "#452b30";
const white = "#fff0c9";
const legs = [[-0.26, 0.46], [0.26, 0.46], [-0.26, -0.43], [0.26, -0.43]];

export function Fox({ game }) {
  const root = useRef();
  const body = useRef();
  const shadow = useRef();
  const shade = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 48;
    const ctx = canvas.getContext("2d");
    const gradient = ctx.createRadialGradient(24, 24, 1, 24, 24, 23);
    gradient.addColorStop(0, "rgba(28,36,17,.53)");
    gradient.addColorStop(1, "rgba(28,36,17,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 48, 48);
    return new CanvasTexture(canvas);
  }, []);
  useEffect(() => () => shade.dispose(), [shade]);
  const tail = useRef();
  const feet = useRef([]);
  useFrame(() => {
    const p = game.player;
    const amount = Math.min(p.speed / 3, 1);
    const floor = ground(p.x, p.z);
    shadow.current.position.set(p.x, floor + .061, p.z);
    shadow.current.material.opacity = Math.max(.24, 1 - (p.y - floor) * .56);
    root.current.position.set(p.x, p.y, p.z);
    root.current.rotation.y = p.angle;
    body.current.position.y = p.onGround ? Math.cos(p.gait * 2) * 0.035 * amount : 0.05;
    body.current.rotation.x = p.onGround ? 0 : -0.13;
    tail.current.rotation.y = Math.sin(p.time * 3.2) * (0.26 + amount * 0.12);
    tail.current.rotation.x = -0.1 + Math.cos(p.time * 2.4) * 0.12;
    feet.current.forEach((leg, index) => {
      leg.rotation.x = p.onGround ? Math.sin(p.gait + (index === 0 || index === 3 ? 0 : Math.PI)) * 0.66 * amount : (index < 2 ? -0.52 : 0.52);
    });
  });
  return <>
    <mesh ref={shadow} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[1.35, 2.5]} /><meshBasicMaterial map={shade} transparent depthWrite={false} />
    </mesh>
    <group ref={root} rotation={[0, Math.PI, 0]}>
    <group ref={body}>
      <Shape position={[0, .63, 0]} scale={[.36, .32, .69]} color={orange} />
      <Shape position={[0, .64, .48]} scale={[.29, .34, .34]} color={white} />
      <Shape position={[0, .92, .57]} scale={[.37, .34, .39]} color={orange} />
      <Shape position={[0, .85, .85]} scale={[.26, .17, .34]} color={white} />
      <Shape position={[0, .88, 1.09]} scale={[.115, .077, .085]} color={dark} />
      {[-1, 1].map((side) => <group key={side}>
        <Shape type="cone" args={[.17, .43, 4]} position={[side * .24, 1.28, .53]} rotation={[0, .78, -side * .24]} color={orange} />
        <Shape type="cone" args={[.095, .27, 3]} position={[side * .25, 1.28, .61]} rotation={[0, 0, -side * .24]} color="#7b4145" />
        <Shape position={[side * .24, 1.01, .82]} scale={[.059, .059, .039]} color={dark} />
        <Shape position={[side * .245, 1.032, .85]} scale={[.015, .015, .01]} color={white} />
        <Shape position={[side * .27, .83, .74]} scale={[.14, .11, .15]} color={white} />
      </group>)}
      {legs.map(([x, z], index) => <group key={index} ref={(node) => { feet.current[index] = node; }} position={[x, .55, z]}>
        <Shape position={[0, -.16, 0]} scale={[.102, .24, .12]} color={orange} />
        <Shape position={[0, -.4, .055]} scale={[.105, .15, .15]} color={dark} />
      </group>)}
      <group ref={tail} position={[0, .65, -.51]}>
        <Shape position={[0, .13, -.51]} rotation={[.28, 0, 0]} scale={[.22, .24, .58]} color={orange} />
        <Shape position={[0, .235, -.91]} rotation={[.24, 0, 0]} scale={[.16, .18, .28]} color={white} />
      </group>
    </group>
  </group></>;
}

export function Rabbit({ rabbit }) {
  const mesh = useRef();
  useFrame(() => {
    mesh.current.visible = rabbit.sleep <= 0;
    mesh.current.position.set(rabbit.x, rabbit.y, rabbit.z);
    mesh.current.rotation.y = rabbit.angle;
  });
  return <group ref={mesh}>
    <Shape position={[0, .24, 0]} scale={[.2, .24, .31]} color={rabbit.color} />
    <Shape position={[0, .35, .25]} scale={[.17, .18, .18]} color={rabbit.color} />
    <Shape position={[0, .24, -.28]} scale={[.11, .105, .11]} color="#fff1d4" />
    {[-1, 1].map((side) => <group key={side} position={[side * .09, .53, .24]} rotation={[.25, 0, side * -.18]}>
      <Shape position={[0, .08, 0]} scale={[.065, .18, .065]} color={rabbit.color} />
      <Shape position={[0, .08, .045]} scale={[.033, .12, .023]} color="#bc7981" />
      <Shape position={[side * .025, -.17, .13]} scale={[.03, .035, .025]} color="#3b2b2a" />
    </group>)}
  </group>;
}
