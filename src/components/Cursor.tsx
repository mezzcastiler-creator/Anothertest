import { useEffect, useRef } from "react";

// A quiet, precise cursor for mouse and trackpad: a champagne dot exactly at the pointer and a ring that follows
// it with a little weight. Over links and buttons the ring opens; over pictures it reads "View", over the toolkit
// sphere "Drag". Touch screens and reduced motion keep the system pointer.

export function Cursor() {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || reduced) return;
    document.documentElement.classList.add("has-cursor");
    const p = { x: innerWidth / 2, y: innerHeight / 2, rx: innerWidth / 2, ry: innerHeight / 2 };
    let raf = 0;
    const move = (e: PointerEvent) => {
      p.x = e.clientX;
      p.y = e.clientY;
      const t = e.target as Element | null;
      const label = t?.closest?.("[data-cursor]")?.getAttribute("data-cursor") ?? "";
      const active = !!t?.closest?.("a, button, [role='button'], input, textarea, label") || document.documentElement.classList.contains("mz-pointing");
      ring.current?.setAttribute("data-mode", label || (active ? "active" : ""));
      if (ring.current) ring.current.dataset.label = label === "view" ? "View" : label === "drag" ? "Drag" : "";
    };
    const loop = () => {
      p.rx += (p.x - p.rx) * 0.2;
      p.ry += (p.y - p.ry) * 0.2;
      if (dot.current) dot.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
      if (ring.current) ring.current.style.transform = `translate3d(${p.rx}px, ${p.ry}px, 0)`;
      raf = requestAnimationFrame(loop);
    };
    addEventListener("pointermove", move, { passive: true });
    raf = requestAnimationFrame(loop);
    return () => {
      removeEventListener("pointermove", move);
      cancelAnimationFrame(raf);
      document.documentElement.classList.remove("has-cursor");
    };
  }, []);
  return (
    <>
      <div className="cursor-ring" ref={ring} aria-hidden="true" />
      <div className="cursor-dot" ref={dot} aria-hidden="true" />
    </>
  );
}
