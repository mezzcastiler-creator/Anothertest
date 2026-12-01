import { useEffect, useRef, useState } from "react";
import { LEVELS, PROFILE } from "../content/site";

// The opening's first moment: brushed bronze elevator doors, closed. On them, the brand mark: the M disc inside
// its ring, the ring filling in lime as the building loads (the portfolio's own progress-ring logo), the floors
// lighting one by one from G up to R, the wordmark spelled out letter by letter. When all is ready the seam flashes,
// the doors part, and the camera dives from the roof (the engine's intro).

interface Props {
  progress: number; // 0…1 from the engine's loading
  ready: boolean; // the engine (or the fallback) is ready to be seen
  reduced: boolean;
  onOpen: () => void;
}

const R = 46;
const C = 2 * Math.PI * R;

export function Preloader({ progress, ready, reduced, onOpen }: Props) {
  const [shown, setShown] = useState(0);
  const [open, setOpen] = useState(false);
  const [gone, setGone] = useState(false);
  const target = useRef(0);
  const started = useRef(0);
  const opened = useRef(false);

  useEffect(() => {
    target.current = ready ? 1 : Math.min(0.96, progress);
  }, [ready, progress]);

  useEffect(() => {
    started.current = performance.now();
    let raf = 0;
    const step = () => {
      setShown((s) => Math.min(target.current, s + (target.current - s) * 0.1 + (target.current > s ? 0.0025 : 0)));
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (opened.current || !ready || shown < 0.995) return;
    const wait = Math.max(0, 1400 - (performance.now() - started.current));
    const id = setTimeout(() => {
      opened.current = true;
      setOpen(true);
      document.body.classList.remove("is-loading");
      onOpen();
      setTimeout(() => setGone(true), reduced ? 500 : 2000);
    }, wait + 380);
    return () => clearTimeout(id);
  }, [ready, shown, reduced, onOpen]);

  if (gone) return null;
  const pct = Math.round(shown * 100);
  const lit = Math.floor(shown * LEVELS.length + 0.01);
  return (
    <div className={`preloader${open ? " is-open" : ""}${reduced ? " is-reduced" : ""}${shown > 0.995 ? " is-full" : ""}`} role="status" aria-live="polite" aria-label={open ? "Loaded" : `Loading ${pct}%`}>
      <div className="preloader__door preloader__door--l" aria-hidden="true" />
      <div className="preloader__door preloader__door--r" aria-hidden="true" />
      <div className="preloader__seam" aria-hidden="true" style={{ transform: `scaleY(${shown.toFixed(3)})` }} />
      <div className="preloader__plate" aria-hidden="true">
        <div className="preloader__mark">
          <svg viewBox="0 0 100 100">
            <circle className="preloader__track" cx="50" cy="50" r={R} />
            <circle className="preloader__arc" cx="50" cy="50" r={R} style={{ strokeDasharray: C, strokeDashoffset: C * (1 - shown) }} />
          </svg>
          <span className="preloader__disc">M</span>
        </div>
        <p className="preloader__word">
          {[...PROFILE.wordmark].map((c, i) => (
            <span key={i} style={{ opacity: shown * 9 > i ? 1 : 0.12, transitionDelay: `${i * 30}ms` }}>
              {c}
            </span>
          ))}
          <sup>®</sup>
        </p>
        <ol className="preloader__floors">
          {LEVELS.map((l, i) => (
            <li key={l.id} className={i < lit ? "is-lit" : undefined}>
              {l.mark}
            </li>
          ))}
        </ol>
      </div>
      <p className="preloader__count mono" aria-hidden="true">
        {String(pct).padStart(3, "0")}
      </p>
      <p className="preloader__tag mono" aria-hidden="true">
        {PROFILE.tagline}
      </p>
    </div>
  );
}
