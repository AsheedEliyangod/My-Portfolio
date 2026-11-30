import { blocked, bounds, crystals, ground, landmarks, meadow, randomSeed, spawn } from "./world.js";

const RECORD = "ae-fox-rabbit-best-v1";
export const duration = 60;
export const keymap = {
  KeyW: "forward", ArrowUp: "forward", KeyS: "back", ArrowDown: "back",
  KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
  ShiftLeft: "sprint", ShiftRight: "sprint", Space: "jump", KeyE: "interact",
};

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const approach = (current, target, amount) => current + (target - current) * amount;

export function resetPlayer(game) {
  const [x, z] = game.round ? [14.6, 8.3] : spawn;
  Object.assign(game.player, { x, z, y: ground(x, z), vx: 0, vz: 0, vy: 0, onGround: true, angle: Math.PI, speed: 0, gait: 0, time: 0 });
  Object.assign(game.view, { yaw: 0, pitch: .24, distance: 7.2, snap: true });
}

export function clearInput(input) {
  input.keys.clear();
  Object.assign(input, { x: 0, y: 0, jump: false, sprint: false, interact: false });
}

export function createGame() {
  let best = 0;
  try { best = Number(localStorage.getItem(RECORD)) || 0; } catch { /* storage unavailable */ }
  const game = {
    player: {}, view: {}, random: randomSeed(827), best, round: null,
    input: { keys: new Set() }, collected: new Set(), published: "",
  };
  clearInput(game.input);
  resetPlayer(game);
  game.rabbits = Array.from({ length: 6 }, (_, index) => ({
    index, x: 16 + index % 3 * 2.7, z: 6.8 + Math.floor(index / 3) * 5.3, y: 0,
    angle: 0, direction: index * 2, decision: .2 + index * .2, phase: index, sleep: 0, color: ["#d6bba2", "#ddd3c1", "#9d806b"][index % 3],
  }));
  return game;
}

export function startRound(game) {
  game.round = { score: 0, remaining: duration, finished: false };
  game.rabbits.forEach((rabbit, i) => Object.assign(rabbit, { x: 16 + i % 3 * 2.7, z: 6.8 + Math.floor(i / 3) * 5.3, sleep: 0, decision: .2 + i * .2 }));
  resetPlayer(game);
  clearInput(game.input);
}

export function finishRound(game) {
  const round = game.round;
  if (!round || round.finished) return;
  round.finished = true;
  if (round.score > game.best) {
    game.best = round.score;
    try { localStorage.setItem(RECORD, String(game.best)); } catch { /* storage unavailable */ }
  }
}

export function nearestLandmark(player) {
  let id = null;
  let best = 3.45;
  for (const spot of landmarks) {
    const d = Math.hypot(player.x - spot.x, player.z - spot.z - (spot.kind === "sign" ? 0 : 1.48));
    if (d < best) { best = d; id = spot.id; }
  }
  return id;
}

