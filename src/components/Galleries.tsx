import { useRef, type ReactNode } from "react";
import { BOARDS, DESIGNS, PROOF, PROOF_COPY, type WorkPiece } from "../content/site";

// The rest of the portfolio's media, laid out to be looked at rather than piled up: a reel of every design piece
// (with the board they were shown on), and "Beyond the screen": photos from real life, social posts and programme
// messages. Every picture opens in the lightbox, with the rest of its set.

export type Open = (set: WorkPiece[], index: number, label?: string) => void;

function Shot({ piece, onOpen, className = "", sizes }: { piece: WorkPiece; onOpen: () => void; className?: string; sizes?: string }) {
  const r = piece.radius * 100;
  return (
    <button type="button" className={`shot ${className}`} onClick={onOpen} data-cursor="view" aria-label={`View “${piece.title}”`}>
      <span className="shot__frame">
        <img
          src={piece.src}
          width={piece.width}
          height={piece.height}
          alt={piece.alt}
          loading="lazy"
          decoding="async"
          sizes={sizes}
          style={{ borderRadius: r ? `${r}% / ${(r * piece.width) / piece.height}%` : undefined }}
        />
      </span>
      <span className="shot__cap">
        <span className="label">{piece.kind}</span>
        <b>{piece.title}</b>
      </span>
    </button>
  );
}

/** A horizontal reel that scrolls with a swipe, a drag, the arrow buttons, or the keyboard. */
function Reel({ children, label }: { children: ReactNode; label: string }) {
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef({ on: false, x: 0, left: 0, moved: 0 });
  const by = (dir: number) => track.current?.scrollBy({ left: dir * track.current.clientWidth * 0.8, behavior: "smooth" });
  return (
    <div className="reel">
      <div
        className="reel__track"
        ref={track}
        role="region"
        aria-label={label}
        tabIndex={0}
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse") return;
          drag.current = { on: true, x: e.clientX, left: track.current!.scrollLeft, moved: 0 };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d.on) return;
          d.moved = Math.abs(e.clientX - d.x);
          track.current!.scrollLeft = d.left - (e.clientX - d.x);
        }}
        onPointerUp={() => (drag.current.on = false)}
        onPointerLeave={() => (drag.current.on = false)}
        onClickCapture={(e) => {
          if (drag.current.moved > 6) {
            e.stopPropagation();
            e.preventDefault();
          }
          drag.current.moved = 0;
        }}
      >
        {children}
      </div>
      <div className="reel__nav">
        <button type="button" className="pill pill--ghost pill--small" onClick={() => by(-1)} aria-label="Scroll back">
          ←
        </button>
        <button type="button" className="pill pill--ghost pill--small" onClick={() => by(1)} aria-label="Scroll on">
          →
        </button>
      </div>
    </div>
  );
}

export function DesignReel({ onOpen }: { onOpen: Open }) {
  return (
    <div className="designs" data-reveal>
      <div className="designs__head">
        <p className="label">The full collection · {DESIGNS.length} pieces</p>
        <h3 className="display sub-title">
          Every piece, <em className="serif">on the wall.</em>
        </h3>
        <p className="body">Original campaign graphics, educational posts, announcements, and community content created across project collaborations. Tap any piece to view it.</p>
        <button type="button" className="pill pill--ghost" onClick={() => onOpen(BOARDS, 0, "Board")} data-cursor="view">
          View the full board ⤢
        </button>
      </div>
      <Reel label="Design pieces">
        {DESIGNS.map((p, i) => (
          <Shot key={p.id} piece={p} onOpen={() => onOpen(DESIGNS, i, "Creative output")} className="shot--design" />
        ))}
      </Reel>
    </div>
  );
}

export function ProofGallery({ onOpen }: { onOpen: Open }) {
  const c = PROOF_COPY;
  return (
    <div className="proof">
      <header className="head" data-reveal>
        <p className="label head__label">
          <span className="head__num">05</span>
          <span className="head__rule" aria-hidden="true" />
          {c.eyebrow}
        </p>
        <h2 className="display head__title">
          {c.title[0]} <em className="serif">{c.title[1]}</em>
        </h2>
        <p className="lede head__lede">{c.lede}</p>
      </header>

      <div className="proof__group" data-reveal>
        <div className="proof__text">
          <h3 className="proof__h">{c.photos.title}</h3>
          <p className="body">{c.photos.text}</p>
        </div>
        <div className="proof__photos">
          {PROOF.photos.map((p, i) => (
            <Shot key={p.id} piece={p} onOpen={() => onOpen(PROOF.photos, i, "In real life")} className={i === 0 ? "shot--lead" : ""} />
          ))}
        </div>
      </div>

      <div className="proof__group" data-reveal>
        <div className="proof__text">
          <h3 className="proof__h">{c.posts.title}</h3>
          <p className="body">{c.posts.text}</p>
          <button type="button" className="pill pill--ghost pill--small" onClick={() => onOpen(BOARDS, 2, "Board")} data-cursor="view">
            Events board ⤢
          </button>
        </div>
        <div className="proof__posts">
          {PROOF.posts.map((p, i) => (
            <Shot key={p.id} piece={p} onOpen={() => onOpen(PROOF.posts, i, "Social posts")} className="shot--post" />
          ))}
        </div>
      </div>

      <div className="proof__group proof__group--wide" data-reveal>
        <div className="proof__text">
          <h3 className="proof__h">{c.programs.title}</h3>
          <p className="body">{c.programs.text}</p>
          <button type="button" className="pill pill--ghost pill--small" onClick={() => onOpen(BOARDS, 1, "Board")} data-cursor="view">
            Programs board ⤢
          </button>
        </div>
        <Reel label="Programme messages">
          {PROOF.programs.map((p, i) => (
            <Shot key={p.id} piece={p} onOpen={() => onOpen(PROOF.programs, i, "Programs")} className="shot--program" />
          ))}
        </Reel>
      </div>
    </div>
  );
}
