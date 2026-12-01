import * as THREE from "three";
import { mergeSimple } from "../glyphs";
import { PALETTE, ZONE_COLORS, glassMaterial, glowMaterial, lobbyFloorMaterial, metalMaterial, setZoneHeights, stoneMaterial } from "../materials";
import { buildCeilingPanels, buildRibbons, buildRoofDeck, chaseMaterial, finLightMaterial, type RibbonSpec } from "./future";

// The building: a tall atrium with floating floors stacked around a square void.
// One floor per section of the site, from the lobby (G) up to the roof (R). The
// camera rises through the void, and each floor holds its own set piece at the
// edge of the void, where the camera can see it across the empty middle, in
// front of a feature wall in that floor's own material.
//
// Materials: polished limestone-terrazzo floors and fluted columns, brushed bronze
// fascias, capitals and rails, smoked glass balustrades, coffered ceilings with a
// recessed light panel in every coffer, lines of light set into the feature walls
// and running round the floors' edges, and a ring of titanium fins outside, each
// with a line of light that a pulse climbs now and then.

/** Height of each floor's top surface, in order: G, M, 1, 2, 3, 4, R. */
export const LEVEL_Y = [0, 9, 22, 35, 48, 61, 74];
export const HOLE = 7; // half size of the void
export const SLAB = 26; // half size of each floor plate
export const THICK = 0.9;
/** Where each floor's feature wall stands (radians, 0 = +x, measured towards +z), or null for none. */
export const WALL_HEADING: (number | null)[] = [-Math.PI / 2, 0, -Math.PI / 2, Math.PI, Math.PI / 2, 0, null];
export const WALL_R = 16.8;