export function updatePlayer(game, dt) {
  const { player: p, input, view } = game;
  const pressed = (...codes) => codes.some((code) => input.keys.has(code));
  const x = Number(pressed("KeyD", "ArrowRight")) - Number(pressed("KeyA", "ArrowLeft")) + input.x;
  const z = Number(pressed("KeyS", "ArrowDown")) - Number(pressed("KeyW", "ArrowUp")) + input.y;
  const divisor = Math.max(1, Math.hypot(x, z));
  const speed = input.sprint || pressed("ShiftLeft", "ShiftRight") ? 7.7 : 4.25;
  const sin = Math.sin(view.yaw), cos = Math.cos(view.yaw);
  const smoothing = 1 - Math.exp(-dt * (p.onGround ? 12 : 4.2));
  p.vx = approach(p.vx, (x * cos + z * sin) * speed / divisor, smoothing);
  p.vz = approach(p.vz, (z * cos - x * sin) * speed / divisor, smoothing);
  if (input.jump && p.onGround) { p.vy = 5.45; p.onGround = false; }
  input.jump = false;

  const nextX = p.x + p.vx * dt;
  const nextZ = p.z + p.vz * dt;
  if (!blocked(nextX, p.z)) p.x = nextX;
  else p.vx = 0;
  if (!blocked(p.x, nextZ)) p.z = nextZ;
  else p.vz = 0;

  p.vy -= dt * 17.5;
  p.y += p.vy * dt;
  const floor = ground(p.x, p.z);
  if (p.y <= floor) { p.y = floor; p.vy = 0; p.onGround = true; }
  p.speed = Math.hypot(p.vx, p.vz);
  if (p.speed > .11) {
    const desired = Math.atan2(p.vx, p.vz);
    const delta = Math.atan2(Math.sin(desired - p.angle), Math.cos(desired - p.angle));
    p.angle += delta * (1 - Math.exp(-dt * 15));
  }
  p.gait += dt * p.speed * 3.15;
  p.time += dt;
  if (!Number.isFinite(p.y) || p.y < -5 || Math.abs(p.x) > bounds.x || Math.abs(p.z) > bounds.z) resetPlayer(game);
  crystals.forEach(([cx, cz], index) => {
    if (Math.hypot(p.x - cx, p.z - cz) < .85) game.collected.add(index);
  });
}

export function updateRabbits(game, dt) {
  const { player, random } = game;
  for (const rabbit of game.rabbits) {
    if (rabbit.sleep > 0) {
      rabbit.sleep -= dt;
      if (rabbit.sleep > 0) continue;
      rabbit.x = 17 + random() * 5.6;
      rabbit.z = 4 + random() * 9;
      rabbit.decision = 0;
    }
    rabbit.decision -= dt;
    const nearby = distance(player, rabbit) < 4.8;
    if (nearby || rabbit.decision < 0) {
      rabbit.direction = nearby ? Math.atan2(rabbit.x - player.x, rabbit.z - player.z) : random() * Math.PI * 2;
      rabbit.idle = !nearby && random() < .42;
      rabbit.decision = .6 + random() * 1.6;
    }
    const speed = nearby ? 3.9 : rabbit.idle ? 0 : 1.05;
    const nx = rabbit.x + Math.sin(rabbit.direction) * speed * dt;
    const nz = rabbit.z + Math.cos(rabbit.direction) * speed * dt;
    if (nx < meadow.minX || nx > meadow.maxX || nz < meadow.minZ || nz > meadow.maxZ || blocked(nx, nz, .14)) {
      rabbit.x = clamp(nx, meadow.minX + .01, meadow.maxX - .01);
      rabbit.z = clamp(nz, meadow.minZ + .01, meadow.maxZ - .01);
      rabbit.direction = Math.atan2(18 - rabbit.x, 8 - rabbit.z);
      rabbit.decision = .75;
      if (distance(player, rabbit) < 3) {
        rabbit.x += Math.sin(rabbit.direction) * dt * 2;
        rabbit.z += Math.cos(rabbit.direction) * dt * 2;
      }
    } else {
      rabbit.x = nx;
      rabbit.z = nz;
    }
    rabbit.angle = rabbit.direction;
    rabbit.phase += dt * (nearby ? 20 : 9);
    rabbit.y = ground(rabbit.x, rabbit.z) + (speed ? Math.abs(Math.sin(rabbit.phase)) * (nearby ? .21 : .085) : 0);
  }
}

export function pounce(game) {
  const { player, round } = game;
  if (!round || round.finished) return false;
  let target;
  let range = 2.35;
  for (const rabbit of game.rabbits) {
    const d = distance(player, rabbit);
    if (rabbit.sleep <= 0 && d < range) { range = d; target = rabbit; }
  }
  if (player.onGround) { player.vy = 3.3; player.onGround = false; }
  if (!target) return false;
  target.sleep = 2.6;
  round.score += 1;
  return true;
}
