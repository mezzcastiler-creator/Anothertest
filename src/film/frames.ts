// A film made of still frames, played by the scroll: the frame for the current position is drawn on a canvas,
// filling it (cropped to fit, never stretched). Frames load coarse to fine (every 16th first, then every 8th…), so
// the film can be scrubbed from the first second, sharpening as the rest arrives; until a frame is in, the nearest
// one that is stands in for it.

export interface FrameSet {
  count: number;
  /** The address of frame i (0-based). */
  src: (i: number) => string;
}

export class FramePlayer {
  private imgs: (HTMLImageElement | null)[];
  private ready: boolean[];
  private ctx: CanvasRenderingContext2D;
  private canvas: HTMLCanvasElement;
  private set: FrameSet;
  private shown = -1;
  private want = 0;
  private w = 0;
  private h = 0;
  private dead = false;
  loaded = 0;
  /** Called as frames arrive, with the share of the first pass (every 8th frame) that has. */
  onProgress: ((share: number) => void) | null = null;

  constructor(canvas: HTMLCanvasElement, set: FrameSet) {
    this.canvas = canvas;
    this.set = set;
    this.ctx = canvas.getContext("2d", { alpha: false })!;
    this.imgs = Array.from({ length: set.count }, () => null);
    this.ready = Array.from({ length: set.count }, () => false);
    this.load();
  }

  private order() {
    const n = this.set.count, seen = new Set<number>(), out: number[] = [];
    for (const step of [16, 8, 4, 2, 1])
      for (let i = 0; i < n; i += step)
        if (!seen.has(i)) {
          seen.add(i);
          out.push(i);
        }
    if (!seen.has(n - 1)) out.splice(1, 0, n - 1);
    return out;
  }

  private load() {
    const order = this.order();
    const first = order.filter((i) => i % 8 === 0).length;
    let next = 0, active = 0;
    const pump = () => {
      while (!this.dead && active < 6 && next < order.length) {
        const i = order[next++];
        active++;
        const img = new Image();
        img.decoding = "async";
        img.src = this.set.src(i);
        const done = () => {
          active--;
          this.loaded++;
          this.onProgress?.(Math.min(1, this.loaded / first));
          pump();
        };
        img
          .decode()
          .then(() => {
            if (this.dead) return;
            this.imgs[i] = img;
            this.ready[i] = true;
            if (this.shown < 0 || Math.abs(i - this.want) < Math.abs(this.shown - this.want)) this.draw(this.want, true);
          })
          .catch(() => undefined)
          .finally(done);
      }
    };
    pump();
  }

  /** The nearest frame to `i` that has arrived, or -1. */
  private nearest(i: number) {
    for (let d = 0; d < this.set.count; d++) {
      if (this.ready[i - d]) return i - d;
      if (this.ready[i + d]) return i + d;
    }
    return -1;
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(this.canvas.clientWidth * dpr), h = Math.round(this.canvas.clientHeight * dpr);
    if (w === this.w && h === this.h) return;
    this.w = this.canvas.width = w;
    this.h = this.canvas.height = h;
    this.draw(this.want, true);
  }

  /** Show the film at `t` (0…1). */
  seek(t: number) {
    this.want = Math.round(Math.min(1, Math.max(0, t)) * (this.set.count - 1));
    this.draw(this.want, false);
  }

  private draw(i: number, force: boolean) {
    const k = this.nearest(i);
    if (k < 0 || (k === this.shown && !force) || !this.w) return;
    const img = this.imgs[k]!;
    const s = Math.max(this.w / img.naturalWidth, this.h / img.naturalHeight);
    const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
    this.ctx.drawImage(img, (this.w - dw) / 2, (this.h - dh) / 2, dw, dh);
    this.shown = k;
  }

  dispose() {
    this.dead = true;
    this.imgs = [];
  }
}
