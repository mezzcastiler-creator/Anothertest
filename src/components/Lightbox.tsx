import { useEffect, useRef } from "react";
import type { WorkPiece } from "../content/site";

// One image from a gallery at its own size (never stretched: at most 1.5× the file, scaled down to fit the window).
// Esc closes it, the arrow keys step through its set; focus stays inside while it is open.

export interface Viewing {
  set: WorkPiece[];
  index: number;
  label?: string;
}

export function Lightbox({ view, onClose, onStep }: { view: Viewing | null; onClose: () => void; onStep: (index: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const piece = view ? view.set[view.index] : null;
  const n = view?.set.length ?? 0;
  const index = view?.index ?? 0;

  useEffect(() => {
    if (!piece) return;
    const before = document.activeElement as HTMLElement | null;
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight" && n > 1) onStep((index + 1) % n);
      else if (e.key === "ArrowLeft" && n > 1) onStep((index - 1 + n) % n);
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
    // re-run only when a different set is opened, not on every step
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view?.set, onClose, onStep, index, n]);

  if (!piece || !view) return null;
  const r = piece.radius * 100;
  const wide = piece.width > piece.height * 1.4;
  return (
    <div className={`lightbox${wide ? " lightbox--wide" : ""}`} role="dialog" aria-modal="true" aria-labelledby="lb-title" ref={box} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="lightbox__inner">
        <figure className="lightbox__figure" key={piece.id}>
          <img
            src={piece.src}
            width={piece.width}
            height={piece.height}
            alt={piece.alt}
            style={{ borderRadius: r ? `${r}% / ${(r * piece.width) / piece.height}%` : undefined, maxWidth: `min(100%, ${piece.width * 1.5}px)` }}
          />
        </figure>
        <div className="lightbox__text">
          <p className="mono lightbox__kind">
            {view.label ? `${view.label} · ` : ""}
            {String(index + 1).padStart(2, "0")} / {String(n).padStart(2, "0")} · {piece.kind}
          </p>
          <h2 id="lb-title" className="lightbox__title">
            {piece.title}
          </h2>
          {piece.note ? <p className="body">{piece.note}</p> : null}
          {n > 1 ? (
            <div className="lightbox__nav">
              <button type="button" className="pill pill--ghost pill--small" onClick={() => onStep((index - 1 + n) % n)} aria-label="Previous">
                ←
              </button>
              <button type="button" className="pill pill--ghost pill--small" onClick={() => onStep((index + 1) % n)} aria-label="Next">
                →
              </button>
            </div>
          ) : null}
        </div>
        <button type="button" className="lightbox__close mono" onClick={onClose} ref={closeBtn}>
          Close <span>(Esc)</span>
        </button>
      </div>
    </div>
  );
}
