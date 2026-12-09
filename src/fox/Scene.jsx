import { memo, useCallback, useEffect, useRef, useState, Suspense } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Vector3 } from "three";
import Fox from "./Fox.jsx";
import { CatchBurst, Rabbit } from "./animals.jsx";
import { finishRound, nearestLandmark, updatePlayer, updateRabbits } from "./game.js";
import { cameraClearance, ground, landmarks } from "./world.js";
import { createCameraRig, updateCameraRig } from "./cameraRig.js";
import { WoodlandLife } from "./Atmosphere.jsx";
import Woodland from "./Woodland.jsx";
import { adaptBudget, createAdaptiveBudget, createFrameWindow, clearFrameWindow, frameLoopMode, qualityDpr, recordFrame } from "./performance.js";

// Scene children consume the mutable simulation in useFrame. HUD changes do not
// require React to reconcile the static world or rebuild animal meshes.
const StaticWoodland = memo(Woodland);
const FoxView = memo(Fox);
const RabbitView = memo(Rabbit);
const LifeView = memo(WoodlandLife);
const BurstView = memo(CatchBurst);

function projectAhead(camera, player, direction, previous) {
  camera.getWorldDirection(direction);
  let best = .86, id = null;
  const length = Math.hypot(direction.x,direction.z) || 1;
  for (const spot of landmarks) {
    if (spot.kind !== "lab" && spot.kind !== "cabin") continue;
    const dx = spot.x-player.x, dz = spot.z+1.48-player.z, distance = Math.hypot(dx,dz);
    if (distance < 2 || distance > 13) continue;
    const alignment = (dx*direction.x + dz*direction.z)/(length*distance);
    const rank = alignment - .004*distance + (previous === spot.id ? .035 : 0);
    if (rank <= best) continue;
    const dy = ground(spot.x,spot.z)+1.05-player.y-.74;
    if (cameraClearance(player.x,player.y+.74,player.z,dx,dy,dz)<.96) continue;
    best = rank; id = spot.id;
  }
  return id;
}

function RendererStatus({ onFailure }) {
  const gl = useThree(state => state.gl);
  useEffect(() => {
    const canvas = gl.domElement;
    canvas.addEventListener("webglcontextlost", onFailure);
    return () => canvas.removeEventListener("webglcontextlost", onFailure);
  }, [gl, onFailure]);
  return null;
}

function Driver({ game, paused, active, hidden, onUpdate, onReady, onInteract, effective, quality, renderDpr, onPerformanceSample }) {
  const direction = useRef(new Vector3());
  const label = useRef({ due: 0, id: null });
  const rig = useRef(null);
  if (!rig.current) rig.current = createCameraRig();
  const frame = useRef({ timing: createFrameWindow(), frames: 0, last: {} });
  const { camera, size, gl } = useThree();
  const [renderer] = useState(() => {
    const context = gl.getContext();
    const extension = context.getExtension("WEBGL_debug_renderer_info");
    return (extension && context.getParameter(extension.UNMASKED_RENDERER_WEBGL)) ||
      context.getParameter(context.RENDERER) || "WebGL renderer unavailable";
  });
  const skipFrame = useRef(true);
  useEffect(() => {
    skipFrame.current = true;
    clearFrameWindow(frame.current.timing);
  }, [hidden, paused, active, effective, quality, renderDpr]);
  useEffect(() => {
    camera.fov = size.width < 680 ? 55 : 49;
    camera.updateProjectionMatrix();
  }, [camera, size.width]);
  useFrame(({ gl }, delta) => {
    if (hidden) return;
    if (skipFrame.current) {
      skipFrame.current = false;
      return;
    }
    const sample = frame.current;
    ++sample.frames;
    if (sample.frames === 2) onReady();
    if (!paused && active) {
      const elapsed = Math.min(delta, .15);
      const steps = Math.max(1, Math.ceil(elapsed / (1 / 60)));
      for (let i = 0; i < steps; i++) {
        updatePlayer(game, elapsed / steps);
        updateRabbits(game, elapsed / steps);
      }
      game.sound?.tick(game.player, elapsed);
      if (game.round && !game.round.finished) {
        game.round.remaining = Math.max(0, game.round.remaining - delta);
        if (!game.round.remaining) finishRound(game);
      }
      if (game.input.interact) {
        game.input.interact = false;
        if (!game.round) {
          const id = nearestLandmark(game.player);
          if (id) onInteract(id);
        }
      }
    }

    const { player: p, view } = game;
    const pose = updateCameraRig(rig.current, p, view, delta, size.width, active);
    camera.position.set(pose.position.x, pose.position.y, pose.position.z);
    camera.lookAt(pose.aim.x, pose.aim.y, pose.aim.z);
    view.snap = false;

    if (active && !paused) {
      const stats=recordFrame(sample.timing,delta);
      if(stats){
        game.metrics={fps:Math.round(stats.fps),ms:stats.mean.toFixed(1),p95:stats.p95.toFixed(1),
          p99:stats.p99.toFixed(1),frames:stats.count,quality:effective,dpr:gl.getPixelRatio().toFixed(2),
          width:gl.domElement.width,height:gl.domElement.height,renderer,
          calls:gl.info.render.calls,triangles:gl.info.render.triangles,
          geometries:gl.info.memory.geometries,textures:gl.info.memory.textures};
        onPerformanceSample(stats);
      }
    }
    const spot = nearestLandmark(p);
    label.current.due -= delta;
    if (!active || paused || spot || game.round) label.current.id = null;
    else if (label.current.due <= 0) {
      label.current.id = projectAhead(camera, p, direction.current, label.current.id);
      label.current.due = .18;
    }
    const ahead = label.current.id;
    const round = game.round;
    const remaining = round ? Math.ceil(round.remaining) : 0;
    const last = sample.last;
    const score = round?.score ?? 0;
    const finished = round?.finished ?? false;
    if (last.ahead !== ahead || last.spot !== spot || last.remaining !== remaining || last.score !== score || last.finished !== finished ||
        last.crystals !== game.collected.size || last.best !== game.best || last.metrics !== game.metrics) {
      const collected = last.crystals === game.collected.size ? last.collected : new Set(game.collected);
      Object.assign(last, { ahead, spot, remaining, score, finished, crystals: game.collected.size, collected, best: game.best, metrics: game.metrics });
      onUpdate({ ahead, spot, remaining, score, finished, collected, best: game.best, metrics: game.metrics });
    }
  }, -1);
  return null;
}

