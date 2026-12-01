import * as THREE from "three";
import { rng } from "../util";

// The living layer of the building and the city round it: what makes it read as a working tower of a far-ahead
// civilisation at dusk, and not a model. Every piece is procedural and animated in its shader, from one clock.
//   city       a skyline of glass towers out to the horizon, their windows lit at random (warm and cool), light
//              crowns and beacons on the tallest, a few landmark towers with lines of light running up them
//   streets    the grid of lit streets far below, seen from the upper floors
//   traffic    lanes of air traffic gliding round the tower at different heights
//   ceilings   recessed light panels in every coffer of every ceiling, in the floor's own light
//   ribbons    lines of light set into the feature walls, colour flowing slowly up them, washing the wall
//   chase      pulses of light running round the edges of the floors

export const TIME = { value: 0 };
const PIXEL = { value: 1 };
/** The renderer's pixel ratio, for the size of points. */
export function setPixelScale(k: number) {
  PIXEL.value = k;
}

const HASH = /* glsl */ `
  float mzH1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;

/* ------------------------------------------------------------------------------------------------ the city */
export function buildCity() {
  const rand = rng(31);
  const group = new THREE.Group();
  const towers: { m: THREE.Matrix4; info: [number, number, number, number] }[] = [];
  const downtown = -2.2; // the tallest towers stand together on this side, far off
  const up = new THREE.Vector3(0, 1, 0);
  const add = (x: number, y: number, z: number, q: THREE.Quaternion, w: number, h: number, d: number, info: [number, number, number, number]) =>
    towers.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(w, h, d)), info });
  // nearer, the city stays below the tower (it is the tallest thing for a long way); further off, a skyline rises
  const place = (n: number, rMin: number, rMax: number, low: number, tall: number) => {
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const r = rMin + Math.pow(rand(), 0.9) * (rMax - rMin);
      const near = Math.pow(0.5 + 0.5 * Math.cos(a - downtown), 2);
      const h = low + Math.pow(rand(), 2.2) * tall * (0.3 + 0.9 * near) + near * tall * 0.15;
      const w = 8 + rand() * 14, d = 8 + rand() * 14;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const q = new THREE.Quaternion().setFromAxisAngle(up, Math.round(rand() * 3) * 0.12 + (rand() < 0.2 ? rand() : 0));
      const landmark = h > 170 && rand() < 0.6 ? 2 : h > 95 && rand() < 0.5 ? 1 : 0;
      const seed = rand(), lit = 0.22 + rand() * 0.45, hue = Math.floor(rand() * 5);
      add(x, -2, z, q, w, h, d, [seed, lit, hue, landmark]);
      // setbacks and spires, so the tall ones read as towers and not boxes
      if (h > 80) {
        const h2 = h * (0.18 + rand() * 0.22);
        add(x, -2 + h, z, q, w * 0.72, h2, d * 0.72, [seed + 0.31, lit, hue, landmark]);
        if (h > 140 && rand() < 0.7) add(x, -2 + h + h2, z, q, 1.2, h * 0.16, 1.2, [seed, 0, hue, 3]);
      }
    }
  };
  place(130, 160, 280, 10, 46);
  place(180, 280, 440, 26, 240);
  const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const info = new Float32Array(towers.length * 4);
  towers.forEach((t, i) => info.set(t.info, i * 4));
  geo.setAttribute("aInfo", new THREE.InstancedBufferAttribute(info, 4));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: TIME, uHaze: { value: new THREE.Color("#16171a") } },
    vertexShader: /* glsl */ `
      attribute vec4 aInfo;
      varying vec3 vW; varying vec3 vN; varying vec4 vInfo; varying vec3 vL; varying vec3 vS;
      void main() {
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vInfo = aInfo;
        vL = position;
        vS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uHaze;
      varying vec3 vW; varying vec3 vN; varying vec4 vInfo; varying vec3 vL; varying vec3 vS;
      ${HASH}
      vec3 accent(float k) {
        if (k < 0.5) return vec3(0.35, 0.95, 0.9);      // aqua
        if (k < 1.5) return vec3(1.0, 0.78, 0.45);      // champagne
        if (k < 2.5) return vec3(0.3, 0.95, 0.6);       // emerald
        if (k < 3.5) return vec3(0.62, 0.55, 1.0);      // violet
        return vec3(1.0, 0.5, 0.45);                    // coral
      }
      void main() {
        vec3 n = normalize(vN);
        float dist = length(vW - cameraPosition);
        float upY = vL.y * vS.y;                        // height up the tower
        vec3 col;
        if (vInfo.w > 2.5) {
          // a spire: dark, with a light climbing it and a bright tip
          col = vec3(0.01) + accent(vInfo.z) * (smoothstep(0.92, 1.0, vL.y) * 3.0 + pow(0.5 + 0.5 * sin(upY * 0.3 - uTime * 2.0), 12.0) * 0.8);
        } else if (n.y > 0.5) {
          col = vec3(0.012, 0.012, 0.014);              // the roof
        } else {
          bool sx = abs(n.x) > abs(n.z);
          float along = sx ? vL.z * vS.z : vL.x * vS.x; // across the face, from its middle
          float face = sx ? sign(n.x) : 2.0 + sign(n.z);
          vec2 cell = vec2(along / 2.6, upY / 3.4);
          vec2 id = floor(cell) + vec2(face * 17.0, vInfo.x * 311.0);
          vec2 g = fract(cell);
          float pane = smoothstep(0.1, 0.2, g.x) * smoothstep(0.9, 0.8, g.x) * smoothstep(0.16, 0.26, g.y) * smoothstep(0.88, 0.78, g.y);
          float r = mzH1(id);
          float row = mzH1(vec2(id.y, vInfo.x * 91.0));            // whole floors lit or dark together
          float lit = step(1.0 - vInfo.y * (0.15 + 1.3 * row * row), r);
          vec3 warm = vec3(1.0, 0.72, 0.44), cool = vec3(0.62, 0.86, 1.0);
          vec3 wc = mix(warm, cool, step(0.68, mzH1(id + 3.1))) * (0.4 + 0.8 * mzH1(id + 7.7));
          // a cell smaller than a couple of pixels is drawn as its average, so the distance never sparkles
          vec2 fw = fwidth(cell);
          float aa = clamp(1.6 - max(fw.x, fw.y) * 2.2, 0.0, 1.0);
          vec3 windows = mix(mix(warm, cool, 0.25) * 0.36 * vInfo.y * 0.55, wc * pane * lit, aa);
          windows *= 0.85 + 1.4 * exp(-upY * 0.12);                   // the lobbies and shops at the foot, brighter
          // the glass between: dark, mirroring the dusk sky (the warm horizon low down), more so at a glancing angle
          vec3 V = normalize(vW - cameraPosition);
          vec3 R = reflect(V, n);
          float fres = 0.05 + 0.95 * pow(1.0 - max(dot(-V, n), 0.0), 4.0);
          vec3 skyR = mix(vec3(0.07, 0.05, 0.04), vec3(0.008, 0.014, 0.02), smoothstep(-0.05, 0.4, R.y));
          vec3 body = vec3(0.006, 0.007, 0.009) + skyR * fres;
          float spandrel = 1.0 - smoothstep(0.0, 0.07, abs(g.y - 0.05));
          float mull = 1.0 - smoothstep(0.0, 0.06, abs(fract(along / 13.6) - 0.5) - 0.44);
          col = body * (1.0 - 0.45 * mull) * (1.0 + spandrel * 0.6) + windows * (1.0 - fres * 0.5);
          // landmark towers: a line of light up the middle of each face, a pulse climbing it
          if (vInfo.w > 0.5) {
            float stripe = 1.0 - smoothstep(0.25, 0.75, abs(along));
            float climb = pow(0.5 + 0.5 * sin(upY * 0.045 - uTime * 1.1 + vInfo.x * 40.0), 10.0);
            col += accent(vInfo.z) * stripe * (0.35 + 2.2 * climb) * (vInfo.w > 1.5 ? 1.2 : 0.7);
          }
          // a crown of light round the top of the taller towers
          float crown = (1.0 - smoothstep(0.0, 0.9, abs(vS.y - upY - 2.4))) * step(60.0, vS.y);
          col += accent(vInfo.z) * crown * 1.6;
        }
        // the dusk air between here and there
        float haze = 1.0 - exp(-dist * 0.0042);
        col = mix(col, uHaze, haze * 0.92);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, towers.length);
  towers.forEach((t, i) => mesh.setMatrixAt(i, t.m));
  mesh.frustumCulled = false;
  group.add(mesh);

  // beacons: a slow red blink on top of the tallest towers
  const tops: number[] = [], phase: number[] = [];
  const p = new THREE.Vector3(), s = new THREE.Vector3(), q = new THREE.Quaternion();
  towers.forEach((t) => {
    t.m.decompose(p, q, s);
    if (s.y < 120 || t.info[3] > 2.5) return;
    tops.push(p.x, p.y + s.y + 1.2, p.z);
    phase.push(rand() * 6.28);
  });
  const bg = new THREE.BufferGeometry();
  bg.setAttribute("position", new THREE.Float32BufferAttribute(tops, 3));
  bg.setAttribute("aPhase", new THREE.Float32BufferAttribute(phase, 1));
  const beacons = new THREE.Points(
    bg,
    new THREE.ShaderMaterial({
      uniforms: { uTime: TIME, uScale: PIXEL },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float aPhase; uniform float uTime, uScale; varying float vK;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vK = pow(max(0.0, sin(uTime * 1.6 + aPhase)), 12.0);
          gl_PointSize = clamp(900.0 / -mv.z, 2.0, 7.0) * uScale;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying float vK;
        void main() { float d = length(gl_PointCoord - 0.5); float a = exp(-d * d * 18.0); gl_FragColor = vec4(vec3(1.0, 0.16, 0.1) * a * (0.25 + 3.0 * vK), 1.0); }`,
    }),
  );
  beacons.frustumCulled = false;
  group.add(beacons);

  // the streets far below: a lit grid, warmer on the avenues, fading into the dusk
  const streets = new THREE.Mesh(
    new THREE.PlaneGeometry(1000, 1000).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { uTime: TIME, uHaze: { value: new THREE.Color("#16171a") } },
      vertexShader: /* glsl */ `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uHaze; varying vec3 vW;
        ${HASH}
        float grid(vec2 p, float w) { vec2 g = abs(fract(p) - 0.5); vec2 f = fwidth(p); vec2 l = 1.0 - smoothstep(vec2(w) - f, vec2(w) + f, 0.5 - g); return max(l.x, l.y) * clamp(1.4 - max(f.x, f.y) * 3.0, 0.0, 1.0); }
        void main() {
          float r = length(vW.xz);
          float streets = grid(vW.xz / 34.0, 0.012);
          float avenues = grid(vW.xz / 170.0, 0.004);
          vec2 blk = floor(vW.xz / 34.0);
          float lit = 0.35 + 0.65 * mzH1(blk);
          vec3 c = vec3(1.0, 0.62, 0.3) * streets * 0.22 * lit + vec3(1.0, 0.8, 0.5) * avenues * 0.5;
          // the light of the avenues moving: traffic
          c += vec3(1.0, 0.85, 0.6) * avenues * pow(0.5 + 0.5 * sin((vW.x + vW.z) * 0.08 - uTime * 2.0), 16.0) * 0.6;
          c *= smoothstep(90.0, 150.0, r);
          float haze = 1.0 - exp(-length(vW - cameraPosition) * 0.0042);
          gl_FragColor = vec4(mix(c + vec3(0.006, 0.005, 0.004), uHaze, haze * 0.9), 1.0);
        }`,
    }),
  );
  streets.position.y = -2;
  group.add(streets);
  return { group };
}

/* --------------------------------------------------------------------------------------------- air traffic */
export function buildTraffic() {
  const rand = rng(57);
  const lanes = 14, per = 22, trail = 4;
  const lane: number[] = [], pos: number[] = [];
  for (let l = 0; l < lanes; l++) {
    const r = 62 + rand() * 120, h = 14 + rand() * 120, speed = (rand() < 0.5 ? -1 : 1) * (5 + rand() * 7), tilt = (rand() - 0.5) * 0.08, ecc = 0.75 + rand() * 0.3;
    for (let k = 0; k < per; k++) {
      const ph = rand() * Math.PI * 2;
      for (let j = 0; j < trail; j++) {
        lane.push(r, h, speed, ph, tilt, ecc, j);
        pos.push(0, 0, 0);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  const lb = new THREE.InterleavedBuffer(new Float32Array(lane), 7);
  g.setAttribute("aLane", new THREE.InterleavedBufferAttribute(lb, 4, 0));
  g.setAttribute("aShape", new THREE.InterleavedBufferAttribute(lb, 3, 4));
  const points = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      uniforms: { uTime: TIME, uScale: PIXEL },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec4 aLane; attribute vec3 aShape; uniform float uTime, uScale; varying vec3 vC; varying float vA;
        void main() {
          float r = aLane.x, h = aLane.y, speed = aLane.z, ph = aLane.w, tilt = aShape.x, ecc = aShape.y, j = aShape.z;
          float a = ph + (uTime * speed - j * 0.9 * sign(speed)) / r;
          vec3 p = vec3(cos(a) * r, h + sin(a) * r * tilt + sin(a * 3.0 + ph) * 1.5, sin(a) * r * ecc);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float d = -mv.z;
          vA = (1.0 - j / 4.0) * smoothstep(8.0, 30.0, d) * exp(-d * 0.0025);
          vC = speed > 0.0 ? vec3(1.0, 0.86, 0.66) : vec3(1.0, 0.3, 0.22);
          gl_PointSize = clamp(520.0 / d, 1.5, 5.0) * uScale * (1.0 - j * 0.15);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vC; varying float vA;
        void main() { float d = length(gl_PointCoord - 0.5); float k = exp(-d * d * 16.0); gl_FragColor = vec4(vC * k * vA * 1.6, 1.0); }`,
    }),
  );
  points.frustumCulled = false;
  return { points };
}

