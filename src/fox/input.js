// Input intent is shared by the keyboard, the touch HUD and simulation.
export const keymap = Object.freeze({
  KeyQ: "lookLeft", KeyR: "lookRight", KeyW: "forward", ArrowUp: "forward", KeyS: "back", ArrowDown: "back",
  KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
  ShiftLeft: "sprint", ShiftRight: "sprint", Space: "jump", KeyE: "interact", KeyC: "recenter",
});
const moveActions = new Set(["forward", "back", "left", "right"]);
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const finite = value => typeof value === "number" && Number.isFinite(value);
export const defaultControls = Object.freeze({ cameraSensitivity: 1, cameraFollow: true, invertY: false, toggleSprint: false });
export function controlPreferences(value = {}) {
  value = value ?? {};
  return {
    cameraSensitivity: finite(value.cameraSensitivity) ? clamp(value.cameraSensitivity, .45, 1.65) : 1,
    cameraFollow: value.cameraFollow !== false,
    invertY: value.invertY === true,
    toggleSprint: value.toggleSprint === true,
  };
}
const STORAGE = "ae-fox-controls-v1";
export function loadControls() {
  try {
    const saved = localStorage.getItem(STORAGE);
    if (saved) return controlPreferences(JSON.parse(saved));
    const legacy = localStorage.getItem("ae-fox-camera-sensitivity");
    return controlPreferences(legacy === null ? {} : { cameraSensitivity: Number(legacy) });
  } catch { return controlPreferences(); }
}
export function saveControls(value) {
  try { localStorage.setItem(STORAGE, JSON.stringify(controlPreferences(value))); } catch { /* storage unavailable */ }
}
function held(input, action) {
  for (const code of input.keys) if (keymap[code] === action) return true;
  return false;
}
function keyboardMoving(input) {
  for (const code of input.keys) if (moveActions.has(keymap[code])) return true;
  return false;
}
export function pressKey(input, code, repeat, controls = defaultControls) {
  const action = keymap[code];
  if (!action || repeat || input.keys.has(code)) return false;
  const wasMoving = keyboardMoving(input), wasSprinting = held(input, "sprint");
  input.keys.add(code);
  if (moveActions.has(action) && !wasMoving) input.gesture++;
  if (action === "jump" || action === "interact" || action === "recenter") input[action] = true;
  if (action === "sprint" && controls.toggleSprint && !wasSprinting) input.sprintLatched = !input.sprintLatched;
  return true;
}
export function releaseKey(input, code) {
  if (!input.keys.delete(code)) return;
  if (moveActions.has(keymap[code]) && !keyboardMoving(input)) input.gesture++;
}
export function clearInput(input) {
  input.keys.clear();
  input.gesture = (input.gesture || 0) + 1;
  input.resetEpoch = (input.resetEpoch || 0) + 1;
  Object.assign(input, { x: 0, y: 0, jump: false, sprint: false, sprintLatched: false, interact: false, recenter: false });
}
export function moveIntent(input, controls = defaultControls) {
  // A physical direction key takes precedence over touch (including opposing keys).
  // This avoids double-speed or unintended cancellation on hybrid devices.
  const keyboard = keyboardMoving(input);
  let x = keyboard ? Number(held(input,"right")) - Number(held(input,"left")) : input.x;
  let z = keyboard ? Number(held(input,"back")) - Number(held(input,"forward")) : input.y;
  x = finite(x) ? x : 0; z = finite(z) ? z : 0;
  const magnitude = Math.hypot(x,z), divisor = Math.max(1,magnitude);
  return { x: x/divisor, z: z/divisor, magnitude: Math.min(1,magnitude),
    sprint: controls.toggleSprint ? Boolean(input.sprintLatched) : Boolean(input.sprint || held(input,"sprint")) };
}
export function lookIntent(input) {
  return Number(held(input,"lookLeft")) - Number(held(input,"lookRight"));
}
export function stickTravel(dx, dy, diameter, knobDiameter) {
  const radius = Math.max(1,(diameter-knobDiameter)*.5-3);
  const divisor = Math.max(radius,Math.hypot(dx,dy));
  return { x: dx/divisor, y: dy/divisor, radius };
}
export function lookDelta(dx,dy,device,height,controls = defaultControls) {
  const touch = device === "touch" ? clamp(480/Math.max(1,height),.7,1.3) : 1;
  return { x: dx*controls.cameraSensitivity*touch, y: dy*controls.cameraSensitivity*touch*(controls.invertY ? -1 : 1) };
}
export function zoomDistance(current,delta,mode=0,height=720) {
  const pixels = delta*(mode === 1 ? 16 : mode === 2 ? height : 1);
  return clamp(current+clamp(pixels,-160,160)*.0045,3.45,9);
}
