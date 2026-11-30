import { useEffect, useRef, useState } from "react";
import { PROFILE } from "../content/site";

// The opening: two elevator doors closed over the building while it loads. A
// counter runs to 100 and a lime seam fills between the doors; then they part
// and the camera pulls back from the wordmark (the engine's intro).

interface Props {
  progress: number; // 0…1 from the engine's loading
  ready: boolean; // the engine (or the fallback) is ready to be seen
  reduced: boolean;
  onOpen: () => void;
}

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
      setShown((s) => {
        const next = s + (target.current - s) * 0.12 + (target.current > s ? 0.002 : 0);
        return Math.min(target.current, next);
      });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (opened.current || !ready || shown < 0.995) return;
    const wait = Math.max(0, 900 - (performance.now() - started.current));
    const id = setTimeout(() => {
      opened.current = true;
      setOpen(true);
      document.body.classList.remove("is-loading");
      onOpen();
      setTimeout(() => setGone(true), reduced ? 400 : 1700);
    }, wait + 220);
    return () => clearTimeout(id);
  }, [ready, shown, reduced, onOpen]);

  if (gone) return null;
  const pct = Math.round(shown * 100);
  return (
    <div className={`preloader${open ? " is-open" : ""}${reduced ? " is-reduced" : ""}`} role="status" aria-live="polite" aria-label={open ? "Loaded" : `Loading ${pct}%`}>
      <div className="preloader__door preloader__door--l" aria-hidden="true" />
      <div className="preloader__door preloader__door--r" aria-hidden="true" />
      <div className="preloader__seam" aria-hidden="true" style={{ transform: `scaleY(${shown.toFixed(3)})` }} />
      <div className="preloader__plate" aria-hidden="true">
        <span className="preloader__logo">
          <i>M</i>
          {PROFILE.wordmark}
          <sup>®</sup>
        </span>
        <span className="preloader__floor">
          <b>G</b> Lobby
        </span>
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
