import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, Color, ConeGeometry, SphereGeometry, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { ground } from "./world.js";

const russet = "#d26a32";
const amber = "#e99149";
const dusk = "#513236";
const cream = "#fff1d0";

function part(color, position, scale, tilt = 0, ear = false) {
  return { color, position, scale, tilt, ear };
}

function bake(parts) {
  const shapes = parts.map(({ color, position, scale, tilt, ear }) => {
    const shape = ear ? new ConeGeometry(1, 2, 5) : new SphereGeometry(1, 12, 8);
    shape.scale(...scale);
    shape.rotateZ(tilt);
    shape.translate(...position);
    const tint = new Color(color);
    const attribute = shape.attributes.position.clone();
    for (let i = 0; i < attribute.count; i++) attribute.setXYZ(i, tint.r, tint.g, tint.b);
    shape.setAttribute("color", attribute);
    return shape;
  });
  const geometry = mergeGeometries(shapes);
  shapes.forEach((shape) => shape.dispose());
  return geometry;
}

const torso = [
  part(russet, [0, .64, -.08], [.30, .28, .68]),
  part(amber, [0, .65, -.45], [.29, .27, .35]),
  part(cream, [0, .50, .14], [.24, .15, .39]),
  part(amber, [0, .78, .43], [.275, .29, .30]),
  part(cream, [0, .67, .58], [.229, .25, .17]),
];
const mask = [
  part(russet, [0, .08, .03], [.30, .237, .31]),
  part(cream, [0, -.04, .25], [.229, .13, .25]),
  part(amber, [0, .045, .29], [.164, .115, .20]),
  part(dusk, [0, .035, .482], [.081, .052, .068]),
];
for (const side of [-1, 1]) mask.push(
  part(russet, [side * .212, .326, -.036], [.131, .258, .12], -side * .23, true),
  part("#99565a", [side * .222, .337, .034], [.073, .172, .056], -side * .23, true),
  part(cream, [side * .207, -.054, .153], [.136, .10, .19], side * .23),
  part(dusk, [side * .228, .118, .226], [.040, .045, .032]),
  part("#fff3da", [side * .232, .132, .253], [.014, .014, .009]),
);
const foreleg = [
  part(russet, [0, -.13, 0], [.087, .205, .11]),
  part(dusk, [0, -.32, .015], [.065, .157, .07]),
  part(dusk, [0, -.435, .067], [.081, .068, .117]),
];
const hindleg = [
  part(amber, [0, -.092, -.042], [.126, .174, .152]),
  part(russet, [0, -.239, -.09], [.076, .14, .09]),
  part(dusk, [0, -.37, -.026], [.075, .105, .084]),
  part(dusk, [0, -.435, .055], [.086, .067, .114]),
];
const brush = [
  part(russet, [0, .023, -.31], [.164, .178, .41]),
  part(amber, [0, .08, -.63], [.222, .215, .45]),
  part(cream, [0, .15, -.92], [.171, .159, .32]),
];
const feet = [[-.21, .40], [.21, .40], [-.22, -.42], [.22, -.42]];

function softShade() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 48;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(24, 24, 1, 24, 24, 23);
  gradient.addColorStop(0, "rgba(29,36,22,.56)");
  gradient.addColorStop(.55, "rgba(29,36,22,.22)");
  gradient.addColorStop(1, "rgba(29,36,22,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 48, 48);
  return new CanvasTexture(canvas);
}

