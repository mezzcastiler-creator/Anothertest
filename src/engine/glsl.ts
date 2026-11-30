// Shared shader code. Value noise is cheap and has no directional artefacts at
// the scales used here (stone grain, haze, dust drift).

export const NOISE = /* glsl */ `
  float mzHash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float mzNoise(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(mzHash(i), mzHash(i + vec3(1, 0, 0)), f.x), mix(mzHash(i + vec3(0, 1, 0)), mzHash(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(mzHash(i + vec3(0, 0, 1)), mzHash(i + vec3(1, 0, 1)), f.x), mix(mzHash(i + vec3(0, 1, 1)), mzHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float mzFbm(vec3 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < MZ_OCTAVES; i++) { s += a * mzNoise(p); p = p * 2.07 + 13.1; a *= 0.5; }
    return s;
  }
  float mzHash2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
`;

/** Full-screen pass vertex shader (a 2×2 plane drawn straight to clip space). */
export const SCREEN_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
