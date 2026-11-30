export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const sstep = (a: number, b: number, v: number) => smooth(clamp((v - a) / (b - a)));
/** Frame-rate independent exponential approach: the share of the remaining distance covered in `dt` seconds. */
export const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

/** A small deterministic random generator, so the building is the same on every visit. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A damped spring (unit mass). Slightly under-damped settings overshoot once and settle. */
export class Spring {
  x = 0;
  v = 0;
  stiffness: number;
  damping: number;
  constructor(stiffness = 170, damping = 18) {
    this.stiffness = stiffness;
    this.damping = damping;
  }
  step(target: number, dt: number) {
    const h = Math.min(dt, 1 / 30);
    this.v += ((target - this.x) * this.stiffness - this.v * this.damping) * h;
    this.x += this.v * h;
    return this.x;
  }
}
