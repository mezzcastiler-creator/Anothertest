import * as THREE from "three";
import { glowMaterial, lobbyFloorMaterial, stoneMaterial } from "../materials";
import { rng } from "../util";

// The building: a tall atrium with floating floors stacked around a square void.
// One floor per section of the site, from the lobby (G) up to the roof (R). The
// camera rises through the void, and each floor holds its own set piece at the
// edge of the void, where the camera can see it across the empty middle.

/** Height of each floor's top surface, in order: G, M, 1, 2, 3, 4, R. */
export const LEVEL_Y = [0, 9, 22, 35, 48, 61, 74];
export const HOLE = 7; // half size of the void
export const SLAB = 26; // half size of each floor plate
export const THICK = 0.9;

export function buildBuilding(octaves: number) {
  const group = new THREE.Group();
  const concrete = stoneMaterial({ color: "#3a3229", roughness: 0.86, grain: 1.1, scale: 3.4, seams: 0.22 }, octaves);
  const underside = stoneMaterial({ color: "#2b251f", roughness: 0.9, grain: 0.9, scale: 4.5 }, octaves);
  const dark = stoneMaterial({ color: "#1d1915", roughness: 0.7, grain: 0.7, scale: 2.2 }, octaves);
  const module = stoneMaterial({ color: "#4a4136", roughness: 0.74, grain: 1, scale: 1.6 }, octaves);

  /* ---- The lobby floor ---- */
  const floor = lobbyFloorMaterial(octaves);
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(150, 150).rotateX(-Math.PI / 2), floor.material);
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  /* ---- The floors: square rings around the void ---- */
  const ring = (outer: number, inner: number) => {
    const s = new THREE.Shape();
    s.moveTo(-outer, -outer).lineTo(outer, -outer).lineTo(outer, outer).lineTo(-outer, outer).closePath();
    const h = new THREE.Path();
    h.moveTo(-inner, -inner).lineTo(-inner, inner).lineTo(inner, inner).lineTo(inner, -inner).closePath();
    s.holes.push(h);
    return s;
  };
  const slabGeo = new THREE.ExtrudeGeometry(ring(SLAB, HOLE), { depth: THICK, bevelEnabled: false });
  slabGeo.rotateX(-Math.PI / 2); // extruded along +y, from 0 to THICK
  const slabs: THREE.Mesh[] = [];
  LEVEL_Y.forEach((y, i) => {
    if (i === 0) return;
    const m = new THREE.Mesh(slabGeo, [underside, concrete]); // caps (top and underside), sides
    m.position.y = y - THICK;
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    slabs.push(m);
  });
  // ExtrudeGeometry: group 0 = caps, group 1 = side walls. The caps are top and bottom together; tint the
  // top through the stone material (seams only show on upward faces), the walls stay dark.
  slabGeo.groups.forEach((g) => (g.materialIndex = g.materialIndex === 0 ? 1 : 0));

  /* ---- Lines of light on the inside edge of every floor (and a fainter one round the outside).
          The floor the camera is on lights its line in lime. ---- */
  const lineGeo = new THREE.ExtrudeGeometry(ring(HOLE + 0.002, HOLE - 0.05), { depth: 0.07, bevelEnabled: false });
  lineGeo.rotateX(-Math.PI / 2);
  const outerLineGeo = new THREE.ExtrudeGeometry(ring(SLAB + 0.03, SLAB - 0.002), { depth: 0.05, bevelEnabled: false });
  outerLineGeo.rotateX(-Math.PI / 2);
  const warm = glowMaterial("#f4efe4", 1.15);
  const outerWarm = glowMaterial("#f4efe4", 0.7);
  const lime = glowMaterial("#c8ff42", 1.25);
  const lines: THREE.Mesh[] = [];
  LEVEL_Y.forEach((y, i) => {
    if (i === 0) return;
    const top = new THREE.Mesh(lineGeo, warm);
    top.position.y = y - 0.16;
    const under = new THREE.Mesh(lineGeo, warm);
    under.position.y = y - THICK + 0.04;
    const outer = new THREE.Mesh(outerLineGeo, outerWarm);
    outer.position.y = y - 0.2;
    group.add(top, under, outer);
    lines.push(top);
  });
  // a lime line on the lobby floor, in front of the wordmark
  const lobbyLine = new THREE.Mesh(new THREE.BoxGeometry(15, 0.012, 0.018), glowMaterial("#c8ff42", 1.25));
  lobbyLine.position.set(0, 0.015, 1.25);
  group.add(lobbyLine);

  /* ---- Columns: at the corners of the void and on a wider ring, floor to floor ---- */
  const colSpots: [number, number, number][] = []; // x, z, width
  // only on the diagonals: every shot looks along an axis of the building, so nothing stands in its way
  for (const [x, z] of [[18, 18], [-18, 18], [18, -18], [-18, -18]]) colSpots.push([x, z, 0.85]);
  const colCount = colSpots.length * (LEVEL_Y.length - 1);
  const columns = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), dark, colCount);
  const mtx = new THREE.Matrix4();
  let ci = 0;
  for (let i = 0; i < LEVEL_Y.length - 1; i++) {
    const y0 = LEVEL_Y[i], y1 = LEVEL_Y[i + 1] - THICK, h = y1 - y0;
    for (const [x, z, w] of colSpots) {
      mtx.compose(new THREE.Vector3(x, y0 + h / 2, z), new THREE.Quaternion(), new THREE.Vector3(w, h, w));
      columns.setMatrixAt(ci++, mtx);
    }
  }
  columns.castShadow = true;
  columns.receiveShadow = true;
  group.add(columns);

  /* ---- Louvres all round the outside: a rhythm of thin fins that the fog swallows ---- */
  const fins: THREE.Matrix4[] = [];
  const top = LEVEL_Y[LEVEL_Y.length - 1] + 1.2;
  for (let side = 0; side < 4; side++) {
    for (let k = -14; k <= 14; k++) {
      const along = k * 3.1;
      const x = side < 2 ? along : (side === 2 ? -1 : 1) * 44;
      const z = side < 2 ? (side === 0 ? -1 : 1) * 44 : along;
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), side < 2 ? 0 : Math.PI / 2);
      fins.push(new THREE.Matrix4().compose(new THREE.Vector3(x, top / 2, z), q, new THREE.Vector3(1.3, top, 0.22)));
    }
  }
  const finMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), dark, fins.length);
  fins.forEach((m, i) => finMesh.setMatrixAt(i, m));
  group.add(finMesh);

  /* ---- Modules: blocks floating in the dark around the building, for depth and parallax ---- */
  const rand = rng(7);
  const modCount = 70;
  const modules = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), module, modCount);
  for (let i = 0; i < modCount; i++) {
    const a = rand() * Math.PI * 2, r = 36 + rand() * 30;
    const s = 0.6 + rand() * 3.2;
    const p = new THREE.Vector3(Math.cos(a) * r, -2 + rand() * 88, Math.sin(a) * r);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * 0.6, rand() * Math.PI, rand() * 0.6));
    modules.setMatrixAt(i, new THREE.Matrix4().compose(p, q, new THREE.Vector3(s, s * (0.3 + rand() * 1.6), s * (0.5 + rand()))));
  }
  group.add(modules);

  /* ---- The sky: seen above the roof and up through the void. Warm black, a lime haze low on the horizon
          (the glow of the portfolio's own hero), and a field of fine stars. ---- */
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(400, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; varying vec3 vDir;
        float h(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        void main() {
          float y = vDir.y;
          vec3 bg = vec3(0.0040, 0.0034, 0.0027);
          vec3 c = mix(bg * 1.4, bg * 0.6, smoothstep(-0.1, 0.8, y));
          c += vec3(0.018, 0.02, 0.012) * exp(-abs(y - 0.02) * 7.0);          // a faint warm-olive haze on the horizon
          vec3 cell = floor(vDir * 220.0);
          float s = h(cell);
          float star = step(0.9965, s) * smoothstep(0.0, 0.25, y + 0.05);
          star *= 0.55 + 0.45 * sin(uTime * (0.6 + s * 2.0) + s * 40.0);
          c += vec3(0.95, 0.92, 0.85) * star * 0.9;
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  );
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  group.add(sky);

  const lineBase = warm;
  let active = -1;
  /** Light the inside line of floor `level` (1 = M … 6 = R) in lime; the others stay warm white. */
  function setActiveLevel(level: number) {
    if (level === active) return;
    active = level;
    lines.forEach((m, i) => (m.material = i + 1 === level ? lime : lineBase));
  }

  return {
    group,
    floorMesh,
    floorUniforms: floor.uniforms,
    skyMaterial: sky.material as THREE.ShaderMaterial,
    slabs,
    setActiveLevel,
  };
}
