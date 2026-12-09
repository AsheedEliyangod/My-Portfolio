import { blocked, bounds, crystals, foxScale, ground, landmarks, meadow, randomSeed, spawn } from "./world.js";

import { clearInput, defaultControls, lookIntent, moveIntent } from "./input.js";
export { clearInput, keymap } from "./input.js";

const RECORD = "ae-fox-rabbit-best-v1";
export const duration = 60;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const approach = (current, target, amount) => current + (target - current) * amount;

export function resetPlayer(game) {
  const [x, z] = game.round ? [14.75, 8] : spawn;
  Object.assign(game.player, { resetId: (game.player.resetId ?? 0) + 1, x, z, y: ground(x, z), vx: 0, vz: 0, vy: 0, onGround: true, angle: Math.PI, look: Math.PI, headOffset: 0, engaged: false, basis: 0, speed: 0, yawRate: 0, intent: Math.PI, panTime: 0, airTime: 0, airKind: null, pounceScored: false, gait: 0, time: 0, jumpBuffer: 0, actionBuffer: 0, inputEpoch: game.input.resetEpoch, landing: 0, turn: 0, pounceLeft: 0, lunge: 0 });
  Object.assign(game.view, { yaw: 0, pitch: .24, distance: 4.85, snap: true, manual: 0, orbiting: false });
}

export function createGame() {
  let best = 0;
  try { best = Number(localStorage.getItem(RECORD)) || 0; } catch { /* storage unavailable */ }
  const game = {
    player: {}, view: {}, random: randomSeed(827), best, round: null,
    input: { keys: new Set() }, controls: { ...defaultControls }, collected: new Set(), feedback: null,
  };
  clearInput(game.input);
  resetPlayer(game);
  game.rabbits = Array.from({ length: 6 }, (_, index) => ({
    index, x: 16 + index % 3 * 2.7, z: 6.8 + Math.floor(index / 3) * 5.3, y: 0,
    angle: 0, direction: index * 2, decision: .2 + index * .2, phase: index, sleep: 0, speed: 0, shy: 0, color: ["#d6bba2", "#ddd3c1", "#9d806b"][index % 3],
  }));
  return game;
}

export function startRound(game) {
  game.round = { score: 0, remaining: duration, finished: false };
  game.feedback = null;
  game.rabbits.forEach((rabbit, i) => Object.assign(rabbit, { x: 16 + i % 3 * 2.7, z: 6.8 + Math.floor(i / 3) * 5.3, sleep: 0, speed: 0, shy: 0, decision: .2 + i * .2 }));
  resetPlayer(game);
  clearInput(game.input);
}

export function finishRound(game) {
  const round = game.round;
  if (!round || round.finished) return;
  round.finished = true;
  game.sound?.play("finish");
  if (round.score > game.best) {
    game.best = round.score;
    try { localStorage.setItem(RECORD, String(game.best)); } catch { /* storage unavailable */ }
  }
}

export function nearestLandmark(player) {
  let id = null;
  let best = 3.15;
  const x = player.x + Math.sin(player.angle) * .48;
  const z = player.z + Math.cos(player.angle) * .48;
  for (const spot of landmarks) {
    const d = Math.hypot(x - spot.x, z - spot.z - (spot.kind === "sign" ? 0 : 1.48));
    if (d < best) { best = d; id = spot.id; }
  }
  return id;
}

export const angleDelta = (to, from) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export function orbit(game, dx, dy) {
  const { view, player } = game;
  const yawChange = -dx * .0075;
  view.yaw += yawChange;
  if (player.engaged) player.basis += yawChange;
  view.pitch = clamp(view.pitch + dy * .006, .09, .84);
  view.manual = .95;
}

export function updateLook(game, dt) {
  const { player: p, view, input } = game;
  if (!view.orbiting) view.manual = Math.max(0, view.manual - dt);
  const pan = lookIntent(input);
  p.panTime = pan && !p.engaged ? p.panTime + dt : 0;
  if (pan && !p.engaged) {
    if (p.panTime > .48) p.angle += pan * 1.4 * dt;
    p.headOffset = clamp(p.headOffset + pan * 2.3 * dt, -.86, .86);
  } else if (!view.manual && !view.orbiting && p.engaged) {
    p.headOffset *= Math.exp(-dt * 4);
  }
  const headOffset = view.orbiting || view.manual > 0
    ? clamp(angleDelta(view.yaw + Math.PI, p.angle), -.76, .76)
    : p.headOffset;
  p.look += angleDelta(p.angle + headOffset, p.look) * -Math.expm1(-dt * 9);
  if (game.controls.cameraFollow && !view.manual && !view.orbiting) {
    const heading = p.engaged ? p.angle : p.look;
    const offset = angleDelta(heading + Math.PI, view.yaw);
    view.yaw += clamp(offset * -Math.expm1(-dt * 4.3), -dt * 3.8, dt * 3.8);
  }
}

