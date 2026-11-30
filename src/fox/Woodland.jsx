import { Windmill, LanternPool } from "./Atmosphere.jsx";
import { useFrame, useLoader } from "@react-three/fiber";
import { TextureLoader, BackSide, RepeatWrapping } from "three";
import { tree, undergrowth, observatory, gate } from "./scenery.js";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { BoxGeometry, Color, CanvasTexture, SRGBColorSpace, Matrix4, Object3D, PlaneGeometry, Float32BufferAttribute, CatmullRomCurve3, Vector3, BufferGeometry } from "three";
import { crystals, ground, grove, landmarks, randomSeed, trails } from "./world.js";

const green = new Color("#708d50");
const dark = new Color("#375b49");
const gold = new Color("#b4a764");
const packedSoil = new Color("#b48b5d");
const lightSoil = new Color("#d7b27c");

function Terrain() {
  const brush = useLoader(TextureLoader, "/woodland/brush.jpg");
  brush.wrapS = brush.wrapT = RepeatWrapping; brush.repeat.set(32,32); brush.colorSpace = SRGBColorSpace;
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
      const grain = Math.sin(x * 3.9 + z * 1.7) * Math.sin(z * 4.2 + x);
      const patch = Math.sin(x * .19 - z * .21) * .41 + noise * .33 + grain * .12;
      color.copy(green).lerp(patch > 0 ? gold : dark, Math.abs(patch) * .63);
      let shade = 0;
      for (const [tx, tz] of grove) {
        const distance = (x - tx - .9) ** 2 + (z - tz - .6) ** 2;
        if (distance < 15) shade = Math.max(shade, (1 - distance / 15) * .47);
      }
      color.lerp(dark, shade);
      colors.push(color.r, color.g, color.b);
    }
    plane.setAttribute("color", new Float32BufferAttribute(colors, 3));
    plane.computeVertexNormals();
    return plane;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);

  return <mesh receiveShadow geometry={geometry}><meshStandardMaterial map={brush} vertexColors roughness={1} /></mesh>;
}