export default function Scene({ quality, game, active, ready, paused, hidden, collected, onUpdate, onReady, onInteract, onFailure, atmosphere, phone }) {
  const nativeDpr=window.devicePixelRatio||1;
  const mode=`${quality}:${phone}:${nativeDpr}`;
  const [adaptive,setAdaptive]=useState(()=>({...createAdaptiveBudget(phone,nativeDpr),mode}));
  const budget=adaptive.mode===mode?adaptive:{...createAdaptiveBudget(phone,nativeDpr),mode};
  useEffect(()=>{setAdaptive(previous=>previous.mode===mode?previous:{...createAdaptiveBudget(phone,nativeDpr),mode});},[mode,phone,nativeDpr]);
  const effective=quality==="auto"?budget.tier:quality;
  const dpr=quality==="auto"?budget.dpr:qualityDpr(effective,nativeDpr);
  const optimized=new URLSearchParams(window.location.search).get("classicPerf")!=="1";
  const onPerformanceSample=useCallback(stats=>{
    if(quality!=="auto")return;
    setAdaptive(previous=>{
      const current=previous.mode===mode?previous:{...createAdaptiveBudget(phone,nativeDpr),mode};
      return {...adaptBudget(current,stats,phone,nativeDpr),mode};
    });
  },[mode,quality,phone,nativeDpr]);
  const [supported, setSupported] = useState(false);
  useEffect(() => {
    const probe = document.createElement("canvas");
    const context = probe.getContext("webgl2");
    if (!context) {
      onFailure();
      return;
    }
    context.getExtension("WEBGL_lose_context")?.loseContext();
    setSupported(true);
  }, [onFailure]);
  if (!supported) return null;
  return <Canvas shadows={effective !== "low"}
    camera={{ fov: phone ? 53 : 48, near: .11, far: 105 }}
    dpr={dpr}
    frameloop={frameLoopMode({hidden,paused,ready})}
    gl={{ antialias: effective !== "low", powerPreference: effective === "high" ? "high-performance" : "default" }}
    fallback={<a href="/#portfolio">Open Quick Portfolio</a>}
  >
    <RendererStatus onFailure={onFailure} />
    <Suspense fallback={null}>
      <Driver effective={effective} quality={quality} renderDpr={dpr} onPerformanceSample={onPerformanceSample} game={game} active={active} paused={paused} hidden={hidden} onUpdate={onUpdate} onReady={onReady} onInteract={onInteract} />
      <StaticWoodland optimized={optimized} quality={effective} collected={collected} onLandmark={onInteract} atmosphere={atmosphere} paused={paused || hidden} />
      <FoxView game={game} />
      {effective !== "low" && <LifeView game={game} quality={effective} />}
      <BurstView game={game} />
      {game.rabbits.map((rabbit) => <RabbitView rabbit={rabbit} key={rabbit.index} />)}
    </Suspense>
  </Canvas>;
}
