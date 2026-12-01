import { useEffect, useRef } from "react";
import { MARQUEE, PROFILE } from "../content/site";
import { FramePlayer } from "../film/frames";
import { REDUCED, ease, onScroll, ramp, through } from "../film/scroll";

// The opening: a film the scroll plays. Over a city at blue hour the camera tilts up from the streets to the
// skyline, while the page says who this is in three beats, and the wordmark, set across the whole width, parts to
// let the skyline through. At the end the film draws in to a framed picture and the page turns to paper.

const BASE = import.meta.env.BASE_URL;
const COUNT = 147;
const pad = (i: number) => String(i + 1).padStart(3, "0");

export function Hero({
  onProgress,
  onGo,
}: {
  onProgress: (share: number) => void;
  onGo: (id: string) => void;
}) {
  const stage = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const left = useRef<HTMLSpanElement>(null);
  const right = useRef<HTMLSpanElement>(null);
  const beats = useRef<(HTMLDivElement | null)[]>([]);
  const frame = useRef<HTMLDivElement>(null);
  const cue = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = stage.current!,
      cv = canvas.current!;
    const upright = matchMedia("(max-aspect-ratio: 1/1)").matches;
    const dir = upright ? "p" : "d";
    const player = new FramePlayer(cv, {
      count: COUNT,
      src: (i) => `${BASE}film/hero/${dir}/${pad(i)}.webp`,
    });
    player.onProgress = onProgress;
    const ro = new ResizeObserver(() => player.resize());
    ro.observe(cv);
    player.resize();
    // with reduced motion the film rests on its last frame (the skyline) and nothing moves with the scroll
    if (REDUCED) {
      player.seek(1);
      beats.current.forEach((b) => b?.style.setProperty("opacity", "1"));
      return () => {
        ro.disconnect();
        player.dispose();
      };
    }
    const off = onScroll((y, vh) => {
      const p = through(el, y, vh);
      player.seek(ramp(0, 0.86, p));
      // the wordmark parts as the skyline comes up
      const part = ease(ramp(0.42, 0.9, p));
      if (left.current)
        left.current.style.transform = `translate3d(${(-part * 19).toFixed(2)}vw, 0, 0)`;
      if (right.current)
        right.current.style.transform = `translate3d(${(part * 19).toFixed(2)}vw, 0, 0)`;
      // three beats of copy, each in and out over its stretch of the film
      const spans: [number, number][] = [
        [-0.2, 0.26],
        [0.26, 0.56],
        [0.56, 1.2],
      ];
      spans.forEach(([a, b], i) => {
        const node = beats.current[i];
        if (!node) return;
        const k = Math.min(ramp(a, a + 0.08, p), 1 - ramp(b - 0.06, b, p));
        node.style.opacity = k.toFixed(3);
        node.style.transform = `translate3d(0, ${((1 - k) * 28).toFixed(1)}px, 0)`;
        node.style.visibility = k < 0.01 ? "hidden" : "visible";
      });
      // the closing: the film draws in to a framed picture
      const close = ease(ramp(0.88, 1, p));
      if (frame.current)
        frame.current.style.clipPath = `inset(${(close * 7).toFixed(2)}% ${(close * 5).toFixed(2)}% round ${(close * 28).toFixed(1)}px)`;
      if (cue.current)
        cue.current.style.opacity = String(1 - ramp(0.02, 0.1, p));
    });
    return () => {
      off();
      ro.disconnect();
      player.dispose();
    };
  }, [onProgress]);

  return (
    <section className="hero" id="top" ref={stage} aria-labelledby="hero-title">
      <div className="hero__stage">
        <div className="hero__clip" ref={frame}>
          <div className="hero__film">
            <canvas ref={canvas} className="hero__canvas" aria-hidden="true" />
            <div className="hero__shade" aria-hidden="true" />
          </div>

          <h1
            className="hero__word"
            id="hero-title"
            aria-label={`${PROFILE.wordmark} — ${PROFILE.tagline}`}
          >
            <span className="hero__half" ref={left} aria-hidden="true">
              MEZZ
            </span>
            <span className="hero__half" ref={right} aria-hidden="true">
              ANIN
            </span>
          </h1>

          <div
            className="hero__beat hero__beat--one"
            ref={(n) => void (beats.current[0] = n)}
          >
            <p className="chip label">
              <span className="chip__dot" aria-hidden="true" />
              {PROFILE.status}
            </p>
            <p className="hero__roles">
              {MARQUEE.slice(0, 4).map((r) => (
                <span key={r}>{r}</span>
              ))}
            </p>
          </div>

          <div
            className="hero__beat hero__beat--two"
            ref={(n) => void (beats.current[1] = n)}
          >
            <p className="hero__line">{PROFILE.heroLine}</p>
          </div>

          <div
            className="hero__beat hero__beat--three"
            ref={(n) => void (beats.current[2] = n)}
          >
            <p className="hero__title display">
              Make room for better <em className="serif">momentum.</em>
            </p>
            <div className="hero__ctas">
              <a
                className="pill pill--lime"
                href="#work"
                onClick={(e) => (e.preventDefault(), onGo("work"))}
              >
                Explore my work <span aria-hidden="true">↗</span>
              </a>
              <a
                className="pill pill--glass"
                href="#contact"
                onClick={(e) => (e.preventDefault(), onGo("contact"))}
              >
                Let’s connect <span aria-hidden="true">↗</span>
              </a>
            </div>
          </div>

          <div className="hero__cue label" ref={cue} aria-hidden="true">
            <span>Scroll</span>
            <i />
          </div>
        </div>
      </div>
    </section>
  );
}
