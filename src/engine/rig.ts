import * as THREE from "three";
import { clamp, lerp, smooth } from "./util";
import { HOLE, LEVEL_Y } from "./world/building";

// The camera flies one continuous path up the void, through every floor. The
// path is a smooth curve through key shots; most of them are tied to a block of
// copy on the page (`anchor`: the camera arrives on that shot when the block is
// in the middle of the window), a few only steer the path through the openings
// in the floors (`via`). Everything else in a shot (lens, framing) is blended
// between neighbouring shots.
//
//   pos / target  where the camera is, what it looks at (world units)
//   fov           vertical angle of view, degrees
//   sx, sy        lens shift as a share of the window: +sx puts the subject right of centre (copy sits left),
//                 +sy raises it. On an upright screen sx is ignored and `lift` raises the subject above the copy.
//   fit           how far the shot backs off on narrow screens to keep its subject whole (0…1)
//   level         the floor (0 = G … 6 = R)

export interface Shot {
  name?: string;
  pos: [number, number, number];
  target: [number, number, number];
  fov: number;
  sx: number;
  sy: number;
  lift: number;
  fit: number;
  roll?: number;
  /** a point (world) to centre in the gap the page's copy leaves for it (see Rig.gap): the lobby's wordmark,
      and how tall the thing standing there is (world units), so the camera can step back if it would not fit */
  frame?: [number, number, number];
  frameH?: number;
  level: number;
}

const Y = LEVEL_Y;
const E = HOLE;

