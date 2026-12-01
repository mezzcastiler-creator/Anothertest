import * as THREE from "three";
import gsap from "gsap";
import { DESIGNS, SERVICES, WORKFLOW, WORKS, type WorkPiece } from "../content/site";
import { PALETTE, SHARED, ZONE_COLORS, letterMaterials } from "./materials";
import { Mirror } from "./mirror";
import { Pins, Picker, type Pin } from "./pins";
import { Post } from "./post";
import { PaceMonitor, TIERS, initialTier } from "./quality";
import { Rig, SHOTS } from "./rig";
import { ScrollMap } from "./scroll";
import { clamp, damp, sstep } from "./util";
import { buildAssembly } from "./world/assembly";
import { buildAtmosphere, buildBeams, type BeamSpec } from "./world/atmosphere";
import { TIME, buildCity, buildTraffic, setPixelScale } from "./world/future";
import { logoAtlas } from "./world/logos";
import { HOLE, LEVEL_Y, THICK, WALL_HEADING, WALL_R, buildBuilding } from "./world/building";
import { buildArchive, buildEmblem, buildHalo, buildProcess, buildRecords, buildSalon, buildStudio, buildWordmark, type Kit, type Reveal } from "./world/pieces";

// The whole experience: one renderer, one scene, one loop. The page's scroll
// is read, eased and turned into a time on the camera path; everything else
// (the intro, the lights, the callouts, the pointer, the lens) is worked out in
// the same frame from that time, so nothing drifts out of step.

export interface EngineOptions {
  canvas: HTMLCanvasElement;
  pinsRoot: HTMLElement | null;
  rail: HTMLElement | null;
  reducedMotion: boolean;
  /** The caller gave up before the engine started (React's development double mount): create nothing. */
  cancelled: AbortSignal;
  onLoad: (share: number) => void;
  onLevel: (level: number) => void;
  onOpenWork: (id: string) => void;
  /** The opening has reached the moment the headline should arrive (or was skipped). */
  onHero: () => void;
}

export interface Engine {
  /** Play the opening (the preloader calls it as its doors open). */
  intro: () => void;
  goTo: (shot: string) => void;
  refresh: () => void;
  dispose: () => void;
  readonly tier: number;
}

const INTERACTIVE = "a, button, input, textarea, select, label, summary, [role='button'], [data-no-pick]";

/** Every picture on display, loaded once each (keyed by its address). */
function loadTextures(all: WorkPiece[], onEach: () => void) {
  const loader = new THREE.TextureLoader();
  const pieces = all.filter((p, i) => all.findIndex((q) => q.src === p.src) === i);
  return Promise.all(
    pieces.map(
      (p) =>
        new Promise<[string, THREE.Texture | null]>((resolve) => {
          loader.load(
            p.src,
            (t) => {
              t.colorSpace = THREE.SRGBColorSpace;
              t.anisotropy = 8;
              onEach();
              resolve([p.src, t]);
            },
            undefined,
            () => {
              onEach();
              resolve([p.src, null]);
            },
          );
        }),
    ),
  ).then((list) => new Map(list.filter((e): e is [string, THREE.Texture] => e[1] !== null)));
}

/** A dark room with soft-box panels: what the stone and the letters reflect. */
function studioEnvironment(renderer: THREE.WebGLRenderer) {
  const room = new THREE.Scene();
  room.add(new THREE.Mesh(new THREE.BoxGeometry(30, 30, 30), new THREE.MeshBasicMaterial({ color: "#1c1712", side: THREE.BackSide })));
  const panel = (w: number, h: number, color: string, k: number, pos: [number, number, number], look: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.lookAt(...look);
    room.add(m);
  };
  panel(16, 16, "#fff1d8", 2.8, [0, 14, 0], [0, 0, 0]); // the skylight
  panel(12, 4, "#f2dcb0", 1.4, [-14, 3, -4], [0, 3, 0]); // a champagne wash
  panel(3, 10, "#f4efe4", 1.0, [10, 2, -12], [0, 2, 0]);
  panel(8, 3, "#7fc2bd", 0.7, [13, -1, 8], [0, -1, 0]); // a cool teal fill, low
  panel(30, 4, "#3a2c1e", 1.0, [0, -14, 0], [0, 0, 0]); // warm floor bounce
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(room, 0.04).texture;
  pm.dispose();
  room.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
  });
  return env;
}

