import * as THREE from "three";
import { advance, glyphGeometry, textGeometry } from "../glyphs";
import { PALETTE, glowMaterial, stoneMaterial } from "../materials";
import { Spring, clamp, sstep } from "../util";
import { chipMaterial, type LogoAtlas } from "./logos";
import { HOLE, LEVEL_Y } from "./building";
import type { WorkPiece } from "../../content/site";

type Mats = { face: THREE.Material; side: THREE.Material };
/** The shared materials every floor's set piece is made of. */
export interface Kit extends Mats {
  ink: THREE.Material;
  bronze: THREE.Material;
  champagne: THREE.Material;
  satin: THREE.Material;
  limestone: THREE.Material;
  octaves: number;
}
/** A value 0…1 that GSAP tweens when a floor's pieces come in, read by the frame loop. */
export type Reveal = { v: number };
const reveals = (n: number): Reveal[] => Array.from({ length: n }, () => ({ v: 0 }));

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
      l.mesh.position.y = -0.7 * (1 - l.rise) + lift * 0.32;
      l.mesh.rotation.x = -lift * 0.07;
    }
  }
  return { group, letters, update, width: total, cap, track, depth };
}

/* ===================================================================== M · the brand mark */
export function buildEmblem(kit: Kit) {
  const group = new THREE.Group();
  const y0 = LEVEL_Y[1];
  const R = 2.15;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.34, 96).rotateZ(Math.PI / 2), kit.face);
  disc.castShadow = disc.receiveShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R + 0.03, 0.1, 16, 140).rotateY(Math.PI / 2), kit.bronze);
  const m = new THREE.Mesh(textGeometry("M", 1.42, 0.12), kit.ink);
  m.geometry.rotateY(-Math.PI / 2);
  m.position.set(-0.2, -0.71, 0);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R + 0.5, 0.035, 10, 220).rotateY(Math.PI / 2), arcMaterial(PALETTE.champagne, 0.22, PALETTE.lime, 1.8));
  ring.position.x = -0.05;
  const head = new THREE.Group();
  head.add(disc, rim, m, ring);
  const baseY = y0 + 2.92;
  head.position.set(HOLE + 4.6, baseY, 0);
  const plinth = new THREE.Mesh(roundedBlock(1.5, 0.7, 2.1, 0.12), kit.limestone);
  plinth.position.set(HOLE + 4.6, y0 + 0.35, 0);
  plinth.castShadow = plinth.receiveShadow = true;
  const cap = new THREE.Mesh(roundedBlock(1.58, 0.07, 2.18, 0.04), kit.champagne);
  cap.position.set(HOLE + 4.6, y0 + 0.73, 0);
  group.add(head, plinth, cap);
  const lean = { y: new Spring(40, 9), z: new Spring(40, 9) };
  const ringMat = ring.material as THREE.ShaderMaterial;
  ringMat.uniforms.uStart.value = 0.25;
  const reveal = reveals(1);
  function update(dt: number, time: number, progress: number, px: number, py: number, weight: number) {
    const r = reveal[0].v;
    head.rotation.y = Math.sin(time * 0.35) * 0.06 + lean.y.step(-px * 0.22 * weight, dt) + (1 - r) * 0.6;
    head.rotation.z = lean.z.step(-py * 0.12 * weight, dt);
    head.position.y = baseY - (1 - r) * 0.7;
    ringMat.uniforms.uFill.value = progress * r;
    ringMat.uniforms.uTime.value = time;
  }
  return { group, head, update, reveal, center: head.position };
}

/** A work on display: its own rounded corners masked (never cropped), sharpened a little (the files are small, as
    published), unveiled from the bottom behind a fine champagne line, brighter under the pointer, dimmer while
    another work is being looked at. */
