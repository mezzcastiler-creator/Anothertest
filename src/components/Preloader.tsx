import { useEffect, useState } from "react";
import { PROFILE } from "../content/site";

// While the opening film's first frames arrive: the wordmark on ink and a counter. When they are in (or after a
// few seconds, whatever happens), the curtain lifts on the film.

export function Preloader({ progress, onDone }: { progress: number; onDone: () => void }) {
  const [shown, setShown] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [gone, setGone] = useState(false);
  const [late, setLate] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setLate(true), 6000);
    return () => clearTimeout(t);
  }, []);
  // the counter eases towards the real share, so it never jumps
  useEffect(() => {
    let raf = 0;
    const step = () => {
      setShown((s) => {
        const target = late ? 1 : progress;
        const next = s + (target - s) * 0.12 + 0.002;
        return Math.min(target, next);
      });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [progress, late]);
  useEffect(() => {
    if (shown < 0.999 || leaving) return;
    const fonts = document.fonts?.ready ?? Promise.resolve();
    fonts.then(() => {
      setLeaving(true);
      document.body.classList.remove("is-loading");
      onDone();
      setTimeout(() => setGone(true), 1300);
    });
  }, [shown, leaving, onDone]);

  if (gone) return null;
  return (
    <div className={`preloader${leaving ? " is-leaving" : ""}`} role="status" aria-label={`Loading ${Math.round(shown * 100)}%`}>
      <p className="preloader__word display" aria-hidden="true">
        {PROFILE.wordmark.split("").map((ch, i) => (
          <span key={i} style={{ ["--i" as string]: i }}>
            {ch}
          </span>
        ))}
      </p>
      <div className="preloader__foot label" aria-hidden="true">
        <span>{PROFILE.tagline}</span>
        <span className="preloader__count">{String(Math.round(shown * 100)).padStart(3, "0")}</span>
      </div>
      <i className="preloader__bar" style={{ transform: `scaleX(${shown})` }} aria-hidden="true" />
    </div>
  );
}