// Keep normal stick travel and keyboard speeds unchanged, but ease through
// the small region immediately outside the dead zone instead of lurching.
export function movementAmplitude(magnitude) {
  const t = clamp((magnitude - .09) / .15, 0, 1);
  return Math.min(1, magnitude) * t * t * (3 - 2 * t);
}

export function recenterCamera(game) {
  const { player: p, view } = game;
  view.yaw += angleDelta(p.angle + Math.PI, view.yaw);
  view.pitch = .24;
  view.manual = .65;
  p.headOffset = 0;
  p.look = p.angle;
  // A continuous move gesture retains its basis until the player releases it.
}

export function updatePlayer(game, dt) {
  const { player: p, input, view } = game;
  if (p.inputEpoch !== input.resetEpoch) {
    p.inputEpoch = input.resetEpoch;
    p.jumpBuffer = p.actionBuffer = 0;
  }
  if (input.recenter) { input.recenter = false; recenterCamera(game); }
  const { x, z, magnitude, sprint } = moveIntent(input, game.controls);
  const amplitude = movementAmplitude(magnitude);
  const speed = sprint ? 7.7 : 4.25;
  // Hysteresis keeps an almost-centered stick from repeatedly starting a turn.
  const moving = amplitude > (p.engaged ? .002 : .008);
  // Hold a camera-relative frame for each continuous gesture. Automatic follow
  // never feeds a new heading back into a held sideways or reverse command.
  if (moving && (!p.engaged || p.gesture !== input.gesture)) {
    p.basis = view.yaw;
    p.gesture = input.gesture;
  }
  p.engaged = moving;
  const sin = Math.sin(p.basis), cos = Math.cos(p.basis);
  const wishX = x*cos + z*sin, wishZ = z*cos - x*sin;
  const boost = p.lunge > 0 ? 7.2 : 0;
  if (moving && !boost) {
    // Use commanded direction through a reversal, where velocity passes through zero.
    // Remove a blocked axis so the body follows a slide along a wall.
    const steerX = blocked(p.x + wishX * speed * dt, p.z) ? 0 : wishX;
    const steerZ = blocked(p.x, p.z + wishZ * speed * dt) ? 0 : wishZ;
    if (Math.hypot(steerX, steerZ) > .09) {
      p.intent = Math.atan2(steerX, steerZ);
      let delta = angleDelta(p.intent, p.angle);
      if (Math.abs(Math.abs(delta) - Math.PI) < .0001 && p.yawRate) delta = Math.sign(p.yawRate) * Math.abs(delta);
      const run = clamp((p.speed - 4.25) / 3.45, 0, 1);
      const response = p.onGround ? 10.0 - 2.0 * run - p.landing : 6.8;
      // Exact critically damped step on the shortest yaw arc.
      const decay = Math.exp(-response * dt);
      const impulse = p.yawRate - response * delta;
      p.angle += delta * (1 - decay) + impulse * dt * decay;
      p.yawRate = (p.yawRate - response * impulse * dt) * decay;
    } else {
      p.yawRate = 0;
    }
  } else {
    const decay = Math.exp(-22 * dt);
    if (!boost) p.angle += p.yawRate * (1 - decay) / 22;
    p.yawRate = boost ? 0 : p.yawRate * decay;
  }
  // Travel along the turning body. A tight reversal first sheds forward speed,
  // then accelerates around the arc when the nose faces the new direction.
  const alignment = Math.cos(angleDelta(p.intent,p.angle));
  const turnFactor = clamp((alignment + .25) / 1.25, 0, 1);
  const requested = moving ? speed * amplitude * turnFactor : 0;
  const rate = requested > p.speed ? (speed > 5 ? 6.0 : 8.6) : (moving ? 12.8 : 11.2);
  const forwardSpeed = boost || approach(p.speed, requested, -Math.expm1(-rate*dt));
  const vx = Math.sin(p.angle)*forwardSpeed, vz = Math.cos(p.angle)*forwardSpeed;
  const steer = p.onGround || boost ? 1 : -Math.expm1(-dt*5);
  p.vx = approach(p.vx,vx,steer); p.vz = approach(p.vz,vz,steer);
  p.pounceLeft = Math.max(0, p.pounceLeft - dt);
  p.lunge = Math.max(0, p.lunge - dt);
  p.landing = Math.max(0, p.landing - dt * 6);
  p.jumpBuffer = input.jump ? .18 : Math.max(0, p.jumpBuffer - dt);
  input.jump = false;
  if (p.jumpBuffer > 0 && p.onGround) {
    game.sound?.play("jump");
    p.airTime = 0; p.airKind = "jump";
    p.vy = 4.9;
    p.onGround = false;
    p.jumpBuffer = 0;
  }

  const nextX = p.x + p.vx * dt;
  const nextZ = p.z + p.vz * dt;
  if (!blocked(nextX, p.z)) p.x = nextX;
  else p.vx = 0;
  if (!blocked(p.x, nextZ)) p.z = nextZ;
  else p.vz = 0;

  const floor = ground(p.x, p.z);
  if (p.onGround) p.y = floor;
  else {
    p.airTime += dt;
    p.vy -= dt * 17.5;
    p.y += p.vy * dt;
    if (p.y <= floor) {
      game.sound?.play("land");
      p.landing = Math.min(.9, Math.abs(p.vy) / 7);
      p.y = floor; p.vy = 0; p.onGround = true;
    }
  }
  p.speed = Math.hypot(p.vx, p.vz);
  p.turn = approach(p.turn, clamp(p.yawRate / 7, -1, 1), -Math.expm1(-dt * 12));
  updateLook(game, dt);
  p.gait += dt * p.speed * (p.speed > 5 ? 2.85 : 3.5);
  if (p.lunge > 0 && !p.pounceScored) catchRabbit(game, 1.2 * foxScale);
  p.time += dt;
  if (game.round && !game.round.finished) {
    p.actionBuffer = input.interact ? .20 : Math.max(0, p.actionBuffer - dt);
    input.interact = false;
    if (p.actionBuffer > 0 && p.onGround && p.pounceLeft <= 0) {
      // Consume on launch, not on a hit. A missed pounce still uses the press.
      p.actionBuffer = 0;
      pounce(game);
    }
  } else {
    p.actionBuffer = 0;
  }
  if (!Number.isFinite(p.y) || p.y < -5 || Math.abs(p.x) > bounds.x || Math.abs(p.z) > bounds.z) resetPlayer(game);
  crystals.forEach(([cx, cz], index) => {
    if (!game.collected.has(index) && Math.hypot(p.x - cx, p.z - cz) < .85) {
      game.collected.add(index);
      game.sound?.play("crystal");
    }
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
    const nearby = distance(player, rabbit) < 4.65;
    rabbit.shy = nearby ? Math.min(.2, rabbit.shy + dt) : Math.max(0, rabbit.shy - dt);
    const fleeing = rabbit.shy >= .105;
    if (rabbit.decision <= 0 || fleeing !== rabbit.fleeing) {
      const awayX = rabbit.x - player.x, awayZ = rabbit.z - player.z;
      const edgeX = Math.max(0, meadow.minX + 2 - rabbit.x) - Math.max(0, rabbit.x - meadow.maxX + 2);
      const edgeZ = Math.max(0, meadow.minZ + 2 - rabbit.z) - Math.max(0, rabbit.z - meadow.maxZ + 2);
      rabbit.fleeing = fleeing;
      rabbit.pace = .87 + random() * .28;
      rabbit.direction = fleeing ? Math.atan2(awayX + edgeX * 3.1, awayZ + edgeZ * 3.1) + Math.sin(rabbit.phase * .25 + rabbit.index) * .31 : random() * Math.PI * 2;
      rabbit.idle = !fleeing && random() < .44;
      rabbit.decision = fleeing ? .18 + random() * .28 : .65 + random() * 1.3;
    }
    const turn = rabbit.direction - rabbit.angle;
    rabbit.angle += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 13));
    rabbit.speed = approach(rabbit.speed, (fleeing ? 4.25 : rabbit.idle ? 0 : 1.02) * (rabbit.pace ?? 1), 1 - Math.exp(-dt * 9));
    const nx = clamp(rabbit.x + Math.sin(rabbit.angle) * rabbit.speed * dt, meadow.minX, meadow.maxX);
    const nz = clamp(rabbit.z + Math.cos(rabbit.angle) * rabbit.speed * dt, meadow.minZ, meadow.maxZ);
    if (!blocked(nx, nz, .14)) { rabbit.x = nx; rabbit.z = nz; }
    else { rabbit.direction = Math.atan2(18 - rabbit.x, 8 - rabbit.z); rabbit.decision = .18; }
    rabbit.phase += dt * (rabbit.speed < .1 ? 2.4 : 5 + rabbit.speed * 2.6);
    rabbit.y = ground(rabbit.x, rabbit.z) + Math.max(0, Math.sin(rabbit.phase)) * Math.min(.22, rabbit.speed * .06);
  }
}

export function pounce(game) {
  const { player, round } = game;
  if (!round || round.finished || player.pounceLeft > 0 || !player.onGround) return false;
  game.sound?.play("pounce");
  player.pounceScored = false;
  player.pounceLeft = .44;
  player.lunge = .18;
  player.airKind = "pounce"; player.airTime = 0;
  player.vy = 3.1;
  player.onGround = false;
  return catchRabbit(game, 2.25 * foxScale);
}

function catchRabbit(game, maxRange) {
  const { player, round } = game;
  if (!round || round.finished) return false;
  let target;
  let range = maxRange;
  const x = player.x + Math.sin(player.angle) * .57;
  const z = player.z + Math.cos(player.angle) * .57;
  for (const rabbit of game.rabbits) {
    const d = Math.hypot(x - rabbit.x, z - rabbit.z);
    if (rabbit.sleep <= 0 && d < range) { range = d; target = rabbit; }
  }
  if (!target) return false;
  target.sleep = 2.6;
  round.score += 1;
  game.sound?.play("catch");
  player.pounceScored = true;
  game.feedback = { x: target.x, z: target.z, time: player.time, score: round.score };
  return true;
}