function imageMaterial(piece: WorkPiece, aspect: number, tex: THREE.Texture | null) {
  const m = new THREE.ShaderMaterial({
        fog: true,
        alphaToCoverage: true,
        uniforms: THREE.UniformsUtils.merge([
          THREE.UniformsLib.fog,
          {
            tMap: { value: tex },
            uTexel: { value: new THREE.Vector2(1 / piece.width, 1 / piece.height) },
            uAspect: { value: aspect },
            uRadius: { value: piece.radius },
            uHover: { value: 0 },
            uShow: { value: 1 },
            uReveal: { value: 0 },
            uDim: { value: 0 },
          },
        ]),
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          #include <fog_pars_vertex>
          void main() { vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D tMap; uniform vec2 uTexel; uniform float uAspect, uRadius, uHover, uShow, uReveal, uDim; varying vec2 vUv;
          #include <fog_pars_fragment>
          void main() {
            // the picture's own rounded corners are masked (never cropped): a rounded rectangle of its full size
            vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
            vec2 halfSize = vec2(uAspect, 1.0) * 0.5;
            float r = uRadius * uAspect;
            vec2 q = abs(p) - (halfSize - r);
            float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
            float a = 1.0 - smoothstep(-0.003, 0.003, d);
            // the files are small (as published): drawn larger, they are sharpened a little, never beyond
            // the range of their neighbours, so nothing rings or glows
            vec3 c = texture2D(tMap, vUv).rgb;
            vec3 n = texture2D(tMap, vUv + vec2(0.0, uTexel.y)).rgb, s = texture2D(tMap, vUv - vec2(0.0, uTexel.y)).rgb;
            vec3 e = texture2D(tMap, vUv + vec2(uTexel.x, 0.0)).rgb, w = texture2D(tMap, vUv - vec2(uTexel.x, 0.0)).rgb;
            vec3 lo = min(c, min(min(n, s), min(e, w))), hi = max(c, max(max(n, s), max(e, w)));
            c = clamp(c + (c - (n + s + e + w) * 0.25) * 0.65, lo, hi);
            // coming in: the picture is unveiled from the bottom behind a fine champagne line
            float edgeY = uReveal * 1.06 - 0.03;
            float shown = 1.0 - smoothstep(edgeY - 0.012, edgeY, vUv.y);
            float line = exp(-abs(vUv.y - edgeY) * 170.0) * step(0.001, uReveal) * (1.0 - step(0.999, uReveal));
            c = c * shown * (0.96 + 0.1 * uHover) * (1.0 - 0.3 * uDim) * uShow + vec3(1.0, 0.8, 0.48) * line * 1.8;
            if (a < 0.02 || (shown < 0.01 && line < 0.03)) discard;
            gl_FragColor = vec4(c, a);
            #include <fog_fragment>
          }`,
      });
  return m;
}

/* ===================================================================== 1 · the archive */
export interface Plate {
  piece: WorkPiece;
  group: THREE.Group; // turns and leans towards the pointer
  stage: THREE.Group; // rises onto its pedestal when the floor comes in
  image: THREE.Mesh;
  lamp: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  center: THREE.Vector3;
  normal: THREE.Vector3;
  width: number;
  height: number;
  stageY: number;
  tilt: { x: Spring; y: Spring };
  hover: Spring;
  dim: number;
}

export function buildArchive(pieces: WorkPiece[], textures: Map<string, THREE.Texture>, kit: Kit) {
  const group = new THREE.Group();
  const y0 = LEVEL_Y[2];
  const mount = stoneMaterial({ color: "#efe7d6", roughness: 0.92, grain: 0.15, scale: 0.6 }, kit.octaves);
  const lampWarm = new THREE.Color("#ffdca0");
  const sizes = pieces.map((p) => {
    const h = p.width > p.height ? 3.0 : 3.55;
    return { w: (h * p.width) / p.height, h };
  });
  const gap = 1.3;
  const total = sizes.reduce((a, s) => a + s.w, 0) + gap * (pieces.length - 1);
  let x = -total / 2;
  const plates: Plate[] = [];
  pieces.forEach((piece, i) => {
    const { w, h } = sizes[i];
    const cx = x + w / 2;
    x += w + gap;
    const cz = -(HOLE + 3.9) + 0.03 * cx * cx;
    const g = new THREE.Group();
    g.position.set(cx, y0, cz);
    g.rotation.y = Math.atan2(-cx, 7 - cz);

    // the pedestal: limestone, a bronze cap, a slim champagne post up to the frame
    const pedestal = new THREE.Mesh(roundedBlock(1.15, 0.95, 0.75, 0.08), kit.limestone);
    pedestal.position.y = 0.475;
    pedestal.castShadow = pedestal.receiveShadow = true;
    const cap = new THREE.Mesh(roundedBlock(1.22, 0.07, 0.82, 0.03), kit.bronze);
    cap.position.y = 0.985;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.5, 0.07), kit.champagne);
    post.position.set(0, 1.27, -0.02);

    const image = new THREE.Mesh(new THREE.PlaneGeometry(w, h), imageMaterial(piece, w / h, textures.get(piece.src) ?? null));
    image.position.z = 0.068;
    image.userData.piece = piece.id;
    const frame = new THREE.Mesh(roundedBlock(w + 0.36, h + 0.36, 0.12, 0.06), kit.champagne);
    frame.castShadow = frame.receiveShadow = true;
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.18, h + 0.18), mount);
    mat.position.z = 0.062;
    // the picture light: a bronze bar on a short arm, its glow along the underside
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.55, 0.055, 0.1), kit.bronze);
    bar.position.set(0, h / 2 + 0.32, 0.34);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.32), kit.bronze);
    arm.position.set(0, h / 2 + 0.32, 0.17);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(w * 0.5, 0.012, 0.03), new THREE.MeshBasicMaterial({ color: lampWarm.clone() }));
    lamp.position.set(0, h / 2 + 0.29, 0.36);

    const tiltGroup = new THREE.Group();
    tiltGroup.add(frame, mat, image, bar, arm, lamp);
    const stageY = 1.52 + 0.18 + h / 2;
    const stage = new THREE.Group();
    stage.position.y = stageY;
    stage.add(tiltGroup);
    g.add(pedestal, cap, post, stage);
    group.add(g);
    g.updateMatrixWorld(true);
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(g.quaternion);
    plates.push({
      piece, group: tiltGroup, stage, image, lamp, normal, width: w, height: h, stageY,
      center: new THREE.Vector3(cx, y0 + stageY, cz),
      tilt: { x: new Spring(120, 13), y: new Spring(120, 13) }, hover: new Spring(140, 16), dim: 0,
    });
  });
  const reveal = reveals(plates.length);

  /** hovered: index or -1; local: pointer position on that plate (-1…1). */
  function update(dt: number, hovered: number, lx: number, ly: number) {
    const k = 1 - Math.exp(-dt * 6);
    plates.forEach((p, i) => {
      const on = i === hovered ? 1 : 0;
      const hv = p.hover.step(on, dt);
      p.dim += ((hovered >= 0 && !on ? 1 : 0) - p.dim) * k;
      p.group.rotation.y = p.tilt.y.step(on * lx * 0.16, dt);
      p.group.rotation.x = p.tilt.x.step(-on * ly * 0.12, dt);
      p.group.position.z = hv * 0.32;
      const r = reveal[i].v;
      p.stage.position.y = p.stageY - (1 - r) * 0.8;
      const u = (p.image.material as THREE.ShaderMaterial).uniforms;
      u.uHover.value = hv;
      u.uReveal.value = r;
      u.uDim.value = p.dim;
      p.lamp.material.color.copy(lampWarm).multiplyScalar((0.15 + 1.6 * r) * (1 + hv * 0.7) * (1 - 0.4 * p.dim));
    });
  }
  return { group, plates, update, reveal };
}

/* ===================================================================== 2 · the studio */
// Four monoliths of smoked, iridescent glass in champagne frames, one per service, each floating over a pad of light.
// Round each one turn two rings of light and a helix of the tools that service is done with, as app icons (the
// portfolio's own pairing of tools and services). Under the pointer a monolith lifts and its tools open out.
const SERVICE_LIGHT = ["#f3c776", "#5fe6d2", "#ff8f86", "#9a8dff"];

function padMaterial(color: THREE.ColorRepresentation) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uC: { value: new THREE.Color(color) }, uTime: { value: 0 }, uK: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uC; uniform float uTime, uK; varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p), a = atan(p.y, p.x) / 6.28318 + 0.5;
        float outer = exp(-pow((r - 0.93) * 45.0, 2.0));
        float mid = exp(-pow((r - 0.64) * 70.0, 2.0)) * step(0.35, fract(a * 3.0 + uTime * 0.06));
        float ticks = step(0.82, fract(a * 72.0)) * step(0.74, r) * step(r, 0.84);
        float sweep = pow(fract(a - uTime * 0.18), 6.0) * smoothstep(0.2, 0.9, r) * (1.0 - smoothstep(0.9, 0.95, r));
        float glow = exp(-r * r * 3.5) * 0.4;
        float v = (outer * 1.2 + mid * 0.8 + ticks * 0.55 + sweep * 0.35 + glow) * (1.0 - smoothstep(0.96, 1.0, r));
        gl_FragColor = vec4(uC * v * uK, 1.0);
      }`,
  });
}

function beamMaterial(color: THREE.ColorRepresentation) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uC: { value: new THREE.Color(color) }, uK: { value: 0 }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uC; uniform float uK, uTime; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        float edge = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
        float lines = 0.75 + 0.25 * sin(vUv.y * 60.0 - uTime * 3.0);
        float fade = (1.0 - vUv.y) * smoothstep(0.0, 0.08, vUv.y);
        gl_FragColor = vec4(uC * (0.1 + edge * 0.5) * lines * fade * uK, 1.0);
      }`,
  });
}

/** The face of a monolith: light caught in the glass, the service's colour rising from below and a slow glare. */
function sheenMaterial(color: THREE.ColorRepresentation) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uC: { value: new THREE.Color(color) }, uK: { value: 0 }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform vec3 uC; uniform float uK, uTime; varying vec2 vUv;
      void main() {
        float rise = pow(1.0 - vUv.y, 2.2) * 0.16 + 0.025;
        float glare = exp(-pow((vUv.x * 0.8 + vUv.y * 0.55 - 0.15 - fract(uTime * 0.05) * 1.6) * 7.0, 2.0)) * 0.07;
        float scan = 0.85 + 0.15 * sin(vUv.y * 220.0);
        float edge = smoothstep(0.0, 0.04, vUv.x) * smoothstep(1.0, 0.96, vUv.x) * smoothstep(0.0, 0.03, vUv.y) * smoothstep(1.0, 0.97, vUv.y);
        gl_FragColor = vec4((uC * rise * scan + vec3(0.9, 0.95, 1.0) * glare) * edge * uK, 1.0);
      }`,
  });
}