/* --------------------------------------------------------------------------------------- ceiling light panels */
/** Recessed light panels, one in each coffer: `spots` are the panels' centres (x, y, z) and their floor's tint. */
export function buildCeilingPanels(spots: { x: number; y: number; z: number; tint: THREE.Color }[], size: number) {
  const geo = new THREE.PlaneGeometry(size, size).rotateX(Math.PI / 2); // facing down
  const tint = new Float32Array(spots.length * 3);
  spots.forEach((s, i) => s.tint.toArray(tint, i * 3));
  geo.setAttribute("aTint", new THREE.InstancedBufferAttribute(tint, 3));
  const mat = new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uK: { value: 1 } }]),
    vertexShader: /* glsl */ `
      attribute vec3 aTint; varying vec3 vT; varying vec2 vUv;
      #include <fog_pars_vertex>
      void main() {
        vT = aTint; vUv = uv;
        vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform float uK; varying vec3 vT; varying vec2 vUv;
      #include <fog_pars_fragment>
      void main() {
        vec2 d = abs(vUv - 0.5) * 2.0;
        float box = max(d.x, d.y);
        float panel = 1.0 - smoothstep(0.86, 0.96, box);       // the diffuser
        float rim = (1.0 - smoothstep(0.0, 0.03, abs(box - 0.9))) * 0.6; // its bright edge
        float centre = 1.0 - dot(d, d) * 0.18;
        gl_FragColor = vec4(vT * (panel * 0.62 * centre + rim * 0.5) * uK, 1.0);
        #include <fog_fragment>
      }`,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
  const m = new THREE.Matrix4();
  spots.forEach((s, i) => mesh.setMatrixAt(i, m.makeTranslation(s.x, s.y, s.z)));
  return { mesh, material: mat };
}

