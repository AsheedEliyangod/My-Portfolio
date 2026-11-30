import { useEffect, useRef, Suspense } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Vector3 } from "three";
import Fox from "./Fox.jsx";
import { CatchBurst, Rabbit } from "./animals.jsx";
import { finishRound, nearestLandmark, pounce, updatePlayer, updateRabbits } from "./game.js";
import { cameraClearance, ground } from "./world.js";
import Woodland from "./Woodland.jsx";

function Driver({ game, paused, active, hidden, onUpdate, onReady, onInteract, auto, maxDpr }) {
  const target = useRef(new Vector3());
  const cameraFraction = useRef(1);
  const followHeight = useRef(0);
  const lookAhead = useRef(.78);
  const desired = useRef(new Vector3());
  const aim = useRef(new Vector3());
  const frame = useRef({ elapsed: 0, count: 0, frames: 0, ready: false, dpr: maxDpr, last: {} });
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
      const elapsed = Math.min(delta, .15);
      const steps = Math.max(1, Math.ceil(elapsed / (1 / 60)));
      for (let i = 0; i < steps; i++) {
        updatePlayer(game, elapsed / steps);
        updateRabbits(game, elapsed / steps);
      }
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
    const yaw = active ? view.yaw : -1.55;
    const forward = Math.cos(view.pitch);
    const dx = Math.sin(yaw) * d * forward, dz = Math.cos(yaw) * d * forward;
    const dt = Math.min(delta, .1);
    const rise = Math.sin(view.pitch) * d;
    const floor = ground(p.x, p.z);
    const desiredHeight = floor + (p.y - floor) * .45;
    const smoothing = view.snap ? 1 : 1 - Math.exp(-dt * 10);
    followHeight.current += (desiredHeight - followHeight.current) * smoothing;
    const height = followHeight.current;
    const clearance = cameraClearance(p.x, height + 1.25, p.z, dx, rise, dz);
    const clipped = clearance < cameraFraction.current;
    cameraFraction.current = view.snap || clipped ? clearance : cameraFraction.current + (clearance - cameraFraction.current) * (1 - Math.exp(-dt * 4));
    const factor = cameraFraction.current;
    const x = p.x + dx * factor, z = p.z + dz * factor;
    desired.current.set(x, Math.max(ground(x, z) + .85, height + 1.25 + rise * factor), z);
    const heading = p.engaged ? p.angle : p.look;
    const lead = Math.min(.78 + .09 * Math.min(p.speed, 7.7), d * factor * .25);
    lookAhead.current += (lead - lookAhead.current) * (view.snap ? 1 : -Math.expm1(-dt * 7));
    target.current.set(p.x + Math.sin(heading) * lookAhead.current, height + 1.08, p.z + Math.cos(heading) * lookAhead.current);
    if (!active) target.current.z -= 1.65;
    camera.position.lerp(desired.current, smoothing);
    const actual = camera.position;
    const cx = actual.x-p.x, cy = actual.y-height-1.25, cz = actual.z-p.z;
    const safe = cameraClearance(p.x,height+1.25,p.z,cx,cy,cz);
    if (safe < 1) actual.set(p.x+cx*safe,height+1.25+cy*safe,p.z+cz*safe);
    aim.current.lerp(target.current, view.snap ? 1 : -Math.expm1(-dt * 12.5));
    camera.lookAt(aim.current);
    view.snap = false;

    sample.elapsed += delta;
    sample.count++;
    if (sample.elapsed > 2.5) {
      const fps = Math.round(sample.count / sample.elapsed);
      game.metrics = { fps, ms: Math.round(sample.elapsed * 1000 / sample.count), calls: gl.info.render.calls, triangles: gl.info.render.triangles };
      if (auto && fps < 37 && sample.dpr > .7) {
        sample.dpr = Math.max(.7, sample.dpr - .15);
        setDpr(sample.dpr);
      }
      sample.elapsed = sample.count = 0;
    }
    const spot = nearestLandmark(p);
    const round = game.round;
    const remaining = round ? Math.ceil(round.remaining) : 0;
    const last = sample.last;
    const score = round?.score ?? 0;
    const finished = round?.finished ?? false;
    if (last.spot !== spot || last.remaining !== remaining || last.score !== score || last.finished !== finished ||
        last.crystals !== game.collected.size || last.best !== game.best || last.metrics !== game.metrics) {
      const collected = last.crystals === game.collected.size ? last.collected : new Set(game.collected);
      Object.assign(last, { spot, remaining, score, finished, crystals: game.collected.size, collected, best: game.best, metrics: game.metrics });
      onUpdate({ spot, remaining, score, finished, collected, best: game.best, metrics: game.metrics });
    }
  }, -1);
  return null;
}

const presets = { low: .8, balanced: 1.1, high: 1.55 };

export default function Scene({ quality, game, active, paused, hidden, collected, onUpdate, onReady, onInteract, onFailure }) {
  const phone = window.matchMedia("(pointer: coarse), (max-width: 680px)").matches;
  const effective = quality === "auto" ? (phone ? "low" : "balanced") : quality;
  const dpr = Math.min(window.devicePixelRatio || 1, presets[effective]);
  return <Canvas shadows={effective !== "low"}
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
      <CatchBurst game={game} />
      {game.rabbits.map((rabbit) => <Rabbit rabbit={rabbit} key={rabbit.index} />)}
    </Suspense>
  </Canvas>;
}