/** A curved wall seen from the centre of the void, with vertical flutes. */
function flutedWall(radius: number, height: number, heading: number, arc: number, flutes: number, depth: number) {
  const segs = Math.max(64, flutes * 6);
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= 1; j++) {
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const th = heading - arc / 2 + arc * u;
      const r = radius + depth * Math.pow(0.5 - 0.5 * Math.cos(u * flutes * Math.PI * 2), 0.6);
      pos.push(Math.cos(th) * r, j * height, Math.sin(th) * r);
    }
  }
  for (let i = 0; i < segs; i++) {
    const a = i, b = i + 1, c = i + segs + 1, d = c + 1;
    idx.push(a, b, c, b, d, c); // wound so the faces look in, towards the void
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A column shaft one unit tall: a fluted cylinder with a slight entasis. */
function shaftGeometry(radius: number) {
  const N = 72, FLUTES = 16, rows = 6, pos: number[] = [], idx: number[] = [];
  for (let j = 0; j <= rows; j++) {
    const v = j / rows;
    const taper = 1 - 0.06 * v * v;
    for (let i = 0; i < N; i++) {
      const th = (i / N) * Math.PI * 2;
      const r = radius * taper * (1 - 0.07 * Math.pow(0.5 - 0.5 * Math.cos(th * FLUTES), 0.7));
      pos.push(Math.cos(th) * r, v - 0.5, Math.sin(th) * r);
    }
  }
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < N; i++) {
      const a = j * N + i, b = j * N + ((i + 1) % N), c = a + N, d = b + N;
      idx.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function buildBuilding(octaves: number) {
  setZoneHeights(LEVEL_Y, THICK);
  const group = new THREE.Group();
  const limestone = stoneMaterial({ color: "#a4978a", roughness: 0.22, grain: 0.6, scale: 2.6, seams: 0.16, veins: 0.35, chips: 0.45, envMapIntensity: 1.0 }, octaves);
  const plaster = stoneMaterial({ color: "#b7aa93", roughness: 0.8, grain: 0.5, scale: 4.5 }, octaves);
  const edgeStone = stoneMaterial({ color: "#5d5246", roughness: 0.6, grain: 0.6, scale: 2.2 }, octaves);
  const shaftStone = stoneMaterial({ color: "#d2c4aa", roughness: 0.4, grain: 0.6, scale: 1.8, veins: 0.35, envMapIntensity: 0.8 }, octaves);
  const bronze = metalMaterial({ color: PALETTE.bronze, roughness: 0.42, brushed: 0.8, sweep: 0.35 }, octaves);
  const titanium = metalMaterial({ color: "#3a3631", roughness: 0.3, brushed: 0.35, sweep: 0.25 }, octaves);
  const champagne = metalMaterial({ color: "#c7a46a", roughness: 0.4, brushed: 0.7, sweep: 0.35 }, octaves);
  const satin = metalMaterial({ color: "#5b5852", roughness: 0.34, brushed: 0.4, sweep: 0.3 }, octaves);

  /* ---- The lobby floor ---- */
  const floor = lobbyFloorMaterial(octaves);
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(150, 150).rotateX(-Math.PI / 2), floor.material);
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  /* ---- The floors: square rings of limestone around the void ---- */
  const ring = (outer: number, inner: number) => {
    const s = new THREE.Shape();
    s.moveTo(-outer, -outer).lineTo(outer, -outer).lineTo(outer, outer).lineTo(-outer, outer).closePath();
    const h = new THREE.Path();
    h.moveTo(-inner, -inner).lineTo(-inner, inner).lineTo(inner, inner).lineTo(inner, -inner).closePath();
    s.holes.push(h);
    return s;
  };
  const extrudeRing = (outer: number, inner: number, depth: number) => {
    const g = new THREE.ExtrudeGeometry(ring(outer, inner), { depth, bevelEnabled: false });
    g.rotateX(-Math.PI / 2); // extruded along +y, from 0 to depth
    return g;
  };
  const slabGeo = extrudeRing(SLAB, HOLE, THICK);
  const slabs: THREE.Mesh[] = [];
  const fasciaGeo = extrudeRing(HOLE + 0.35, HOLE - 0.06, 0.44);
  const nosingGeo = extrudeRing(HOLE + 0.14, HOLE - 0.025, 0.045);
  // the roof is a terrace: darker stone, with champagne inlay lines (its seams) that read from the sky
  const terrace = stoneMaterial({ color: "#3b3631", roughness: 0.32, grain: 0.8, scale: 2.4, seams: -0.9, veins: 0.2, chips: 0.4, envMapIntensity: 1.0 }, octaves);
  LEVEL_Y.forEach((y, i) => {
    if (i === 0) return;
    const m = new THREE.Mesh(slabGeo, [i === LEVEL_Y.length - 1 ? terrace : limestone, edgeStone]); // caps (top and underside), side walls
    m.position.y = y - THICK;
    m.castShadow = true;
    m.receiveShadow = true;
    // a bronze fascia round the void, under a champagne nosing on the edge of the floor
    const fascia = new THREE.Mesh(fasciaGeo, bronze);
    fascia.position.y = y - THICK - 0.02;
    const nosing = new THREE.Mesh(nosingGeo, champagne);
    nosing.position.y = y - 0.02;
    group.add(m, fascia, nosing);
    slabs.push(m);
  });
  group.add(buildRoofDeck(SLAB - 0.6, HOLE + 0.4, LEVEL_Y[LEVEL_Y.length - 1] + 0.012));

  /* ---- Lines of light: on the inside edge of every floor (lit in lime on the floor the camera is on) and a
          fainter one round the outside ---- */
  const lineGeo = extrudeRing(HOLE + 0.002, HOLE - 0.075, 0.06);
  const outerLineGeo = extrudeRing(SLAB + 0.03, SLAB - 0.002, 0.05);
  const lines: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  LEVEL_Y.forEach((y, i) => {
    if (i === 0) return;
    // pulses of light run round each edge, the upper and lower lines in opposite directions
    const top = new THREE.Mesh(lineGeo, chaseMaterial("#f4e3c0", 1.1, 0.045, i * 0.37));
    top.position.y = y - 0.5;
    const under = new THREE.Mesh(lineGeo, chaseMaterial("#f4e3c0", 0.9, -0.035, i * 0.21));
    under.position.y = y - THICK - 0.05;
    const outer = new THREE.Mesh(outerLineGeo, chaseMaterial("#f2dcb0", 0.6, 0.02, i * 0.53));
    outer.position.y = y - 0.2;
    group.add(top, under, outer);
    lines.push(top);
  });
  // a lime line on the lobby floor, in front of the wordmark
  const lobbyLine = new THREE.Mesh(new THREE.BoxGeometry(15, 0.012, 0.018), glowMaterial(PALETTE.lime, 1.25));
  lobbyLine.position.set(0, 0.015, 1.25);
  group.add(lobbyLine);

  /* ---- Glass balustrades round the void on every upper floor: smoked glass, a bronze rail, satin posts ---- */
  const glassParts: THREE.BufferGeometry[] = [];
  const railParts: THREE.BufferGeometry[] = [];
  const postMats: THREE.Matrix4[] = [];
  const e = HOLE + 0.3, len = e * 2;
  for (let i = 1; i < LEVEL_Y.length; i++) {
    const y = LEVEL_Y[i];
    for (let side = 0; side < 4; side++) {
      const rot = side * (Math.PI / 2);
      const m = new THREE.Matrix4().makeRotationY(rot);
      const glass = new THREE.BoxGeometry(len - 0.1, 1.0, 0.024).translate(0, y + 0.56, -e).applyMatrix4(m);
      const rail = new THREE.BoxGeometry(len + 0.08, 0.06, 0.1).translate(0, y + 1.1, -e).applyMatrix4(m);
      glassParts.push(glass);
      railParts.push(rail);
      for (let k = 0; k < 6; k++) {
        const along = -e + (len / 6) * k;
        const p = new THREE.Vector3(along, y + 0.55, -e).applyMatrix4(m);
        postMats.push(new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot), new THREE.Vector3(0.05, 1.1, 0.07)));
      }
    }
  }
  const glassMesh = new THREE.Mesh(mergeSimple(glassParts), glassMaterial());
  glassMesh.renderOrder = 5;
  const railMesh = new THREE.Mesh(mergeSimple(railParts), bronze);
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), satin, postMats.length);
  postMats.forEach((m, i) => posts.setMatrixAt(i, m));
  group.add(glassMesh, railMesh, posts);

  /* ---- Coffered ceilings: a grid of beams under every upper floor ---- */
  const beamMats: THREE.Matrix4[] = [];
  const STEP = 3.25;
  const q0 = new THREE.Quaternion();
  for (let i = 1; i < LEVEL_Y.length; i++) {
    const y = LEVEL_Y[i] - THICK - 0.19;
    for (let c = -SLAB + 1.6; c <= SLAB - 1.6; c += STEP) {
      const runs: [number, number][] = Math.abs(c) > HOLE + 0.4 ? [[-SLAB, SLAB]] : [[-SLAB, -HOLE - 0.4], [HOLE + 0.4, SLAB]];
      for (const [a, b] of runs) {
        const mid = (a + b) / 2, l = b - a;
        beamMats.push(new THREE.Matrix4().compose(new THREE.Vector3(mid, y, c), q0, new THREE.Vector3(l, 0.38, 0.26)));
        beamMats.push(new THREE.Matrix4().compose(new THREE.Vector3(c, y, mid), q0, new THREE.Vector3(0.26, 0.38, l)));
      }
    }
  }
  const beams = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), plaster, beamMats.length);
  beamMats.forEach((m, i) => beams.setMatrixAt(i, m));
  beams.receiveShadow = true;
  group.add(beams);
  // a recessed light panel in every coffer, in a warm white touched with the colour of the floor below it
  const panelSpots: { x: number; y: number; z: number; tint: THREE.Color }[] = [];
  const centres: number[] = [];
  for (let c = -SLAB + 1.6; c + STEP <= SLAB - 1.6 + 1e-6; c += STEP) centres.push(c + STEP / 2);
  const warmWhite = new THREE.Color("#fff0d8");
  for (let i = 1; i < LEVEL_Y.length; i++) {
    const tint = warmWhite.clone().lerp(new THREE.Color(ZONE_COLORS[i - 1]), 0.3);
    for (const x of centres)
      for (const z of centres) {
        if (Math.max(Math.abs(x), Math.abs(z)) < HOLE + 1.2) continue; // over the void: no ceiling
        panelSpots.push({ x, y: LEVEL_Y[i] - THICK - 0.015, z, tint });
      }
  }
  const panels = buildCeilingPanels(panelSpots, STEP - 0.95);
  group.add(panels.mesh);

  /* ---- Columns: fluted limestone shafts with bronze bases and capitals, floor to floor. Only on the diagonals
          and round the edge, so no shot looking along an axis of the building has one in its way. ---- */
  const spots: [number, number][] = [[18, 18], [-18, 18], [18, -18], [-18, -18], [24, 10], [24, -10], [-24, 10], [-24, -10], [10, 24], [-10, 24], [10, -24], [-10, -24]];
  const n = spots.length * (LEVEL_Y.length - 1);
  const shafts = new THREE.InstancedMesh(shaftGeometry(0.46), shaftStone, n);
  const bases = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.62, 0.68, 0.36, 40), bronze, n);
  const caps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.7, 0.55, 0.3, 40), bronze, n);
  const capRings = new THREE.InstancedMesh(new THREE.TorusGeometry(0.5, 0.045, 8, 40).rotateX(Math.PI / 2), champagne, n);
  let ci = 0;
  for (let i = 0; i < LEVEL_Y.length - 1; i++) {
    const y0 = LEVEL_Y[i], y1 = LEVEL_Y[i + 1] - THICK - 0.38, h = y1 - y0;
    for (const [x, z] of spots) {
      shafts.setMatrixAt(ci, new THREE.Matrix4().compose(new THREE.Vector3(x, y0 + 0.36 + (h - 0.66) / 2, z), q0, new THREE.Vector3(1, h - 0.66, 1)));
      bases.setMatrixAt(ci, new THREE.Matrix4().makeTranslation(x, y0 + 0.18, z));
      caps.setMatrixAt(ci, new THREE.Matrix4().makeTranslation(x, y1 - 0.15, z));
      capRings.setMatrixAt(ci, new THREE.Matrix4().makeTranslation(x, y1 - 0.34, z));
      ci++;
    }
  }
  shafts.castShadow = true;
  shafts.receiveShadow = true;
  group.add(shafts, bases, caps, capRings);

  /* ---- Feature walls: one behind each floor's set piece, in that floor's own material ---- */
  const wallSpec = [
    { mat: stoneMaterial({ color: "#5e4f40", roughness: 0.5, grain: 0.6, scale: 2, veins: 0.3 }, octaves), flutes: 26, depth: 0.16 }, // G: deep honed stone, so the ivory letters stand out
    { mat: metalMaterial({ color: "#8a5d33", roughness: 0.48, brushed: 0.9, sweep: 0.35 }, octaves), flutes: 120, depth: 0.05 }, // M: reeded bronze
    { mat: stoneMaterial({ color: PALETTE.emerald, roughness: 0.3, grain: 0.25, scale: 2.4, envMapIntensity: 1 }, octaves), flutes: 14, depth: 0.03 }, // 1: emerald lacquer
    { mat: stoneMaterial({ color: "#2a4746", roughness: 0.42, grain: 0.35, scale: 1.4 }, octaves), flutes: 64, depth: 0.12 }, // 2: teal fluting
    { mat: stoneMaterial({ color: "#3a3631", roughness: 0.5, grain: 0.4, scale: 2 }, octaves), flutes: 10, depth: 0.02 }, // 3: graphite
    { mat: stoneMaterial({ color: "#86694c", roughness: 0.62, grain: 1.1, scale: 1.0, bands: 1.6 }, octaves), flutes: 16, depth: 0.04 }, // 4: umber travertine
  ];
  const arc = 1.95;
  const walls: THREE.Mesh[] = [];
  wallSpec.forEach((s, i) => {
    const heading = WALL_HEADING[i];
    if (heading === null) return;
    const y0 = LEVEL_Y[i], h = LEVEL_Y[i + 1] - THICK - y0;
    const w = new THREE.Mesh(flutedWall(WALL_R, h, heading, arc, s.flutes, s.depth), s.mat);
    w.position.y = y0;
    w.receiveShadow = true;
    group.add(w);
    walls.push(w);
  });
  // the emerald gallery wall gets champagne reveals between its panels; the graphite wall, champagne bands; the
  // lobby and travertine walls, a warm light cove along their top
  const reveals: THREE.Matrix4[] = [];
  const addReveals = (level: number, count: number, width: number) => {
    const heading = WALL_HEADING[level]!, y0 = LEVEL_Y[level], h = LEVEL_Y[level + 1] - THICK - y0;
    for (let k = 0; k <= count; k++) {
      const th = heading - arc / 2 + (arc * k) / count;
      const p = new THREE.Vector3(Math.cos(th) * (WALL_R - 0.02), y0 + h / 2, Math.sin(th) * (WALL_R - 0.02));
      reveals.push(new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -th), new THREE.Vector3(width, h, width)));
    }
  };
  addReveals(2, 14, 0.06); // the emerald gallery
  addReveals(5, 9, 0.09); // the travertine records wall
  const revealMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), champagne, reveals.length);
  reveals.forEach((m, i) => revealMesh.setMatrixAt(i, m));
  group.add(revealMesh);
  const bandArc = (level: number, yOff: number, mat: THREE.Material, thick = 0.025) => {
    const heading = WALL_HEADING[level]!;
    const t = new THREE.Mesh(new THREE.TorusGeometry(WALL_R - 0.04, thick, 5, 96, arc), mat);
    t.rotation.x = Math.PI / 2;
    t.rotation.z = heading - arc / 2;
    t.position.y = LEVEL_Y[level] + yOff;
    group.add(t);
  };
  for (const yOff of [2.2, 4.4, 6.6, 8.8]) bandArc(4, yOff, champagne);
  const cove = glowMaterial("#f2d7a2", 1.5);
  bandArc(0, LEVEL_Y[1] - THICK - 0.35, cove, 0.04);
  bandArc(5, LEVEL_Y[6] - THICK - LEVEL_Y[5] - 0.35, cove, 0.04);
  bandArc(1, LEVEL_Y[2] - THICK - LEVEL_Y[1] - 0.35, cove, 0.035);

  /* ---- Lines of light in the feature walls: colour flowing slowly up them, each washing the wall round it ---- */
  const ribbonSpecs: RibbonSpec[] = [];
  const ribbon = (level: number, offsets: number[], a: string, b: string, power: number) => {
    const heading = WALL_HEADING[level]!, y0 = LEVEL_Y[level], y1 = LEVEL_Y[level + 1] - THICK;
    offsets.forEach((o, k) => ribbonSpecs.push({ heading: heading + o, radius: WALL_R, y0: y0 + 0.25, y1: y1 - 0.75, a, b, phase: k * 1.7 + level, power }));
  };
  const step9 = arc / 9;
  ribbon(0, [-0.92, -0.8, 0.8, 0.92], "#ffd79a", "#5fe6d2", 0.8); // G: champagne to aqua, at the ends of the wall
  ribbon(1, [-0.88, -0.6, -0.3, 0.3, 0.6, 0.88], "#ffab6b", "#c58bff", 0.7); // M: amber to orchid
  ribbon(2, [-0.86, -0.7, 0.7, 0.86], "#3df2b0", "#3fd6ff", 0.85); // 1: emerald to aqua, either side of the salon
  ribbon(3, [-0.85, -0.55, -0.25, 0.25, 0.55, 0.85], "#4ff0ff", "#8f7bff", 0.95); // 2: aqua to violet
  ribbon(4, [-0.8, -0.5, -0.2, 0.2, 0.5, 0.8], "#c8ff42", "#3df2b0", 0.75); // 3: lime to emerald
  ribbon(5, [1, 3, 5, 7].map((k) => -arc / 2 + (k + 0.5) * step9), "#ffc46b", "#6bd6ff", 0.75); // 4: amber to sky, between the reveals
  group.add(buildRibbons(ribbonSpecs).group);

  /* ---- Fins all round the outside: dark titanium blades that catch the light and fade into the haze, each with a
          line of light up its inner face that a pulse of colour climbs now and then ---- */
  const fins: THREE.Matrix4[] = [];
  const finLights: THREE.Matrix4[] = [];
  const top = LEVEL_Y[LEVEL_Y.length - 1] + 1.2;
  for (let side = 0; side < 4; side++) {
    for (let k = -14; k <= 14; k++) {
      const along = k * 3.1;
      const x = side < 2 ? along : (side === 2 ? -1 : 1) * 44;
      const z = side < 2 ? (side === 0 ? -1 : 1) * 44 : along;
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), side < 2 ? 0 : Math.PI / 2);
      fins.push(new THREE.Matrix4().compose(new THREE.Vector3(x, top / 2, z), q, new THREE.Vector3(1.3, top, 0.22)));
      // the light on the face turned to the building
      const inward = 44 - 0.125;
      const lx = side < 2 ? along : (side === 2 ? -1 : 1) * inward;
      const lz = side < 2 ? (side === 0 ? -1 : 1) * inward : along;
      finLights.push(new THREE.Matrix4().compose(new THREE.Vector3(lx, top / 2, lz), q, new THREE.Vector3(0.07, top, 0.03)));
    }
  }
  const finMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), titanium, fins.length);
  fins.forEach((m, i) => finMesh.setMatrixAt(i, m));
  const finLightMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), finLightMaterial(), finLights.length);
  finLights.forEach((m, i) => finLightMesh.setMatrixAt(i, m));
  group.add(finMesh, finLightMesh);

  /* ---- The sky: a twilight seen above the roof and up the void. Warm charcoal low down, a champagne glow on
          the horizon, deepening to a teal-graphite overhead, with fine stars. ---- */
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(400, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; varying vec3 vDir;
        float h(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        void main() {
          float y = vDir.y;
          vec3 low = vec3(0.0112, 0.0112, 0.0118);        // charcoal, the colour of the haze
          vec3 high = vec3(0.006, 0.012, 0.016);          // teal-graphite overhead
          vec3 c = mix(low, high, smoothstep(0.0, 0.7, y));
          c += vec3(0.12, 0.085, 0.06) * exp(-abs(y - 0.03) * 9.0) * 0.5;     // a rose-champagne glow on the horizon
          c += vec3(0.02, 0.05, 0.045) * exp(-abs(y - 0.25) * 4.0) * 0.4;     // a breath of teal above it
          {
            // an aurora: slow curtains of emerald, aqua and violet high over the dusk
            float az = atan(vDir.z, vDir.x);
            float band = smoothstep(0.1, 0.32, y) * (1.0 - smoothstep(0.42, 0.8, y));
            float curtain = 0.5 + 0.5 * sin(az * 4.0 + sin(az * 2.0 + uTime * 0.05) * 2.2 + uTime * 0.025);
            float fine = 0.5 + 0.5 * sin(az * 41.0 + sin(az * 7.0 - uTime * 0.06) * 3.0 + y * 12.0);
            float k = band * pow(curtain, 3.0) * (0.5 + 0.5 * fine);
            vec3 aur = mix(vec3(0.06, 0.62, 0.42), vec3(0.42, 0.3, 0.95), smoothstep(0.18, 0.62, y));
            c += aur * k * 0.045;
          }
          vec3 cell = floor(vDir * 220.0);
          float s = h(cell);
          float star = step(0.9965, s) * smoothstep(0.08, 0.35, y);
          star *= 0.55 + 0.45 * sin(uTime * (0.6 + s * 2.0) + s * 40.0);
          c += vec3(0.95, 0.9, 0.8) * star * 0.8;
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  );
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  group.add(sky);

  const warmLine = new THREE.Color("#f4e3c0").multiplyScalar(1.1);
  const limeLine = new THREE.Color(PALETTE.lime).multiplyScalar(1.1);
  /** How lit each floor's inner line is in lime (1 = M … 6 = R): 0 warm white, 1 lime. Set every frame. */
  function setLineLime(level: number, amount: number) {
    const m = lines[level - 1]?.material;
    if (m) (m.uniforms.uColor.value as THREE.Color).copy(warmLine).lerp(limeLine, amount);
  }

  return {
    group,
    floorMesh,
    floorUniforms: floor.uniforms,
    skyMaterial: sky.material as THREE.ShaderMaterial,
    slabs,
    walls,
    glassMesh,
    setLineLime,
    materials: { bronze, champagne, satin, limestone },
  };
}