/** In order along the path. Shots with a name are anchors (DOM blocks carry data-shot="name"). */
export const SHOTS: Shot[] = [
  { name: "lobby", pos: [0, 1.6, 21.5], target: [0, 2.95, 0], fov: 40, sx: 0, sy: 0.0, lift: 0.06, fit: 1, frame: [0, 1.2, 0], frameH: 2.6, level: 0 },
  // (between floors the camera cranes up through the opening on a gentle arc, the lens a little wider and tilted,
  //  looking up at the coffers of the floor above before it turns to that floor's set piece)
  { pos: [0.6, 5.2, 4.4], target: [6, 8.8, 0], fov: 46, sx: 0, sy: 0, lift: 0, fit: 0.4, roll: 0.03, level: 0 },
  { name: "about", pos: [-2.6, Y[1] + 2.15, 1.7], target: [E + 4.6, Y[1] + 2.45, 0], fov: 37, sx: 0.2, sy: 0.02, lift: 0.04, fit: 0.75, level: 1 },
  { pos: [2.2, Y[1] + 5.6, 2.8], target: [4, Y[2] - 0.4, -4], fov: 48, sx: 0, sy: 0, lift: 0, fit: 0.3, roll: -0.04, level: 1 },
  { pos: [0.8, Y[2] + 0.9, 4.6], target: [-1, Y[2] + 2.2, -10], fov: 46, sx: 0.05, sy: 0, lift: 0, fit: 0.4, roll: 0.02, level: 2 },
  { name: "work", pos: [-1.6, Y[2] + 3.3, 7.4], target: [-1.2, Y[2] + 4.3, -E - 3], fov: 50, sx: 0.21, sy: 0.02, lift: 0.04, fit: 0.9, level: 2 },
  // the five plates: positions are filled in from the archive's own layout (see framePlates)
  { name: "work-0", pos: [0, 0, 0], target: [0, 0, 0], fov: 36, sx: 0.17, sy: 0, lift: 0.04, fit: 0.65, level: 2 },
  { name: "work-1", pos: [0, 0, 0], target: [0, 0, 0], fov: 36, sx: 0.17, sy: 0, lift: 0.04, fit: 0.65, level: 2 },
  { name: "work-2", pos: [0, 0, 0], target: [0, 0, 0], fov: 36, sx: 0.17, sy: 0, lift: 0.04, fit: 0.65, level: 2 },
  { name: "work-3", pos: [0, 0, 0], target: [0, 0, 0], fov: 36, sx: 0.17, sy: 0, lift: 0.04, fit: 0.65, level: 2 },
  { name: "work-4", pos: [0, 0, 0], target: [0, 0, 0], fov: 38, sx: 0.15, sy: 0, lift: 0.04, fit: 0.75, level: 2 },
  { name: "collabs", pos: [2.2, Y[2] + 4.4, 5.4], target: [-0.6, Y[2] + 2.0, -E - 3], fov: 46, sx: 0, sy: 0.24, lift: 0.04, fit: 0.9, level: 2 },
  { pos: [2.5, Y[2] + 6.6, -1.5], target: [-3, Y[3] - 0.8, 2], fov: 48, sx: 0, sy: 0, lift: 0, fit: 0.3, roll: 0.04, level: 2 },
  { pos: [3, Y[3] + 1.3, -0.8], target: [-10, Y[3] + 2.6, 0], fov: 44, sx: 0.06, sy: 0, lift: 0, fit: 0.4, roll: -0.015, level: 3 },
  { name: "capabilities", pos: [4.2, Y[3] + 3.3, 0.6], target: [-E - 4.8, Y[3] + 2.9, 0.45], fov: 40, sx: 0.23, sy: 0.02, lift: 0.04, fit: 0.5, level: 3 },
  { pos: [-2.4, Y[3] + 6.3, -2], target: [2, Y[4] - 0.8, 4], fov: 48, sx: 0, sy: 0, lift: 0, fit: 0.3, roll: -0.04, level: 3 },
  { pos: [-0.8, Y[4] + 1.5, -3.6], target: [0, Y[4] + 2.6, 10], fov: 47, sx: 0, sy: 0.05, lift: 0, fit: 0.4, roll: 0.015, level: 4 },
  { name: "workflow", pos: [0, Y[4] + 3.2, -3.4], target: [0, Y[4] + 2.25, E + 4.6], fov: 47, sx: 0, sy: 0.17, lift: 0.04, fit: 1, level: 4 },
  { pos: [2.2, Y[4] + 6.5, 1.8], target: [6, Y[5] - 0.8, -2], fov: 48, sx: 0, sy: 0, lift: 0, fit: 0.3, roll: 0.04, level: 4 },
  { pos: [-1.6, Y[5] + 1.7, -2.2], target: [11, Y[5] + 2, 0], fov: 44, sx: 0.06, sy: 0, lift: 0, fit: 0.4, roll: -0.015, level: 5 },
  { name: "records", pos: [-3.4, Y[5] + 2.9, -0.4], target: [E + 5, Y[5] + 1.5, 0.6], fov: 42, sx: 0.17, sy: 0.04, lift: 0.04, fit: 0.85, level: 5 },
  { pos: [-1.8, Y[5] + 7.6, -0.5], target: [0, Y[6] + 4, -6], fov: 48, sx: 0, sy: 0, lift: 0, fit: 0.3, roll: -0.035, level: 5 },
  { pos: [0, Y[6] + 1.9, 3.6], target: [0, Y[6] + 5.2, -4], fov: 50, sx: 0, sy: 0, lift: 0, fit: 0.4, roll: 0.02, level: 6 },
  { name: "contact", pos: [0, Y[6] + 2.8, 15.5], target: [0, Y[6] + 5.6, 0], fov: 46, sx: 0, sy: 0.2, lift: 0.04, fit: 0.45, level: 6 },
];

/** The opening flight: from the open sky above the roof, the camera dives down the void on a spiral, past every
    floor, and comes in low over the lobby floor to the wordmark; the path then hands over to the lobby shot. */
const DIVE_POS = [
  [0, 112, 19], [3.2, 82, 2.2], [-2.8, 61, 2.4], [2.4, 42, -2.4], [-1.9, 23, 2.2], [0.6, 11, 3.2], [0.4, 3.4, 7.6], [0.9, 1.15, 10.8],
].map(([x, y, z]) => new THREE.Vector3(x, y, z));
const DIVE_TARGET = [
  [0, 74, -2], [-1.2, 60, -2.2], [1.2, 41, 1.4], [-1.1, 22, 1.2], [0.8, 6, -0.8], [0, 2.4, -0.4], [0, 1.6, 0], [0.1, 1.5, 0],
].map(([x, y, z]) => new THREE.Vector3(x, y, z));
const DIVE = new THREE.CatmullRomCurve3(DIVE_POS, false, "centripetal");
const DIVE_AT = new THREE.CatmullRomCurve3(DIVE_TARGET, false, "centripetal");

