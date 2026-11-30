import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { BoxGeometry, Color, CanvasTexture, SRGBColorSpace, Matrix4, Object3D, PlaneGeometry, Float32BufferAttribute, CatmullRomCurve3, Vector3, BufferGeometry } from "three";
import { crystals, ground, grove, landmarks, randomSeed, trails } from "./world.js";

const green = new Color("#719647");
const dark = new Color("#405d36");
const gold = new Color("#a4ab58");

function Terrain() {
  const geometry = useMemo(() => {
    const plane = new PlaneGeometry(95, 95, 86, 86);
    plane.rotateX(-Math.PI / 2);
    const points = plane.attributes.position;
    const colors = [];
    const color = new Color();
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i);
      const z = points.getZ(i);
      const fringe = Math.max(0, Math.abs(x) - 29, Math.abs(z) - 26);
      const noise = Math.sin(x * .42 + z * .33) * Math.cos(z * .3);
      points.setY(i, ground(x, z) + fringe * (.22 + noise * .13));
      color.copy(green).lerp(noise > 0 ? gold : dark, Math.abs(noise) * .32);
      colors.push(color.r, color.g, color.b);
    }
    plane.setAttribute("color", new Float32BufferAttribute(colors, 3));
    plane.computeVertexNormals();
    return plane;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);

  return <mesh geometry={geometry}><meshStandardMaterial vertexColors roughness={1} /></mesh>;
}

function Trail({ points, width }) {
  const geometry = useMemo(() => {
    const curve = new CatmullRomCurve3(points.map(([x, z]) => new Vector3(x, 0, z)));
    const coords = [];
    const indices = [];
    for (let i = 0; i <= 60; i++) {
      const pos = curve.getPoint(i / 60);
      const dir = curve.getTangent(i / 60);
      for (const side of [-1, 1]) {
        const scale = width * side * (1 + Math.sin(i * .45) * .065);
        const x = pos.x + dir.z * scale;
        const z = pos.z - dir.x * scale;
        coords.push(x, ground(x, z) + .035, z);
      }
      if (i) { const end = i * 2; indices.push(end - 2, end, end - 1, end - 1, end, end + 1); }
    }
    const result = new BufferGeometry();
    result.setAttribute("position", new Float32BufferAttribute(coords, 3));
    result.setIndex(indices);
    result.computeVertexNormals();
    return result;
  }, [points, width]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry}><meshStandardMaterial color="#c8ab72" roughness={1} side={2} /></mesh>;
}

