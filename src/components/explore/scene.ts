/**
 * Aelvora maquette — a small Three.js scene styled as an architect's contour model.
 * Loaded lazily (dynamic import) only when the section approaches the viewport and WebGL exists.
 * Renders on demand: nothing is drawn while the visitor is idle.
 */
import {
  ACESFilmicToneMapping,
  AmbientLight,
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  HemisphereLight,
  Material,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  PointLight,
  Scene,
  Shape,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from "three";
import { BLOCKS, LEVELS, LEVEL_H, PERGOLA, SPA_MOUTH, SPOTS, STAIR, TOP, TREES, contourPoints, groundHeight, type SpotId } from "./geo";

export type Mode = "day" | "night";

export interface Projected {
  id: SpotId;
  x: number;
  y: number;
  visible: boolean;
}

export interface MaquetteApi {
  setMode(m: Mode): void;
  rotate(deltaRad: number): void;
  zoom(factor: number): void;
  focus(id: SpotId): void;
  reset(): void;
  dispose(): void;
}

interface Options {
  mode: Mode;
  reducedMotion: boolean;
  onProject: (pts: Projected[]) => void;
}

const DEFAULT = { az: -2.25, polar: 0.95, radius: 29, target: new Vector3(-2.6, 0.6, 0.2) };

export function createMaquette(canvas: HTMLCanvasElement, opts: Options): MaquetteApi {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.5, 200);

  const geos: BufferGeometry[] = [];
  const mats: Material[] = [];
  const g = <T extends BufferGeometry>(x: T) => (geos.push(x), x);
  const m = (p: ConstructorParameters<typeof MeshStandardMaterial>[0]) => {
    const mat = new MeshStandardMaterial(p);
    mats.push(mat);
    return mat;
  };

  // ---- materials
  const M = {
    sea: m({ color: 0x8fb9c2, roughness: 0.35, metalness: 0.0, transparent: true, opacity: 0.92 }),
    corkA: m({ color: 0xdccbb0, roughness: 0.9 }),
    corkB: m({ color: 0xcfbc9e, roughness: 0.9 }),
    white: m({ color: 0xf5f1ea, roughness: 0.7 }),
    deck: m({ color: 0xece3d3, roughness: 0.8 }),
    pool: m({ color: 0x3aa7b8, roughness: 0.15, emissive: 0x000000 }),
    wood: m({ color: 0x8a6a4d, roughness: 0.8 }),
    tree: m({ color: 0x5a6b4c, roughness: 0.9 }),
    window: m({ color: 0x3b3a36, roughness: 0.6, emissive: 0x000000 }),
    cave: m({ color: 0x2a2622, roughness: 1, emissive: 0x000000 }),
  };

  const root = new Group();
  scene.add(root);

  const add = (mesh: Mesh, cast = true, receive = true) => {
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    root.add(mesh);
    return mesh;
  };

  // ---- sea
  const sea = add(new Mesh(g(new CircleGeometry(34, 96)), M.sea), false, true);
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -0.01;

  // ---- contour layers (extruded shapes, alternating tones like laser-cut cork board)
  for (let k = 0; k < LEVELS; k++) {
    const pts = contourPoints(k);
    const shape = new Shape();
    // shape is in XY; we rotate so that shape Y maps to world -Z
    pts.forEach(([x, z], i) => (i ? shape.lineTo(x, -z) : shape.moveTo(x, -z)));
    shape.closePath();
    const geo = g(new ExtrudeGeometry(shape, { depth: LEVEL_H, bevelEnabled: false, curveSegments: 1 }));
    const mesh = add(new Mesh(geo, k % 2 ? M.corkB : M.corkA));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = k * LEVEL_H;
  }

  // ---- blocks
  const box = (x: [number, number], z: [number, number], y: number, h: number, mat: MeshStandardMaterial) => {
    const mesh = add(new Mesh(g(new BoxGeometry(x[1] - x[0], h, z[1] - z[0])), mat));
    mesh.position.set((x[0] + x[1]) / 2, y + h / 2, (z[0] + z[1]) / 2);
    return mesh;
  };
  for (const b of [...BLOCKS, ...STAIR]) {
    const mat = b.kind === "pool" ? M.pool : b.kind === "deck" ? M.deck : b.kind === "jetty" || b.kind === "step" || b.kind === "table" ? M.wood : M.white;
    box(b.x, b.z, b.y, b.h, mat);
  }
  // arched loggias: dark insets on the pool-facing (south) face of the suite wing
  for (let i = 0; i < 5; i++) {
    const x0 = -6.7 + i * 0.85;
    box([x0, x0 + 0.42], [1.56, 1.6], TOP + 0.08, 0.6, M.window);
  }
  for (let i = 0; i < 3; i++) {
    const x0 = -6.8 + i * 0.8;
    box([x0, x0 + 0.3], [1.96, 2.0], TOP + 1.25, 0.35, M.window);
  }
  for (let i = 0; i < 2; i++) box([-1.6 + i * 0.85, -1.25 + i * 0.85], [1.26, 1.3], TOP + 0.15, 0.45, M.window);

  // pergola posts + slats
  for (const x of PERGOLA.x) for (const z of PERGOLA.z) box([x - 0.05, x + 0.05], [z - 0.05, z + 0.05], TOP, PERGOLA.h, M.wood);
  for (let i = 0; i < 9; i++) {
    const z = PERGOLA.z[0] + ((PERGOLA.z[1] - PERGOLA.z[0]) * i) / 8;
    box([PERGOLA.x[0] - 0.15, PERGOLA.x[1] + 0.15], [z - 0.025, z + 0.025], TOP + PERGOLA.h, 0.05, M.wood);
  }

  // cypress trees
  for (const [x, z, h] of TREES) {
    const cone = add(new Mesh(g(new ConeGeometry(0.22, h, 10)), M.tree));
    cone.position.set(x, groundHeight(x, z) + h / 2, z);
  }

  // sea-cave mouth on the cliff foot
  const cave = add(new Mesh(g(new CylinderGeometry(0.3, 0.3, 0.12, 20, 1, false, 0, Math.PI)), M.cave), false, false);
  cave.rotation.set(Math.PI / 2, 0, -SPA_MOUTH.a + Math.PI / 2);
  cave.position.set(SPA_MOUTH.x, 0.02, SPA_MOUTH.z);

  // ---- lights
  const hemi = new HemisphereLight(0xfff4e6, 0xb8a78e, 1.1);
  const ambient = new AmbientLight(0xffffff, 0.15);
  const sun = new DirectionalLight(0xfff0dc, 2.4);
  sun.position.set(-14, 18, 10);
  sun.target.position.set(-3, 0, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const sc = sun.shadow.camera;
  sc.left = -14;
  sc.right = 14;
  sc.top = 14;
  sc.bottom = -14;
  sc.near = 1;
  sc.far = 60;
  sun.shadow.bias = -0.0008;
  scene.add(hemi, ambient, sun, sun.target);

  const nightLights: Object3D[] = [];
  const poolLight = new PointLight(0x7fe8ff, 0, 7, 1.6);
  poolLight.position.set(-5.3, TOP + 0.5, -0.1);
  const warmA = new PointLight(0xffb36b, 0, 6, 1.8);
  warmA.position.set(-4.8, TOP + 0.8, 1.1);
  const warmB = new PointLight(0xffb36b, 0, 5, 1.8);
  warmB.position.set(-1.65, TOP + 0.7, -2.45);
  nightLights.push(poolLight, warmA, warmB);
  scene.add(...nightLights);

  // ---- camera state
  const state = { az: DEFAULT.az, polar: DEFAULT.polar, radius: DEFAULT.radius, target: DEFAULT.target.clone() };
  let anim: { from: typeof state; to: typeof state; t0: number; dur: number } | null = null;
  let raf = 0;
  let disposed = false;

  const applyCamera = () => {
    const { az, polar, radius, target } = state;
    camera.position.set(
      target.x + radius * Math.sin(polar) * Math.cos(az),
      target.y + radius * Math.cos(polar),
      target.z + radius * Math.sin(polar) * Math.sin(az),
    );
    camera.lookAt(target);
  };

  const tmp = new Vector3();
  const project = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const pts: Projected[] = SPOTS.map((s) => {
      tmp.set(...s.pos).project(camera);
      return { id: s.id, x: ((tmp.x + 1) / 2) * w, y: ((1 - tmp.y) / 2) * h, visible: tmp.z < 1 && Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.05 };
    });
    opts.onProject(pts);
  };

  const draw = () => {
    raf = 0;
    if (disposed) return;
    if (anim) {
      const t = Math.min(1, (performance.now() - anim.t0) / anim.dur);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      state.az = anim.from.az + (anim.to.az - anim.from.az) * e;
      state.polar = anim.from.polar + (anim.to.polar - anim.from.polar) * e;
      state.radius = anim.from.radius + (anim.to.radius - anim.from.radius) * e;
      state.target.lerpVectors(anim.from.target, anim.to.target, e);
      if (t >= 1) anim = null;
    }
    applyCamera();
    renderer.render(scene, camera);
    project();
    if (anim) request();
  };
  const request = () => {
    if (!raf && !disposed) raf = requestAnimationFrame(draw);
  };

  const animateTo = (to: Partial<typeof state>) => {
    const target = { az: to.az ?? state.az, polar: to.polar ?? state.polar, radius: to.radius ?? state.radius, target: (to.target ?? state.target).clone() };
    // take the short way round
    while (target.az - state.az > Math.PI) target.az -= Math.PI * 2;
    while (target.az - state.az < -Math.PI) target.az += Math.PI * 2;
    if (opts.reducedMotion) {
      Object.assign(state, { ...target, target: target.target });
      request();
      return;
    }
    anim = { from: { ...state, target: state.target.clone() }, to: target, t0: performance.now(), dur: 900 };
    request();
  };

  const resize = () => {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    request();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  // ---- pointer: drag to orbit; on touch only horizontal drags reach us (touch-action: pan-y)
  let drag: { x: number; y: number; id: number } | null = null;
  const onDown = (e: PointerEvent) => {
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
    anim = null;
  };
  const onMove = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    state.az += dx * 0.008;
    if (e.pointerType === "mouse") state.polar = Math.min(1.3, Math.max(0.45, state.polar - dy * 0.006));
    request();
  };
  const onUp = () => (drag = null);
  canvas.addEventListener("pointerdown", onDown);
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);

  const setMode = (mode: Mode) => {
    const night = mode === "night";
    scene.background = new Color(night ? 0x0d1820 : 0xebe4d8);
    hemi.color.set(night ? 0x2d4560 : 0xfff4e6);
    hemi.groundColor.set(night ? 0x0b1016 : 0xb8a78e);
    hemi.intensity = night ? 0.45 : 1.1;
    ambient.intensity = night ? 0.08 : 0.15;
    sun.color.set(night ? 0x9fb4ff : 0xfff0dc);
    sun.intensity = night ? 0.35 : 2.4;
    M.sea.color.set(night ? 0x14303d : 0x8fb9c2);
    M.pool.emissive.set(night ? 0x2fc9de : 0x000000);
    M.pool.emissiveIntensity = night ? 1.1 : 0;
    M.window.emissive.set(night ? 0xffa95e : 0x000000);
    M.window.emissiveIntensity = night ? 1.4 : 0;
    M.cave.emissive.set(night ? 0x5a3a1c : 0x000000);
    poolLight.intensity = night ? 6 : 0;
    warmA.intensity = night ? 4 : 0;
    warmB.intensity = night ? 3 : 0;
    request();
  };

  setMode(opts.mode);
  resize();

  return {
    setMode,
    rotate(delta) {
      animateTo({ az: state.az + delta });
    },
    zoom(f) {
      animateTo({ radius: Math.min(36, Math.max(9, state.radius * f)) });
    },
    focus(id) {
      const s = SPOTS.find((x) => x.id === id);
      if (!s) return;
      const [x, y, z] = s.pos;
      const az = Math.atan2(z - (-0.5), x - (-3.2)) + (id === "spa" || id === "stair" ? 0 : -0.6);
      animateTo({ target: new Vector3(x, Math.max(0.6, y * 0.8), z), radius: 15, polar: id === "spa" || id === "stair" ? 1.2 : 0.95, az: id === "spa" || id === "stair" ? az : state.az });
    },
    reset() {
      animateTo({ az: DEFAULT.az, polar: DEFAULT.polar, radius: DEFAULT.radius, target: DEFAULT.target });
    },
    dispose() {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      geos.forEach((x) => x.dispose());
      mats.forEach((x) => x.dispose());
      sun.shadow.map?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
