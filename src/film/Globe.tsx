import { useEffect, useRef, useState } from "react";
import { REDUCED } from "./scroll";

// Loads three.js and the globe only as the section comes near; without WebGL the section stands on its words alone.

export function Globe() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const el = canvas.current!;
    let dispose: (() => void) | null = null, cancelled = false;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        import("./globe-scene")
          .then(({ createGlobe }) => {
            if (cancelled) return;
            dispose = createGlobe(el, REDUCED).dispose;
          })
          .catch(() => !cancelled && setFailed(true));
      },
      { rootMargin: "60% 0px" },
    );
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
      dispose?.();
    };
  }, []);
  return <canvas ref={canvas} className={`globe${failed ? " globe--off" : ""}`} aria-hidden="true" data-cursor="drag" />;
}
