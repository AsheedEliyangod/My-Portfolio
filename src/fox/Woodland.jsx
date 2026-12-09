import { Windmill, LanternPool } from "./Atmosphere.jsx";
import { useFrame, useLoader } from "@react-three/fiber";
import { TextureLoader, BackSide, DoubleSide, RepeatWrapping, NoColorSpace, BufferAttribute, MeshLambertMaterial } from "three";
import { tree, undergrowth, observatory, gate } from "./scenery.js";
import { memo, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { BoxGeometry, Color, CanvasTexture, SRGBColorSpace, Matrix4, Object3D, PlaneGeometry, Float32BufferAttribute, CatmullRomCurve3, Vector3, BufferGeometry } from "three";
import { crystals, ground, grove, landmarks, randomSeed, trails } from "./world.js";
import { canDress, pondRadius, waterPoint } from "./visualLayout.js";
import { PondSurface } from "./Water.jsx";
import { atmosphereMoods, atmosphereBudget, defaultAtmosphere } from "./atmosphere.js";
import { useCinematicSky, Pollen } from "./Cinematic.jsx";
import { detailPlacements, signDimensions, railSpan } from "./detailLayout.js";
import { forestTree } from "./forestModels.js";
import { placeForest } from "./forestLayout.js";
import Architecture from "./Architecture.jsx";
import { indexStaticMesh, forestSectors } from "./meshIndex.js";

const green = new Color("#627c43");
const dark = new Color("#354e36");
const gold = new Color("#a0a05c");
const packedSoil = new Color("#96744c");
const lightSoil = new Color("#c8a77b");

function Terrain({ quality }) {
  const brush = useLoader(TextureLoader, "/woodland/brush.jpg");
  brush.wrapS = brush.wrapT = RepeatWrapping; brush.repeat.set(40,40); brush.colorSpace = SRGBColorSpace; brush.anisotropy = quality === "high" ? 8 : quality === "balanced" ? 4 : 1;
  const bump=useMemo(()=>{
    const copy=brush.clone(); copy.colorSpace=NoColorSpace; copy.needsUpdate=true; return copy;
  },[brush]);
  useEffect(()=>()=>bump.dispose(),[bump]);
  bump.repeat.copy(brush.repeat); bump.anisotropy=brush.anisotropy;
  const geometry = useMemo(() => {
    const plane = new PlaneGeometry(95, 95, quality === "low" ? 104 : 160, quality === "low" ? 104 : 160);
    plane.rotateX(-Math.PI / 2);
    const points = plane.attributes.position;
    const colors = [];
    const color = new Color(), wetEarth = new Color("#6f7150");
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i);
      const z = points.getZ(i);
      const fringe = Math.max(0, Math.abs(x) - 29, Math.abs(z) - 26);
      const noise = Math.sin(x * .42 + z * .33) * Math.cos(z * .3);
      points.setY(i, ground(x, z) + fringe * (.22 + noise * .13));
      const grain = Math.sin(x * 3.9 + z * 1.7) * Math.sin(z * 4.2 + x);
      const patch = Math.sin(x * .19 - z * .21) * .39 + noise * .30 + grain * .19 + Math.sin(x*.87+z*.56)*.12;
      color.copy(green).lerp(patch > 0 ? gold : dark, Math.abs(patch) * .63);
      let shade = 0;
      for (const [tx, tz] of grove) {
        const distance = (x - tx - .9) ** 2 + (z - tz - .6) ** 2;
        if (distance < 15) shade = Math.max(shade, (1 - distance / 15) * .47);
      }
      color.lerp(dark, shade);
      const shore=pondRadius(x,z);
      if (shore<1.45) color.lerp(wetEarth,Math.max(0,Math.min(1,1-(shore-1)*2.2))*.55);
      colors.push(color.r, color.g, color.b);
    }
    plane.setAttribute("color", new Float32BufferAttribute(colors, 3));
    plane.computeVertexNormals();
    return plane;
  }, [quality]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  return <mesh receiveShadow geometry={geometry}><meshStandardMaterial map={brush} bumpMap={quality !== "low" ? bump : null} bumpScale={.028} vertexColors roughness={.95} /></mesh>;
}

