import { useCallback, useEffect, useRef, useState } from "react";
import type { Engine } from "./engine";
import { ALL_MEDIA, DESIGNS, LEVELS, WORKS, type WorkPiece } from "./content/site";
import { Preloader } from "./components/Preloader";
import { Elevator, Nav } from "./components/Nav";
import { Pins } from "./components/Pins";
import { Lightbox, type Viewing } from "./components/Lightbox";
import { Cursor } from "./components/Cursor";
import { About, Capabilities, Contact, Lobby, Records, Work, Workflow } from "./components/Sections";

// One fixed WebGL canvas (the building) under the page's ordinary, scrolling
// copy. The engine is loaded in its own chunk after the copy has painted; if it
// cannot start (no WebGL 2), the page stays a complete document over a still
// backdrop.

type Gl = "pending" | "on" | "off";

/** Each floor's first anchor (the shot the camera flies to from the nav). */
const FLOOR_SHOT: Record<string, string> = { lobby: "lobby", about: "about", work: "work", capabilities: "capabilities", workflow: "workflow", records: "records", contact: "contact" };

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pins = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const [gl, setGl] = useState<Gl>("pending");
  const [load, setLoad] = useState(0);
  const [level, setLevel] = useState(0);
  const [view, setView] = useState<Viewing | null>(null);
  const [reduced] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    const cancelled = new AbortController();
    let mine: Engine | null = null;
    import("./engine")
      .then(({ createEngine }) =>
        createEngine({
          canvas: canvas.current!,
          pinsRoot: pins.current,
          rail: rail.current,
          reducedMotion: reduced,
          cancelled: cancelled.signal,
          onLoad: setLoad,
          onLevel: setLevel,
          onOpenWork: (id) => {
            // a featured work opens with the other featured works; a piece from the salon wall, with the collection
            const inWorks = WORKS.findIndex((w) => w.id === id);
            if (inWorks >= 0) return setView({ set: WORKS, index: inWorks, label: "Featured" });
            const inDesigns = DESIGNS.findIndex((w) => w.id === id);
            if (inDesigns >= 0) return setView({ set: DESIGNS, index: inDesigns, label: "Creative output" });
            const any = ALL_MEDIA.findIndex((w) => w.id === id);
            if (any >= 0) setView({ set: ALL_MEDIA, index: any });
          },
          onHero: () => document.documentElement.classList.add("hero-in"),
        }),
      )
      .then((e) => {
        if (cancelled.signal.aborted) {
          e?.dispose();
          return;
        }
        mine = e;
        engine.current = e;
        setGl(e ? "on" : "off");
      })
      .catch((err) => {
        console.warn("MEZZANIN: the 3D layer could not start; showing the page without it.", err);
        if (!cancelled.signal.aborted) setGl("off");
      });
    return () => {
      cancelled.abort();
      mine?.dispose();
      engine.current = null;
    };
  }, [reduced]);

  useEffect(() => {
    document.documentElement.classList.toggle("gl-on", gl === "on");
    document.documentElement.classList.toggle("gl-off", gl === "off");
  }, [gl]);

  // copy comes up as it scrolls into view
  useEffect(() => {
    document.documentElement.classList.add("js-reveal");
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && (e.target.classList.add("is-in"), io.unobserve(e.target))),
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    document.querySelectorAll("[data-reveal]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  // without the 3D layer, the floor indicator follows whichever floor fills the middle of the window
  useEffect(() => {
    if (gl !== "off") return;
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          const i = LEVELS.findIndex((l) => l.id === e.target.id);
          if (i >= 0) setLevel(i);
        }),
      { rootMargin: "-45% 0px -45% 0px" },
    );
    LEVELS.forEach((l) => {
      const el = document.getElementById(l.id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [gl]);

  const go = useCallback(
    (id: string) => {
      const shot = FLOOR_SHOT[id] ?? id;
      if (engine.current) engine.current.goTo(shot);
      else document.getElementById(id)?.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
      history.replaceState(null, "", id === "lobby" ? location.pathname + location.search : `#${id}`);
    },
    [reduced],
  );

  const opened = useCallback(() => {
    // without the 3D layer (or without motion) the headline comes in as the doors part
    if (!engine.current || reduced) document.documentElement.classList.add("hero-in");
    engine.current?.intro();
  }, [reduced]);
  const open = useCallback((set: WorkPiece[], index: number, label?: string) => setView({ set, index, label }), []);
  const close = useCallback(() => setView(null), []);
  const step = useCallback((index: number) => setView((v) => (v ? { ...v, index } : v)), []);

  // arriving on a floor link (#work…): go there once the building is up
  useEffect(() => {
    if (gl === "pending") return;
    const id = location.hash.slice(1);
    if (id && LEVELS.some((l) => l.id === id)) requestAnimationFrame(() => go(id));
  }, [gl, go]);

  return (
    <>
      <a className="skip" href="#about" onClick={(e) => (e.preventDefault(), go("about"), document.getElementById("about-title")?.focus())}>
        Skip to content
      </a>
      <canvas ref={canvas} className="gl" aria-hidden="true" />
      <div className="backdrop" aria-hidden="true" />
      <Pins ref={pins} />
      <Nav level={level} onGo={go} />
      <Elevator level={level} onGo={go} railRef={rail} />
      <main className="floors">
        <Lobby onGo={go} />
        <About />
        <Work onOpen={open} />
        <Capabilities reduced={reduced} />
        <Workflow />
        <Records onOpen={open} />
        <Contact onGo={go} />
      </main>
      <Lightbox view={view} onClose={close} onStep={step} />
      <Cursor />
      <Preloader progress={gl === "off" ? 1 : load} ready={gl !== "pending"} reduced={reduced} onOpen={opened} />
    </>
  );
}
