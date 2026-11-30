export const foxScale = .68;
export const foxRadius = .29 * foxScale;
export const spawn = [0, 10];
export const bounds = { x: 31, z: 28 };
export const meadow = { minX: 11, maxX: 24, minZ: 1, maxZ: 16 };

export const landmarks = [
  { id: "camp", name: "Home Camp", x: 0, z: 5, kind: "sign" },
  { id: "skills", name: "Skills Forest", x: -16, z: 11, kind: "stone" },
  { id: "cabin", name: "Explorer’s Cabin", x: -9.5, z: .65, kind: "cabin", color: "#a87348" },
  { id: "lab", name: "AI Laboratory", x: 5, z: -17, kind: "lab", color: "#517873" },
  { id: "meadow", name: "Rabbit Meadow", x: 14, z: 7, kind: "sign" },
  { id: "ruins", name: "Hidden Ruins", x: 19, z: -15, kind: "stone" },
  { id: "lost-light-1", name: "LOST LIGHT 1", x: -10, z: -9, kind: "cabin", color: "#a4553b" },
  { id: "mythora-legends", name: "Mythora Legends", x: -16, z: -9, kind: "cabin", color: "#707c51" },
  { id: "curveshot", name: "CurveShot", x: -22, z: -9, kind: "cabin", color: "#bb894d" },
  { id: "glitch", name: "GLITCH", x: -10, z: -18, kind: "cabin", color: "#796e8a" },
  { id: "jam", name: "Global Game Jam", x: -16, z: -18, kind: "cabin", color: "#516d83" },
  { id: "slot", name: "Unity Slot Game", x: -22, z: -18, kind: "cabin", color: "#955b67" },
];

export const trails = [
  [[0, 21], [0, 10], [1, 5], [0, 0], [-4.5, -3.8], [-10.5, -5.85], [-16.3, -6.12], [-23, -5.85]],
  [[-20, -6], [-24, -11], [-24, -15], [-15, -15], [-9, -14], [-4, -10], [3, -13], [5, -14]],
  [[-3, -3], [-8, 3], [-13, 5], [-16, 10]],
  [[0, 9], [4.8, 7.35], [9, 6.85], [13, 8]],
  [[4, -13], [10, -11], [15, -9], [19, -12]],
  [[10, 7], [9, 0], [12, -5], [15, -9]],
];

export const crystals = [
  [-17, 13], [3, -13], [22, -13], [20, -19], [8, 16],
];

export const grove = [[-5, 12], [-7.4, 14.1], [-4.6, 16], [4.8, 14.7], [5.6, 17.5], [-13, 13.5], [-17.5, 15.7], [-20, 14.4], [-18, 17.4], [-19.8, 10.2], [-23.7, 10.7], [-22.5, 7], [-27, 3.8], [-26, -2], [-6, -14.5], [-3.5, -17.7], [-5.2, -20.7], [1, -21.6], [10, -17.8], [12, -19], [26, -9], [24, -6], [27, -5], [26.5, 4], [27.5, 8], [26.5, 13], [12, 20], [14, 21.5], [17, 23]];

export const obstacles = landmarks.filter(({ kind }) => kind !== "sign").map(({ x, z, kind }) =>
  kind === "stone" ? [x, z - 0.6, 1.15, 1.05] : [x, z - 0.55, 1.75, 1.6],
).concat(grove.map(([x, z]) => [x, z, .27, .27]));

export function blocked(x, z, padding = foxRadius) {
  return Math.abs(x) > bounds.x - padding || Math.abs(z) > bounds.z - padding ||
    obstacles.some(([ox, oz, w, h]) => Math.abs(x - ox) < w + padding && Math.abs(z - oz) < h + padding);
}

export function ground(x, z) {
  const ridge = 2.1 * Math.exp(-((x + 13) ** 2 + (z - 14) ** 2) / 150);
  const hill = 2.38 * Math.exp(-((x - 22) ** 2 + (z + 17) ** 2) / 110);
  const hollow = .42 * Math.exp(-((x - 19) ** 2 + (z - 17) ** 2) / 46);
  const villageRise = .32 * Math.exp(-((x + 17) ** 2 / 63 + (z + 8) ** 2 / 26));
  return ridge + hill + villageRise - hollow + .21 * Math.sin(x * .16) * Math.cos(z * .19) + .09 * Math.sin(z * .35);
}

export function cameraClearance(x, y, z, dx, dy, dz) {
  let limit = 1;
  const margin = .07 / Math.max(.07, Math.hypot(dx, dy, dz));
  for (const [ox, oz, width, depth] of obstacles) {
    const radiusX = width + .16, radiusZ = depth + .16;
    if ((Math.abs(dx) < .001 && Math.abs(x - ox) > radiusX) ||
        (Math.abs(dz) < .001 && Math.abs(z - oz) > radiusZ)) continue;
    const ax = Math.abs(dx) < .001 ? -Infinity : (ox - radiusX - x) / dx;
    const bx = Math.abs(dx) < .001 ? Infinity : (ox + radiusX - x) / dx;
    const az = Math.abs(dz) < .001 ? -Infinity : (oz - radiusZ - z) / dz;
    const bz = Math.abs(dz) < .001 ? Infinity : (oz + radiusZ - z) / dz;
    const near = Math.max(0, Math.min(ax, bx), Math.min(az, bz));
    const far = Math.min(limit, Math.max(ax, bx), Math.max(az, bz));
    if (near <= far && y + dy * near < ground(ox, oz) + (width > 1 ? 6.9 : 4.8)) {
      limit = Math.max(0, near - margin);
    }
  }
  // Check the whole sightline on the rolling ridge, including the near plane.
  for (let i = 1; i <= 10; i++) {
    const t = limit * i / 10;
    if (y + dy * t < ground(x + dx * t, z + dz * t) + .25) return Math.max(0, limit * (i - 1) / 10);
  }
  return limit;
}

export function randomSeed(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
