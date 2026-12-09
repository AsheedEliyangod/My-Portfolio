const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const smoothstep = x => x * x * (3 - 2 * x);

export function createLocomotionBlend() {
  return { idle: 1, walk: 0, run: 0, walkRate: .45, runRate: .6 };
}

// The existing in-place clips remain the source of motion. All three weights
// form a convex blend, even across airborne, braking and reversal transitions.
export function updateLocomotionBlend(state, speed, air, dt) {
  const motion = smoothstep(clamp(speed / 1.7, 0, 1));
  const run = smoothstep(clamp((speed - 2.45) / 3.35, 0, 1));
  const idle = air ? 0 : 1 - motion;
  const running = air ? 1 : run * motion;
  const blend = -Math.expm1(-Math.max(0, dt) * 14);
  state.idle += (idle - state.idle) * blend;
  state.run += (running - state.run) * blend;
  state.walk = Math.max(0, 1 - state.idle - state.run);
  const total = state.idle + state.walk + state.run;
  state.idle /= total; state.walk /= total; state.run /= total;
  // Ease playback rates instead of jumping to the frozen airborne run rate.
  const rateBlend = -Math.expm1(-Math.max(0, dt) * 20);
  state.walkRate += (clamp(speed / 1.50, .45, 3) - state.walkRate) * rateBlend;
  state.runRate += ((air ? .18 : Math.max(.6, speed / 2.82)) - state.runRate) * rateBlend;
  return state;
}
