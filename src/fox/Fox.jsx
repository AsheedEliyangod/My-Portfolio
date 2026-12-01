import { useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { AnimationMixer, CanvasTexture, Quaternion, Vector3, Object3D, Group, Mesh, SphereGeometry, MeshStandardMaterial, BufferGeometry, Float32BufferAttribute, DoubleSide } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { angleDelta } from "./game.js";
import { foxScale, ground } from "./world.js";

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
    const skin = model.getObjectByProperty("isSkinnedMesh", true);
    const paw = [-1,-1,-1,-1], positions = skin.geometry.attributes.position;
    for (let i=0;i<positions.count;i++) {
      const slot = (positions.getX(i)>0 ? 1 : 0) + (positions.getZ(i)>0 ? 2 : 0);
      if (paw[slot]<0 || positions.getY(i)<positions.getY(paw[slot])) paw[slot]=i;
    }
    const time = {value:0};
    skin.material = skin.material.clone();
    for (const material of [skin.material,face.children[0].material]) {
      material.onBeforeCompile = shader => {
        shader.uniforms.earTime = time;
        shader.vertexShader = "uniform float earTime;\n" + shader.vertexShader.replace("#include <begin_vertex>",
          "#include <begin_vertex>\nfloat ear=smoothstep(70.,79.,position.y); float flick=sin(earTime*3.1+sign(position.x))*pow(max(0.,sin(earTime*1.3+sign(position.x))),6.); transformed.z+=ear*flick*.95;");
      };
    }
    const tail=model.getObjectByName("b_Tail01_012");
    const joints = ["b_RightUpperArm_06","b_LeftUpperArm_09","b_LeftLeg01_015","b_RightLeg01_019"].map(name=>{
      const bone=model.getObjectByName(name);
      const axis=new Vector3(1,0,0).applyQuaternion(bone.getWorldQuaternion(new Quaternion()).invert());
      return {bone,axis,base:bone.quaternion.clone()};
    });
    return { model, mixer, clips, head, face, skin, paw, joints, point:new Vector3(), tail, tailPose:tail.quaternion.clone(), time, neutral: head.quaternion.clone(), yawAxis: new Vector3(-.226, .974, 0).normalize() };
  }, [source]);
  const shade = useMemo(footprint, []);
  const shadow = useRef(), pads = useRef(), root = useRef();
  const pad = useMemo(() => new Object3D(), []);
  const elapsed = useRef(game.player.time), pitch = useRef(0);
  const weights = useRef({ idle: 1, run: 0, roll: 0, lift: 0, glance: 0, alert: 0 });
  useEffect(() => () => { rig.skin.material.dispose(); rig.mixer.stopAllAction(); rig.mixer.uncacheRoot(rig.model); shade.dispose();
    const meshes = rig.face.children;
    new Set(meshes.map(m => m.geometry)).forEach(g => g.dispose());
    new Set(meshes.map(m => m.material)).forEach(m => m.dispose()); }, [rig, shade]);
  useFrame((_, delta) => {
    const p = game.player;
    const dt = Math.min(.1, delta);
    const motion = Math.min(1, p.speed / 1.7);
    const fraction = Math.max(0, Math.min(1, (p.speed - 2.45) / 3.35));
    const run = fraction*fraction*(3-2*fraction);
    const air = !p.onGround;
    const simulationDt = Math.max(0, Math.min(.14, p.time - elapsed.current));
    const blend = -Math.expm1(-simulationDt * 14);
    const w = weights.current;
    w.idle += ((air ? 0 : 1 - motion) - w.idle) * blend;
    w.run += ((air ? 1 : run * motion) - w.run) * blend;
    rig.clips.Survey.setEffectiveWeight(w.idle);
    rig.clips.Walk.setEffectiveWeight(Math.max(0, 1 - w.idle - w.run));
    rig.clips.Run.setEffectiveWeight(w.run);
    // Planted-paw displacement measured from the two clips at the reduced scale.
    rig.clips.Walk.timeScale = Math.min(3,Math.max(.45,p.speed / 1.50));
    rig.clips.Run.timeScale = air ? .18 : Math.max(.6,p.speed / 2.82);
    const pouncing = p.airKind === "pounce";
    const launch = air ? Math.exp(-p.airTime*8) : 0;
    const reach = air ? Math.min(1,p.airTime*9) : 0;
    for (const {bone,base} of rig.joints) bone.quaternion.copy(base);
    rig.time.value = p.time;
    rig.tail.quaternion.copy(rig.tailPose);
    rig.head.quaternion.copy(rig.neutral);
    rig.mixer.update(simulationDt);
    elapsed.current = p.time;
    rig.joints.forEach(({bone,axis,base},i)=>{
      base.copy(bone.quaternion);
      const front=i<2;
      const swing = front ? .20*launch - reach*(pouncing ? .46 : .23) + .10*p.landing :
        -.25*launch + reach*(pouncing ? .31 : .17) - .16*p.landing;
      bone.rotateOnAxis(axis,swing);
    });
    rig.tailPose.copy(rig.tail.quaternion);
    rig.tail.rotateZ((pouncing ? .12 : .075)*reach - .045*p.landing);
    rig.tail.rotateY(.046*Math.sin(p.time*2.2)-p.turn*.095);
    rig.neutral.copy(rig.head.quaternion);
    const alert = !p.engaged && game.rabbits.some(r=>r.sleep<=0 && (r.x-p.x)**2+(r.z-p.z)**2<16);
    w.alert += ((alert ? 1 : 0)-w.alert)*-Math.expm1(-simulationDt*4);
    const intended = p.engaged ? Math.max(-.48,Math.min(.48,angleDelta(p.intent,p.angle))) : angleDelta(p.look,p.angle);
    w.glance += (intended-w.glance)*-Math.expm1(-simulationDt*12);
    const breathing = w.idle * Math.sin(p.time*2.05);
    rig.head.rotateOnAxis(rig.yawAxis, w.glance*.78 + w.idle*.032*Math.sin(p.time*.83));
    rig.head.rotateZ(.011*breathing - .055*w.alert);
    const sin = Math.sin(p.angle), cos = Math.cos(p.angle);
    const halfStride = .51;
    const fore = ground(p.x + sin * halfStride, p.z + cos * halfStride);
    const aft = ground(p.x - sin * halfStride, p.z - cos * halfStride);
    const slope = -Math.atan2(fore - aft, halfStride * 2);
    const crossSlope = Math.atan2(ground(p.x + cos * .25,p.z - sin * .25) - ground(p.x - cos * .25,p.z + sin * .25), .5);
    pitch.current += ((air ? -p.vy * .056 : slope) - pitch.current) * -Math.expm1(-dt * 13);
    w.roll += ((air ? 0 : crossSlope) - p.turn*(.035+.065*run) - w.roll)*-Math.expm1(-dt*12);
    root.current.position.set(p.x, p.y + .003 - p.landing*.020, p.z);
    root.current.rotation.set(pitch.current + launch*.045 + p.landing*.048, p.angle, w.roll, "YXZ");
    if (!air) {
      root.current.updateMatrixWorld(true);
      let lift=-Infinity;
      let foot=0;
      for (const index of rig.paw) {
        rig.skin.getVertexPosition(index,rig.point).applyMatrix4(rig.skin.matrixWorld);
        const floor=ground(rig.point.x,rig.point.z);
        const separation=rig.point.y-floor;
        lift=Math.max(lift,-separation);
        pad.position.set(rig.point.x,floor+.048,rig.point.z);
        pad.rotation.set(slope,p.angle,crossSlope,"YXZ");
        pad.rotateX(-Math.PI/2);
        pad.scale.setScalar(Math.max(0,1-Math.max(0,separation)/.19));
        pad.updateMatrix();
        pads.current.setMatrixAt(foot++,pad.matrix);
      }
      // Retain the suspended phase of a bound. Correct only contact penetration.
      const support = Math.min(.065,Math.max(0,lift));
      w.lift = Math.max(support,w.lift*Math.exp(-dt*18));
      root.current.position.y += w.lift;
      pads.current.instanceMatrix.needsUpdate=true;
    }
    if (air) w.lift=0;
    pads.current.visible=!air;
    const floor = ground(p.x, p.z);
    shadow.current.position.set(p.x, floor + .046, p.z);
    shadow.current.rotation.set(slope, p.angle, crossSlope, "YXZ");
    shadow.current.children[0].material.opacity = Math.max(.25, 1 - (p.y - floor) * .65);
  });
  return <>
    <group ref={shadow}><mesh rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[1.55 * foxScale, 3.15 * foxScale]} /><meshBasicMaterial transparent map={shade} depthWrite={false} />
    </mesh></group>
    <instancedMesh name="Paw contacts" ref={pads} frustumCulled={false} args={[undefined,undefined,4]}>
      <planeGeometry args={[.24,.29]} /><meshBasicMaterial transparent opacity={.67} map={shade} depthWrite={false} />
    </instancedMesh>
    <group ref={root}><primitive object={rig.model} scale={.0218 * foxScale} dispose={null} /></group>
  </>;
}
