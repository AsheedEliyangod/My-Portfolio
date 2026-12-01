import { useEffect, useRef, useState, Suspense } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Vector3 } from "three";
import Fox from "./Fox.jsx";
import { CatchBurst, Rabbit } from "./animals.jsx";
import { finishRound, nearestLandmark, pounce, updatePlayer, updateRabbits } from "./game.js";
import { cameraClearance, ground, landmarks } from "./world.js";
import { WoodlandLife } from "./Atmosphere.jsx";
import Woodland from "./Woodland.jsx";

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

function Driver({ game, paused, active, hidden, onUpdate, onReady, onInteract, auto, maxDpr, effective, reduceEffects }) {
  const direction = useRef(new Vector3());
  const label = useRef({ due: 0, id: null });
  const target = useRef(new Vector3());
  const cameraFraction = useRef(1);
  const followHeight = useRef(0);
  const lookAhead = useRef(.78);
  const desired = useRef(new Vector3());
  const aim = useRef(new Vector3());
  const frame = useRef({ elapsed: 0, count: 0, frames: 0, slowWindows: 0, dpr: maxDpr, last: {} });
  const { camera, size, setDpr, gl } = useThree();
  const [renderer] = useState(() => {
    const context = gl.getContext();
    const extension = context.getExtension("WEBGL_debug_renderer_info");
    return (extension && context.getParameter(extension.UNMASKED_RENDERER_WEBGL)) ||
      context.getParameter(context.RENDERER) || "WebGL renderer unavailable";
  });
  const skipFrame = useRef(true);
  useEffect(() => {
    skipFrame.current = true;
    frame.current.elapsed = frame.current.count = frame.current.slowWindows = 0;
  }, [hidden, paused, active, effective]);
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
    const clearance = cameraClearance(p.x, height + .89, p.z, dx, rise, dz);
    const clipped = clearance < cameraFraction.current;
    cameraFraction.current = view.snap || clipped ? clearance : cameraFraction.current + (clearance - cameraFraction.current) * (1 - Math.exp(-dt * 4));
    const factor = cameraFraction.current;
    const x = p.x + dx * factor, z = p.z + dz * factor;
    desired.current.set(x, Math.max(ground(x, z) + .63, height + .89 + rise * factor), z);
    const heading = p.engaged ? p.angle : p.look;
    const lead = Math.min(.63 + .085 * Math.min(p.speed, 7.7), d * factor * .25);
    lookAhead.current += (lead - lookAhead.current) * (view.snap ? 1 : -Math.expm1(-dt * 7));
    target.current.set(p.x + Math.sin(heading) * lookAhead.current, height + .79, p.z + Math.cos(heading) * lookAhead.current);
    if (!active) target.current.z -= 1.65;
    camera.position.lerp(desired.current, smoothing);
    const actual = camera.position;
    const cx = actual.x-p.x, cy = actual.y-height-.89, cz = actual.z-p.z;
    const safe = cameraClearance(p.x,height+.89,p.z,cx,cy,cz);
    if (safe < 1) actual.set(p.x+cx*safe,height+.89+cy*safe,p.z+cz*safe);
    aim.current.lerp(target.current, view.snap ? 1 : -Math.expm1(-dt * 12.5));
    camera.lookAt(aim.current);
    view.snap = false;

    if (active && !paused) {
      sample.elapsed += delta;
      sample.count++;
      if (sample.elapsed >= 2.5) {
        const fps = Math.round(sample.count / sample.elapsed);
        const ms = (sample.elapsed * 1000 / sample.count).toFixed(1);
        game.metrics = { fps, ms, quality: effective, dpr: gl.getPixelRatio().toFixed(2),
          renderer, calls: gl.info.render.calls, triangles: gl.info.render.triangles };
        sample.slowWindows = fps < 37 ? sample.slowWindows + 1 : 0;
        if (auto && sample.slowWindows >= 2) {
          if (sample.dpr > .7) {
            sample.dpr = Math.max(.7, sample.dpr - .15);
            setDpr(sample.dpr);
          } else if (effective !== "low") {
            reduceEffects(true);
          }
          sample.slowWindows = 0;
        }
        sample.elapsed = sample.count = 0;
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

const presets = { low: .8, balanced: 1.1, high: 1.55 };

export default function Scene({ quality, game, active, paused, hidden, collected, onUpdate, onReady, onInteract, onFailure }) {
  const phone = window.matchMedia("(pointer: coarse), (max-width: 680px)").matches;
  const [constrained, reduceEffects] = useState(false);
  const effective = quality === "auto" ? (phone || constrained ? "low" : "balanced") : quality;
  const dpr = Math.min(window.devicePixelRatio || 1, presets[effective]);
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
    frameloop={hidden ? "never" : "always"}
    gl={{ antialias: effective !== "low", powerPreference: effective === "high" ? "high-performance" : "default" }}
    fallback={<a href="/#portfolio">Open Quick Portfolio</a>}
  >
    <RendererStatus onFailure={onFailure} />
    <Suspense fallback={null}>
      <Driver reduceEffects={reduceEffects} key={quality + effective} effective={effective} game={game} active={active} paused={paused} hidden={hidden} onUpdate={onUpdate} onReady={onReady} onInteract={onInteract} maxDpr={dpr} auto={quality === "auto"} />
      <Woodland quality={effective} collected={collected} onLandmark={onInteract} />
      <Fox game={game} />
      {effective !== "low" && <WoodlandLife game={game} quality={effective} />}
      <CatchBurst game={game} />
      {game.rabbits.map((rabbit) => <Rabbit rabbit={rabbit} key={rabbit.index} />)}
    </Suspense>
  </Canvas>;
}
