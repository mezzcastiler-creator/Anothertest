import type { Ref } from "react";
import { SERVICES, TRAINING, WORKFLOW, WORKS } from "../content/site";

// Callouts pinned to the 3D scene (src/engine/pins.ts moves them every frame).
// They repeat what the copy beside them says, so on small screens, where they
// are hidden, nothing is lost.

export function Pins({ ref }: { ref?: Ref<HTMLDivElement> }) {
  return (
    <div className="pins" ref={ref} aria-hidden="true">
      {SERVICES.map((s, i) => (
        <div key={s.num} className="pin pin--up" data-pin={`cap-${i}`}>
          <span className="pin__box">
            <b>{s.num}</b>
            <span>{s.area}</span>
          </span>
        </div>
      ))}
      {WORKFLOW.map((s, i) => (
        <div key={s.num} className="pin pin--up" data-pin={`flow-${i}`}>
          <span className="pin__box">
            <b>{s.num}</b>
            <span>{s.title}</span>
          </span>
        </div>
      ))}
      {TRAINING.map((s, i) => (
        <div key={s.course} className="pin pin--right" data-pin={`rec-${i}`}>
          <span className="pin__box">
            <b>{s.dates}</b>
            <span>
              {s.school} — {s.course}
            </span>
          </span>
        </div>
      ))}
      {WORKS.map((w, i) => (
        <div key={w.id} className="pin pin--tag" data-pin={`plate-${i}`}>
          <span className="pin__box">
            <b>
              {String(i + 1).padStart(2, "0")}/{String(WORKS.length).padStart(2, "0")}
            </b>
          </span>
        </div>
      ))}
    </div>
  );
}
