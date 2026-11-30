import { useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { AnimationMixer, CanvasTexture, Vector3, Group, Mesh, SphereGeometry, MeshStandardMaterial, BufferGeometry, Float32BufferAttribute, DoubleSide } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { angleDelta } from "./game.js";
import { ground } from "./world.js";

function footprint() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d");
  const ink = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  ink.addColorStop(0, "rgba(26,31,28,.65)");
  ink.addColorStop(.54, "rgba(26,31,28,.28)");
  ink.addColorStop(1, "rgba(26,31,28,0)");
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}

// Facial markings are authored in the model's bind-space coordinates, then
// reparented with their world transform intact so they follow the head clip.
function makeFace() {
  const face = new Group();
  const bead = new SphereGeometry(1, 12, 8);
  const inks = new Map();
  function ink(color) {
    if (!inks.has(color)) inks.set(color, new MeshStandardMaterial({ color, roughness: .73, side: DoubleSide }));
    return inks.get(color);
  }
  function mark(position, scale, color, yaw = 0, tilt = 0) {
    const mesh = new Mesh(bead, ink(color));
    mesh.position.set(...position); mesh.scale.set(...scale); mesh.rotation.set(0,yaw,tilt,"YXZ");
    face.add(mesh);
  }
  for (const side of [-1,1]) {
    const yaw = side * 1.08;
    mark([side*8.62,62.85,52.3],[2.72,1.86,1.20],"#452e29",yaw,side*.12);
    mark([side*9.52,62.69,52.88],[1.78,1.47,.62],"#c88737",yaw);
    mark([side*9.91,62.73,53.18],[.98,1.27,.40],"#231e21",yaw);
    mark([side*10.21,63.29,53.56],[.41,.45,.22],"#fff3d1",yaw);
    mark([side*8.46,65.07,51.98],[1.78,.51,.72],"#e3ac72",yaw,side*.12);
    const insert = new BufferGeometry();
    insert.setAttribute("position",new Float32BufferAttribute([side*11.89,77.01,50.57,side*6.02,70.90,51.29,side*9.63,67.93,50.35],3));
    insert.computeVertexNormals();
    face.add(new Mesh(insert,ink("#8d5950")));
  }
  mark([0,55.04,66.13],[1.95,1.62,1.48],"#392d30");
  const shapes = face.children.map(mesh => {
    mesh.updateMatrix();
    const shape = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    shape.applyMatrix4(mesh.matrix); shape.deleteAttribute("uv");
    const colors = new Float32Array(shape.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) mesh.material.color.toArray(colors, i);
    shape.setAttribute("color",new Float32BufferAttribute(colors,3));
    return shape;
  });
  const geometry = mergeGeometries(shapes);
  new Set([...shapes, ...face.children.map(mesh => mesh.geometry)]).forEach(shape => shape.dispose());
  inks.forEach(material => material.dispose());
  face.clear();
  face.add(new Mesh(geometry, new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: .72 })));
  return face;
}

export default function Fox({ game }) {
  const source = useLoader(GLTFLoader, "/woodland/fox.glb");
  const rig = useMemo(() => {
    const model = clone(source.scene);
    const mixer = new AnimationMixer(model);
    const clips = Object.fromEntries(source.animations.map(clip => [clip.name, mixer.clipAction(clip)]));
    Object.values(clips).forEach(action => action.play());
    const head = model.getObjectByName("b_Head_05");
    const face = makeFace();
    model.updateMatrixWorld(true);
    head.attach(face);
    return { model, mixer, clips, head, face, neutral: head.quaternion.clone(), yawAxis: new Vector3(-.226, .974, 0).normalize() };
  }, [source]);
  const shade = useMemo(footprint, []);
  const shadow = useRef(), root = useRef();
  const elapsed = useRef(game.player.time), pitch = useRef(0);
  const weights = useRef({ idle: 1, run: 0 });
  useEffect(() => () => { rig.mixer.stopAllAction(); rig.mixer.uncacheRoot(rig.model); shade.dispose();
    const meshes = rig.face.children;
    new Set(meshes.map(m => m.geometry)).forEach(g => g.dispose());
    new Set(meshes.map(m => m.material)).forEach(m => m.dispose()); }, [rig, shade]);
  useFrame((_, delta) => {
    const p = game.player;
    const dt = Math.min(.1, delta);
    const motion = Math.min(1, p.speed / 1.7);
    const run = Math.max(0, Math.min(1, (p.speed - 4) / 2.8));
    const air = !p.onGround;
    const simulationDt = Math.max(0, Math.min(.14, p.time - elapsed.current));
    const blend = -Math.expm1(-simulationDt * 14);
    const w = weights.current;
    w.idle += ((air ? 0 : 1 - motion) - w.idle) * blend;
    w.run += ((air ? 1 : run * motion) - w.run) * blend;
    rig.clips.Survey.setEffectiveWeight(w.idle);
    rig.clips.Walk.setEffectiveWeight(Math.max(0, 1 - w.idle - w.run));
    rig.clips.Run.setEffectiveWeight(w.run);
    rig.clips.Walk.timeScale = .7 + p.speed * .13;
    rig.clips.Run.timeScale = air ? .18 : .7 + p.speed * .055;
    if (air && !root.current.userData.airborne) rig.clips.Run.time = rig.clips.Run.getClip().duration * (p.lunge ? .19 : .47);
    root.current.userData.airborne = air;
    rig.head.quaternion.copy(rig.neutral);
    rig.mixer.update(simulationDt);
    elapsed.current = p.time;
    rig.neutral.copy(rig.head.quaternion);
    rig.head.rotateOnAxis(rig.yawAxis, angleDelta(p.look, p.angle) * .82);
    pitch.current += ((air ? -p.vy * .056 : 0) - pitch.current) * -Math.expm1(-dt * 13);
    root.current.position.set(p.x, p.y - p.landing * .035, p.z);
    root.current.rotation.set(pitch.current, p.angle, -p.turn * .07, "YXZ");
    const floor = ground(p.x, p.z);
    shadow.current.position.set(p.x, floor + .053, p.z);
    shadow.current.rotation.z = -p.angle;
    shadow.current.material.opacity = Math.max(.25, 1 - (p.y - floor) * .65);
  });
  return <>
    <mesh ref={shadow} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[1.55, 3.15]} /><meshBasicMaterial transparent map={shade} depthWrite={false} />
    </mesh>
    <group ref={root}><primitive object={rig.model} scale={.0218} dispose={null} /></group>
  </>;
}
