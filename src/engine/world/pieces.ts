import * as THREE from "three";
import { advance, glyphGeometry, textGeometry } from "../glyphs";
import { glowMaterial, stoneMaterial } from "../materials";
import { Spring, clamp } from "../util";
import { HOLE, LEVEL_Y } from "./building";
import type { WorkPiece } from "../../content/site";

type Mats = { face: THREE.Material; side: THREE.Material };

/* A material for lines and rings that light up along their length (uv.x): `uFill` of it lit, with a bright head. */
function arcMaterial(base: THREE.ColorRepresentation, baseK: number, lit: THREE.ColorRepresentation, litK: number) {
  return new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uFill: { value: 0 },
        uTime: { value: 0 },
        uStart: { value: 0 },
        uBase: { value: new THREE.Color(base).multiplyScalar(baseK) },
        uLit: { value: new THREE.Color(lit).multiplyScalar(litK) },
      },
    ]),
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      #include <fog_pars_vertex>
      void main() { vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform float uFill, uTime, uStart; uniform vec3 uBase, uLit; varying vec2 vUv;
      #include <fog_pars_fragment>
      void main() {
        float a = fract(vUv.x - uStart);
        float lit = 1.0 - smoothstep(uFill - 0.004, uFill, a);
        float head = exp(-abs(a - uFill) * 90.0) * step(0.001, uFill) * (1.0 - step(0.999, uFill));
        float pulse = exp(-pow((a - fract(uTime * 0.12)) * 26.0, 2.0)) * lit;
        vec3 c = mix(uBase, uLit, lit) + uLit * (head * 0.9 + pulse * 0.6);
        gl_FragColor = vec4(c, 1.0);
        #include <fog_fragment>
      }`,
  });
}

/** A rounded block, centred, `w × h × d`, with rounded vertical edges and softened top and bottom. */
function roundedBlock(w: number, h: number, d: number, r: number) {
  const s = new THREE.Shape();
  const x = w / 2 - r, y = h / 2 - r;
  s.moveTo(-x, -h / 2);
  s.lineTo(x, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -y);
  s.lineTo(w / 2, y);
  s.quadraticCurveTo(w / 2, h / 2, x, h / 2);
  s.lineTo(-x, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, y);
  s.lineTo(-w / 2, -y);
  s.quadraticCurveTo(-w / 2, -h / 2, -x, -h / 2);
  const bevel = Math.min(0.06, d * 0.2);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 5 });
  g.translate(0, 0, -(d - bevel * 2) / 2);
  return g;
}

/* ===================================================================== G · the wordmark */
export function buildWordmark(mats: Mats, clip: THREE.Plane) {
  const group = new THREE.Group();
  const word = "MEZZANIN";
  const cap = 2.45, depth = 0.95, track = -0.012 * cap;
  const cache = new Map<string, THREE.BufferGeometry>();
  const widths = [...word].map((c) => advance(c, cap));
  const total = widths.reduce((a, b) => a + b, 0) + track * (word.length - 1);
  for (const m of [mats.face, mats.side]) m.clippingPlanes = [clip];
  const letters: { mesh: THREE.Mesh; x: number; spring: Spring; rise: number }[] = [];
  let x = -total / 2;
  [...word].forEach((c, i) => {
    if (!cache.has(c)) cache.set(c, glyphGeometry(c, cap, depth, 0.035));
    const mesh = new THREE.Mesh(cache.get(c)!, [mats.face, mats.side]);
    const cx = x + widths[i] / 2;
    mesh.position.set(cx, 0, 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    letters.push({ mesh, x: cx, spring: new Spring(180, 15), rise: 0 });
    x += widths[i] + track;
  });

  /** `rise` per letter 0…1 (the intro), `hoverX`: where the pointer is along the word (world x) or null. */
  function update(dt: number, hoverX: number | null, weight: number) {
    for (const l of letters) {
      const near = hoverX === null ? 0 : clamp(1 - Math.abs(hoverX - l.x) / 1.6);
      const lift = l.spring.step(near * near * weight, dt);
      l.mesh.position.y = -cap * 1.3 * (1 - l.rise) * (1 - l.rise) + lift * 0.32;
      l.mesh.rotation.x = -lift * 0.07;
    }
  }
  return { group, letters, update, width: total, cap };
}

/* ===================================================================== M · the brand mark */
export function buildEmblem(mats: Mats, ink: THREE.Material) {
  const group = new THREE.Group();
  const y0 = LEVEL_Y[1];
  const R = 2.15;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.34, 96).rotateZ(Math.PI / 2), mats.face);
  disc.castShadow = disc.receiveShadow = true;
  const m = new THREE.Mesh(textGeometry("M", 1.42, 0.12), ink);
  m.geometry.rotateY(-Math.PI / 2);
  m.position.set(-0.2, -0.71, 0);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R + 0.42, 0.04, 10, 220).rotateY(Math.PI / 2), arcMaterial("#f4efe4", 0.16, "#c8ff42", 1.9));
  ring.position.x = -0.05;
  const head = new THREE.Group();
  head.add(disc, m, ring);
  head.position.set(HOLE + 4.6, y0 + 2.75, 0);
  const plinth = new THREE.Mesh(roundedBlock(1.3, 0.62, 1.9, 0.12), mats.side);
  plinth.position.set(HOLE + 4.6, y0 + 0.31, 0);
  plinth.castShadow = plinth.receiveShadow = true;
  group.add(head, plinth);
  const lean = { y: new Spring(40, 9), z: new Spring(40, 9) };
  const ringMat = ring.material as THREE.ShaderMaterial;
  ringMat.uniforms.uStart.value = 0.25;
  function update(dt: number, time: number, progress: number, px: number, py: number, weight: number) {
    head.rotation.y = Math.sin(time * 0.35) * 0.06 + lean.y.step(-px * 0.22 * weight, dt);
    head.rotation.z = lean.z.step(-py * 0.12 * weight, dt);
    ringMat.uniforms.uFill.value = progress;
    ringMat.uniforms.uTime.value = time;
  }
  return { group, head, update, center: head.position };
}

/* ===================================================================== 1 · the archive */
export interface Plate {
  piece: WorkPiece;
  group: THREE.Group;
  image: THREE.Mesh;
  center: THREE.Vector3;
  normal: THREE.Vector3;
  width: number;
  height: number;
  tilt: { x: Spring; y: Spring };
  hover: Spring;
}

export function buildArchive(pieces: WorkPiece[], textures: Map<string, THREE.Texture>, octaves: number) {
  const group = new THREE.Group();
  const y0 = LEVEL_Y[2];
  const frameMat = stoneMaterial({ color: "#1f1b17", roughness: 0.55, grain: 0.5, scale: 1.2 }, octaves);
  const standMat = stoneMaterial({ color: "#5a5045", roughness: 0.6, grain: 0.6, scale: 1 }, octaves);
  const edge = glowMaterial("#f4efe4", 1.3);
  const sizes = pieces.map((p) => {
    const h = p.width > p.height ? 2.75 : 3.15;
    return { w: (h * p.width) / p.height, h };
  });
  const gap = 1.15;
  const total = sizes.reduce((a, s) => a + s.w, 0) + gap * (pieces.length - 1);
  let x = -total / 2;
  const plates: Plate[] = [];
  pieces.forEach((piece, i) => {
    const { w, h } = sizes[i];
    const cx = x + w / 2;
    x += w + gap;
    const cz = -(HOLE + 3.6) + 0.032 * cx * cx;
    const g = new THREE.Group();
    g.position.set(cx, y0 + 1.05 + h / 2, cz);
    g.rotation.y = Math.atan2(-cx, 7 - cz);
    const tex = textures.get(piece.id) ?? null;
    const image = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.ShaderMaterial({
        fog: true,
        alphaToCoverage: true,
        uniforms: THREE.UniformsUtils.merge([
          THREE.UniformsLib.fog,
          { tMap: { value: null }, uAspect: { value: w / h }, uRadius: { value: piece.radius }, uHover: { value: 0 }, uShow: { value: 0 } },
        ]),
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          #include <fog_pars_vertex>
          void main() { vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D tMap; uniform float uAspect, uRadius, uHover, uShow; varying vec2 vUv;
          #include <fog_pars_fragment>
          void main() {
            // the picture's own rounded corners are masked (never cropped): a rounded rectangle of its full size
            vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
            vec2 halfSize = vec2(uAspect, 1.0) * 0.5;
            float r = uRadius * uAspect;
            vec2 q = abs(p) - (halfSize - r);
            float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
            float a = 1.0 - smoothstep(-0.003, 0.003, d);
            vec3 c = texture2D(tMap, vUv).rgb;
            float edgeLight = 1.0 - smoothstep(0.0, 0.35, length(p) / length(halfSize));
            c *= (0.86 + 0.14 * edgeLight) * (0.92 + 0.16 * uHover) * uShow;
            gl_FragColor = vec4(c, a);
            if (a < 0.02) discard;
            #include <fog_fragment>
          }`,
      }),
    );
    const mat = image.material as THREE.ShaderMaterial;
    mat.uniforms.tMap.value = tex;
    image.position.z = 0.045;
    image.userData.piece = piece.id;
    const frame = new THREE.Mesh(roundedBlock(w + 0.22, h + 0.22, 0.08, 0.08), frameMat);
    frame.castShadow = frame.receiveShadow = true;
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(w * 0.6, 0.02, 0.02), edge);
    ledge.position.set(0, -h / 2 - 0.2, 0.06);
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.05, 0.07), standMat);
    stand.position.set(0, -h / 2 - 0.52, -0.06);
    const base = new THREE.Mesh(roundedBlock(0.9, 0.08, 0.6, 0.05), standMat);
    base.position.set(0, -h / 2 - 1.01, -0.06);
    base.receiveShadow = true;
    const tiltGroup = new THREE.Group();
    tiltGroup.add(frame, image, ledge);
    g.add(tiltGroup, stand, base);
    group.add(g);
    g.updateMatrixWorld(true);
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(g.quaternion);
    plates.push({ piece, group: tiltGroup, image, center: g.position.clone(), normal, width: w, height: h, tilt: { x: new Spring(120, 13), y: new Spring(120, 13) }, hover: new Spring(140, 16) });
  });

  /** hovered: index or -1; local: pointer position on that plate (-1…1). */
  function update(dt: number, hovered: number, lx: number, ly: number, show: number) {
    plates.forEach((p, i) => {
      const on = i === hovered ? 1 : 0;
      const hv = p.hover.step(on, dt);
      p.group.rotation.y = p.tilt.y.step(on * lx * 0.16, dt);
      p.group.rotation.x = p.tilt.x.step(-on * ly * 0.12, dt);
      p.group.position.z = hv * 0.22;
      const u = (p.image.material as THREE.ShaderMaterial).uniforms;
      u.uHover.value = hv;
      u.uShow.value = show;
    });
  }
  return { group, plates, update };
}