function Trail({ points, width }) {
  const brush = useLoader(TextureLoader, "/woodland/brush.jpg");
  const geometry = useMemo(() => {
    const curve = new CatmullRomCurve3(points.map(([x, z]) => new Vector3(x, 0, z)));
    const coords = [];
    const indices = [];
    const colors = [];
    const pigment = new Color();
    const lanes = [-1, -.82, -.52, 0, .52, .82, 1];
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
        pigment.copy(packedSoil).lerp(lightSoil, .40 + Math.cos(i * .31 + side * .8) * .20 + Math.cos(i*1.3+side*8)*.08);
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
    for (let j=0; j<coords.length; j+=3) uv.push(coords[j]/95+.5, .5-coords[j+2]/95);
    result.setAttribute("uv", new Float32BufferAttribute(uv,2));
    result.setIndex(indices);
    result.computeVertexNormals();
    return result;
  }, [points, width]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh receiveShadow geometry={geometry}><meshStandardMaterial map={brush} vertexColors roughness={.98} side={2} transparent depthWrite={false} /></mesh>;
}

function Batch({ entries, children, painted = false, casts = false, breeze, twoSided = false, soft = false, surface, origin = [0, 0, 0], geometry, material }) {
  const mesh = useRef();
  useLayoutEffect(() => {
    const object = new Object3D();
    const matrix = new Matrix4();
    const color = new Color();
    entries.forEach(([x, y, z, sx, sy, sz, angle, tint, slope = 0], index) => {
      object.position.set(x, y, z);
      object.scale.set(sx, sy, sz);
      object.rotation.set(0, angle, slope, "YXZ");
      object.updateMatrix();
      mesh.current.setMatrixAt(index, matrix.copy(object.matrix));
      mesh.current.setColorAt(index, color.set(tint));
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.instanceColor.needsUpdate = true;
    mesh.current.computeBoundingSphere();
  }, [entries,geometry,material]);
  return <instancedMesh castShadow={casts} receiveShadow ref={mesh} args={[geometry, material, entries.length]} position={origin}>
    {children}{!material && <meshLambertMaterial key={breeze ? "wind" : "still"} {...breeze} vertexColors={painted} flatShading={!soft} side={twoSided ? 2 : 0} {...surface} />}
  </instancedMesh>;
}

const Landscape = memo(function Landscape({ quality, wind, optimized }) {
  const batches = useMemo(() => {
    const random = randomSeed(54);
    const {trees,foreground,background,fungi}=placeForest(quality,random);
    const rocks = [], flowers = [], grass = [], shrubs = [], reeds = [], litter = [];
    for (let i = 0; i < (quality === "low" ? 450 : quality === "high" ? 1750 : 1230); i++) {
      const center = [[-4, 9], [5, 5], [11, 10], [19, 12], [-17, -4.2], [4, -12]][Math.floor(i / 3) % 6];
      const x = i % 3 ? (random() - .5) * 59 : center[0] + (random() - .5) * 7;
      const z = i % 3 ? (random() - .5) * 53 : center[1] + (random() - .5) * 6;
      if (!canDress(x,z)) continue;
      const y = ground(x, z), spin = random() * 6;

      if (i % 23 === 0) {
        shrubs.push([x,y+.17,z,.43,.29,.38,spin,"#e3e8c7"]);
        shrubs.push([x+.23,y+.13,z+.12,.32,.22,.30,spin+.8,"#f1edcf"]);
      }
      if (i % 11 === 0) rocks.push([x, y + .09, z, .22 + random() * .18, .13 + random() * .085, .21, spin, i % 2 ? "#8b8a76" : "#777a6d"]);
      else if (i % 3 === 0) flowers.push([x,y,z,.8, .72 + random()*.52, .8,spin,"#fff9eb"]);
      const tuft=.65+random()*.59;
      grass.push([x,y,z,tuft,.62+random()*.38,tuft,spin,i%3 ? "#eee9cb" : "#fffef9"]);
      if(i%4===0) litter.push([x,y+.018,z,.09+random()*.08,.022,.05,spin,i%2?"#8d6942":"#a18c58"]);
    }
    for(let i=0;i<(quality === "low" ? 24 : 48);i++) {
      const a=i*2.399, r=1.04+random()*.15, [x,,z]=waterPoint(r,a);
      if (!canDress(x,z,1.0,true)) continue;
      const y=ground(x,z), spin=random()*6;
      reeds.push([x,y,z,.65,.85+random()*.45,.72,spin,"#dedcb8"]);
      if(i%3===0) rocks.push([x,y+.055,z,.15+random()*.16,.10,.17,spin,"#817e68"]);
    }
    const details=detailPlacements(quality);
    rocks.push(...details.pebble);litter.push(...details.leaf);flowers.push(...details.bloom);
    return { trees, foreground, background, rocks, flowers, grass, fungi, shrubs, reeds, litter, ferns:details.fern };
  }, [quality]);

  const classic=new URLSearchParams(window.location.search).get("classicForest")==="1";
  const sectors=optimized&&quality!=="low"?4:1;
  return <>
    {classic ? batches.trees.map((entries, i) => <PaintedBatch key={i} entries={entries} kind={i} detailed={quality === "high"} reduced={quality === "low"} wind={quality !== "low" ? wind : null} casts />) : <>
      {batches.foreground.map((entries,i)=>entries.length>0&&<ForestBatch key={`near-${i}`} entries={entries} species={i} quality={quality} variant={0} wind={quality!=="low"?wind:null} sectors={sectors} optimized={optimized} />)}
      {batches.background.map((entries,i)=>entries.length>0&&<ForestBatch key={`far-${i}`} entries={entries} species={i} quality="low" variant={1} sectors={sectors} optimized={optimized} />)}
    </>}
    <PaintedBatch entries={batches.shrubs} kind="shrub" reduced={quality === "low"} />
    {batches.ferns.length>0 && <PaintedBatch entries={batches.ferns} kind="fern" reduced={quality === "low"} wind={quality !== "low" ? wind : null} />}
    <Batch entries={batches.rocks}><dodecahedronGeometry args={[1, 1]} /></Batch>
    <Batch entries={batches.litter}><octahedronGeometry args={[1,0]} /></Batch>
    <PaintedBatch entries={batches.reeds} kind="reed" wind={quality !== "low" ? wind : null} />
    <PaintedBatch entries={batches.flowers} kind="flowers" wind={quality !== "low" ? wind : null} />
    <PaintedBatch entries={batches.grass} kind="grass" wind={quality !== "low" ? wind : null} />
    <PaintedBatch entries={batches.fungi} kind="mushroom" />
  </>;
});

function forestGeometry(data,optimized) {
  const geometry=new BufferGeometry();
  const indexed=optimized?indexStaticMesh(data):null;
  for(const [name,values] of Object.entries(indexed?.attributes??data))geometry.setAttribute(name,new Float32BufferAttribute(values,name==="uv"?2:3));
  if(indexed)geometry.setIndex(new BufferAttribute(indexed.indices,1));
  geometry.computeBoundingSphere();
  // Include the maximum small foliage wind offset in the culling bounds.
  geometry.boundingSphere.radius+=.015;
  return geometry;
}
function ForestBatch({entries,species,quality,variant,wind,sectors,optimized}) {
  const [barkMap,leafMap]=useLoader(TextureLoader,[
    `/woodland/forest/${species===2?"birch":"bark"}.jpg`,
    `/woodland/forest/${species===0?"needles":"broadleaf"}.png`
  ]);
  barkMap.colorSpace=leafMap.colorSpace=SRGBColorSpace;
  if(barkMap.wrapS!==RepeatWrapping||barkMap.wrapT!==RepeatWrapping){
    barkMap.wrapS=barkMap.wrapT=RepeatWrapping;barkMap.needsUpdate=true;
  }
  const parts=useMemo(()=>{
    const model=forestTree(species,quality,variant);
    return [forestGeometry(model.bark,optimized),forestGeometry(model.leaves,optimized)];
  },[species,quality,variant,optimized]);
  useEffect(()=>()=>parts.forEach(g=>g.dispose()),[parts]);
  const breeze=useMemo(()=>wind?{
    customProgramCacheKey:()=>"forest-leaf-wind-v1",
    onBeforeCompile(shader){
      shader.uniforms.forestTime=wind;
      shader.vertexShader="uniform float forestTime;\n"+shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nfloat phase=dot(instanceMatrix[3].xz,vec2(.47,.31)); transformed.xz+=vec2(1.,.45)*max(0.,position.y-.35)*.014*sin(forestTime*1.35+phase+position.y*3.);");
    }
  }:undefined,[wind]);
  // All sectors of a species/LOD share the two geometries and materials.
  // Meshes retain independent bounds; shadow culling uses the light's camera.
  const materials=useMemo(()=>{
    const bark=new MeshLambertMaterial({map:barkMap,vertexColors:true});
    const leaf=new MeshLambertMaterial({map:leafMap,vertexColors:true,side:DoubleSide,alphaTest:variant===1?.24:.34});
    if(breeze)Object.assign(leaf,breeze);
    return [bark,leaf];
  },[barkMap,leafMap,variant,breeze]);
  useEffect(()=>()=>materials.forEach(m=>m.dispose()),[materials]);
  const chunks=useMemo(()=>forestSectors(entries,sectors),[entries,sectors]);
  return <>{chunks.map((chunk,i)=><group key={i}>
    <Batch entries={chunk} casts geometry={parts[0]} material={materials[0]} />
    <Batch entries={chunk} casts geometry={parts[1]} material={materials[1]} />
  </group>)}</>;
}

function PaintedBatch({ entries, kind, casts, wind, detailed = false, reduced = false }) {
  const breeze = useMemo(() => {
    if (!wind) return undefined;
    const tree = typeof kind === "number";
    return {
      customProgramCacheKey: () => tree ? "woodland-wind-tree" : "woodland-wind-ground",
      onBeforeCompile(shader) {
        shader.uniforms.windTime = wind;
        shader.uniforms.windBase = {value: tree ? .38 : .018};
        shader.uniforms.windAmount = {value: tree ? .018 : .16};
        shader.vertexShader = "uniform float windTime, windBase, windAmount;\n" + shader.vertexShader.replace("#include <begin_vertex>",
          "#include <begin_vertex>\nvec2 patchPos=instanceMatrix[3].xz; float phase=dot(patchPos,vec2(.47,.31)); float sway=sin(windTime*1.3+phase)+.32*sin(windTime*2.4-phase*.7); transformed.xz+=vec2(1.,.32)*max(0.,position.y-windBase)*windAmount*sway;");
      }
    };
  },[wind,kind]);
  const geometry = useMemo(() => typeof kind === "number" ? tree(kind,detailed,reduced) : undergrowth(kind,reduced), [kind,detailed,reduced]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <Batch entries={entries} casts={casts} painted breeze={breeze} soft={typeof kind === "number" || kind === "mushroom" || kind === "shrub"} twoSided={kind === "grass" || kind === "reed" || kind === "flowers" || kind === "fern" || kind === "shrub"}><primitive object={geometry} attach="geometry" /></Batch>;
}

function AncientGate({ grain }) {
  const geometry = useMemo(gate, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh castShadow receiveShadow geometry={geometry}><meshStandardMaterial vertexColors roughness={.93} bumpMap={grain} bumpScale={.035} /></mesh>;
}

function Observatory({ grain }) {
  const geometry = useMemo(observatory, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={.69} bumpMap={grain} bumpScale={.012} /></mesh>;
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

function Cabin({ color, id, quality, grain }) {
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
    // Stone courses and framed side windows: all trim stays within the existing collider footprint.
    for(const side of [-1,1]) {
      for(let row=0;row<2;row++) for(let col=0;col<6;col++) {
        parts.push([[side*1.47,.14+row*.105,-1.70+col*.43],[.09,.098,.39],col%2?"#858271":"#9b9380"]);
      }
      for(let k=0;k<2;k++) {
        const z=-1.27+k*1.18;
        parts.push([[side*1.465,1.44,z],[.085,.77,.70],"#523d32"],
          [[side*1.515,1.44,z],[.035,.58,.53],"#d0bb80"],
          [[side*1.54,1.44,z],[.045,.62,.045],"#6b513c"],
          [[side*1.54,1.44,z],[.045,.045,.58],"#6b513c"],
          [[side*1.49,1.02,z],[.15,.085,.79],"#80644b"]);
      }
      parts.push([[side*1.475,2.21,-.55],[.10,.11,2.47],"#66503d"]);
    }
    for(let col=0;col<6;col++) parts.push([[-1.17+col*.47,.18,.905],[.43,.11,.08],col%2?"#817c6d":"#9a907e"]);
    // Finish the rear elevation and add recessed-looking front door joinery.
    for(const side of [-1,1]) {
      parts.push([[side*1.35,1.26,-1.82],[.11,2.18,.09],"#634b39"],
        [[side*.71,1.43,-1.83],[.69,.72,.09],"#5b4638"],
        [[side*.71,1.43,-1.886],[.53,.54,.035],"#b6aa80"],
        [[side*.71,1.43,-1.91],[.045,.56,.04],"#6d5039"],
        [[side*.71,1.43,-1.91],[.56,.045,.04],"#6d5039"]);
    }
    parts.push([[0,2.19,-1.82],[2.73,.10,.10],"#65503e"],[[0,.35,-1.82],[2.73,.11,.09],"#645141"]);
    for(let j=0;j<5;j++)parts.push([[-.30+j*.15,1.02,.833],[.021,1.60,.014],"#4d3528"]);
    parts.push([[0,.42,.837],[.77,.085,.035],"#74503a"],[[0,1.63,.837],[.77,.085,.035],"#74503a"]);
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
    <mesh castShadow receiveShadow geometry={geometry}><meshStandardMaterial roughness={.84} vertexColors bumpMap={grain} bumpScale={.018} /></mesh>
    {id === "curveshot" && <MillRotor moving={quality !== "low"} />}
    {quality !== "low" && (id === "curveshot" || id === "lost-light-1") && <LanternPool />}
  </group>;
}

function Sign({ label, x = 0, z = 0, y = 1.22, width = 1.82, tint = "#846648", marker = false }) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512; canvas.height = 128;
    const ctx = canvas.getContext("2d");
    const wood=ctx.createLinearGradient(0,0,0,128);
    wood.addColorStop(0,"#503c2a"); wood.addColorStop(.45,"#35291e"); wood.addColorStop(1,"#4a3425");
    ctx.fillStyle=wood; ctx.fillRect(0,0,512,128);
    const random=randomSeed(470);
    for(let i=0;i<55;i++) {
      ctx.strokeStyle=i%3?"rgba(198,155,102,.12)":"rgba(18,13,8,.2)";
      ctx.lineWidth=.8+random()*1.6; const y=random()*128;
      ctx.beginPath(); ctx.moveTo(0,y); ctx.bezierCurveTo(150,y+random()*6,310,y-random()*6,512,y); ctx.stroke();
    }
    ctx.strokeStyle = tint;
    ctx.lineWidth = 4;
    ctx.strokeRect(9, 9, 494, 110);
    ctx.fillStyle="#c3a06a"; for(const x of [22,490]) for(const y of [21,107]) {ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fill();}
    ctx.fillStyle = "#fff0c8";
    ctx.font = "bold 45px Georgia";
    ctx.textAlign = "center";
    ctx.shadowColor="#140e09";ctx.shadowBlur=3;ctx.shadowOffsetY=2;
    ctx.fillText(label, 256, 79, 462);
    const result = new CanvasTexture(canvas);
    result.colorSpace = SRGBColorSpace;
    return result;
  }, [label, tint]);
  useEffect(() => () => texture.dispose(), [texture]);
  const board=signDimensions(width,y);
  return <>
    <Box position={[x, board.postHeight / 2, z]} size={[.11, board.postHeight, .12]} color="#694f36" />
    {marker && <mesh position={[x, y + board.height*.5 + .13, z]} scale={[.065, .10, .065]}><octahedronGeometry /><meshBasicMaterial color="#ffe6a8" /></mesh>}
    <Box position={[x,y,z+board.center]} size={[width,board.height,board.depth]} color="#543d29" />
    <mesh position={[x,y,z+board.front]}>
      <planeGeometry args={[width*.985,board.height*.97]} /><meshBasicMaterial map={texture} />
    </mesh>
    <mesh position={[x,y,z+board.back]} rotation={[0,Math.PI,0]}>
      <planeGeometry args={[width*.985,board.height*.97]} /><meshBasicMaterial map={texture} />
    </mesh>
  </>;
}

const markers = [
  [-6.1, -4.2, "Project Village", "#cb9662", -.13],
  [5.7, -10.8, "AI Laboratory", "#92cbb9", .13],
  [6.7, 5.5, "Rabbit Meadow", "#cfba7d", -.26],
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
        pieces.push([px,py+.865,pz,.137,.062,.14,0,"#a3825b"]);
        if(i+1<count) {
          const rail=railSpan(px,pz,px+(axis==="x"?1.4:0),pz+(axis==="z"?1.4:0));
          pieces.push([rail.x,rail.y,rail.z,rail.length+.035,.10,.085,rail.yaw,"#a48459",rail.slope]);
        }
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

// Deterministic tileable micro-surface, no new downloaded textures.
function architectureGrain() {
  const canvas=document.createElement("canvas");canvas.width=canvas.height=128;
  const ctx=canvas.getContext("2d"), image=ctx.createImageData(128,128);
  const random=randomSeed(913);
  for(let y=0;y<128;y++) for(let x=0;x<128;x++) {
    const u=x*Math.PI/64,v=y*Math.PI/64;
    const h=127+21*Math.sin(u*5+2*Math.sin(v*3))+12*Math.cos(v*7+u*3)+random()*21;
    const i=(y*128+x)*4;image.data[i]=image.data[i+1]=image.data[i+2]=h;image.data[i+3]=255;
  }
  ctx.putImageData(image,0,0);
  const texture=new CanvasTexture(canvas);texture.colorSpace=NoColorSpace;texture.wrapS=texture.wrapT=RepeatWrapping;texture.repeat.set(3,3);return texture;
}
function Crystal({x,z,index,quality,paused}) {
  const node=useRef(), elapsed=useRef(0);
  const y=ground(x,z)+.39;
  useFrame((_,dt)=>{
    if(quality==="low"||paused)return;
    elapsed.current+=Math.min(.1,dt);
    node.current.position.y=y+Math.sin(elapsed.current*1.8+index)*.045;
    node.current.rotation.y=index*.75+elapsed.current*.34;
  });
  return <group ref={node} position={[x,y,z]} rotation={[.1,index*.75,.2]}>
    <mesh scale={[.22,.47,.22]}><octahedronGeometry args={[1,0]} /><meshStandardMaterial color="#9aebc8" emissive="#43ae86" emissiveIntensity={.65} roughness={.24} /></mesh>
    {quality!=="low" && <mesh scale={[.237,.487,.237]}><octahedronGeometry args={[1,0]} /><meshBasicMaterial color="#c5ffdc" transparent opacity={.10} depthWrite={false} side={BackSide} /></mesh>}
  </group>;
}

export default function Woodland({ quality, collected, onLandmark, atmosphere = defaultAtmosphere, paused = false, optimized = true }) {
  const mood=atmosphere.mood, look=atmosphereMoods[mood]??atmosphereMoods.golden;
  const sky=useCinematicSky(quality,mood);
  const budget=atmosphereBudget(quality,mood,atmosphere.motion);
  const grain=useMemo(architectureGrain,[]);
  useEffect(()=>()=>grain.dispose(),[grain]);
  const detailMap=quality==="low"?null:grain;
  const classicArchitecture=new URLSearchParams(window.location.search).get("classicArchitecture")==="1";
  const wind = useRef({value:0});
  useFrame((_,dt)=>{if(quality !== "low"&&!paused) wind.current.value += Math.min(.1,dt);});
  return <>
    {sky ? <primitive attach="background" object={sky} /> : <color attach="background" args={["#b1c3b1"]} />}
    <fog attach="fog" args={[look.fog, look.near, look.far]} />
    <hemisphereLight args={[look.skyFill, look.groundFill, look.fillIntensity]} />
    <directionalLight castShadow={quality !== "low"} shadow-mapSize-width={quality === "high" ? 2048 : 1536} shadow-mapSize-height={quality === "high" ? 2048 : 1536} shadow-camera-left={-36} shadow-camera-right={36} shadow-camera-top={32} shadow-camera-bottom={-32} shadow-camera-far={110} shadow-autoUpdate={false} shadow-needsUpdate={true} key={quality+":"+mood} shadow-normalBias={.035} shadow-bias={-.00025} color={look.key} intensity={look.keyIntensity} position={look.sunPosition} />
    <directionalLight color={look.bounce} intensity={look.bounceIntensity} position={[17, 9, -9]} />
    {!sky && <><mesh position={[-21, 24, -75]}><sphereGeometry args={[3.5, 16, 10]} /><meshBasicMaterial color="#fff0bc" fog={false} /></mesh><PaintedSky /></>}
    <Terrain quality={quality} />
    <Wayfinding />
    {trails.map((trail, i) => <Trail key={i} points={trail} width={i === 0 ? 1.43 : i === 3 ? 1.02 : .88} />)}
    <Landscape quality={quality} wind={wind.current} optimized={optimized} />
    <PondSurface quality={quality} sky={budget.reflection?sky:null} reflection={look.waterReflection} motion={atmosphere.motion} paused={paused} classic={mood==="original"} />
    <Pollen quality={quality} mood={mood} motion={atmosphere.motion} paused={paused} />
    {landmarks.map(spot => {const { id, x, z, kind, name, color }=spot; return <group key={id} position={[x, ground(x, z), z]} onClick={(event) => { event.stopPropagation(); onLandmark(id); }}>
      {classicArchitecture ? <>
        {kind === "lab" && <Observatory grain={detailMap} />}
        {kind === "cabin" && <Cabin color={color} id={id} quality={quality} grain={detailMap} />}
        {kind === "stone" && <AncientGate grain={detailMap} />}
      </> : kind !== "sign" && <Architecture spot={spot} quality={quality} optimized={optimized}>
        {id === "curveshot" && <MillRotor moving={quality !== "low"&&!paused} />}
      </Architecture>}
      <Sign label={name} x={kind === "cabin" ? -.95 : 0} z={kind === "sign" ? 0 : 1.48} y={kind === "sign" ? 1.30 : .94} tint={kind === "lab" ? "#87c8bd" : id === "meadow" ? "#d5ba70" : "#c49f64"} marker />
    </group>;})}
    {crystals.map(([x,z],i)=>collected.has(i)?null:<Crystal key={i} x={x} z={z} index={i} quality={quality} paused={paused} />)}
  </>;
}