function Trail({ points, width }) {
  const brush = useLoader(TextureLoader, "/woodland/brush.jpg");
  const geometry = useMemo(() => {
    const curve = new CatmullRomCurve3(points.map(([x, z]) => new Vector3(x, 0, z)));
    const coords = [];
    const indices = [];
    const colors = [];
    const pigment = new Color();
    const lanes = [-1, -.68, 0, .68, 1];
    const length = curve.getLength();
    for (let i = 0; i <= 60; i++) {
      const pos = curve.getPointAt(i / 60);
      const dir = curve.getTangentAt(i / 60);
      const endDistance = length * Math.min(i, 60 - i) / 60;
      const fade = Math.min(1, endDistance / 1.4);
      for (const side of lanes) {
        const scale = width * (.48 + .52 * fade) * side * (1 + Math.sin(i * .29 + side) * .065 + Math.sin(i * .71) * .025);
        const x = pos.x + dir.z * scale;
        const z = pos.z - dir.x * scale;
        coords.push(x, ground(x, z) + .043, z);
        pigment.copy(packedSoil).lerp(lightSoil, .45 + Math.cos(i * .31 + side * .8) * .23);
        pigment.lerp(green, Math.abs(side) > .9 ? .85 : Math.abs(side) > .65 ? .2 : 0);
        colors.push(pigment.r, pigment.g, pigment.b, Math.abs(side) === 1 ? 0 : fade);
      }
      if (i) for (let j = 0; j < lanes.length - 1; j++) {
        const end = i * lanes.length + j, start = end - lanes.length;
        indices.push(start, start + 1, end, start + 1, end + 1, end);
      }
    }
    const result = new BufferGeometry();
    result.setAttribute("position", new Float32BufferAttribute(coords, 3));
    result.setAttribute("color", new Float32BufferAttribute(colors, 4));
    const uv = [];
    for (let j=0; j<coords.length; j+=3) uv.push(coords[j]/95, coords[j+2]/95);
    result.setAttribute("uv", new Float32BufferAttribute(uv,2));
    result.setIndex(indices);
    result.computeVertexNormals();
    return result;
  }, [points, width]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh receiveShadow geometry={geometry}><meshStandardMaterial map={brush} vertexColors roughness={1} side={2} transparent depthWrite={false} /></mesh>;
}

function Batch({ entries, children, painted = false, casts = false, breeze, origin = [0, 0, 0] }) {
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
  return <instancedMesh castShadow={casts} receiveShadow ref={mesh} args={[undefined, undefined, entries.length]} position={origin}>
    {children}<meshLambertMaterial key={breeze ? "wind" : "still"} {...breeze} vertexColors={painted} flatShading />
  </instancedMesh>;
}

function Landscape({ quality, wind }) {
  const batches = useMemo(() => {
    const random = randomSeed(54);
    const trees = [[],[],[]], rocks = [], flowers = [], grass = [], fungi = [], shrubs = [];
    const count = quality === "low" ? 96 : quality === "high" ? 218 : 155;
    for (let i = 0; i < count + grove.length; i++) {
      const edge = i / count * Math.PI * 2;
      const rim = i < count * .77;
      const isGrove = i >= count;
      const [x, z] = isGrove ? grove[i - count] : rim ? [Math.cos(edge * 1.31) * (32 + random() * 9), Math.sin(edge * 1.31) * (29 + random() * 8)] : [(random() - .5) * 58, (random() - .5) * 49];
      if (!rim && !isGrove && (Math.abs(x) < 24 && z > -23 && z < 19)) continue;
      const h = 3.1 + random() * 4.8;
      const y = ground(x, z) + Math.max(0, Math.abs(x) - 29, Math.abs(z) - 26) * .2;
      const type = isGrove ? (i % 5 < 2 ? 0 : i % 2 + 1) : i % 5 < 3 ? 0 : i % 2 + 1;
      const scale = h * (isGrove ? 1.15 : 1.25);
      const breadth = isGrove ? scale * .92 : scale;
      trees[type].push([x, y, z, breadth, scale, breadth, random()*6.28, i % 4 ? "#ffffff" : "#ece5bc"]);
      if (isGrove) fungi.push([x+.55,ground(x+.55,z+.18)+.012,z+.18,.84,.82,.84,random()*6,"#fff8ef"]);
    }
    for (let i = 0; i < (quality === "low" ? 420 : quality === "high" ? 1450 : 950); i++) {
      const center = [[-4, 9], [5, 5], [11, 10], [19, 12], [-17, -4.2], [4, -12]][Math.floor(i / 3) % 6];
      const x = i % 3 ? (random() - .5) * 59 : center[0] + (random() - .5) * 7;
      const z = i % 3 ? (random() - .5) * 53 : center[1] + (random() - .5) * 6;
      if (landmarks.some(spot => spot.kind === "cabin" && Math.abs(x - spot.x) < 1.85 && z > spot.z - 2.1 && z < spot.z + 1.9)) continue;
      if (trails.some((path) => path.slice(1).some(([endX, endZ], j) => {
        const [startX, startZ] = path[j];
        const dx = endX - startX, dz = endZ - startZ;
        const t = Math.max(0, Math.min(1, ((x - startX) * dx + (z - startZ) * dz) / (dx * dx + dz * dz)));
        return Math.hypot(x - startX - dx * t, z - startZ - dz * t) < 1.5;
      }))) continue;
      const y = ground(x, z), spin = random() * 6;

      if (i % 23 === 0) shrubs.push([x, y + .17, z, .54, .28, .44, spin, "#4e7951"]);
      if (i % 11 === 0) rocks.push([x, y + .09, z, .22 + random() * .18, .13 + random() * .085, .21, spin, i % 2 ? "#8b8a76" : "#777a6d"]);
      else if (i % 3 === 0) flowers.push([x,y,z,.8, .72 + random()*.52, .8,spin,"#fff9eb"]);
      grass.push([x,y,z,.96,.63+random()*.31,.96,spin,i%2 ? "#efedcf" : "#fffef9"]);
    }
    return { trees, rocks, flowers, grass, fungi, shrubs };
  }, [quality]);

  return <>
    {batches.trees.map((entries, i) => <PaintedBatch key={i} entries={entries} kind={i} wind={quality !== "low" ? wind : null} casts />)}
    <Batch entries={batches.shrubs}><icosahedronGeometry args={[1, 0]} /></Batch>
    <Batch entries={batches.rocks}><dodecahedronGeometry args={[1, 0]} /></Batch>
    <PaintedBatch entries={batches.flowers} kind="flowers" wind={quality !== "low" ? wind : null} />
    <PaintedBatch entries={batches.grass} kind="grass" wind={quality !== "low" ? wind : null} />
    <PaintedBatch entries={batches.fungi} kind="mushroom" />
  </>;
}

function PaintedBatch({ entries, kind, casts, wind }) {
  const breeze = useMemo(() => {
    if (!wind) return undefined;
    const tree = typeof kind === "number";
    return {
      customProgramCacheKey: () => "woodland-wind",
      onBeforeCompile(shader) {
        shader.uniforms.windTime = wind;
        shader.uniforms.windBase = {value: tree ? .38 : .018};
        shader.uniforms.windAmount = {value: tree ? .018 : .16};
        shader.vertexShader = "uniform float windTime, windBase, windAmount;\n" + shader.vertexShader.replace("#include <begin_vertex>",
          "#include <begin_vertex>\nvec2 patchPos=instanceMatrix[3].xz; float phase=dot(patchPos,vec2(.47,.31)); float sway=sin(windTime*1.3+phase)+.32*sin(windTime*2.4-phase*.7); transformed.xz+=vec2(1.,.32)*max(0.,position.y-windBase)*windAmount*sway;");
      }
    };
  },[wind,kind]);
  const geometry = useMemo(() => typeof kind === "number" ? tree(kind) : undergrowth(kind), [kind]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <Batch entries={entries} casts={casts} painted breeze={breeze}><primitive object={geometry} attach="geometry" /></Batch>;
}

function AncientGate() {
  const geometry = useMemo(gate, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh castShadow receiveShadow geometry={geometry}><meshLambertMaterial vertexColors /></mesh>;
}

function Observatory() {
  const geometry = useMemo(observatory, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={.69} /></mesh>;
}

function PaintedSky() {
  const map = useLoader(TextureLoader, "/woodland/sky.jpg");
  map.colorSpace = SRGBColorSpace;
  return <mesh position={[0,27,0]} renderOrder={-20}>
    <cylinderGeometry args={[72,72,70,80,1,true]} /><meshBasicMaterial map={map} side={BackSide} fog={false} toneMapped={false} depthWrite={false} />
  </mesh>;
}

function Box({ position, size, color, rotation, glow }) {
  return <mesh position={position} rotation={rotation}>
    <boxGeometry args={size} /><meshStandardMaterial color={color} roughness={.84} emissive={glow} emissiveIntensity={glow ? .4 : 0} />
  </mesh>;
}

function bakeBoxes(parts) {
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
}

function MillRotor({ moving }) {
  const geometry = useMemo(() => {
    const parts = [[[0,0,.16],[.20,.20,.13],"#846245"]];
    for (let i=0;i<4;i++) {
      const a=i*Math.PI/2+.42;
      parts.push([[.42*Math.sin(a),.42*Math.cos(a),0],[.075,.96,.11],"#634634",-a],
        [[.64*Math.sin(a),.64*Math.cos(a),.08],[.25,.52,.048],"#dfbf87",-a]);
    }
    return bakeBoxes(parts);
  },[]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <Windmill geometry={geometry} moving={moving} />;
}

function Cabin({ color, id, quality }) {
  const geometry = useMemo(() => {
    const parts = [
      [[0, .13, -.52], [3.22, .26, 2.82], "#858170"],
      [[0, 1.26, -.55], [2.87, 2.22, 2.49], color],
      [[0, 1.02, .77], [.82, 1.72, .11], "#624438"],
      [[0, .11, .99], [.98, .18, .52], "#938573"],
      [[.21, .96, .851], [.061, .067, .081], "#e5b968"],
      [[.91, 2.76, -1.06], [.38, .96, .37], "#89786d"],
    ];
    for (const side of [-1, 1]) parts.push(
      [[side * .83, 2.62, -.56], [1.98, .19, 3.09], "#523d36", side * -.52],
      [[side * 1.35, 1.12, .735], [.1, 2.2, .11], "#644737"],
      [[side * .86, 1.43, .748], [.60, .63, .12], "#5e4537"],
      [[side * .86, 1.43, .817], [.44, .46, .046], "#ffe099"],
      [[side * .86, 1.43, .86], [.048, .46, .04], "#6e4b36"],
    );
    const roof = id === "mythora-legends" ? "#53694d" : "#72513d";
    {
      parts.push([[0, 2.08, .88], [2.73, .115, .52], roof],
        [[0, .21, .87], [2.82, .13, .28], "#594b3c"]);
      for (const side of [-1, 1]) {
        parts.push([[1.29 * side, 1.1, 1.07], [.095, 1.82, .095], "#624b36"],
          [[.86 * side, 1.08, .91], [.68, .16, .21], "#7a5940"]);
      }
    }
    const palette = id === "mythora-legends" ? ["#536d61","#637966","#6b826d"] : id === "lost-light-1" ? ["#914e40","#a06147","#ae694c"] : ["#536372","#657584","#697a83"];
    const random = randomSeed(id.charCodeAt(0));
    // Overlapping cedar shakes, timber frame, plaster gable and shutter slats.
    for (const side of [-1,1]) {
      for (let row=0;row<5;row++) for(let col=0;col<8;col++) {
        const run=.15+row*.352;
        parts.push([[side*run,3.14-run*.573+random()*.023,-1.94+col*.39],[.48,.075,.38],palette[Math.floor(random()*3)],-side*.52]);
      }
      for (let j=0;j<5;j++) parts.push([[side*.78,1.06+j*.23,.723],[1.12,.025,.045],"#87664a"]);
      parts.push([[side*.79,1.71,.76],[1.12,.085,.08],"#5c4538",side*.52],
        [[side*.55,2.62,.80],[1.20,.105,.12],"#614937",side*-.5]);
      for (let k=0;k<4;k++) parts.push([[side*1.24,1.22+k*.13,.83],[.13,.08,.10],palette[0]]);
    }
    for(let j=0;j<7;j++) parts.push([[0,2.33+j*.105,-.50],[2.7-j*.38,.116,2.65],"#cda680"]);
    parts.push([[0,2.69,.85],[.085,.75,.095],"#604936"],[[0,2.38,.845],[2.62,.10,.09],"#5f4937"]);
    if(id === "mythora-legends" || id === "jam") {
      parts.push([[-.77,3.25,-.92],[.61,.84,.72],"#b79a73"]);
      for(const side of [-1,1]) parts.push([[-.77+side*.22,3.79,-.92],[.58,.12,.87],palette[0],-side*.60]);
      parts.push([[-.77,3.41,-.54],[.28,.39,.06],"#f5cf87"]);
    }
    if(id === "lost-light-1" || id === "curveshot") {
      parts.push([[1.04,2.14,1.05],[.09,.43,.73],"#594337"],[[1.04,1.86,1.35],[.22,.32,.23],"#ffd585"],
        [[1.04,2.04,1.35],[.30,.09,.30],"#634d3f"]);
    }
    if (id === "lost-light-1") {
      parts.push([[.91,3.29,-1.06],[.54,.14,.53],"#483f3c"],
        [[.91,3.55,-1.06],[.29,.40,.30],"#ffd489"],
        [[.91,3.81,-1.06],[.52,.14,.53],"#554542"]);
      for(const offset of [-.19,.19]) parts.push([[.91+offset,3.55,-.88],[.04,.46,.05],"#554542"]);
    }
    return bakeBoxes(parts);
  }, [color, id]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <group scale={[1,1.13,1]}>
    <mesh castShadow receiveShadow geometry={geometry}><meshStandardMaterial roughness={.84} vertexColors /></mesh>
    {id === "curveshot" && <MillRotor moving={quality !== "low"} />}
    {quality !== "low" && (id === "curveshot" || id === "lost-light-1") && <LanternPool />}
  </group>;
}

function Sign({ label, x = 0, z = 0, y = 1.22, width = 1.82, tint = "#846648", marker = false }) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512; canvas.height = 128;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#3d2d22";
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = tint;
    ctx.lineWidth = 4;
    ctx.strokeRect(9, 9, 494, 110);
    ctx.fillStyle = "#fff0c8";
    ctx.font = "bold 45px Georgia";
    ctx.textAlign = "center";
    ctx.fillText(label, 256, 79, 462);
    const result = new CanvasTexture(canvas);
    result.colorSpace = SRGBColorSpace;
    return result;
  }, [label, tint]);
  useEffect(() => () => texture.dispose(), [texture]);
  return <>
    <Box position={[x, y / 2, z]} size={[.09, y, .10]} color="#694f36" />
    {marker && <mesh position={[x, y + .31, z]} scale={[.065, .10, .065]}><octahedronGeometry /><meshBasicMaterial color="#ffe6a8" /></mesh>}
    <mesh position={[x, y, z + .06]}>
      <planeGeometry args={[width, width / 4]} /><meshBasicMaterial map={texture} side={2} />
    </mesh>
  </>;
}

const markers = [
  [-6.1, -4.2, "Project Village", "#cb9662", -.13],
  [5.7, -10.8, "AI Laboratory", "#92cbb9", .13],
  [6.7, 5.5, "Meadow →", "#cfba7d", -.26],
  [-9, 5.8, "Skills Forest", "#b1c386", -.48],
];

function Wayfinding() {
  const rails = useMemo(() => {
    const pieces = [];
    for (const [x, z, count, axis] of [[-24.7, -5.3, 4, "x"], [-21.4, -4.25, 4, "x"], [13, 14.4, 5, "x"], [23.9, 8.2, 5, "z"]]) {
      for (let i = 0; i < count; i++) {
        const px = x + (axis === "x" ? i * 1.4 : 0);
        const pz = z + (axis === "z" ? i * 1.4 : 0);
        const py = ground(px, pz);
        pieces.push([px, py + .43, pz, .105, .86, .11, Math.sin(i * 2.1) * .10, "#896950"]);
        if (i + 1 < count) pieces.push([px + (axis === "x" ? .7 : 0), py + .54, pz + (axis === "z" ? .7 : 0), 1.45, .086, .08, axis === "x" ? 0 : Math.PI / 2, "#a48459"]);
      }
    }
    return pieces;
  }, []);
  return <>
    <Batch entries={rails}><boxGeometry args={[1, 1, 1]} /></Batch>
    {markers.map(([x, z, label, tint, angle]) => <group key={label} position={[x, ground(x, z), z]} rotation={[0, angle, 0]}>
      <Sign label={label} tint={tint} width={1.58} y={1.15} />
    </group>)}
  </>;
}

export default function Woodland({ quality, collected, onLandmark }) {
  const wind = useRef({value:0});
  useFrame((_,dt)=>{if(quality !== "low") wind.current.value += Math.min(.1,dt);});
  return <>
    <color attach="background" args={["#5392ab"]} />
    <fog attach="fog" args={["#aec4bc", 18, 72]} />
    <hemisphereLight args={["#edf8ff", "#919276", 1.13]} />
    <directionalLight castShadow={quality !== "low"} shadow-mapSize-width={quality === "high" ? 2048 : 1024} shadow-mapSize-height={quality === "high" ? 2048 : 1024} shadow-camera-left={-36} shadow-camera-right={36} shadow-camera-top={32} shadow-camera-bottom={-32} shadow-camera-far={110} shadow-autoUpdate={false} shadow-needsUpdate={true} key={quality} shadow-normalBias={.035} shadow-bias={-.00025} color="#ffe3bc" intensity={2.48} position={[-24,31,-19]} />
    <directionalLight color="#c8ddff" intensity={.42} position={[17, 9, -9]} />
    <mesh position={[-21, 24, -75]}><sphereGeometry args={[3.5, 16, 10]} /><meshBasicMaterial color="#fff0bc" fog={false} /></mesh>
    <PaintedSky />
    <Terrain />
    <Wayfinding />
    {trails.map((trail, i) => <Trail key={i} points={trail} width={i === 0 ? 1.43 : i === 3 ? 1.02 : .88} />)}
    <Landscape quality={quality} wind={wind.current} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[22, ground(22, 20) + .06, 20]} scale={[3.7, 1.6, 1]}>
      <circleGeometry args={[1, 28]} /><meshStandardMaterial color="#629b98" roughness={.32} metalness={.08} />
    </mesh>
    {landmarks.map(({ id, x, z, kind, name, color }) => <group key={id} position={[x, ground(x, z), z]} onClick={(event) => { event.stopPropagation(); onLandmark(id); }}>
      {kind === "lab" && <Observatory />}
      {kind === "cabin" && <Cabin color={color} id={id} quality={quality} />}
      {kind === "stone" && <AncientGate />}
      <Sign label={name} x={kind === "cabin" ? -.95 : 0} z={kind === "sign" ? 0 : 1.48} y={kind === "sign" ? 1.30 : .94} tint={kind === "lab" ? "#87c8bd" : id === "meadow" ? "#d5ba70" : "#c49f64"} marker />
    </group>)}
    {crystals.map(([x, z], i) => collected.has(i) ? null : <mesh key={i} position={[x, ground(x, z) + .39, z]} scale={[.22, .47, .22]} rotation={[.1, i * .75, .2]}>
      <octahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#9aebc8" emissive="#43ae86" emissiveIntensity={.65} roughness={.24} />
    </mesh>)}
  </>;
}
