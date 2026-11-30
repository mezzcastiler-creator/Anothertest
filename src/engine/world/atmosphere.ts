import * as THREE from "three";
import { NOISE } from "../glsl";
import { rng } from "../util";
import { HOLE, LEVEL_Y } from "./building";

// The air of the building. Standing still it is barely there; moving through it
// is what tells the eye the camera is travelling and not zooming: haze lies in
// layers across the void, a shaft of skylight falls down it onto the wordmark,
// fog creeps over the lobby floor, and dust hangs everywhere.

const ADD = {
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
} as const;

export function buildAtmosphere(maxDust: number) {
  const group = new THREE.Group();
  const shared = { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() } };

  /* ---- The shaft of skylight down the void ---- */
  const shaftMat = new THREE.ShaderMaterial({
    ...ADD,
    side: THREE.DoubleSide,
    uniforms: { ...shared, uAmount: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      #define MZ_OCTAVES 2
      uniform float uTime, uAmount; uniform vec3 uCam; varying vec3 vW; varying vec3 vN;
      ${NOISE}
      void main() {
        vec3 v = normalize(uCam - vW);
        float through = pow(abs(dot(normalize(vN), v)), 1.6);          // looking through the middle of the column, not along its skin
        float ang = atan(vW.z, vW.x);
        float streak = mzNoise(vec3(ang * 3.0, vW.y * 0.05 - uTime * 0.04, 1.7)) * 0.7 + mzNoise(vec3(ang * 9.0, vW.y * 0.12, uTime * 0.05)) * 0.3;
        float h = vW.y;
        float fall = smoothstep(4.0, 16.0, h) * exp(-h * 0.02);         // brightest just above the wordmark, gone at the floor
        float near = smoothstep(2.0, 9.0, distance(uCam, vW));          // never a veil in front of the lens
        float a = through * (0.35 + 0.65 * streak) * fall * near * uAmount * 0.075;
        gl_FragColor = vec4(vec3(1.0, 0.9, 0.72) * a, 1.0);
      }`,
  });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(HOLE * 0.62, HOLE * 0.72, 96, 64, 1, true), shaftMat);
  shaft.position.y = 46;
  shaft.renderOrder = 2;
  group.add(shaft);

  /* ---- Haze lying in layers across the void, between the floors ---- */
  const hazeMat = new THREE.ShaderMaterial({
    ...ADD,
    side: THREE.DoubleSide,
    uniforms: { ...shared, uAmount: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      #define MZ_OCTAVES 3
      uniform float uTime, uAmount; uniform vec3 uCam; varying vec3 vW;
      ${NOISE}
      void main() {
        vec3 p = vec3(vW.xz * 0.16, vW.y * 0.1) + vec3(uTime * 0.012, -uTime * 0.008, 0.0);
        float cloud = mzFbm(p + mzFbm(p * 0.7) * 1.4);
        cloud = smoothstep(0.38, 0.85, cloud);
        float edge = smoothstep(${(HOLE).toFixed(1)}, ${(HOLE - 2.2).toFixed(1)}, max(abs(vW.x), abs(vW.z)));
        float dy = abs(uCam.y - vW.y);
        float seen = smoothstep(0.4, 3.0, dy) * (1.0 - smoothstep(10.0, 26.0, dy));   // passed through, not smeared over the lens
        float a = cloud * edge * seen * uAmount * 0.085;
        gl_FragColor = vec4(vec3(0.96, 0.92, 0.84) * a, 1.0);
      }`,
  });
  const hazeGeo = new THREE.PlaneGeometry(HOLE * 2, HOLE * 2).rotateX(-Math.PI / 2);
  for (let i = 0; i < LEVEL_Y.length - 1; i++) {
    for (const f of [0.32, 0.7]) {
      const m = new THREE.Mesh(hazeGeo, hazeMat);
      m.position.y = LEVEL_Y[i] + (LEVEL_Y[i + 1] - LEVEL_Y[i]) * f;
      m.renderOrder = 3;
      group.add(m);
    }
  }

  /* ---- Fog creeping over the lobby floor ---- */
  const groundMat = new THREE.ShaderMaterial({
    ...ADD,
    uniforms: { ...shared, uAmount: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      #define MZ_OCTAVES 3
      uniform float uTime, uAmount; uniform vec3 uCam; varying vec3 vW;
      ${NOISE}
      void main() {
        vec3 p = vec3(vW.x * 0.12 + uTime * 0.02, vW.y, vW.z * 0.22 - uTime * 0.035);
        float wisp = mzFbm(p + mzFbm(p * 0.6 + 3.1) * 1.6);
        wisp = smoothstep(0.42, 0.9, wisp);
        float r = length(vW.xz * vec2(0.7, 1.0));
        float pool = exp(-r * 0.09);
        float near = smoothstep(1.5, 7.0, distance(uCam, vW));
        float a = wisp * pool * near * uAmount * 0.26;
        gl_FragColor = vec4(vec3(0.95, 0.92, 0.86) * a, 1.0);
      }`,
  });
  for (const y of [0.18, 0.55]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(60, 40).rotateX(-Math.PI / 2), groundMat);
    m.position.set(0, y, 2);
    m.renderOrder = 3;
    group.add(m);
  }

  /* ---- Dust: most of it in the void the camera travels up, some around each floor ---- */
  const rand = rng(11);
  const pos = new Float32Array(maxDust * 3);
  const seed = new Float32Array(maxDust * 4);
  for (let i = 0; i < maxDust; i++) {
    const wide = rand() < 0.3;
    const r = wide ? HOLE + rand() * 14 : rand() * HOLE * 1.05;
    const a = rand() * Math.PI * 2;
    pos.set([Math.cos(a) * r, -0.5 + rand() * 86, Math.sin(a) * r], i * 3);
    seed.set([rand(), rand(), rand(), rand()], i * 4);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  dustGeo.setAttribute("seed", new THREE.BufferAttribute(seed, 4));
  const dustMat = new THREE.ShaderMaterial({
    ...ADD,
    uniforms: { ...shared, uScale: { value: 1 }, uAmount: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute vec4 seed; uniform float uTime, uScale; varying float vA; varying float vLime;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.11 + seed.x * 6.28) * 0.55;
        p.z += cos(uTime * 0.09 + seed.z * 6.28) * 0.55;
        p.y += sin(uTime * 0.07 + seed.y * 6.28) * 0.35 + uTime * 0.05 * (seed.w - 0.35);
        p.y = mod(p.y + 0.5, 86.0) - 0.5;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float d = -mv.z;
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(uScale * (0.8 + seed.w * 2.2) * 9.0 / max(d, 0.5), 1.0, uScale * 7.0);
        vA = (0.3 + 0.7 * seed.x) * smoothstep(0.6, 3.0, d) * (1.0 - smoothstep(26.0, 44.0, d));
        vLime = step(0.97, seed.y);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uAmount; varying float vA; varying float vLime;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.0, r) * vA * uAmount;
        vec3 c = mix(vec3(1.0, 0.86, 0.6), vec3(0.78, 1.0, 0.26) * 1.4, vLime);
        gl_FragColor = vec4(c * a * 0.55, 1.0);
      }`,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  dust.renderOrder = 4;
  group.add(dust);

  function setDust(count: number) {
    dustGeo.setDrawRange(0, Math.min(maxDust, count));
  }

  return { group, shared, shaftMat, hazeMat, groundMat, dustMat, setDust, shaft };
}

/* ---- Gallery light: fixtures on the ceilings and the beams they throw through the dusty air ---- */

export interface BeamSpec {
  from: THREE.Vector3; // the fixture, on a ceiling
  to: THREE.Vector3; // where the beam lands
  radius: number; // its width where it lands
  color: THREE.ColorRepresentation;
  floor: number; // which floor it lights (its reveal follows that floor)
}

export function buildBeams(specs: BeamSpec[], bronze: THREE.Material) {
  const group = new THREE.Group();
  const geo = new THREE.CylinderGeometry(1, 1, 1, 40, 1, true);
  geo.translate(0, -0.5, 0); // from the fixture (y = 0) downwards to y = -1
  const fixtureGeo = new THREE.CylinderGeometry(0.11, 0.15, 0.3, 20);
  const lens = new THREE.CircleGeometry(0.1, 20).rotateX(Math.PI / 2);
  const beams = specs.map((s) => {
    const mat = new THREE.ShaderMaterial({
      ...ADD,
      side: THREE.DoubleSide,
      uniforms: { uColor: { value: new THREE.Color(s.color) }, uAmount: { value: 0 }, uTime: { value: 0 }, uCam: { value: new THREE.Vector3() } },
      vertexShader: /* glsl */ `
        uniform float uTop, uBottom;
        varying vec3 vW; varying vec3 vN; varying float vV;
        void main() {
          vV = -position.y;   // 0 at the fixture, 1 where it lands
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        #define MZ_OCTAVES 2
        uniform vec3 uColor, uCam; uniform float uAmount, uTime;
        varying vec3 vW; varying vec3 vN; varying float vV;
        ${NOISE}
        void main() {
          vec3 v = normalize(uCam - vW);
          float through = pow(abs(dot(normalize(vN), v)), 1.3);
          float along = smoothstep(0.0, 0.08, vV) * (1.0 - smoothstep(0.75, 1.0, vV)) * (1.0 - 0.55 * vV);
          float motes = 0.7 + 0.3 * mzNoise(vW * 1.4 + vec3(0.0, -uTime * 0.15, 0.0));
          float near = smoothstep(1.0, 5.0, distance(uCam, vW));
          float a = through * along * motes * near * uAmount * 0.055;
          gl_FragColor = vec4(uColor * a, 1.0);
        }`,
    });
    const cone = new THREE.Mesh(geo, mat);
    const dir = new THREE.Vector3().subVectors(s.to, s.from);
    const length = dir.length();
    cone.position.copy(s.from);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.clone().normalize());
    // a cone: narrow at the fixture, `radius` where it lands (scaled per vertex row through the geometry's two rings)
    cone.scale.set(1, length, 1);
    const pos = (cone.geometry = geo.clone()).attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const r = y > -0.5 ? 0.1 : s.radius;
      const x = pos.getX(i), z = pos.getZ(i), l = Math.hypot(x, z) || 1;
      pos.setXYZ(i, (x / l) * r, y, (z / l) * r);
    }
    pos.needsUpdate = true;
    cone.geometry.computeVertexNormals();
    cone.renderOrder = 4;
    const fixture = new THREE.Mesh(fixtureGeo, bronze);
    fixture.position.copy(s.from);
    fixture.quaternion.copy(cone.quaternion);
    const glow = new THREE.Mesh(lens, new THREE.MeshBasicMaterial({ color: new THREE.Color(s.color).multiplyScalar(0.2) }));
    glow.position.set(0, -0.16, 0);
    fixture.add(glow);
    group.add(cone, fixture);
    return { cone, mat, glow, spec: s };
  });

  /** Every frame: the camera, the clock, and how far each floor's lights have come up (0…1, per beam in turn). */
  function update(cam: THREE.Vector3, time: number, floorReveal: (floor: number, k: number, n: number) => number) {
    const perFloor = new Map<number, number>();
    for (const b of beams) {
      const k = perFloor.get(b.spec.floor) ?? 0;
      perFloor.set(b.spec.floor, k + 1);
      const n = specs.filter((s) => s.floor === b.spec.floor).length;
      const a = floorReveal(b.spec.floor, k, n);
      b.mat.uniforms.uAmount.value = a;
      b.mat.uniforms.uTime.value = time;
      b.mat.uniforms.uCam.value.copy(cam);
      (b.glow.material as THREE.MeshBasicMaterial).color.set(b.spec.color).multiplyScalar(0.2 + 2.2 * a);
      b.cone.visible = a > 0.002;
    }
  }
  return { group, update, beams };
}
