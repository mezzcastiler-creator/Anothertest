import { useEffect, useRef } from "react";
import { REDUCED } from "./scroll";

// A short, seamless, silent loop of footage. It loads only as it comes near the window, plays while it is in view
// and stops when it leaves; with reduced motion it stays on its still frame.

const BASE = import.meta.env.BASE_URL;

export function Loop({ name, label, className = "" }: { name: string; label: string; className?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = video.current!;
    if (REDUCED) return;
    let loaded = false;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          if (!loaded) {
            loaded = true;
            v.src = `${BASE}film/loops/${name}.mp4`;
          }
          v.play().catch(() => undefined);
        } else if (loaded) v.pause();
      },
      { rootMargin: "35% 0px" },
    );
    io.observe(v);
    return () => io.disconnect();
  }, [name]);
  return (
    <video
      ref={video}
      className={`loop ${className}`}
      poster={`${BASE}film/loops/${name}.webp`}
      muted
      loop
      playsInline
      preload="none"
      aria-label={label}
      disablePictureInPicture
    />
  );
}
