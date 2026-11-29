/**
 * Shared, dependency-free description of the Aelvora maquette.
 * Used by both the Three.js scene and the SVG site-plan fallback so they always agree.
 * Units are arbitrary model units; x = east, z = south, y = up.
 */

export const LEVELS = 8;
export const LEVEL_H = 0.32;
export const TOP = LEVELS * LEVEL_H;
export const CENTER: [number, number] = [-1.5, 0];

/** Radius of contour level k (0 = sea level) at angle a (radians, 0 = east, π = west/sea cliff). */
export function contourRadius(a: number, k: number): number {
  const base = 9 + 1.1 * Math.sin(3 * a + 1) + 0.6 * Math.sin(5 * a + 2) + 0.3 * Math.sin(9 * a + 0.4);
  // steep on the west (cliff over the sea), gentle on the east
  const west = (1 - Math.cos(a)) / 2; // 1 at west, 0 at east
  const step = 0.12 * west + 0.6 * (1 - west);
  return base - k * step;
}

export function contourPoints(k: number, n = 96): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = contourRadius(a, k);
    pts.push([CENTER[0] + Math.cos(a) * r, CENTER[1] + Math.sin(a) * r]);
  }
  return pts;
}

/** Height of the terrain (top of the highest contour slab) under plan point (x, z). */
export function groundHeight(x: number, z: number): number {
  const dx = x - CENTER[0];
  const dz = z - CENTER[1];
  const r = Math.hypot(dx, dz);
  const a = Math.atan2(dz, dx);
  for (let k = LEVELS - 1; k >= 0; k--) if (r < contourRadius(a, k)) return (k + 1) * LEVEL_H;
  return 0;
}

export interface Block {
  id: string;
  /** min/max corners in plan (x, z) */
  x: [number, number];
  z: [number, number];
  /** base height and box height */
  y: number;
  h: number;
  kind: "house" | "pool" | "deck" | "villa" | "spa" | "jetty" | "step" | "table";
}

/** Point on contour k at angle a, pushed outward by `out`. */
export function edgePoint(a: number, k: number, out = 0): [number, number] {
  const r = contourRadius(a, k) + out;
  return [CENTER[0] + Math.cos(a) * r, CENTER[1] + Math.sin(a) * r];
}

const STAIR_A = Math.PI + 0.42;
const SPA_A = Math.PI - 0.12;
const jettyBase = edgePoint(STAIR_A, 0, 0.1);

export const BLOCKS: Block[] = [
  { id: "deck", kind: "deck", x: [-7.7, -0.6], z: [-3.3, 3.5], y: TOP, h: 0.06 },
  { id: "pool", kind: "pool", x: [-7.5, -3.1], z: [-0.9, 0.7], y: TOP + 0.02, h: 0.06 },
  { id: "house-a", kind: "house", x: [-7.1, -2.7], z: [1.6, 3.3], y: TOP, h: 1.0 },
  { id: "house-b", kind: "house", x: [-7.1, -4.5], z: [2.0, 3.3], y: TOP + 1.0, h: 0.7 },
  { id: "villa", kind: "villa", x: [-1.9, 0.0], z: [1.3, 3.1], y: TOP, h: 0.8 },
  { id: "table", kind: "table", x: [-2.4, -0.9], z: [-2.65, -2.3], y: TOP, h: 0.14 },
  { id: "jetty", kind: "jetty", x: [jettyBase[0] - 2.6, jettyBase[0] + 0.2], z: [jettyBase[1] - 0.3, jettyBase[1] + 0.3], y: 0.02, h: 0.08 },
];

/** Cliff stair: one cantilevered flight per contour level, from the plateau to the jetty. */
export const STAIR: Block[] = Array.from({ length: LEVELS }, (_, i) => {
  const k = LEVELS - 1 - i;
  const a = STAIR_A + (i % 2 ? 0.05 : -0.05);
  const [x, z] = edgePoint(a, k, 0.28);
  return { id: `step-${i}`, kind: "step", x: [x - 0.2, x + 0.2], z: [z - 0.15, z + 0.15], y: (k + 1) * LEVEL_H - 0.06, h: 0.06 } as Block;
});

export const PERGOLA = { x: [-2.9, -0.4] as [number, number], z: [-3.1, -1.8] as [number, number], h: 0.85 };

/** x, z, height — y is taken from the terrain */
export const TREES: [number, number, number][] = [
  [0.4, -2.2, 1.4],
  [0.9, -1.2, 1.1],
  [-7.4, 3.9, 1.5],
  [0.7, 2.6, 1.0],
];

export type SpotId = "pool" | "suites" | "pergola" | "spa" | "stair";

const spa = edgePoint(SPA_A, 0, 0.05);
const stairMid = edgePoint(STAIR_A, 3, 0.5);

export const SPOTS: { id: SpotId; pos: [number, number, number] }[] = [
  { id: "pool", pos: [-5.3, TOP + 0.15, -0.1] },
  { id: "suites", pos: [-5.0, TOP + 1.9, 2.6] },
  { id: "pergola", pos: [-1.65, TOP + 1.0, -2.45] },
  { id: "spa", pos: [spa[0], 0.42, spa[1]] },
  { id: "stair", pos: [stairMid[0], 4 * LEVEL_H, stairMid[1]] },
];

export const SPA_MOUTH = { x: spa[0], z: spa[1], a: SPA_A };

export const SPOT_IDS = SPOTS.map((s) => s.id);
