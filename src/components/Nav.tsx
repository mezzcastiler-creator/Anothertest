import type { Ref } from "react";
import { LEVELS, PROFILE } from "../content/site";

// The top bar (links to the floors) and the elevator: a floor indicator down
// the right edge whose car follows the camera's height in the building.

const LINKS = [
  { id: "about", label: "About" },
  { id: "work", label: "Work" },
  { id: "capabilities", label: "Capabilities" },
  { id: "workflow", label: "Workflow" },
] as const;

interface NavProps {
  level: number;
  onGo: (id: string) => void;
}

export function Nav({ level, onGo }: NavProps) {
  const current = LEVELS[level]?.id;
  return (
    <header className="nav">
      <a
        className="nav__logo"
        href="#lobby"
        aria-label={`${PROFILE.wordmark} — back to the lobby`}
        onClick={(e) => {
          e.preventDefault();
          onGo("lobby");
        }}
      >
        <span className="nav__mark" aria-hidden="true">
          M
        </span>
        <span className="nav__word">
          {PROFILE.wordmark}
          <sup>®</sup>
        </span>
      </a>
      <nav className="nav__links" aria-label="Floors">
        {LINKS.map((l) => (
          <a
            key={l.id}
            href={`#${l.id}`}
            aria-current={current === l.id ? "true" : undefined}
            onClick={(e) => {
              e.preventDefault();
              onGo(l.id);
            }}
          >
            {l.label}
          </a>
        ))}
      </nav>
      <a
        className="pill pill--lime nav__cta"
        href="#contact"
        onClick={(e) => {
          e.preventDefault();
          onGo("contact");
        }}
      >
        Contact
      </a>
    </header>
  );
}

interface ElevatorProps {
  level: number;
  onGo: (id: string) => void;
  railRef: Ref<HTMLDivElement>;
}

export function Elevator({ level, onGo, railRef }: ElevatorProps) {
  return (
    <aside className="elevator" aria-label="Elevator">
      <p className="elevator__now mono" aria-live="polite">
        <span>Level</span> <b>{LEVELS[level]?.mark ?? "G"}</b>
        <span className="elevator__name">{LEVELS[level]?.name}</span>
      </p>
      <div className="elevator__shaft" ref={railRef}>
        <span className="elevator__car" aria-hidden="true" />
        <ol className="elevator__stops">
          {[...LEVELS].reverse().map((l) => {
            const i = LEVELS.indexOf(l);
            return (
              <li key={l.id}>
                <button type="button" className={i === level ? "is-here" : undefined} aria-current={i === level ? "true" : undefined} onClick={() => onGo(l.id)} aria-label={`Level ${l.mark}, ${l.name}`}>
                  <span className="mono">{l.mark}</span>
                  <em>{l.name}</em>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </aside>
  );
}