/** Each anchor's place along the path: anchors are 0, 1, 2…; vias sit evenly between their neighbours. */
export function pathTimes(shots: Shot[]) {
  const times: number[] = [];
  let a = -1;
  const anchors = shots.map((s, i) => (s.name ? i : -1)).filter((i) => i >= 0);
  shots.forEach((s, i) => {
    if (s.name) {
      a++;
      times.push(a);
      return;
    }
    const prev = [...anchors].reverse().find((k) => k < i)!;
    const next = anchors.find((k) => k > i)!;
    const viaBefore = shots.slice(prev + 1, i + 1).length;
    const span = next - prev;
    times.push(a + viaBefore / span);
  });
  return times;
}

export class Rig {
  readonly shots: Shot[];
  readonly times: number[];
  readonly names: string[];
  private posCurve!: THREE.CatmullRomCurve3;
  private tgtCurve!: THREE.CatmullRomCurve3;
  private p = new THREE.Vector3();
  private q = new THREE.Vector3();
  private iP = new THREE.Vector3();
  private iT = new THREE.Vector3();
  readonly target = new THREE.Vector3();
  readonly pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  intro = 0; // 1: the opening flight, 0: the path (the hand-over between them)
  dive = 1; // how far along the opening flight the camera is (0 high above the roof … 1 at the wordmark)
  /** the free space between the lobby's headline and its copy: its middle and its height, as shares of the screen's height */
  gap: { c: number; h: number } | null = null;
  calm = false;
  level = 0;
  private clock = 0;

  constructor(shots: Shot[]) {
    this.shots = shots;
    this.times = pathTimes(shots);
    this.names = shots.filter((s) => s.name).map((s) => s.name!);
    this.rebuild();
  }

  rebuild() {
    this.posCurve = new THREE.CatmullRomCurve3(this.shots.map((s) => new THREE.Vector3(...s.pos)), false, "centripetal");
    this.tgtCurve = new THREE.CatmullRomCurve3(this.shots.map((s) => new THREE.Vector3(...s.target)), false, "centripetal");
  }

  get maxT() {
    return this.names.length - 1;
  }

  /** Where along the list of shots the path time `t` falls: segment index and the share of it. */
  private locate(t: number) {
    const T = this.times;
    if (t <= T[0]) return { i: 0, f: 0 };
    for (let i = 0; i < T.length - 1; i++) if (t < T[i + 1]) return { i, f: (t - T[i]) / (T[i + 1] - T[i]) };
    return { i: T.length - 2, f: 1 };
  }