/* ------------------------------------------------------------------------------------- ribbons in the walls */
export interface RibbonSpec {
  heading: number; // where on the circle (radians)
  radius: number;
  y0: number;
  y1: number;
  a: THREE.ColorRepresentation; // the two colours that flow up it
  b: THREE.ColorRepresentation;
  phase: number;
  power?: number;
}
/** Thin vertical lines of light set into a wall, colour flowing up them, each washing the wall round it. */
export function buildRibbons(specs: RibbonSpec[]) {
  const group = new THREE.Group();
  const shared = /* glsl */ `
    uniform float uTime, uPhase, uPower; uniform vec3 uA, uB; varying vec2 vUv; varying float vY;
    vec3 flow() {
      float k = 0.5 + 0.5 * sin(vY * 0.42 - uTime * 0.5 + uPhase);
      vec3 c = mix(uA, uB, k);
      float pulse = pow(0.5 + 0.5 * sin(vY * 0.34 - uTime * 1.4 + uPhase * 2.0), 18.0);
      return c * (0.75 + 2.2 * pulse) * uPower;
    }`;
  const vert = /* glsl */ `
    varying vec2 vUv; varying float vY;
    #include <fog_pars_vertex>
    void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vY = w.y; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`;
  const mk = (s: RibbonSpec, wash: boolean) =>
    new THREE.ShaderMaterial({
      fog: true,
      transparent: wash,
      depthWrite: !wash,
      blending: wash ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        { uPhase: { value: s.phase }, uPower: { value: s.power ?? 1 }, uA: { value: new THREE.Color(s.a) }, uB: { value: new THREE.Color(s.b) } },
      ]),
      vertexShader: vert,
      fragmentShader: /* glsl */ `
        ${shared}
        #include <fog_pars_fragment>
        void main() {
          float ends = smoothstep(0.0, 0.04, vUv.y) * smoothstep(1.0, 0.96, vUv.y);
          ${wash ? "float across = exp(-pow((vUv.x - 0.5) * 5.0, 2.0)); gl_FragColor = vec4(flow() * across * ends * 0.07, 1.0);" : "gl_FragColor = vec4(flow() * ends, 1.0);"}
          #include <fog_fragment>
        }`,
    });
  for (const s of specs) {
    const h = s.y1 - s.y0;
    for (const wash of [false, true]) {
      const w = wash ? 1.6 : 0.06;
      const m = mk(s, wash);
      m.uniforms.uTime = TIME;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
      const r = s.radius - (wash ? 0.03 : 0.055);
      mesh.position.set(Math.cos(s.heading) * r, s.y0 + h / 2, Math.sin(s.heading) * r);
      mesh.lookAt(0, s.y0 + h / 2, 0);
      if (wash) mesh.renderOrder = 2;
      group.add(mesh);
    }
  }
  return { group };
}