export async function createEngine(o: EngineOptions): Promise<Engine | null> {
  /* ---------------------------------------------------------------- renderer */
  await new Promise((r) => setTimeout(r, 0));
  if (o.cancelled.aborted) return null; // never two renderers on one canvas
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: o.canvas, antialias: false, alpha: false, stencil: false, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  const abort = new AbortController();
  const { signal } = abort;
  let tierIndex = initialTier().index;
  const fixedTier = initialTier().fixed;
  let tier = TIERS[tierIndex];
  renderer.setClearColor("#151517", 1);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = tier.shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#151517");
  scene.fog = new THREE.FogExp2("#18181a", 0.0115);
  scene.environment = studioEnvironment(renderer);
  scene.environmentIntensity = 0.72;
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 700);

  /* ------------------------------------------------------------------- world */
  const octaves = tier.octaves;
  const building = buildBuilding(octaves);
  scene.add(building.group);

  const letterMats = letterMaterials(octaves);
  const kit: Kit = {
    face: letterMats.face,
    side: letterMats.side,
    ink: new THREE.MeshStandardMaterial({ color: "#151413", roughness: 0.24, metalness: 0.25, envMapIntensity: 1.2 }),
    ...building.materials,
    octaves,
  };
  const floorClip = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  // the wordmark has its own materials: it materialises in the opening (and is clipped at the floor as it settles)
  const wordDissolve = { value: o.reducedMotion ? 1 : 0 };
  const wordMats = letterMaterials(octaves, wordDissolve);
  const wordmark = buildWordmark(wordMats, floorClip);
  scene.add(wordmark.group);
  const assembly = buildAssembly("MEZZANIN", wordmark.cap, wordmark.track, wordmark.depth, 9000);
  assembly.setCount([9000, 7000, 4500, 2500][tierIndex]);
  scene.add(assembly.points);
  const emblem = buildEmblem(kit);
  scene.add(emblem.group);
  // the tools' logos, paired with each service and each step of the workflow as the portfolio pairs them
  const studioSets = SERVICES.map((sv) => [...new Set([...sv.logos, ...sv.more])]);
  const atlas = logoAtlas([...studioSets.flat(), ...WORKFLOW.flatMap((w) => w.logos)]);
  const studio = buildStudio(kit, atlas, studioSets);
  scene.add(studio.group);
  const process = buildProcess(kit, atlas, WORKFLOW.map((w) => w.logos));
  scene.add(process.group);
  const records = buildRecords(kit);
  scene.add(records.group);
  const halo = buildHalo();
  scene.add(halo.group);
  // the city round the tower, and the air traffic gliding round it
  const city = buildCity();
  scene.add(city.group);
  const traffic = buildTraffic();
  scene.add(traffic.points);
  const air = buildAtmosphere(TIERS[0].dust);
  air.setDust(tier.dust);
  scene.add(air.group);

  /* ------------------------------------------------------------------ lights */
  scene.add(new THREE.HemisphereLight("#ece6dc", "#221e1b", 0.58));
  const sky = new THREE.DirectionalLight("#fff0d8", 2.6);
  sky.position.set(7, 118, 14);
  sky.target.position.set(0, 0, 0);
  sky.castShadow = tier.shadows;
  sky.shadow.mapSize.set(2048, 2048);
  Object.assign(sky.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 20, far: 150 });
  sky.shadow.bias = -0.0004;
  sky.shadow.normalBias = 0.04;
  sky.shadow.radius = 3;
  sky.shadow.autoUpdate = false;
  sky.shadow.needsUpdate = true;
  scene.add(sky, sky.target);
  // a soft key light that travels with the camera and looks where it looks, a fill beside the lens, and a bounce
  // near the subject in the colour of the floor the camera is on
  const key = new THREE.SpotLight("#fff1dc", 320, 90, 0.66, 0.85, 1.7);
  const bounce = new THREE.PointLight("#d6b67c", 7, 16, 2);
  const fill = new THREE.PointLight("#f4e9d6", 16, 32, 2);
  const zoneColors = ZONE_COLORS.map((c) => new THREE.Color(c));
  scene.add(key, key.target, bounce, fill);

  /* ---------------------------------------------------------------- loading */
  let loaded = 0;
  const total = WORKS.length + DESIGNS.length + 3;
  const tick = () => o.onLoad(clamp(++loaded / total));
  const fontsReady = document.fonts?.ready.then(tick) ?? Promise.resolve(tick());
  const [textures] = await Promise.all([loadTextures([...WORKS, ...DESIGNS], tick), fontsReady]);

  const archive = buildArchive(WORKS, textures, kit);
  scene.add(archive.group);
  const salon = buildSalon(DESIGNS, textures, kit, WALL_R, WALL_HEADING[2]!);
  scene.add(salon.group);

  /* ----------------------------------------------- gallery light on every floor */
  const ceiling = (floor: number) => LEVEL_Y[floor + 1] - THICK - 0.42;
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const specs: BeamSpec[] = [
    ...[-6, 0, 6].map((x) => ({ from: V(x * 1.05, ceiling(0), 2.4), to: V(x * 0.85, 0.9, 0.2), radius: 2.0, color: "#ffe2b0", floor: 0 })),
    ...[-1.7, 1.7].map((z) => ({ from: V(HOLE + 3.6, ceiling(1), z), to: V(HOLE + 4.6, LEVEL_Y[1] + 2.6, z * 0.25), radius: 1.9, color: "#ffd9a8", floor: 1 })),
    // in the archive the beams make pools of light on the floor in front of each work, never a veil over it
    ...archive.plates.map((p) => ({
      from: p.center.clone().addScaledVector(p.normal, 3.4).setY(ceiling(2)),
      to: p.center.clone().addScaledVector(p.normal, 1.5).setY(LEVEL_Y[2] + 0.05),
      radius: 1.0,
      color: "#fff0d6",
      floor: 2,
    })),
    ...studio.blocks.map((b) => ({ from: V(b.g.position.x + 2.2, ceiling(3), b.g.position.z), to: b.g.position.clone(), radius: 1.6, color: "#cfeeea", floor: 3 })),
    ...process.nodes.map((n) => ({ from: n.g.position.clone().setY(ceiling(4)).add(V(0, 0, -2)), to: n.g.position.clone(), radius: 1.4, color: "#f6ebd0", floor: 4 })),
    ...records.steps.map((s) => ({ from: V(s.top.x - 1.6, ceiling(5), s.z), to: s.top.clone(), radius: 1.25, color: "#ffcf8e", floor: 5 })),
  ];
  const beams = buildBeams(specs, kit.bronze);
  beams.group.visible = tier.bloom > 0; // (the lightest tier goes without)
  scene.add(beams.group);

  /* ------------------------------------------------- floors coming in, in turn */
  // Arriving on a floor, its lights come up and its pieces come in one after another; leaving it, they go back
  // down (and come in again on the way back). Each floor is a GSAP timeline played forward or backward.
  // (real time, even on a slow device: a work should never wait behind a slowed-down reveal)
  gsap.ticker.lagSmoothing(0);
  const light: Reveal[] = LEVEL_Y.map(() => ({ v: 0 }));
  const floorTl = LEVEL_Y.map(() => gsap.timeline({ paused: true }));
  const stagger = (tl: gsap.core.Timeline, items: Reveal[], at: number, each: number, dur: number, ease: string) =>
    items.forEach((r, i) => tl.to(r, { v: 1, duration: dur, ease }, at + i * each));
  floorTl.forEach((tl, i) => tl.to(light[i], { v: 1, duration: 2.2, ease: "power2.inOut" }, 0));
  stagger(floorTl[1], emblem.reveal, 0.15, 0, 1.6, "power3.out");
  stagger(floorTl[2], archive.reveal, 0.2, 0.2, 1.15, "power2.inOut");
  stagger(floorTl[2], salon.reveal, 0.9, 0.07, 0.9, "power2.inOut");
  stagger(floorTl[3], studio.reveal, 0.15, 0.14, 1.2, "back.out(1.25)");
  stagger(floorTl[4], process.reveal, 0.2, 0.16, 0.9, "power3.out");
  stagger(floorTl[5], records.reveal, 0.15, 0.18, 0.95, "power3.out");
  if (o.reducedMotion) floorTl.forEach((tl) => tl.progress(1));
  const floorBeam = (floor: number, k: number, n: number) => {
    const a = (k / Math.max(1, n)) * 0.45;
    // (seen from above, down its axis, a cone of light would read as a blot: only from under the ceiling)
    const under = sstep(ceiling(floor) + 2, ceiling(floor), camera.position.y);
    return sstep(a, a + 0.55, light[floor].v) * under;
  };

  const rig = new Rig(SHOTS);
  rig.framePlates(archive.plates);
  rig.calm = o.reducedMotion;
  const scroll = new ScrollMap(rig.names, o.reducedMotion);
  const T = (name: string) => rig.names.indexOf(name);

  /* ------------------------------------------------------------------- lens */
  const post = new Post(renderer, tier);
  const mirror = new Mirror();
  building.floorUniforms.tMzRefl.value = mirror.rt.texture;

  /* ----------------------------------------------------------------- callouts */
  const tmp = new THREE.Vector3();
  const pins: Pin[] = [
    ...studio.blocks.map((b, i) => ({
      id: `cap-${i}`,
      world: () => tmp.copy(b.g.position).add(b.pin),
      at: [T("capabilities")],
    })),
    ...process.nodes.map((n, i) => ({ id: `flow-${i}`, world: () => tmp.copy(n.g.position).add(new THREE.Vector3(0, 0.95, 0)), at: [T("workflow")] })),
    ...records.steps.map((s, i) => ({ id: `rec-${i}`, world: () => tmp.copy(s.top).add(new THREE.Vector3(0, 0.2, 0)), at: [T("records")] })),
    ...archive.plates.map((p, i) => ({
      id: `plate-${i}`,
      world: () => tmp.copy(p.center).add(new THREE.Vector3(0, p.height / 2 + 0.42, 0)),
      at: [T("work"), T(`work-${i}`), T("collabs")],
    })),
  ];
  const callouts = new Pins(o.pinsRoot, pins);
  void PALETTE;
  const picker = new Picker(signal);

  /* ------------------------------------------------------------------ size */
  let W = 1, H = 1;
  function fitPixels() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const k = Math.min(1, Math.sqrt((tier.pixels * 1e6) / (W * H * dpr * dpr)));
    renderer.setPixelRatio(dpr * k);
    renderer.setSize(W, H, false);
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    post.setSize(size.x, size.y);
    mirror.setSize(size.x, size.y);
    air.dustMat.uniforms.uScale.value = renderer.getPixelRatio();
    setPixelScale(renderer.getPixelRatio());
    assembly.uniforms.uScale.value = renderer.getPixelRatio();
  }
  // the lobby leaves a band of free space between its headline and its copy: the wordmark is framed in it
  function measureGap() {
    const top = document.querySelector<HTMLElement>(".lobby__top"), bottom = document.querySelector<HTMLElement>(".lobby__bottom");
    if (!top || !bottom || !H) return;
    const a = top.offsetTop + top.offsetHeight, b = bottom.offsetTop;
    rig.gap = { c: (a + b) / 2 / H, h: Math.max(0.05, (b - a) / H) };
  }
  function resize() {
    const w = o.canvas.clientWidth || innerWidth, h = o.canvas.clientHeight || innerHeight;
    if (w === W && h === H) return;
    W = w;
    H = h;
    fitPixels();
    scroll.measure();
    measureGap();
  }
  resize();
  addEventListener("resize", resize, { signal });
  const ro = new ResizeObserver(() => {
    scroll.measure();
    measureGap();
  });
  ro.observe(document.body);
  signal.addEventListener("abort", () => ro.disconnect());

  /* ------------------------------------------------------------------ intro */
  // The opening, about seven seconds (any scroll, swipe or key after the first second skips to its end):
  //   0.0  the doors part on the open sky over the roof; the camera dives down the void on a turning spiral, past
  //        every floor, all of them lit, each one's edge flashing as it goes by
  //   2.4  a vortex of gold motes is turning round the lobby as the camera comes in low over the floor
  //   3.2  the motes fly in and settle on the letters; from 4.1 the stone letters materialise under them, a line of
  //        molten gold along the edge of what has appeared
  //   4.8  a ring of light runs out across the floor, the lobby's lights come up, the headline arrives
  const introState = { running: false, done: false };
  rig.intro = o.reducedMotion ? 0 : 1;
  rig.dive = o.reducedMotion ? 1 : 0;
  const tl = gsap.timeline({ paused: true });
  tl.to(rig, { dive: 1, duration: 4.4, ease: "power2.inOut" }, 0);
  tl.to(rig, { intro: 0, duration: 2.6, ease: "power2.inOut" }, 3.9);
  tl.set(assembly.points, { visible: true }, 2.2);
  tl.to(assembly.uniforms.uMorph, { value: 1, duration: 2.3, ease: "power1.inOut" }, 3.1);
  tl.to(wordDissolve, { value: 1, duration: 1.7, ease: "power2.inOut" }, 4.1);
  wordmark.letters.forEach((l, i) => tl.to(l, { rise: 1, duration: 1.5, ease: "power3.out" }, 4.0 + i * 0.05));
  tl.to(assembly.uniforms.uFade, { value: 1, duration: 1.1, ease: "power2.in" }, 5.3);
  tl.set(assembly.points, { visible: false }, 6.5);
  tl.to(building.floorUniforms.uMzWave, { value: 1, duration: 2.6, ease: "power2.out" }, 4.8);
  tl.to(building.floorUniforms.uMzGrid, { value: 1, duration: 2.8, ease: "power2.out" }, 4.8);
  tl.to(wordMats.lime, { value: 1, duration: 1.3, ease: "power2.inOut" }, 5.0);
  tl.call(() => void floorTl[0].play(), [], 4.9);
  tl.call(() => o.onHero(), [], 4.9);
  tl.eventCallback("onComplete", () => {
    introState.running = false;
    introState.done = true;
  });
  // the wordmark's letters wait under the floor until the intro, or stand at once with reduced motion
  if (o.reducedMotion) {
    tl.progress(1);
    introState.done = true;
  } else {
    tl.progress(0);
  }
  function finishIntro() {
    if (introState.done) return;
    tl.progress(1);
    floorTl[0].play();
    o.onHero();
    introState.running = false;
    introState.done = true;
  }
  const impatient = () => {
    if (introState.running && tl.time() > 0.8) finishIntro();
    scroll.release();
  };
  addEventListener("wheel", impatient, { passive: true, signal });
  addEventListener("touchmove", impatient, { passive: true, signal });
  addEventListener("keydown", (e) => ["ArrowDown", "PageDown", " ", "End", "Escape"].includes(e.key) && impatient(), { signal });
  addEventListener("touchstart", () => scroll.release(), { passive: true, signal });

  /* ------------------------------------------------------------------ pointer */
  let hoveredPlate = -1, hoveredBlock = -1, hoveredSalon = -1;
  const plateLocal = new THREE.Vector3();
  const hoverPoint = new THREE.Vector3();
  addEventListener(
    "click",
    (e) => {
      if (hoveredPlate < 0 && hoveredSalon < 0) return;
      if ((e.target as Element | null)?.closest?.(INTERACTIVE)) return;
      o.onOpenWork(hoveredPlate >= 0 ? archive.plates[hoveredPlate].piece.id : salon.frames[hoveredSalon].piece.id);
    },
    { signal },
  );

  /* ------------------------------------------------------------------ loop */
  const pace = new PaceMonitor();
  const prevPos = new THREE.Vector3();
  let rush = 0, time = 0, last = performance.now(), frameNo = 0, level = -1, lastShadowT = -1;
  const right = new THREE.Vector3(), up = new THREE.Vector3(), back = new THREE.Vector3();
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;

  function stepDown() {
    if (fixedTier || tierIndex >= TIERS.length - 1) return;
    tierIndex++;
    tier = TIERS[tierIndex];
    post.setTier(tier);
    air.setDust(tier.dust);
    fitPixels();
    document.documentElement.dataset.tier = String(tierIndex);
  }

  function frame(now: number) {
    const interval = (now - last) / 1000;
    const dt = Math.min(0.1, Math.max(0, interval));
    last = now;
    time += dt;

    if (introState.running) tl.time(tl.time() + Math.min(dt, 1 / 30)); // a hitch slows the intro instead of skipping it

    const t = scroll.update(dt);
    rig.apply(camera, t, W, H, dt);
    const maxT = rig.maxT;
    const calm = o.reducedMotion;

    // the floor the camera is on
    if (rig.level !== level) {
      level = rig.level;
      o.onLevel(level);
    }
    // each floor comes in while the camera is within it, and goes back down once the camera has left
    const cy = camera.position.y;
    for (let i = 0; i < LEVEL_Y.length && !introState.running; i++) {
      const lo = LEVEL_Y[i] - 2.5, hi = (LEVEL_Y[i + 1] ?? LEVEL_Y[i] + 20) - 1.5;
      const inside = cy > lo && cy < hi && (i > 0 || introState.done);
      const ftl = floorTl[i];
      if (o.reducedMotion) continue;
      if (inside && (ftl.reversed() || (!ftl.isActive() && ftl.progress() < 1))) ftl.play();
      else if (!inside && !ftl.reversed() && ftl.progress() > 0) ftl.reverse();
    }
    for (let i = 1; i < LEVEL_Y.length; i++) {
      const flash = introState.running ? Math.exp(-(((cy - LEVEL_Y[i]) / 4.5) ** 2)) : 0;
      building.setLineLime(i, Math.max(i === level ? light[i].v : 0, flash));
    }
    assembly.uniforms.uTime.value = time;
    // the elevator's car: the camera's height as a floor number (0 = G … 6 = R), shown on the floor indicator
    let floorF = 0;
    for (let i = 0; i < LEVEL_Y.length - 1; i++) {
      if (camera.position.y >= LEVEL_Y[i] + 1.5) floorF = i + clamp((camera.position.y - LEVEL_Y[i] - 1.5) / (LEVEL_Y[i + 1] - LEVEL_Y[i]));
    }
    o.rail?.style.setProperty("--car", clamp(floorF / (LEVEL_Y.length - 1)).toFixed(4));

    // only what is near the camera is drawn
    const camY = camera.position.y;
    const near = (y: number, span = 24) => Math.abs(camY - y) < span;
    wordmark.group.visible = near(1, 30);
    emblem.group.visible = near(LEVEL_Y[1] + 2);
    archive.group.visible = near(LEVEL_Y[2] + 2);
    salon.group.visible = near(LEVEL_Y[2] + 6);
    studio.group.visible = near(LEVEL_Y[3] + 2);
    process.group.visible = near(LEVEL_Y[4] + 2);
    records.group.visible = near(LEVEL_Y[5] + 2);
    halo.group.visible = near(LEVEL_Y[6] + 4, 30);
    // the reflections of the floor the camera is on
    if (probes.length) {
      let pi = 0;
      for (let i = 1; i < LEVEL_Y.length; i++) if (camY > (LEVEL_Y[i - 1] + LEVEL_Y[i]) / 2 + 1.5) pi = i;
      if (scene.environment !== probes[pi]) scene.environment = probes[pi];
    }

    // the pointer: letters rise under it in the lobby, plates turn to it in the archive, blocks lift in the studio
    const pointerOn = finePointer && !introState.running;
    let hoverX: number | null = null;
    if (pointerOn && t < 0.6 && picker.onPlaneZ(camera, 0.5, hoverPoint) && Math.abs(hoverPoint.y - 1.2) < 2.2) hoverX = hoverPoint.x;
    hoveredPlate = -1;
    hoveredSalon = -1;
    let lx = 0, ly = 0;
    if (pointerOn && level === 2) {
      const hit = picker.pick(camera, [...archive.plates.map((p) => p.image), ...salon.frames.map((f) => f.image)]);
      const si = hit ? salon.frames.findIndex((f) => f.image === hit.object) : -1;
      if (si >= 0) hoveredSalon = si;
      else if (hit) {
        hoveredPlate = archive.plates.findIndex((p) => p.image === hit.object);
        hit.object.worldToLocal(plateLocal.copy(hit.point));
        const p = archive.plates[hoveredPlate];
        lx = clamp((plateLocal.x / p.width) * 2, -1, 1);
        ly = clamp((plateLocal.y / p.height) * 2, -1, 1);
      }
    }
    hoveredBlock = -1;
    if (pointerOn && level === 3) {
      const hit = picker.pick(camera, studio.blocks.map((b) => b.body));
      if (hit) hoveredBlock = hit.object.userData.block as number;
    }
    callouts.setHot(hoveredBlock >= 0 ? `cap-${hoveredBlock}` : hoveredPlate >= 0 ? `plate-${hoveredPlate}` : "");
    document.documentElement.classList.toggle("mz-pointing", hoveredPlate >= 0 || hoveredSalon >= 0);

    // the set pieces
    wordmark.update(dt, hoverX, 1);
    emblem.update(dt, time, clamp(t / maxT), rig.pointer.sx, rig.pointer.sy, near(LEVEL_Y[1] + 2, 10) ? 1 : 0);
    archive.update(dt, hoveredPlate, lx, ly);
    salon.update(dt, hoveredSalon);
    records.update();
    beams.update(camera.position, calm ? 0 : time, floorBeam);
    SHARED.uMzSweep.value = calm ? 0 : time;
    studio.update(dt, time, hoveredBlock, calm, camera);
    TIME.value = calm ? 20 : time;
    process.update(time, sstep(T("workflow") - 0.85, T("workflow") + 0.25, t), calm);
    halo.update(time, sstep(T("records") + 0.1, T("contact"), t), calm);

    // the lights follow the camera
    camera.matrixWorld.extractBasis(right, up, back);
    key.position.copy(camera.position).addScaledVector(right, -3.2).addScaledVector(up, 3.4).addScaledVector(back, 1.5);
    key.target.position.copy(rig.target);
    // (both kept high: low down, a glossy floor would show them as a streak of light)
    fill.position.copy(camera.position).addScaledVector(right, 4).addScaledVector(up, 2.8);
    bounce.position.copy(rig.target).addScaledVector(back, 2.4).addScaledVector(up, 1.8);
    bounce.color.lerp(zoneColors[level] ?? zoneColors[0], damp(2, dt));
    // (none in the lobby: it has its own beams, and its polished floor would show the bounce as a streak)
    bounce.intensity += ((level === 0 ? 0 : 7) - bounce.intensity) * damp(2, dt);

    // air
    air.shared.uTime.value = calm ? 0 : time;
    air.shared.uCam.value.copy(camera.position);
    air.shaftMat.uniforms.uAmount.value = 1 - sstep(12, 30, camY);
    air.groundMat.uniforms.uAmount.value = 1 - sstep(5, 12, camY);
    (building.skyMaterial.uniforms.uTime as THREE.IUniform<number>).value = time;

    // the rush: how fast the camera is moving, felt at the edges of the lens
    const speed = dt > 0 ? camera.position.distanceTo(prevPos) / dt : 0;
    prevPos.copy(camera.position);
    const want = calm || frameNo < 3 ? 0 : clamp((speed - 5) / 26) * (introState.running ? 0.75 : 1);
    rush += (want - rush) * damp(want > rush ? 6 : 3, dt);

    // the skylight's shadows are worked out again only while the wordmark is moving in the lobby
    if (tier.shadows && camY < 12 && (introState.running || Math.abs(time - lastShadowT) > 0.25)) {
      const moving = introState.running || hoverX !== null || wordmark.letters.some((l) => Math.abs(l.spring.v) > 0.01);
      if (moving || lastShadowT < 0) {
        sky.shadow.needsUpdate = true;
        lastShadowT = time;
      }
    }

    // the mirror in the lobby floor
    const mirrorOn = tier.mirror && camY < 9 && !post.direct;
    building.floorUniforms.uMzRefl.value = mirrorOn ? 1 : 0;
    if (mirrorOn && frameNo % 2 === 0) mirror.render(renderer, scene, camera, [building.floorMesh, air.group, beams.group, building.glassMesh], building.floorUniforms.uMzReflM.value);

    callouts.update(camera, t, W, H, W > 760 && W > H);
    post.render(scene, camera, time, rush);
    frameNo++;

    if (!fixedTier && pace.check(interval, !scroll.settled || introState.running || rush > 0.05)) stepDown();
  }

  // at rest (nothing scrolling, the pointer still) the scene is drawn at half rate: the drift needs no more
  let lastInput = performance.now();
  for (const type of ["pointermove", "pointerdown", "wheel", "scroll", "keydown", "touchstart"]) {
    addEventListener(type, () => (lastInput = performance.now()), { passive: true, signal });
  }
  let skip = 0;
  function loop(now: number) {
    const resting = introState.done && scroll.settled && now - lastInput > 1800 && rush < 0.01;
    if (resting && skip++ % 2) return;
    frame(now);
  }

  /* -------------------------------------------- a GPU taken away and given back */
  o.canvas.addEventListener("webglcontextlost", (e) => e.preventDefault(), { signal });
  o.canvas.addEventListener(
    "webglcontextrestored",
    () => {
      probes.length = 0;
      scene.environment = studioEnvironment(renderer);
      scene.environmentIntensity = 0.72;
      sky.shadow.needsUpdate = true;
    },
    { signal },
  );

  /* ------------------------------------------------ the building's own reflections */
  // Each floor gets its own reflections, captured once (while the preloader is up) from the middle of the void with
  // every piece in place: metal, glass and polished stone then mirror the real ceilings, walls, lights and city round
  // them rather than a studio. The camera's floor picks which one is in use.
  const probes: THREE.Texture[] = [];
  function bakeProbes() {
    if (tierIndex > 2 || post.direct) return;
    const was = floorTl.map((f) => f.progress());
    const assemblyWas = assembly.points.visible;
    floorTl.forEach((f) => f.progress(1));
    assembly.points.visible = false;
    emblem.update(0.016, 0, 0.5, 0, 0, 1);
    archive.update(0.016, -1, 0, 0);
    salon.update(0.016, -1);
    records.update();
    studio.update(0.016, 0, -1, true, camera);
    process.update(0, 1, true);
    halo.update(0, 1, true);
    beams.update(camera.position, 0, floorBeam);
    const pm = new THREE.PMREMGenerator(renderer);
    try {
      for (let i = 0; i < LEVEL_Y.length; i++) {
        probes.push(pm.fromScene(scene, 0, 0.4, 320, { size: 256, position: new THREE.Vector3(0, LEVEL_Y[i] + 3.2, 0) }).texture);
      }
    } catch {
      probes.length = 0;
    }
    pm.dispose();
    floorTl.forEach((f, i) => f.progress(was[i]));
    assembly.points.visible = assemblyWas;
    if (probes.length) scene.environmentIntensity = 1.0;
  }

  /* --------------------------------------------------- shaders built up front */
  scroll.measure();
  scroll.read();
  scroll.current = scroll.target;
  rig.apply(camera, scroll.current, W, H, 0);
  try {
    await renderer.compileAsync(scene, camera);
  } catch {
    /* compiled on first draw instead */
  }
  bakeProbes();
  tick();
  renderer.setAnimationLoop(loop);
  document.documentElement.dataset.tier = String(tierIndex);

  const engine: Engine = {
    get tier() {
      return tierIndex;
    },
    intro() {
      if (introState.done || introState.running) return;
      // arriving further down the page (a link to a floor, a reload): no opening
      if (scroll.target > 0.3) {
        finishIntro();
        return;
      }
      introState.running = true;
      // the dive shows the whole building lit: every floor's pieces in place (the ones the camera has left go
      // back down afterwards, unseen)
      floorTl.forEach((f, i) => i > 0 && f.progress(1));
      tl.time(0);
    },
    goTo(shot: string) {
      finishIntro();
      scroll.goTo(shot);
    },
    refresh() {
      scroll.measure();
    },
    dispose() {
      abort.abort();
      renderer.setAnimationLoop(null);
      tl.kill();
      floorTl.forEach((f) => f.kill());
      scroll.dispose();
      post.dispose();
      mirror.dispose();
      textures.forEach((t) => t.dispose());
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.LineSegments) {
          obj.geometry.dispose();
          const m = obj.material as THREE.Material | THREE.Material[];
          (Array.isArray(m) ? m : [m]).forEach((x) => x.dispose());
        }
      });
      scene.environment?.dispose();
      probes.forEach((p) => p.dispose());
      renderer.dispose();
    },
  };
  return engine;
}
