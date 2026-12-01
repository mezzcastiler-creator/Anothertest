import { useCallback, useEffect, useState } from "react";
import { type WorkPiece } from "./content/site";
import { About, Contact, Process, Proof, Reach, Records, Services, Statement, ToolkitChapter, Work } from "./components/Chapters";
import { Cursor } from "./components/Cursor";
import { Hero } from "./components/Hero";
import { Lightbox, type Viewing } from "./components/Lightbox";
import { Nav } from "./components/Nav";
import { Preloader } from "./components/Preloader";
import { lockScroll, scrollToEl, startScroll } from "./film/scroll";

// The page is one scroll film: the opening (footage the scroll plays), then chapters on paper and on ink. One clock
// drives everything that moves with the scroll (src/film/scroll.ts).

export function App() {
  const [progress, setProgress] = useState(0);
  const [view, setView] = useState<Viewing | null>(null);

  useEffect(() => startScroll(), []);

  // copy rises in as it comes into view
  useEffect(() => {
    document.documentElement.classList.add("js-reveal");
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && (e.target.classList.add("is-in"), io.unobserve(e.target))),
      { rootMargin: "0px 0px -10% 0px", threshold: 0.06 },
    );
    document.querySelectorAll("[data-reveal]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  useEffect(() => lockScroll(view !== null), [view]);

  const go = useCallback((id: string) => {
    if (id === "top") scrollToEl("top");
    else {
      const el = document.getElementById(id);
      if (el) scrollToEl(el, id === "contact" ? 0 : -10);
    }
    history.replaceState(null, "", id === "top" ? location.pathname + location.search : `#${id}`);
  }, []);

  // arriving on a chapter link (#work…)
  useEffect(() => {
    const id = location.hash.slice(1);
    if (id && document.getElementById(id)) setTimeout(() => go(id), 300);
  }, [go]);

  const onProgress = useCallback((share: number) => setProgress((p) => Math.max(p, share)), []);
  const open = useCallback((set: WorkPiece[], index: number, label?: string) => setView({ set, index, label }), []);
  const close = useCallback(() => setView(null), []);
  const step = useCallback((index: number) => setView((v) => (v ? { ...v, index } : v)), []);
  const ready = useCallback(() => document.documentElement.classList.add("is-ready"), []);

  return (
    <>
      <a className="skip" href="#about" onClick={(e) => (e.preventDefault(), go("about"))}>
        Skip to content
      </a>
      <Preloader progress={progress} onDone={ready} />
      <Nav onGo={go} />
      <main>
        <Hero onProgress={onProgress} onGo={go} />
        <Statement />
        <About />
        <Work onOpen={open} />
        <Services />
        <ToolkitChapter />
        <Reach />
        <Process />
        <Proof onOpen={open} />
        <Records />
        <Contact onGo={go} />
      </main>
      <Lightbox view={view} onClose={close} onStep={step} />
      <Cursor />
    </>
  );
}