/* ------------------------------------------------------------------------------------ chasing lines of light */
/** A line of light round the void, with pulses running round it. `uColor` is its colour (set by the caller). */
export function chaseMaterial(color: THREE.ColorRepresentation, power: number, speed: number, offset: number) {
  const m = new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      { uColor: { value: new THREE.Color(color).multiplyScalar(power) }, uSpeed: { value: speed }, uOffset: { value: offset } },
    ]),
    vertexShader: /* glsl */ `
      varying vec3 vW;
      #include <fog_pars_vertex>
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uTime, uSpeed, uOffset; varying vec3 vW;
      #include <fog_pars_fragment>
      void main() {
        float a = atan(vW.z, vW.x) / 6.28318 + 0.5;
        float p = fract(a * 2.0 - uTime * uSpeed + uOffset);
        float pulse = exp(-pow((p - 0.5) * 18.0, 2.0));
        float tail = smoothstep(0.0, 0.5, p) * step(p, 0.5) * 0.35;
        gl_FragColor = vec4(uColor * (0.8 + 1.4 * pulse + tail), 1.0);
        #include <fog_fragment>
      }`,
  });
  m.uniforms.uTime = TIME; // (after the merge, which copies uniforms: the shared clock itself)
  return m;
}

/* -------------------------------------------------------------------------------- light fins round the tower */
/** A line of light up the inner face of each fin, a pulse climbing it now and then; colour by height. */
export function finLightMaterial() {
  const m = new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
    vertexShader: /* glsl */ `
      varying float vY; varying float vSeed;
      #include <fog_pars_vertex>
      void main() {
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vY = w.y;
        vSeed = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; varying float vY; varying float vSeed;
      #include <fog_pars_fragment>
      void main() {
        float h = clamp(vY / 76.0, 0.0, 1.0);
        vec3 c = mix(vec3(1.0, 0.74, 0.42), vec3(0.3, 0.9, 0.8), smoothstep(0.1, 0.55, h));
        c = mix(c, vec3(0.6, 0.55, 1.0), smoothstep(0.6, 1.0, h));
        float period = 7.0 + vSeed * 6.0;
        float t = mod(uTime + vSeed * 40.0, period) / period;      // 0…1 over one climb
        float head = t * 130.0 - 30.0;
        float pulse = exp(-pow((vY - head) / 3.5, 2.0));
        gl_FragColor = vec4(c * (0.22 + 1.9 * pulse), 1.0);
        #include <fog_fragment>
      }`,
  });
  m.uniforms.uTime = TIME;
  return m;
}