/* ===================================================================== 2 · the studio */
export function buildStudio(mats: Mats, octaves: number) {
  const group = new THREE.Group();
  const y0 = LEVEL_Y[3];
  const stone = stoneMaterial({ color: "#4b4237", roughness: 0.62, grain: 0.9, scale: 1.4 }, octaves);
  const outline = new THREE.LineBasicMaterial({ color: new THREE.Color("#c8ff42").multiplyScalar(2.4), transparent: true, opacity: 0 });
  const spots: [number, number, number, number, number][] = [
    // x, y above the floor, z, size, turn
    [-(HOLE + 4.4), 3.7, 3.15, 2.0, 0.24],
    [-(HOLE + 5.6), 1.9, 1.0, 2.3, -0.12],
    [-(HOLE + 4.1), 3.9, -1.25, 1.9, 0.16],
    [-(HOLE + 5.2), 1.75, -3.35, 2.2, -0.22],
  ];
  const blocks = spots.map(([x, y, z, s, turn], i) => {
    const g = new THREE.Group();
    g.position.set(x, y0 + y, z);
    g.rotation.y = Math.PI / 2 + turn;
    const body = new THREE.Mesh(roundedBlock(s, s, s, 0.16), stone);
    body.castShadow = body.receiveShadow = true;
    body.userData.block = i;
    const num = new THREE.Mesh(textGeometry(`0${i + 1}`, s * 0.28, 0.05), [mats.face, mats.side]);
    num.position.set(-s * 0.2, -s * 0.36, s / 2 + 0.005);
    const lines = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(s + 0.12, s + 0.12, s + 0.12)), outline.clone());
    g.add(body, num, lines);
    group.add(g);
    return { g, body, lines, base: g.position.y, size: s, lift: new Spring(150, 14), phase: i * 1.7 };
  });
  function update(dt: number, time: number, hovered: number, calm: boolean) {
    blocks.forEach((b, i) => {
      const on = i === hovered ? 1 : 0;
      const l = b.lift.step(on, dt);
      b.g.position.y = b.base + (calm ? 0 : Math.sin(time * 0.6 + b.phase) * 0.09) + l * 0.35;
      (b.lines.material as THREE.LineBasicMaterial).opacity = clamp(l) * 0.9;
    });
  }
  return { group, blocks, update };
}

