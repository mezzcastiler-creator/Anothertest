import * as THREE from "three";
import gsap from "gsap";
import { WORKS, type WorkPiece } from "../content/site";
import { letterMaterials } from "./materials";
import { Mirror } from "./mirror";
import { Pins, Picker, type Pin } from "./pins";
import { Post } from "./post";
import { PaceMonitor, TIERS, initialTier } from "./quality";
import { Rig, SHOTS } from "./rig";
import { ScrollMap } from "./scroll";
import { clamp, damp, sstep } from "./util";
import { buildAtmosphere } from "./world/atmosphere";
import { LEVEL_Y, buildBuilding } from "./world/building";
import { buildArchive, buildEmblem, buildHalo, buildProcess, buildRecords, buildStudio, buildWordmark } from "./world/pieces";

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

function loadTextures(pieces: WorkPiece[], onEach: () => void) {
  const loader = new THREE.TextureLoader();
  return Promise.all(
    pieces.map(
      (p) =>
        new Promise<[string, THREE.Texture | null]>((resolve) => {
          loader.load(
            p.src,
            (t) => {
              t.colorSpace = THREE.SRGBColorSpace;
              t.anisotropy = 4;
              onEach();
              resolve([p.id, t]);
            },
            undefined,
            () => {
              onEach();
              resolve([p.id, null]);
            },
          );
        }),
    ),
  ).then((list) => new Map(list.filter((e): e is [string, THREE.Texture] => e[1] !== null)));
}

