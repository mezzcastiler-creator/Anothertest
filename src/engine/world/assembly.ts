import * as THREE from "three";
import { advance, glyphShapes } from "../glyphs";
import { rng } from "../util";

// The opening's assembly: motes of gold light that swirl round the lobby like a
// vortex, then fly in and settle on the faces of the wordmark's letters (points
// sampled evenly over the real letterforms), just as the solid letters
// materialise underneath them; then they fade, leaving the stone.

export function buildAssembly(word: string, cap: number, track: number, depth: number, count: number) {
  // the letters' front faces, in the wordmark's own layout (see buildWordmark)
  const widths = [...word].map((c) => advance(c, cap));
  const total = widths.reduce((a, b) => a + b, 0) + track * (word.length - 1);
  const tris: { a: THREE.Vector2; b: THREE.Vector2; c: THREE.Vector2; area: number }[] = [];
  let x = -total / 2;
  [...word].forEach((ch, i) => {
    const geo = new THREE.ShapeGeometry(glyphShapes(ch, cap), 4);
    const p = geo.attributes.position, idx = geo.index!;
    for (let k = 0; k < idx.count; k += 3) {
      const v = (j: number) => new THREE.Vector2(p.getX(idx.getX(k + j)) + x, p.getY(idx.getX(k + j)));
      const a = v(0), b = v(1), c = v(2);
      const area = Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2;
      if (area > 1e-6) tris.push({ a, b, c, area });
    }
    geo.dispose();
    x += widths[i] + track;
  });
  const sum = tris.reduce((s, t) => s + t.area, 0);
  const cdf: number[] = [];
  tris.reduce((s, t) => (cdf.push((s + t.area) / sum), s + t.area), 0);

  const rand = rng(23);
  const target = new Float32Array(count * 3);
  const start = new Float32Array(count * 3);
  const seed = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    // a point on the letters, chosen evenly by area
    const u = rand();
    let lo = 0, hi = cdf.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cdf[mid] < u) lo = mid + 1;
      else hi = mid;
    }
    const t = tris[lo];
    let r1 = rand(), r2 = rand();
    if (r1 + r2 > 1) {
      r1 = 1 - r1;
      r2 = 1 - r2;
    }
    const px = t.a.x + (t.b.x - t.a.x) * r1 + (t.c.x - t.a.x) * r2;
    const py = t.a.y + (t.b.y - t.a.y) * r1 + (t.c.y - t.a.y) * r2;
    target.set([px, py, depth / 2 + 0.02], i * 3);
    // where it starts: on a wide vortex round the lobby, from the floor up into the void
    start.set([rand() * Math.PI * 2, 2.5 + rand() * 9, -0.5 + rand() * 18], i * 3); // angle, radius, height
    seed.set([rand(), rand(), rand(), rand()], i * 4);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(target, 3));
  geo.setAttribute("start", new THREE.BufferAttribute(start, 3));
  geo.setAttribute("seed", new THREE.BufferAttribute(seed, 4));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uMorph: { value: 0 }, uFade: { value: 0 }, uTime: { value: 0 }, uScale: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute vec3 start; attribute vec4 seed;
      uniform float uMorph, uTime, uScale, uFade;
      varying float vA; varying float vLime;
      void main() {
        // the vortex: each mote circles the lobby, faster near the middle, rising slowly
        float ang = start.x + uTime * (0.35 + 0.9 / (1.0 + start.y * 0.25)) * (seed.x > 0.5 ? 1.0 : 0.85);
        float rad = start.y * (1.0 - 0.25 * sin(uTime * 0.4 + seed.y * 6.28));
        vec3 swirl = vec3(cos(ang) * rad, start.z + sin(uTime * 0.6 + seed.z * 6.28) * 0.6, sin(ang) * rad * 0.7);
        // its flight in: staggered, each on its own curve, landing exactly on its point of the letters
        float k = clamp((uMorph - seed.w * 0.45) / 0.55, 0.0, 1.0);
        float e = k * k * (3.0 - 2.0 * k);
        e = e * e * (3.0 - 2.0 * e);
        vec3 mid = mix(swirl, position, 0.5) + vec3(0.0, 2.5 + seed.x * 2.0, 1.5) * (1.0 - abs(e * 2.0 - 1.0));
        vec3 p = mix(mix(swirl, mid, e), mix(mid, position, e), e);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float near = smoothstep(0.4, 2.5, -mv.z);
        gl_PointSize = clamp(uScale * (1.0 + seed.y * 2.4) * (1.0 + (1.0 - e) * 1.5) * 10.0 / max(-mv.z, 0.5), 1.0, uScale * 9.0);
        vA = near * (0.35 + 0.65 * seed.z) * (1.0 - uFade) * (0.55 + 0.45 * e);
        vLime = step(0.94, seed.x);
      }`,
    fragmentShader: /* glsl */ `
      varying float vA; varying float vLime;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.0, r);
        a *= a;
        vec3 c = mix(vec3(1.0, 0.8, 0.48) * 2.2, vec3(0.78, 1.0, 0.26) * 2.0, vLime);
        gl_FragColor = vec4(c * a * vA, 1.0);
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 6;
  points.visible = false;
  return { points, uniforms: mat.uniforms, setCount: (n: number) => geo.setDrawRange(0, Math.min(count, n)) };
}