/* ===================================================================== 3 · the process */
export function buildProcess(mats: Mats, octaves: number) {
  const group = new THREE.Group();
  const y0 = LEVEL_Y[4];
  const zc = HOLE + 4.6;
  const pts = [
    [10.5, 1.5, 0.9], [6.3, 2.7, -0.6], [2.1, 1.7, 0.8], [-2.1, 3.3, -0.5], [-6.3, 2.1, 0.9], [-10.5, 3.2, -0.3],
  ].map(([x, y, z]) => new THREE.Vector3(x, y0 + y, zc + z));
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  const path = new THREE.Mesh(new THREE.TubeGeometry(curve, 360, 0.035, 8, false), arcMaterial("#f4efe4", 0.2, "#c8ff42", 1.9));
  group.add(path);
  const card = stoneMaterial({ color: "#2c2620", roughness: 0.5, grain: 0.6, scale: 1 }, octaves);
  const stem = stoneMaterial({ color: "#5a5045", roughness: 0.6, grain: 0.4, scale: 1 }, octaves);
  const nodes = pts.slice(1, 5).map((p, i) => {
    const g = new THREE.Group();
    g.position.copy(p).add(new THREE.Vector3(0, 0, 0.35));
    g.rotation.y = Math.PI;
    const body = new THREE.Mesh(roundedBlock(2.1, 1.25, 0.16, 0.14), card);
    body.castShadow = body.receiveShadow = true;
    const num = new THREE.Mesh(textGeometry(`0${i + 1}`, 0.36, 0.04), [mats.face, mats.side]);
    num.position.set(-0.62, -0.4, 0.09);
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.035, p.y - y0, 0.035), stem);
    s.position.set(0, -(p.y - y0) / 2 - 0.62, 0);
    g.add(body, num, s);
    group.add(g);
    return { g, base: g.position.y, phase: i * 1.3 };
  });
  const start = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 16), glowMaterial("#f4efe4", 1.4));
  start.position.copy(pts[0]);
  const end = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 16), glowMaterial("#c8ff42", 1.8));
  end.position.copy(pts[5]);
  group.add(start, end);
  const mat = path.material as THREE.ShaderMaterial;
  function update(time: number, fill: number, calm: boolean) {
    mat.uniforms.uFill.value = fill;
    mat.uniforms.uTime.value = time;
    nodes.forEach((n) => (n.g.position.y = n.base + (calm ? 0 : Math.sin(time * 0.7 + n.phase) * 0.05)));
    end.scale.setScalar(0.6 + 0.4 * fill + (calm ? 0 : Math.sin(time * 2.2) * 0.05 * fill));
  }
  return { group, nodes, points: pts, update, curve };
}