function Batch({ entries, children, origin = [0, 0, 0] }) {
  const mesh = useRef();
  useLayoutEffect(() => {
    const object = new Object3D();
    const matrix = new Matrix4();
    const color = new Color();
    entries.forEach(([x, y, z, sx, sy, sz, angle, tint], index) => {
      object.position.set(x, y, z);
      object.scale.set(sx, sy, sz);
      object.rotation.y = angle;
      object.updateMatrix();
      mesh.current.setMatrixAt(index, matrix.copy(object.matrix));
      mesh.current.setColorAt(index, color.set(tint));
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.instanceColor.needsUpdate = true;
    mesh.current.computeBoundingSphere();
  }, [entries]);
  return <instancedMesh ref={mesh} args={[undefined, undefined, entries.length]} position={origin}>
    {children}<meshStandardMaterial roughness={.92} flatShading />
  </instancedMesh>;
}

function Landscape({ quality }) {
  const batches = useMemo(() => {
    const random = randomSeed(54);
    const trunk = [], needles = [], rocks = [], flowers = [], grass = [], peaks = [];
    const count = quality === "low" ? 96 : quality === "high" ? 218 : 155;
    for (let i = 0; i < count + grove.length; i++) {
      const edge = i / count * Math.PI * 2;
      const rim = i < count * .77;
      const isGrove = i >= count;
      const [x, z] = isGrove ? grove[i - count] : rim ? [Math.cos(edge * 1.31) * (32 + random() * 9), Math.sin(edge * 1.31) * (29 + random() * 8)] : [(random() - .5) * 58, (random() - .5) * 49];
      if (!rim && !isGrove && (Math.abs(x) < 24 && z > -23 && z < 19)) continue;
      const h = 3.1 + random() * 4.8;
      const y = ground(x, z) + Math.max(0, Math.abs(x) - 29, Math.abs(z) - 26) * .2;
      trunk.push([x, y + h * .24, z, .26, h * .52, .26, 0, "#65453b"]);
      for (let layer = 0; layer < 3; layer++) {
        const radius = h * (.24 - layer * .041);
        needles.push([x, y + h * (.51 + .19 * layer), z, radius, h * .51, radius, random(), ["#294a3c", "#41684a", "#608055", "#738c50"][Math.floor(random() * 4)]]);
      }
    }
    for (let i = 0; i < 29; i++) {
      const theta = i * Math.PI * 2 / 29;
      const r = 57 + random() * 10;
      const h = 9 + random() * 17;
      peaks.push([Math.cos(theta) * r, h / 2 - 2, Math.sin(theta) * r, 9 + random() * 13, h, 12, random(), i % 2 ? "#597973" : "#839187"]);
    }
    for (let i = 0; i < (quality === "low" ? 165 : 380); i++) {
      const x = (random() - .5) * 59, z = (random() - .5) * 53;
      if (trails.some((path) => path.slice(1).some(([endX, endZ], j) => {
        const [startX, startZ] = path[j];
        const dx = endX - startX, dz = endZ - startZ;
        const t = Math.max(0, Math.min(1, ((x - startX) * dx + (z - startZ) * dz) / (dx * dx + dz * dz)));
        return Math.hypot(x - startX - dx * t, z - startZ - dz * t) < 1.5;
      }))) continue;
      const y = ground(x, z), spin = random() * 6;
      const tint = ["#e5ac4e", "#f6e3a5", "#d591ad"][i % 3];
      if (i % 11 === 0) rocks.push([x, y + .09, z, .27, .19, .21, spin, "#878674"]);
      else if (i % 3 === 0) flowers.push([x, y + .21, z, .11, .067, .12, spin, tint]);
      grass.push([x, y + .10, z, .14 + random() * .11, .18 + random() * .25, .15, spin, i % 2 ? "#7d9b52" : "#556e40"]);
    }
    return { trunk, needles, rocks, flowers, grass, peaks };
  }, [quality]);

  return <>
    <Batch entries={batches.peaks}><coneGeometry args={[1, 1, 5]} /></Batch>
    <Batch entries={batches.trunk}><cylinderGeometry args={[.63, 1, 1, 5]} /></Batch>
    <Batch entries={batches.needles}><coneGeometry args={[1, 1, 6]} /></Batch>
    <Batch entries={batches.rocks}><dodecahedronGeometry args={[1, 0]} /></Batch>
    <Batch entries={batches.flowers}><icosahedronGeometry args={[1, 0]} /></Batch>
    <Batch entries={batches.grass}><coneGeometry args={[1, 1, 3]} /></Batch>
  </>;
}

function Box({ position, size, color, rotation, glow }) {
  return <mesh position={position} rotation={rotation}>
    <boxGeometry args={size} /><meshStandardMaterial color={color} roughness={.84} emissive={glow} emissiveIntensity={glow ? .4 : 0} />
  </mesh>;
}

function Cabin({ color, lab }) {
  const geometry = useMemo(() => {
    const parts = [
      [[0, .13, -.52], [3.22, .26, 2.82], "#858170"],
      [[0, 1.26, -.55], [2.87, 2.22, 2.49], color],
      [[0, .89, .77], [.69, 1.47, .11], "#624438"],
      [[0, .11, .99], [.98, .18, .52], "#938573"],
      [[.105, .88, .851], [.061, .067, .081], "#e5b968"],
      [[.91, 2.76, -1.06], [.38, .96, .37], "#89786d"],
    ];
    for (const side of [-1, 1]) parts.push(
      [[side * .83, 2.62, -.56], [1.98, .19, 3.09], lab ? "#386569" : "#644839", side * -.52],
      [[side * 1.35, 1.12, .735], [.1, 2.2, .11], "#644737"],
      [[side * .86, 1.43, .748], [.60, .63, .12], "#5e4537"],
      [[side * .86, 1.43, .817], [.44, .46, .046], "#ffe099"],
      [[side * .86, 1.43, .86], [.048, .46, .04], "#6e4b36"],
    );
    const vertices = parts.map(([position, size, tint, angle = 0]) => {
      const box = new BoxGeometry(...size);
      box.rotateZ(angle);
      box.translate(...position);
      const rgb = new Color(tint);
      const data = new Float32Array(box.attributes.position.count * 3);
      for (let i = 0; i < data.length; i += 3) rgb.toArray(data, i);
      box.setAttribute("color", new Float32BufferAttribute(data, 3));
      return box;
    });
    const joined = mergeGeometries(vertices);
    vertices.forEach((geometry) => geometry.dispose());
    return joined;
  }, [color, lab]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry}><meshStandardMaterial roughness={.84} vertexColors /></mesh>;
}

function Sign({ label, z = 0, y = 1.22 }) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512; canvas.height = 128;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#3d2d22";
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = "#b78f59";
    ctx.lineWidth = 4;
    ctx.strokeRect(9, 9, 494, 110);
    ctx.fillStyle = "#fff0c8";
    ctx.font = "bold 45px Georgia";
    ctx.textAlign = "center";
    ctx.fillText(label, 256, 79, 462);
    const result = new CanvasTexture(canvas);
    result.colorSpace = SRGBColorSpace;
    return result;
  }, [label]);
  useEffect(() => () => texture.dispose(), [texture]);
  return <>
    <Box position={[0, y / 2, z]} size={[.12, y, .13]} color="#694f36" />
    <mesh position={[0, y, z + .075]}>
      <planeGeometry args={[2.1, .53]} /><meshBasicMaterial map={texture} side={2} />
    </mesh>
  </>;
}