/* ------------------------------------------------------------------------------------------ the roof deck */
/** Lines of light inlaid in the roof terrace, seen first from the sky: square rings round the void and spokes
    running out from it, with a pulse of light sweeping outwards across them. */
export function buildRoofDeck(outer: number, inner: number, y: number) {
  const s = new THREE.Shape();
  s.moveTo(-outer, -outer).lineTo(outer, -outer).lineTo(outer, outer).lineTo(-outer, outer).closePath();
  const h = new THREE.Path();
  h.moveTo(-inner, -inner).lineTo(-inner, inner).lineTo(inner, inner).lineTo(inner, -inner).closePath();
  s.holes.push(h);
  const geo = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    fog: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uInner: { value: inner } }]),
    vertexShader: /* glsl */ `
      varying vec3 vW;
      #include <fog_pars_vertex>
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uInner; varying vec3 vW;
      #include <fog_pars_fragment>
      float line(float d, float w) { float f = fwidth(d); return 1.0 - smoothstep(w - f, w + f, abs(d)); }
      void main() {
        vec2 p = vW.xz;
        float sq = max(abs(p.x), abs(p.y));
        float r = length(p);
        float rings = line(sq - (uInner + 3.0), 0.03) + line(sq - (uInner + 7.5), 0.025) + line(sq - (uInner + 12.5), 0.025) + line(sq - (uInner + 17.5), 0.04);
        float ang = atan(p.y, p.x);
        float spokes = line(sin(ang * 12.0) * r, 0.03) * smoothstep(uInner + 0.6, uInner + 2.0, sq);
        float travel = mod(uTime * 3.2, 26.0);
        float pulse = exp(-pow(sq - uInner - travel, 2.0) * 0.35);
        float run = pow(0.5 + 0.5 * sin(r * 0.9 - uTime * 2.4), 14.0);
        float travel2 = mod(uTime * 3.2 + 13.0, 26.0);
        pulse += exp(-pow(sq - uInner - travel2, 2.0) * 0.35) * 0.7;
        float aura = exp(-pow((sq - uInner) * 0.35, 2.0)) * 0.05;              // a glow round the void
        vec3 c = vec3(1.0, 0.8, 0.52) * (rings * (0.6 + 2.4 * pulse) + aura) + vec3(0.36, 0.95, 0.85) * spokes * (0.32 + 1.4 * run + 1.6 * pulse);
        gl_FragColor = vec4(c, 1.0);
        #include <fog_fragment>
      }`,
  });
  mat.uniforms.uTime = TIME;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = y;
  mesh.renderOrder = 1;
  return mesh;
}