/** A dark room with soft-box panels: what the stone and the letters reflect. */
function studioEnvironment(renderer: THREE.WebGLRenderer) {
  const room = new THREE.Scene();
  room.add(new THREE.Mesh(new THREE.BoxGeometry(30, 30, 30), new THREE.MeshBasicMaterial({ color: "#0b0907", side: THREE.BackSide })));
  const panel = (w: number, h: number, color: string, k: number, pos: [number, number, number], look: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.lookAt(...look);
    room.add(m);
  };
  panel(16, 16, "#fff4e2", 2.6, [0, 14, 0], [0, 0, 0]); // the skylight
  panel(12, 4, "#f4efe4", 1.1, [-14, 3, -4], [0, 3, 0]);
  panel(3, 10, "#f4efe4", 0.8, [10, 2, -12], [0, 2, 0]);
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
  renderer.setClearColor("#0d0b09", 1);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = tier.shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#0d0b09");
  scene.fog = new THREE.FogExp2("#0d0b09", 0.021);
  scene.environment = studioEnvironment(renderer);
  scene.environmentIntensity = 0.55;
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 700);

  /* ------------------------------------------------------------------- world */
  const octaves = tier.octaves;
  const building = buildBuilding(octaves);
  scene.add(building.group);

  const letterMats = letterMaterials(octaves);
  const ink = new THREE.MeshStandardMaterial({ color: "#0d0b09", roughness: 0.5, metalness: 0.1 });
  const floorClip = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  // the letters are clipped at the floor, so they can rise out of it (nothing else stands below y = 0)
  const wordmark = buildWordmark(letterMats, floorClip);
  scene.add(wordmark.group);
  const emblem = buildEmblem(letterMats, ink);
  scene.add(emblem.group);
  const studio = buildStudio(letterMats, octaves);
  scene.add(studio.group);
  const process = buildProcess(letterMats, octaves);
  scene.add(process.group);
  const records = buildRecords(octaves);
  scene.add(records.group);
  const halo = buildHalo();
  scene.add(halo.group);
  const air = buildAtmosphere(TIERS[0].dust);
  air.setDust(tier.dust);
  scene.add(air.group);

  /* ------------------------------------------------------------------ lights */
  scene.add(new THREE.HemisphereLight("#f4efe4", "#0d0b09", 0.32));
  const sky = new THREE.DirectionalLight("#fff3e0", 2.4);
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
  // a soft key light that travels with the camera and looks where it looks, and a faint lime bounce near the subject
  const key = new THREE.SpotLight("#ffeedd", 340, 90, 0.62, 0.85, 1.7);
  const bounce = new THREE.PointLight("#e4ffa8", 2.2, 14, 2);
  const fill = new THREE.PointLight("#f4efe4", 18, 30, 2);
  scene.add(key, key.target, bounce, fill);

  /* ---------------------------------------------------------------- loading */
  let loaded = 0;
  const total = WORKS.length + 3;
  const tick = () => o.onLoad(clamp(++loaded / total));
  const fontsReady = document.fonts?.ready.then(tick) ?? Promise.resolve(tick());
  const [textures] = await Promise.all([loadTextures(WORKS, tick), fontsReady]);

  const archive = buildArchive(WORKS, textures, octaves);
  scene.add(archive.group);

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
      world: () => tmp.copy(b.g.position).add(new THREE.Vector3(b.size * 0.5, b.size * 0.52, 0)),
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
  const introState = { running: false, done: false };
  rig.intro = o.reducedMotion ? 0 : 1;
  const tl = gsap.timeline({ paused: true });
  tl.to(rig, { intro: 0, duration: 3.6, ease: "power3.inOut" }, 0.1);
  wordmark.letters.forEach((l, i) => tl.to(l, { rise: 1, duration: 1.35, ease: "back.out(1.35)" }, 0.3 + i * 0.085));
  tl.to(building.floorUniforms.uMzGrid, { value: 1, duration: 3.0, ease: "power2.out" }, 0.05);
  tl.to(letterMats.lime, { value: 1, duration: 1.4, ease: "power2.inOut" }, 1.5);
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
  let hoveredPlate = -1, hoveredBlock = -1;
  const plateLocal = new THREE.Vector3();
  const hoverPoint = new THREE.Vector3();
  addEventListener(
    "click",
    (e) => {
      if (hoveredPlate < 0) return;
      if ((e.target as Element | null)?.closest?.(INTERACTIVE)) return;
      o.onOpenWork(archive.plates[hoveredPlate].piece.id);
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
      building.setActiveLevel(level);
      o.onLevel(level);
    }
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
    studio.group.visible = near(LEVEL_Y[3] + 2);
    process.group.visible = near(LEVEL_Y[4] + 2);
    records.group.visible = near(LEVEL_Y[5] + 2);
    halo.group.visible = near(LEVEL_Y[6] + 4, 30);

    // the pointer: letters rise under it in the lobby, plates turn to it in the archive, blocks lift in the studio
    const pointerOn = finePointer && !introState.running;
    let hoverX: number | null = null;
    if (pointerOn && t < 0.6 && picker.onPlaneZ(camera, 0.5, hoverPoint) && Math.abs(hoverPoint.y - 1.2) < 2.2) hoverX = hoverPoint.x;
    hoveredPlate = -1;
    let lx = 0, ly = 0;
    if (pointerOn && level === 2) {
      const hit = picker.pick(camera, archive.plates.map((p) => p.image));
      if (hit) {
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
    document.documentElement.classList.toggle("mz-pointing", hoveredPlate >= 0);

    // the set pieces
    wordmark.update(dt, hoverX, 1);
    emblem.update(dt, time, clamp(t / maxT), rig.pointer.sx, rig.pointer.sy, near(LEVEL_Y[1] + 2, 10) ? 1 : 0);
    archive.update(dt, hoveredPlate, lx, ly, 1);
    studio.update(dt, time, hoveredBlock, calm);
    process.update(time, sstep(T("workflow") - 0.85, T("workflow") + 0.25, t), calm);
    halo.update(time, sstep(T("records") + 0.1, T("contact"), t), calm);

    // the lights follow the camera
    camera.matrixWorld.extractBasis(right, up, back);
    key.position.copy(camera.position).addScaledVector(right, -3.2).addScaledVector(up, 3.4).addScaledVector(back, 1.5);
    key.target.position.copy(rig.target);
    fill.position.copy(camera.position).addScaledVector(right, 4).addScaledVector(up, -0.5);
    bounce.position.copy(rig.target).addScaledVector(back, 2.4).addScaledVector(up, -1.2);

    // air
    air.shared.uTime.value = calm ? 0 : time;
    air.shared.uCam.value.copy(camera.position);
    air.shaftMat.uniforms.uAmount.value = 1 - sstep(12, 30, camY);
    air.groundMat.uniforms.uAmount.value = 1 - sstep(5, 12, camY);
    (building.skyMaterial.uniforms.uTime as THREE.IUniform<number>).value = time;

    // the rush: how fast the camera is moving, felt at the edges of the lens
    const speed = dt > 0 ? camera.position.distanceTo(prevPos) / dt : 0;
    prevPos.copy(camera.position);
    const want = calm || frameNo < 3 ? 0 : clamp((speed - 5) / 26);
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
    if (mirrorOn && frameNo % 2 === 0) mirror.render(renderer, scene, camera, [building.floorMesh, air.group], building.floorUniforms.uMzReflM.value);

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
      scene.environment = studioEnvironment(renderer);
      sky.shadow.needsUpdate = true;
    },
    { signal },
  );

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
      renderer.dispose();
    },
  };
  return engine;
}