function haloMaterial(color: THREE.ColorRepresentation) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uC: { value: new THREE.Color(color) }, uK: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform vec3 uC; uniform float uK; varying vec2 vUv;
      void main() { float r = length(vUv - 0.5) * 2.0; float g = exp(-r * r * 3.2) * (1.0 - smoothstep(0.75, 1.0, r)); gl_FragColor = vec4(uC * g * 0.32 * uK, 1.0); }`,
  });
}

export function buildStudio(kit: Kit, atlas: LogoAtlas, sets: string[][]) {
  const group = new THREE.Group();
  const y0 = LEVEL_Y[3];
  const W = 1.22, H = 2.7, D = 0.2;
  const glass = new THREE.MeshPhysicalMaterial({
    color: "#0e2124",
    metalness: 0.25,
    roughness: 0.08,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    iridescence: 0.6,
    iridescenceIOR: 1.45,
    iridescenceThicknessMinimum: 220,
    iridescenceThicknessMaximum: 600,
    envMapIntensity: 1.7,
  });
  const chips = chipMaterial(atlas);
  const shot = new THREE.Vector2(4.2, 0.6); // where the studio is seen from: the monoliths turn a little towards it
  const spots: [number, number][] = [
    [-(HOLE + 4.2), 3.85],
    [-(HOLE + 5.7), 1.3],
    [-(HOLE + 4.2), -1.3],
    [-(HOLE + 5.7), -3.85],
  ];
  const blocks = spots.map(([x, z], i) => {
    const color = SERVICE_LIGHT[i % SERVICE_LIGHT.length];
    const g = new THREE.Group();
    g.position.set(x, y0 + 2.35, z);
    const face = Math.atan2(shot.x - x, shot.y - z);
    const body = new THREE.Mesh(roundedBlock(W, H, D, 0.1), [glass, kit.champagne]);
    body.rotation.y = face;
    body.castShadow = true;
    body.userData.block = i;
    // on its face: the number in ivory and a seam of the service's light
    const num = new THREE.Mesh(textGeometry(`0${i + 1}`, 0.26, 0.03), [kit.face, kit.side]);
    num.position.set(-W / 2 + 0.17, H / 2 - 0.44, D / 2 + 0.002);
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.022, H * 0.74, 0.012), glowMaterial(color, 1.6));
    seam.position.set(W / 2 - 0.2, -0.08, D / 2 + 0.004);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(W * 0.62, 0.016, 0.012), glowMaterial(color, 1.25));
    sill.position.set(-0.08, -H / 2 + 0.22, D / 2 + 0.004);
    const sheen = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, H - 0.1), sheenMaterial(color));
    sheen.position.z = D / 2 + 0.003;
    sheen.renderOrder = 2;
    body.add(num, seam, sill, sheen);
    // two rings of light turning round it
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.011, 6, 180), glowMaterial(color, 1.7));
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.007, 6, 200), glowMaterial("#f2d9a8", 1.2));
    const ringAx = new THREE.Group(), ringBx = new THREE.Group();
    ringA.rotation.x = Math.PI / 2;
    ringB.rotation.x = Math.PI / 2;
    ringAx.add(ringA);
    ringBx.add(ringB);
    ringAx.rotation.set(0.32, 0, 0.12);
    ringBx.rotation.set(-0.22, 0, -0.18);
    // the pad of light on the floor beneath, and a faint beam rising from it
    const pad = new THREE.Mesh(new THREE.CircleGeometry(1.25, 72).rotateX(-Math.PI / 2), padMaterial(color));
    pad.position.set(x, y0 + 0.025, z);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.9, 1, 48, 1, true).translate(0, 0.5, 0), beamMaterial(color));
    beam.position.set(x, y0 + 0.03, z);
    // the service's tools, a helix of icons round it
    const set = sets[i] ?? [];
    const icons = set
      .map((name, k) => {
        const geo = atlas.chip(name, 0.34);
        if (!geo) return null;
        const m = new THREE.Mesh(geo, chips);
        const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), haloMaterial(color));
        halo.position.z = -0.01;
        halo.renderOrder = 3;
        const holder = new THREE.Group();
        holder.add(m, halo);
        g.add(holder);
        const n = Math.max(2, set.length - 1);
        return { holder, halo, a: k * 2.39996 + i, h: -0.95 + (1.9 * k) / n };
      })
      .filter((c) => c !== null);
    g.add(body, ringAx, ringBx);
    group.add(g, pad, beam);
    return {
      g,
      body,
      ringAx,
      ringBx,
      pad: pad.material as THREE.ShaderMaterial,
      sheen: sheen.material as THREE.ShaderMaterial,
      beam,
      icons,
      base: g.position.y,
      size: H,
      pin: new THREE.Vector3(0, H / 2 + 0.55, 0),
      lift: new Spring(150, 14),
      phase: i * 1.7,
    };
  });
  const reveal = reveals(blocks.length);
  const camQ = new THREE.Quaternion();
  function update(dt: number, time: number, hovered: number, calm: boolean, camera: THREE.Camera) {
    camera.getWorldQuaternion(camQ);
    const tt = calm ? 0 : time;
    blocks.forEach((b, i) => {
      const l = b.lift.step(i === hovered ? 1 : 0, dt);
      const r = reveal[i].v;
      b.g.position.y = b.base + Math.sin(tt * 0.6 + b.phase) * 0.07 + l * 0.28 - (1 - r) * 2.6;
      b.g.scale.setScalar(0.85 + 0.15 * r);
      b.g.visible = r > 0.01;
      b.ringAx.rotation.y = tt * (0.35 + l * 0.9) + b.phase;
      b.ringBx.rotation.y = -tt * (0.22 + l * 0.6) - b.phase;
      b.pad.uniforms.uTime.value = tt;
      b.sheen.uniforms.uTime.value = tt + i * 3.1;
      b.sheen.uniforms.uK.value = r * (1 + l * 0.8);
      b.pad.uniforms.uK.value = r * (0.85 + 0.6 * l);
      const bm = b.beam.material as THREE.ShaderMaterial;
      bm.uniforms.uK.value = r * (0.7 + 0.8 * l);
      bm.uniforms.uTime.value = tt;
      b.beam.scale.y = Math.max(0.01, b.g.position.y - (b.base - 2.35) - H / 2 - 0.05);
      b.beam.visible = r > 0.01;
      const radius = 1.08 + l * 0.22;
      b.icons.forEach((c, k) => {
        const a = c.a + tt * 0.32;
        const show = sstep(0.35 + k * 0.06, 0.85 + k * 0.06, r);
        c.holder.position.set(Math.cos(a) * radius, c.h * (1 + l * 0.12) + Math.sin(tt * 0.7 + k) * 0.05, Math.sin(a) * radius);
        c.holder.quaternion.copy(camQ);
        c.holder.scale.setScalar(Math.max(0.001, show) * (1 + l * 0.1));
        (c.halo.material as THREE.ShaderMaterial).uniforms.uK.value = show * (0.8 + l);
      });
    });
  }
  return { group, blocks, update, reveal };
}

/* ===================================================================== 3 · the process */
export function buildProcess(kit: Kit, atlas: LogoAtlas, sets: string[][]) {
  const chips = chipMaterial(atlas);
  const group = new THREE.Group();
  const y0 = LEVEL_Y[4];
  const zc = HOLE + 4.6;
  const pts = [
    [10.5, 1.5, 0.9], [6.3, 2.7, -0.6], [2.1, 1.7, 0.8], [-2.1, 3.3, -0.5], [-6.3, 2.1, 0.9], [-10.5, 3.2, -0.3],
  ].map(([x, y, z]) => new THREE.Vector3(x, y0 + y, zc + z));
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  const path = new THREE.Mesh(new THREE.TubeGeometry(curve, 360, 0.035, 8, false), arcMaterial(PALETTE.champagne, 0.25, PALETTE.lime, 1.9));
  group.add(path);
  const nodes = pts.slice(1, 5).map((p, i) => {
    const g = new THREE.Group();
    g.position.copy(p).add(new THREE.Vector3(0, 0, 0.35));
    g.rotation.y = Math.PI;
    // graphite cards with champagne edges
    const body = new THREE.Mesh(roundedBlock(2.1, 1.25, 0.16, 0.14), [kit.satin, kit.champagne]);
    body.castShadow = body.receiveShadow = true;
    const num = new THREE.Mesh(textGeometry(`0${i + 1}`, 0.36, 0.04), [kit.face, kit.side]);
    num.position.set(-0.62, -0.4, 0.09);
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.035, p.y - y0, 0.035), kit.bronze);
    s.position.set(0, -(p.y - y0) / 2 - 0.62, 0);
    g.add(body, num, s);
    // the tools of the step, as icons along the top of the card
    (sets[i] ?? []).forEach((name, k) => {
      const geo = atlas.chip(name, 0.3);
      if (!geo) return;
      const m = new THREE.Mesh(geo, chips);
      m.position.set(0.22 + k * 0.34, 0.3, 0.092);
      g.add(m);
    });
    group.add(g);
    return { g, base: g.position.y, phase: i * 1.3 };
  });
  const start = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 16), glowMaterial("#f6e6c2", 1.4));
  start.position.copy(pts[0]);
  const end = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 16), glowMaterial(PALETTE.lime, 1.8));
  end.position.copy(pts[5]);
  group.add(start, end);
  const mat = path.material as THREE.ShaderMaterial;
  const reveal = reveals(nodes.length);
  function update(time: number, fill: number, calm: boolean) {
    mat.uniforms.uFill.value = fill;
    mat.uniforms.uTime.value = time;
    nodes.forEach((n, i) => {
      const r = reveal[i].v;
      n.g.position.y = n.base + (calm ? 0 : Math.sin(time * 0.7 + n.phase) * 0.05) - (1 - r) * 1.4;
      n.g.scale.setScalar(0.7 + 0.3 * r);
      n.g.visible = r > 0.01;
    });
    end.scale.setScalar(0.6 + 0.4 * fill + (calm ? 0 : Math.sin(time * 2.2) * 0.05 * fill));
  }
  return { group, nodes, points: pts, update, curve, reveal };
}

/* ===================================================================== 4 · the records */
export function buildRecords(kit: Kit) {
  const group = new THREE.Group();
  const y0 = LEVEL_Y[5];
  const stone = stoneMaterial({ color: "#d6c8ad", roughness: 0.42, grain: 0.7, scale: 1.4, veins: 0.4, seams: 0.06 }, kit.octaves);
  const warm = new THREE.Color("#ffd9a0");
  const steps = [0, 1, 2, 3].map((i) => {
    const h = 0.55 + i * 0.8;
    const z = -3.4 + i * 2.05;
    const m = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1, 1.95), stone);
    m.castShadow = m.receiveShadow = true;
    // a bronze nosing on the front edge, with a line of warm light under it
    const nosing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 1.97), kit.bronze);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 1.9), new THREE.MeshBasicMaterial({ color: warm.clone() }));
    group.add(m, nosing, glow);
    return { mesh: m, nosing, glow, h, z, top: new THREE.Vector3(HOLE + 5.2 - 1.2, y0 + h, z) };
  });
  const reveal = reveals(steps.length);
  function update() {
    steps.forEach((s, i) => {
      const r = reveal[i].v;
      const h = Math.max(0.001, s.h * r);
      s.mesh.scale.y = h;
      s.mesh.position.set(HOLE + 5.2, y0 + h / 2, s.z);
      s.nosing.position.set(HOLE + 5.2 - 1.66, y0 + h - 0.03, s.z);
      s.glow.position.set(HOLE + 5.2 - 1.72, y0 + h - 0.1, s.z);
      s.glow.material.color.copy(warm).multiplyScalar(0.2 + 1.5 * r);
      const vis = r > 0.01;
      s.mesh.visible = s.nosing.visible = s.glow.visible = vis;
    });
  }
  return { group, steps, update, reveal };
}

/* ===================================================================== R · the halo over the roof */
export function buildHalo() {
  const group = new THREE.Group();
  const y = LEVEL_Y[6] + 5.4;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.05, 12, 320), arcMaterial(PALETTE.champagne, 0.45, PALETTE.lime, 1.5));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = y;
  const inner = new THREE.Mesh(new THREE.TorusGeometry(4.9, 0.014, 6, 240), glowMaterial("#f2d9a8", 0.85));
  inner.rotation.x = Math.PI / 2;
  inner.position.y = y;
  const outer = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.01, 6, 260), glowMaterial("#8fc9c4", 0.6));
  outer.rotation.x = Math.PI / 2;
  outer.position.y = y - 0.25;
  group.add(ring, inner, outer);
  const mat = ring.material as THREE.ShaderMaterial;
  mat.uniforms.uStart.value = 0.25;
  function update(time: number, fill: number, calm: boolean) {
    mat.uniforms.uFill.value = fill;
    mat.uniforms.uTime.value = time;
    group.rotation.y = calm ? 0 : time * 0.03;
    inner.position.y = y + (calm ? 0 : Math.sin(time * 0.5) * 0.12);
    outer.position.y = y - 0.25 + (calm ? 0 : Math.sin(time * 0.4 + 1.3) * 0.1);
  }
  return { group, update, center: new THREE.Vector3(0, y, 0) };
}

/* ===================================================================== 1 · the salon wall */
// Every design piece of the portfolio, hung salon-style in small champagne frames on the emerald wall, above and
// behind the five featured works: the whole collection, the way a museum shows one.
export interface SalonFrame {
  piece: WorkPiece;
  group: THREE.Group;
  image: THREE.Mesh;
  hover: Spring;
  base: THREE.Vector3;
}

export function buildSalon(pieces: WorkPiece[], textures: Map<string, THREE.Texture>, kit: Kit, wallR: number, heading: number) {
  const group = new THREE.Group();
  const y0 = LEVEL_Y[2];
  const cols = Math.ceil(pieces.length / 2);
  const step = 0.19; // radians between columns
  const frames: SalonFrame[] = pieces.map((piece, i) => {
    const row = i % 2, col = Math.floor(i / 2);
    const h = 1.62 + (col % 3 === 1 ? 0.18 : 0);
    const w = (h * piece.width) / piece.height;
    const th = heading + (col - (cols - 1) / 2) * step;
    const r = wallR - 0.12;
    const y = y0 + (row === 0 ? 7.25 : 9.35) + ((col * 37) % 5) * 0.06 - (row === 0 ? 0 : 0.05);
    const g = new THREE.Group();
    g.position.set(Math.cos(th) * r, y, Math.sin(th) * r);
    g.lookAt(0, y, 0);
    const frame = new THREE.Mesh(roundedBlock(w + 0.16, h + 0.16, 0.06, 0.04), kit.champagne);
    const image = new THREE.Mesh(new THREE.PlaneGeometry(w, h), imageMaterial(piece, w / h, textures.get(piece.src) ?? null));
    image.position.z = 0.035;
    image.userData.piece = piece.id;
    const lift = new THREE.Group();
    lift.add(frame, image);
    g.add(lift);
    group.add(g);
    return { piece, group: lift, image, hover: new Spring(150, 16), base: g.position.clone() };
  });
  const reveal: Reveal[] = frames.map(() => ({ v: 0 }));
  function update(dt: number, hovered: number) {
    frames.forEach((f, i) => {
      const hv = f.hover.step(i === hovered ? 1 : 0, dt);
      f.group.position.z = hv * 0.25;
      f.group.scale.setScalar(1 + hv * 0.06);
      const u = (f.image.material as THREE.ShaderMaterial).uniforms;
      u.uReveal.value = reveal[i].v;
      u.uHover.value = hv;
    });
  }
  return { group, frames, update, reveal };
}