  /** Place the camera at path time `t` (0 … number of anchors − 1). */
  apply(camera: THREE.PerspectiveCamera, t: number, w: number, h: number, dt: number) {
    this.clock += dt;
    const k = 1 - Math.exp(-dt * 3);
    this.pointer.sx += (this.pointer.x - this.pointer.sx) * k;
    this.pointer.sy += (this.pointer.y - this.pointer.sy) * k;

    const { i, f } = this.locate(t);
    const n = this.shots.length - 1;
    const u = clamp((i + f) / n);
    this.posCurve.getPoint(u, this.p);
    this.tgtCurve.getPoint(u, this.q);
    const a = this.shots[i], b = this.shots[Math.min(n, i + 1)];
    const e = smooth(f);
    let fov = lerp(a.fov, b.fov, e);
    let sx = lerp(a.sx, b.sx, e);
    let sy = lerp(a.sy, b.sy, e);
    let lift = lerp(a.lift, b.lift, e);
    let fit = lerp(a.fit, b.fit, e);
    let roll = lerp(a.roll ?? 0, b.roll ?? 0, e);
    const frameW = (a.frame ? 1 - e : 0) + (b.frame ? e : 0);
    const frameAt = (a.frame ?? b.frame) as [number, number, number] | undefined;
    this.level = f < 0.5 ? a.level : b.level;

    if (this.intro > 0) {
      const m = smooth(this.intro), d = clamp(this.dive);
      DIVE.getPoint(d, this.iP);
      DIVE_AT.getPoint(d, this.iT);
      this.p.lerp(this.iP, m);
      this.q.lerp(this.iT, m);
      fov = lerp(fov, lerp(66, 50, smooth(d)), m);   // wide high up, closing in as it lands
      sx = lerp(sx, 0, m);
      sy = lerp(sy, 0, m);
      lift = lerp(lift, 0, m);
      fit = lerp(fit, 0.5, m);
      roll = lerp(roll, Math.sin(d * Math.PI * 1.6) * 0.32 * (1 - d) - 0.04 * d, m);   // a turning dive that levels out
    }

    // narrow screens: a wider lens, and a little further back along the line of sight, so the subject stays whole
    // (only a little: further back the camera would walk into the architecture)
    const aspect = w / h;
    const narrow = Math.pow(Math.max(1, 1.5 / aspect), 0.85);
    this.p.sub(this.q).multiplyScalar(1 + (narrow - 1) * fit * 0.45).add(this.q);
    if (narrow > 1) fov = Math.min(70, fov * (1 + (narrow - 1) * 0.5));

    // a breath of handheld drift, and the pointer leaning the view a little
    if (!this.calm) {
      const wob = (s: number, o: number) => Math.sin(s * 0.53 + o) * 0.6 + Math.sin(s * 1.27 + o * 2.1) * 0.4;
      this.p.x += wob(this.clock, 0.3) * 0.03;
      this.p.y += wob(this.clock, 1.9) * 0.025;
      camera.position.copy(this.p);
      camera.lookAt(this.q);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
      this.p.addScaledVector(right, this.pointer.sx * 0.32).addScaledVector(up, -this.pointer.sy * 0.18);
    }
    camera.position.copy(this.p);
    this.target.copy(this.q);
    camera.up.set(0, 1, 0);
    camera.lookAt(this.q);
    if (roll) camera.rotateZ(roll);
    camera.fov = fov;
    camera.aspect = aspect;
    const shiftX = aspect < 1 ? 0 : sx;
    let shiftY = aspect < 1 ? lift : sy; // upright: the shot sits in a window centred on the screen
    // the wordmark goes in the middle of the room the copy leaves it, whatever the shape of the screen
    if (frameW > 0 && frameAt && this.gap !== null) {
      const weight = frameW * (1 - this.intro);
      const fh = (a.frame ? a.frameH : b.frameH) ?? 2;
      camera.clearViewOffset();
      camera.updateProjectionMatrix();
      // too tall for the room it has: step back along the line of sight (at most 1.6 times as far)
      const tall = this.screenHeightOf(camera, frameAt, fh);
      const room = this.gap.h * 0.72;
      if (tall > room) {
        const k = 1 + (Math.min(1.6, tall / room) - 1) * weight;
        this.p.sub(this.q).multiplyScalar(k).add(this.q);
        camera.position.copy(this.p);
        camera.lookAt(this.q);
        if (roll) camera.rotateZ(roll);
        camera.updateMatrixWorld();
      }
      this.iP.set(...frameAt).project(camera);
      const natural = 0.5 - this.iP.y / 2; // where it falls with no shift, from the top (0…1)
      shiftY = lerp(shiftY, natural - this.gap.c, weight);
    }
    camera.setViewOffset(w, h, -shiftX * w, shiftY * h, w, h);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  /** How much of the screen's height an upright thing `h` tall, centred on `at`, takes up (no lens shift). */
  private screenHeightOf(camera: THREE.PerspectiveCamera, at: [number, number, number], h: number) {
    camera.updateMatrixWorld();
    const top = this.iT.set(at[0], at[1] + h / 2, at[2]).project(camera).y;
    const bottom = this.iT.set(at[0], at[1] - h / 2, at[2]).project(camera).y;
    return Math.abs(top - bottom) / 2;
  }

  /** Frame each archive plate: the camera stands off its face, a little to the side and above. */
  framePlates(plates: { center: THREE.Vector3; normal: THREE.Vector3; width: number; height: number }[]) {
    plates.forEach((p, i) => {
      const s = this.shots.find((x) => x.name === `work-${i}`);
      if (!s) return;
      const span = Math.max(p.height * 1.5, p.width * 0.85);
      const dist = span / (2 * Math.tan(THREE.MathUtils.degToRad(s.fov) / 2)) + 0.6;
      const side = new THREE.Vector3(p.normal.z, 0, -p.normal.x); // the plate's own right
      const pos = p.center.clone().addScaledVector(p.normal, dist).addScaledVector(side, -0.55).add(new THREE.Vector3(0, 0.25, 0));
      s.pos = [pos.x, pos.y, pos.z];
      s.target = [p.center.x, p.center.y, p.center.z];
    });
    this.rebuild();
  }
}