export default function Woodland({ quality, collected, onLandmark }) {
  return <>
    <color attach="background" args={["#b8c9a4"]} />
    <fog attach="fog" args={["#b8c9a4", 27, 89]} />
    <hemisphereLight args={["#fff1d7", "#768b62", 2.05]} />
    <directionalLight color="#ffdc9a" intensity={2.25} position={[-17, 25, 11]} />
    <directionalLight color="#c8ddff" intensity={.42} position={[17, 9, -9]} />
    <mesh position={[-21, 24, -75]}><sphereGeometry args={[3.5, 16, 10]} /><meshBasicMaterial color="#fff0bc" fog={false} /></mesh>
    <Terrain />
    {trails.map((trail, i) => <Trail key={i} points={trail} width={i === 0 ? 1.28 : .9} />)}
    <Landscape quality={quality} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[22, .035, 20]} scale={[4, 1.7, 1]}>
      <circleGeometry args={[1, 28]} /><meshStandardMaterial color="#629b98" roughness={.32} metalness={.08} />
    </mesh>
    {landmarks.map(({ id, x, z, kind, name, color }) => <group key={id} position={[x, ground(x, z), z]} onClick={(event) => { event.stopPropagation(); onLandmark(id); }}>
      {(kind === "cabin" || kind === "lab") && <Cabin color={color} lab={kind === "lab"} />}
      {kind === "stone" && [-1, 1].map((side) => <group key={side} position={[side * .77, 0, -.8]} rotation={[0, side * .21, side * .12]}>
        <Box position={[0, .77, 0]} size={[.62, 1.63, .61]} color="#8a8d76" />
        <Box position={[0, 1.62, 0]} size={[.69, .23, .66]} color="#a5a487" />
      </group>)}
      <Sign label={name} z={kind === "sign" ? 0 : 1.76} y={kind === "sign" ? 1.52 : 1.05} />
    </group>)}
    {crystals.map(([x, z], i) => collected.has(i) ? null : <mesh key={i} position={[x, ground(x, z) + .39, z]} scale={[.22, .47, .22]} rotation={[.1, i * .75, .2]}>
      <octahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#9aebc8" emissive="#43ae86" emissiveIntensity={.65} roughness={.24} />
    </mesh>)}
  </>;
}