export function Fox({ game }) {
  const root = useRef();
  const body = useRef();
  const head = useRef();
  const shadow = useRef();
  const tail = useRef();
  const legs = useRef([]);
  const previous = useRef({ stride: 0, run: 0, lift: 0, pitch: 0 });
  const rig = useMemo(() => [torso, mask, foreleg, hindleg, brush].map(bake), []);
  const shade = useMemo(softShade, []);
  useEffect(() => () => { shade.dispose(); rig.forEach((geometry) => geometry.dispose()); }, [shade, rig]);
  useFrame((_, dt) => {
    const p = game.player;
    const smoothing = 1 - Math.exp(-Math.min(dt, .1) * 15);
    const state = previous.current;
    state.stride += (Math.min(p.speed / 3.5, 1) - state.stride) * smoothing;
    state.run += (Math.max(0, Math.min(1, (p.speed - 4) / 3.5)) - state.run) * smoothing;
    state.lift += ((p.onGround ? 0 : 1) - state.lift) * smoothing;
    const attack = p.lunge > 0;
    const lean = p.onGround ? .07 * state.run : p.vy > 0 ? -.21 : .18;
    state.pitch += ((attack ? -.25 : lean) - state.pitch) * smoothing;
    const floor = ground(p.x, p.z);
    shadow.current.position.set(p.x, floor + .052, p.z);
    shadow.current.rotation.z = -p.angle;
    shadow.current.material.opacity = Math.max(.27, 1 - (p.y - floor) * .62);
    root.current.position.set(p.x, p.y, p.z);
    root.current.rotation.y = p.angle;
    const breathe = Math.sin(p.time * 2.7) * .014 * (1 - state.stride);
    body.current.position.y = breathe + (Math.cos(p.gait * 2) * .026 + Math.sin(p.gait) * .055 * state.run) * state.stride - p.landing * .075;
    body.current.rotation.set(state.pitch, 0, -.115 * p.turn * state.stride);
    head.current.rotation.x = -state.pitch * .6 - .031 * Math.sin(p.gait * 2) * state.stride;
    head.current.rotation.y = -.15 * p.turn;
    tail.current.rotation.y = Math.sin(p.time * (3.15 + state.run)) * (.22 + .08 * state.stride) - .17 * p.turn;
    tail.current.rotation.x = .09 + state.run * .16 + .11 * Math.sin(p.time * 2.5) - .22 * state.lift;
    for (let i = 0; i < legs.current.length; i++) {
      const swing = Math.sin(p.gait + (i === 0 || i === 3 ? 0 : Math.PI) + (i % 2) * .72 * state.run);
      const tucked = attack ? (i < 2 ? -1.05 : .78) : (i < 2 ? -.54 : .56);
      legs.current[i].rotation.x = swing * state.stride * (.52 + .47 * state.run) * (1 - state.lift) + tucked * state.lift;
      legs.current[i].position.y = .50 + Math.max(0, swing) * .057 * state.stride * (1 - state.lift);
    }
  });
  const skin = useMemo(() => new Color("#ffffff"), []);
  return <>
    <mesh ref={shadow} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[1.52, 2.66]} /><meshBasicMaterial map={shade} transparent depthWrite={false} />
    </mesh>
    <group ref={root}>
      <group ref={body}>
        <mesh geometry={rig[0]}><meshStandardMaterial color={skin} vertexColors roughness={.85} /></mesh>
        <mesh ref={head} geometry={rig[1]} position={[0, .94, .64]}><meshStandardMaterial vertexColors roughness={.82} /></mesh>
        {feet.map(([x, z], i) => <mesh key={i} ref={(node) => { legs.current[i] = node; }} geometry={rig[i < 2 ? 2 : 3]} position={[x, .5, z]}>
          <meshStandardMaterial vertexColors roughness={.9} />
        </mesh>)}
        <mesh ref={tail} geometry={rig[4]} position={[0, .63, -.52]}><meshStandardMaterial vertexColors roughness={.88} /></mesh>
      </group>
    </group>
  </>;
}

export function Rabbit({ rabbit }) {
  const mesh = useRef();
  const geometry = useMemo(() => {
    const shapes = [
      part(rabbit.color, [0, .22, -.035], [.2, .24, .31]),
      part(rabbit.color, [0, .35, .23], [.167, .175, .181]),
      part("#fcf1da", [0, .22, -.31], [.103, .103, .107]),
      part("#f0d7bd", [0, .30, .35], [.114, .085, .088]),
    ];
    for (const side of [-1, 1]) shapes.push(
      part(rabbit.color, [side * .102, .57, .205], [.064, .195, .057], -side * .17),
      part("#c78888", [side * .109, .597, .242], [.031, .136, .031], -side * .17),
      part(dusk, [side * .123, .402, .33], [.030, .036, .024]),
    );
    return bake(shapes);
  }, [rabbit.color]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame(() => {
    const node = mesh.current;
    node.visible = rabbit.sleep <= 0;
    node.position.set(rabbit.x, rabbit.y, rabbit.z);
    node.rotation.y = rabbit.angle;
    const bounce = Math.sin(rabbit.phase * 2) * Math.min(.14, (rabbit.speed || 0) * .037);
    node.scale.set(1 - bounce * .3, 1 + bounce, 1 - bounce * .45);
  });
  return <mesh ref={mesh} geometry={geometry}><meshStandardMaterial vertexColors roughness={.88} /></mesh>;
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
