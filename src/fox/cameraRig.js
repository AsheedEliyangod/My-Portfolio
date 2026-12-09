import { angleDelta } from "./game.js";
import { cameraClearance, ground } from "./world.js";

const ease = (rate, dt) => -Math.expm1(-rate * dt);
const mix = (a, b, t) => a + (b - a) * t;
const MIN_ARM = 1.65;
const offsets = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6].map(n => n * Math.PI / 6);

export function createCameraRig() {
  return { ready: false, yaw: 0, pitch: .24, distance: 4.85, height: 0, arm: 0,
    leadX: 0, leadZ: 0, welcome: 0, position: {x:0,y:0,z:0}, aim: {x:0,y:0,z:0}, rescued: false };
}

// Work in the current player's frame, not a delayed world-space camera position.
// Collision is evaluated on the final orbit ray; the arm retracts immediately,
// extends slowly, and uses a safe alternate azimuth only when it would enter the fox.
export function updateCameraRig(rig, p, view, delta, width, active = true) {
  const dt = Math.max(0, Math.min(delta, .1));
  const snap = view.snap || !rig.ready;
  const wantedYaw = active ? view.yaw : -1.55;
  const wantedDistance = view.distance * (width < 680 ? 1.10 : 1);
  const floor = ground(p.x, p.z);
  const wantedHeight = floor + (p.y - floor) * .45;
  const oldYaw = rig.yaw;
  const orbitEase = snap ? 1 : ease(view.orbiting || view.manual > 0 ? 17 : 10, dt);
  rig.yaw = snap ? wantedYaw : rig.yaw + angleDelta(wantedYaw, rig.yaw) * orbitEase;
  rig.pitch = mix(rig.pitch, view.pitch, orbitEase);
  rig.distance = mix(rig.distance, wantedDistance, snap ? 1 : ease(8, dt));
  rig.height = Math.max(floor - .12, mix(rig.height, wantedHeight, snap ? 1 : ease(11, dt)));
  const py = rig.height + .89;
  const horizontal = Math.cos(rig.pitch);
  const vertical = Math.sin(rig.pitch);
  function armAt(yaw) {
    return rig.distance * cameraClearance(p.x, py, p.z,
      Math.sin(yaw) * horizontal * rig.distance, vertical * rig.distance,
      Math.cos(yaw) * horizontal * rig.distance);
  }
  let safeArm = armAt(rig.yaw);
  rig.rescued = false;
  if (safeArm < MIN_ARM) {
    // Hold a previously safe angle rather than repeatedly cutting around a wall.
    const heldArm = snap ? 0 : armAt(oldYaw);
    if (heldArm >= MIN_ARM) {
      rig.yaw = oldYaw;
      safeArm = heldArm;
    } else {
      let bestYaw = rig.yaw, bestArm = safeArm;
      for (const offset of offsets) {
        const yaw = wantedYaw + offset;
        const arm = armAt(yaw);
        if (arm > bestArm) { bestYaw = yaw; bestArm = arm; }
        // Nearest usable angle first, with a little clearance reserve.
        if (arm >= MIN_ARM + .45) { bestYaw = yaw; bestArm = arm; break; }
      }
      rig.yaw = bestYaw;
      safeArm = bestArm;
      rig.rescued = true;
    }
  }
  rig.arm = snap || rig.rescued ? safeArm : Math.min(safeArm, mix(rig.arm, safeArm, ease(4.5, dt)));
  // A previously shortened arm may not need to grow gradually below the usable radius.
  if (safeArm >= MIN_ARM) rig.arm = Math.max(MIN_ARM, rig.arm);
  rig.position.x = p.x + Math.sin(rig.yaw) * horizontal * rig.arm;
  rig.position.y = py + vertical * rig.arm;
  rig.position.z = p.z + Math.cos(rig.yaw) * horizontal * rig.arm;

  const heading = p.engaged ? p.angle : p.look;
  const travel = Math.min(1, p.speed / 3.5);
  const velocityX = p.speed > .001 ? p.vx / p.speed : 0;
  const velocityZ = p.speed > .001 ? p.vz / p.speed : 0;
  const lead = Math.min(.32 + .12 * Math.min(p.speed, 7.7), rig.arm * .23);
  const lx = mix(Math.sin(heading), velocityX, travel) * lead;
  const lz = mix(Math.cos(heading), velocityZ, travel) * lead;
  rig.leadX = mix(rig.leadX, lx, snap ? 1 : ease(7, dt));
  rig.leadZ = mix(rig.leadZ, lz, snap ? 1 : ease(7, dt));
  // Bound the previous look-ahead after a collision so the fox stays in frame.
  const leadLength = Math.hypot(rig.leadX, rig.leadZ);
  const leadLimit = rig.arm * .23;
  if (leadLength > leadLimit) { rig.leadX *= leadLimit / leadLength; rig.leadZ *= leadLimit / leadLength; }
  rig.welcome = mix(rig.welcome, active ? 0 : -1.65, snap ? 1 : ease(7, dt));
  rig.aim.x = p.x + rig.leadX;
  rig.aim.y = rig.height + .79;
  rig.aim.z = p.z + rig.leadZ + rig.welcome;
  rig.ready = true;
  return rig;
}
