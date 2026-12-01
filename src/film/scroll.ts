import Lenis from "lenis";

// One clock for the whole page. Lenis gives the scroll its weight (on mouse and trackpad; touch screens keep their
// own native scrolling), and every scroll-driven piece (the hero film, the parting wordmark, the words of the
// statement, the stacked service panels) reads the same scroll position in the same frame, so nothing drifts.

type Tick = (y: number, vh: number) => void;
const ticks = new Set<Tick>();
let lenis: Lenis | null = null;
let started = false;
let forced = true;

export const REDUCED = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export function startScroll() {
  if (started) return;
  started = true;
  if (!REDUCED) lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, smoothWheel: true });
  let lastY = -1, lastH = -1;
  const frame = (t: number) => {
    lenis?.raf(t);
    const y = window.scrollY, vh = window.innerHeight;
    if (y !== lastY || vh !== lastH || forced) {
      forced = false;
      lastY = y;
      lastH = vh;
      ticks.forEach((f) => f(y, vh));
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  addEventListener("resize", () => (forced = true));
}

/** Call `f` whenever the scroll position or the window's height changes (and once at once). */
export function onScroll(f: Tick) {
  ticks.add(f);
  forced = true;
  return () => void ticks.delete(f);
}

/** Smoothly to an element (or the top). */
export function scrollToEl(target: HTMLElement | "top", offset = 0) {
  if (lenis) lenis.scrollTo(target === "top" ? 0 : target, { offset, duration: 1.6 });
  else if (target === "top") window.scrollTo({ top: 0 });
  else window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY + offset });
}

export function lockScroll(on: boolean) {
  if (on) lenis?.stop();
  else lenis?.start();
}

/** How far through a tall element the page has scrolled: 0 as its top reaches the top of the window, 1 as its bottom
    reaches the bottom (for a sticky stage inside it). */
export function through(el: HTMLElement, y: number, vh: number) {
  const top = el.getBoundingClientRect().top + y;
  const span = Math.max(1, el.offsetHeight - vh);
  return Math.min(1, Math.max(0, (y - top) / span));
}

/** How far an element has travelled through the window: 0 as its top enters at the bottom, 1 as its bottom leaves at the top. */
export function across(el: HTMLElement, vh: number) {
  const r = el.getBoundingClientRect();
  return Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
}

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ramp = (a: number, b: number, v: number) => clamp((v - a) / (b - a));
export const ease = (t: number) => 1 - Math.pow(1 - t, 3);