/* ===================================================================== 4 · the records */
export function buildRecords(octaves: number) {
  const group = new THREE.Group();
  const y0 = LEVEL_Y[5];
  const stone = stoneMaterial({ color: "#5d544a", roughness: 0.7, grain: 0.9, scale: 1.8, seams: 0.1 }, octaves);
  const edge = glowMaterial("#f4efe4", 1.5);
  const steps = [0, 1, 2, 3].map((i) => {
    const h = 0.55 + i * 0.8;
    const m = new THREE.Mesh(new THREE.BoxGeometry(3.4, h, 1.95), stone);
    m.position.set(HOLE + 5.2, y0 + h / 2, -3.4 + i * 2.05);
    m.castShadow = m.receiveShadow = true;
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 1.95), edge);
    line.position.set(HOLE + 5.2 - 1.7, y0 + h + 0.005, m.position.z);
    group.add(m, line);
    return { mesh: m, top: new THREE.Vector3(HOLE + 5.2 - 1.2, y0 + h, m.position.z) };
  });
  return { group, steps };
}

/* ===================================================================== R · the halo over the roof */
export function buildHalo() {
  const group = new THREE.Group();
  const y = LEVEL_Y[6] + 5.4;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.045, 12, 320), arcMaterial("#f4efe4", 0.22, "#c8ff42", 1.5));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = y;
  const inner = new THREE.Mesh(new THREE.TorusGeometry(4.9, 0.012, 6, 240), glowMaterial("#f4efe4", 0.7));
  inner.rotation.x = Math.PI / 2;
  inner.position.y = y;
  group.add(ring, inner);
  const mat = ring.material as THREE.ShaderMaterial;
  mat.uniforms.uStart.value = 0.25;
  function update(time: number, fill: number, calm: boolean) {
    mat.uniforms.uFill.value = fill;
    mat.uniforms.uTime.value = time;
    group.rotation.y = calm ? 0 : time * 0.03;
    inner.position.y = y + (calm ? 0 : Math.sin(time * 0.5) * 0.12);
  }
  return { group, update, center: new THREE.Vector3(0, y, 0) };
}
