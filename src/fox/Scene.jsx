import { useEffect, useRef, Suspense } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Vector3 } from "three";
import { Fox, Rabbit } from "./animals.jsx";
import { finishRound, nearestLandmark, pounce, updatePlayer, updateRabbits } from "./game.js";
import { blocked, ground } from "./world.js";
import Woodland from "./Woodland.jsx";

function Driver({ game, paused, active, hidden, onUpdate, onReady, onInteract, auto, maxDpr }) {
  const target = useRef(new Vector3());
  const desired = useRef(new Vector3());
  const aim = useRef(new Vector3());
  const frame = useRef({ elapsed: 0, count: 0, frames: 0, ready: false, dpr: maxDpr, complexity: "" });
  const { camera, size, setDpr } = useThree();
  useEffect(() => {
    camera.fov = size.width < 680 ? 55 : 49;
    camera.updateProjectionMatrix();
  }, [camera, size.width]);
  useFrame(({ gl }, delta) => {
    if (hidden) return;
    const sample = frame.current;
    ++sample.frames;
    if (sample.frames === 2) { sample.ready = true; onReady(); }
    if (!paused && active) {
      const dt = Math.min(delta, .045);
      updatePlayer(game, dt);
      updateRabbits(game, dt);
      if (game.round && !game.round.finished) {
        game.round.remaining = Math.max(0, game.round.remaining - delta);
        if (!game.round.remaining) finishRound(game);
      }
      if (game.input.interact) {
        game.input.interact = false;
        if (game.round && !game.round.finished) pounce(game);
        else {
          const id = nearestLandmark(game.player);
          if (id) onInteract(id);
        }
      }
    }

    const { player: p, view } = game;
    const mobile = size.width < 680;
    const d = view.distance * (mobile ? 1.10 : 1);
    const forward = Math.cos(view.pitch);
    const dx = Math.sin(view.yaw) * d * forward, dz = Math.cos(view.yaw) * d * forward;
    let factor = 1;
    for (let t = .15; t <= 1; t += .13) {
      const height = p.y + 1.3 + t * Math.sin(view.pitch) * d;
      if (height < 3.5 && blocked(p.x + dx * t, p.z + dz * t, .1)) {
        factor = Math.max(.16, t - .14);
        break;
      }
    }
    const x = p.x + dx * factor, z = p.z + dz * factor;
    desired.current.set(x, Math.max(ground(x, z) + .85, p.y + 1.3 + Math.sin(view.pitch) * d * factor), z);
    target.current.set(p.x - Math.sin(view.yaw) * 1.25, p.y + 1.05, p.z - Math.cos(view.yaw) * 1.25);
    const smoothing = view.snap ? 1 : 1 - Math.exp(-Math.min(delta, .06) * 8);
    camera.position.lerp(desired.current, smoothing);
    aim.current.lerp(target.current, view.snap ? 1 : Math.min(1, smoothing * 1.25));
    camera.lookAt(aim.current);
    view.snap = false;

    sample.elapsed += delta;
    sample.count++;
    if (sample.elapsed > 2.5) {
      const fps = Math.round(sample.count / sample.elapsed);
      game.metrics = { fps, calls: gl.info.render.calls, triangles: gl.info.render.triangles };
      if (auto && fps < 37 && sample.dpr > .7) {
        sample.dpr = Math.max(.7, sample.dpr - .15);
        setDpr(sample.dpr);
      }
      sample.elapsed = sample.count = 0;
      sample.complexity = JSON.stringify(game.metrics);
    }
    const spot = nearestLandmark(p);
    const round = game.round;
    const remaining = round ? Math.ceil(round.remaining) : 0;
    const key = [spot, remaining, round?.score, round?.finished, game.collected.size, game.best, sample.complexity].join("|");
    if (key !== game.published) {
      game.published = key;
      onUpdate({ spot, remaining, score: round?.score ?? 0, finished: round?.finished ?? false, collected: new Set(game.collected), best: game.best, metrics: game.metrics });
    }
  }, -1);
  return null;
}

const presets = { low: .8, balanced: 1.1, high: 1.55 };

export default function Scene({ quality, game, active, paused, hidden, collected, onUpdate, onReady, onInteract, onFailure }) {
  const phone = window.matchMedia("(pointer: coarse), (max-width: 680px)").matches;
  const effective = quality === "auto" ? (phone ? "low" : "balanced") : quality;
  const dpr = Math.min(window.devicePixelRatio || 1, presets[effective]);
  return <Canvas
    camera={{ fov: phone ? 53 : 48, near: .11, far: 105 }}
    dpr={dpr}
    frameloop={hidden ? "never" : "always"}
    gl={{ antialias: effective !== "low", powerPreference: effective === "high" ? "high-performance" : "default" }}
    fallback={<span>WebGL is unavailable. Open Quick Portfolio to continue.</span>}
    onCreated={({ gl }) => {
      gl.domElement.addEventListener("webglcontextlost", onFailure, { once: true });
    }}
  >
    <Suspense fallback={null}>
      <Driver key={quality} game={game} active={active} paused={paused} hidden={hidden} onUpdate={onUpdate} onReady={onReady} onInteract={onInteract} maxDpr={dpr} auto={quality === "auto"} />
      <Woodland quality={effective} collected={collected} onLandmark={onInteract} />
      <Fox game={game} />
      {game.rabbits.map((rabbit) => <Rabbit rabbit={rabbit} key={rabbit.index} />)}
    </Suspense>
  </Canvas>;
}
