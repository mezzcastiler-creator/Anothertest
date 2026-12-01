import { useEffect, useState } from "react";
import { PROFILE } from "../content/site";
import { lockScroll } from "../film/scroll";

// The bar along the top: the wordmark and the chapters, drawn in "difference" (the whole bar is blended with
// the page under it) so they read over the film, the paper and the ink alike; the call to talk sits apart, in lime.
// On phones the chapters fold into a full-screen menu.

const LINKS = [
  { id: "about", label: "About" },
  { id: "work", label: "Work" },
  { id: "services", label: "Services" },
  { id: "process", label: "Process" },
  { id: "contact", label: "Contact" },
];

export function Nav({ onGo }: { onGo: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    lockScroll(open);
    document.documentElement.classList.toggle("has-menu", open);
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [open]);
  const go = (id: string) => {
    // (the menu holds the page still while it is open: let it go first, then travel)
    if (open) {
      setOpen(false);
      setTimeout(() => onGo(id), 60);
    } else onGo(id);
  };
  return (
    <>
      <header className="nav">
        <a className="nav__brand" href="#top" onClick={(e) => (e.preventDefault(), go("top"))} aria-label={`${PROFILE.wordmark}, back to the top`}>
          {PROFILE.wordmark}
          <sup>®</sup>
        </a>
        <nav className="nav__links" aria-label="Chapters">
          {LINKS.map((l) => (
            <a key={l.id} href={`#${l.id}`} onClick={(e) => (e.preventDefault(), go(l.id))}>
              {l.label}
            </a>
          ))}
        </nav>
        <button type="button" className="nav__menu label" aria-expanded={open} aria-controls="menu" onClick={() => setOpen((o) => !o)}>
          {open ? "Close" : "Menu"}
        </button>
      </header>
      <a className="pill pill--lime nav-cta" href="#contact" onClick={(e) => (e.preventDefault(), go("contact"))}>
        Let’s talk <span aria-hidden="true">↗</span>
      </a>
      <div className={`menu${open ? " is-open" : ""}`} id="menu" hidden={!open}>
        <nav aria-label="Chapters">
          {LINKS.map((l, i) => (
            <a key={l.id} href={`#${l.id}`} onClick={(e) => (e.preventDefault(), go(l.id))} style={{ ["--i" as string]: i }}>
              <span className="label">0{i + 1}</span>
              <b className="display">{l.label}</b>
            </a>
          ))}
        </nav>
        <p className="label">{PROFILE.status}</p>
      </div>
    </>
  );
}
