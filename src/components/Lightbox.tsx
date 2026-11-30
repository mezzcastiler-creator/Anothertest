import { useEffect, useRef } from "react";
import { WORKS } from "../content/site";

// One work sample at its own size (never stretched: it is shown at most as large
// as the file is, and scaled down to fit the window). Esc closes it, arrow keys
// step through the five; focus stays inside while it is open.

export function Lightbox({ id, onClose, onStep }: { id: string | null; onClose: () => void; onStep: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const index = WORKS.findIndex((w) => w.id === id);
  const piece = index >= 0 ? WORKS[index] : null;

  useEffect(() => {
    if (!piece) return;
    const before = document.activeElement as HTMLElement | null;
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") onStep(WORKS[(index + 1) % WORKS.length].id);
      else if (e.key === "ArrowLeft") onStep(WORKS[(index - 1 + WORKS.length) % WORKS.length].id);
      else if (e.key === "Tab" && box.current) {
        const f = box.current.querySelectorAll<HTMLElement>("button");
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    addEventListener("keydown", onKey);
    document.documentElement.classList.add("has-dialog");
    return () => {
      removeEventListener("keydown", onKey);
      document.documentElement.classList.remove("has-dialog");
      before?.focus?.();
    };
  }, [piece, index, onClose, onStep]);

  if (!piece) return null;
  const r = piece.radius * 100;
  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-labelledby="lb-title" ref={box} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="lightbox__inner">
        <figure className="lightbox__figure">
          <img
            src={piece.src}
            width={piece.width}
            height={piece.height}
            alt={piece.alt}
            style={{ borderRadius: `${r}% / ${(r * piece.width) / piece.height}%`, maxWidth: `min(100%, ${piece.width * 1.5}px)` }}
          />
        </figure>
        <div className="lightbox__text">
          <p className="mono lightbox__kind">
            {String(index + 1).padStart(2, "0")} / {String(WORKS.length).padStart(2, "0")} · {piece.kind}
          </p>
          <h2 id="lb-title" className="lightbox__title">
            {piece.title}
          </h2>
          <p className="body">{piece.note}</p>
          <div className="lightbox__nav">
            <button type="button" className="pill pill--ghost pill--small" onClick={() => onStep(WORKS[(index - 1 + WORKS.length) % WORKS.length].id)} aria-label="Previous piece">
              ←
            </button>
            <button type="button" className="pill pill--ghost pill--small" onClick={() => onStep(WORKS[(index + 1) % WORKS.length].id)} aria-label="Next piece">
              →
            </button>
          </div>
        </div>
        <button type="button" className="lightbox__close mono" onClick={onClose} ref={closeBtn}>
          Close <span>(Esc)</span>
        </button>
      </div>
    </div>
  );
}
