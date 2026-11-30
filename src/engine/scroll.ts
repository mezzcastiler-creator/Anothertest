import gsap from "gsap";
import { clamp, damp, smooth } from "./util";

// The page scrolls normally; this turns its position into a time on the camera
// path. Each block of copy that carries data-shot="name" is an anchor: when its
// middle is in the middle of the window, the camera is exactly on that shot.
// Between two anchors the camera eases (it lingers at each shot, and moves on
// in between), and the picture follows the scroll with a little weight.

/** Must match the portrait media query in styles/sections.css. */
export const PORTRAIT = "(max-width: 760px), (max-aspect-ratio: 1/1)";

export class ScrollMap {
  private anchors: { y: number; t: number }[] = [{ y: 0, t: 0 }];
  private names: string[];
  target = 0;
  current = 0;
  private glide = { t: 0, on: false };
  private tween: gsap.core.Tween | null = null;
  reduced: boolean;

  constructor(names: string[], reduced: boolean) {
    this.names = names;
    this.reduced = reduced;
  }

  /** Measure every anchor's scroll position (after layout changes, fonts, resizes). */
  measure() {
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const list: { y: number; t: number }[] = [];
    // upright and small screens show each shot in a clear "window" above its copy (data-shot-p), wide ones beside it
    const portrait = matchMedia(PORTRAIT).matches;
    document.querySelectorAll<HTMLElement>(portrait ? "[data-shot-p]" : "[data-shot]").forEach((el) => {
      const t = this.names.indexOf((portrait ? el.dataset.shotP : el.dataset.shot)!);
      if (t < 0) return;
      const r = el.getBoundingClientRect();
      const y = clamp(r.top + scrollY + r.height / 2 - innerHeight / 2, 0, max);
      list.push({ y, t });
    });
    list.sort((a, b) => a.t - b.t);
    // the first shot holds at the very top of the page; later anchors must come later on the page
    if (list.length) list[0].y = 0;
    for (let i = 1; i < list.length; i++) list[i].y = Math.max(list[i].y, list[i - 1].y + 1);
    this.anchors = list.length ? list : [{ y: 0, t: 0 }];
  }

  /** Path time at a scroll position, before easing. */
  timeAt(y: number) {
    const A = this.anchors;
    if (y <= A[0].y) return A[0].t;
    for (let i = 0; i < A.length - 1; i++) {
      if (y < A[i + 1].y) {
        const f = (y - A[i].y) / (A[i + 1].y - A[i].y);
        // linger on each shot: half the way between two anchors is eased, half is steady travel
        const e = f * 0.45 + smooth(f) * 0.55;
        return A[i].t + (A[i + 1].t - A[i].t) * e;
      }
    }
    return A[A.length - 1].t;
  }

  scrollFor(name: string) {
    const t = this.names.indexOf(name);
    const a = this.anchors.find((x) => x.t === t);
    return a ? a.y : 0;
  }

  read() {
    this.target = this.timeAt(scrollY);
  }

  update(dt: number) {
    this.read();
    if (this.glide.on) this.current = this.glide.t;
    else if (this.reduced) this.current = this.target;
    else this.current += (this.target - this.current) * damp(4.2, dt);
    if (Math.abs(this.target - this.current) < 1e-4) this.current = this.target;
    return this.current;
  }

  get settled() {
    return !this.glide.on && Math.abs(this.target - this.current) < 2e-4;
  }

  /** Jump the page to an anchor and fly the camera there through everything in between. */
  goTo(name: string) {
    const y = this.scrollFor(name);
    const to = this.timeAt(y);
    this.release();
    if (this.reduced) {
      scrollTo({ top: y, behavior: "instant" });
      this.current = this.target = to;
      return;
    }
    this.glide.t = this.current;
    this.glide.on = true;
    const dist = Math.abs(to - this.current);
    this.tween = gsap.to(this.glide, {
      t: to,
      duration: Math.min(3.2, 0.9 + dist * 0.38),
      ease: "power2.inOut",
      onComplete: () => {
        this.glide.on = false;
        this.current = to;
      },
    });
    scrollTo({ top: y, behavior: "instant" });
  }

  /** Any wheel, touch or key hands control back to the scroll. */
  release() {
    if (!this.glide.on) return;
    this.tween?.kill();
    this.glide.on = false;
  }

  dispose() {
    this.tween?.kill();
  }
}
