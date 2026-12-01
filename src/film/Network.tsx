import { useEffect, useRef } from "react";
import { REDUCED } from "./scroll";

// For the Web3 panel, in place of footage: a living network. Points drift, near ones are linked, and pulses of
// lime travel along the links, the way a community spreads word from member to member. Drawn on a 2D canvas, only
// while in view.

export function Network() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = canvas.current!, ctx = cv.getContext("2d")!;
    const N = 70;
    const pts = Array.from({ length: N }, () => ({ x: Math.random(), y: Math.random(), vx: (Math.random() - 0.5) * 0.0006, vy: (Math.random() - 0.5) * 0.0006, r: 1 + Math.random() * 1.8 }));
    const pulses: { a: number; b: number; t: number }[] = [];
    let W = 0, H = 0, dpr = 1, raf = 0, visible = false, last = performance.now();
    const fit = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      const w = cv.clientWidth, h = cv.clientHeight;
      if (w === W && h === H) return;
      W = w;
      H = h;
      cv.width = w * dpr;
      cv.height = h * dpr;
    };
    const draw = (dt: number) => {
      fit();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const link = Math.min(W, H) * 0.22;
      for (const p of pts) {
        p.x += p.vx * dt * 60;
        p.y += p.vy * dt * 60;
        if (p.x < 0 || p.x > 1) p.vx *= -1;
        if (p.y < 0 || p.y > 1) p.vy *= -1;
      }
      ctx.lineWidth = 1;
      for (let i = 0; i < N; i++)
        for (let j = i + 1; j < N; j++) {
          const a = pts[i], b = pts[j];
          const dx = (a.x - b.x) * W, dy = (a.y - b.y) * H, d = Math.hypot(dx, dy);
          if (d > link) continue;
          ctx.strokeStyle = `rgba(241, 237, 228, ${(1 - d / link) * 0.22})`;
          ctx.beginPath();
          ctx.moveTo(a.x * W, a.y * H);
          ctx.lineTo(b.x * W, b.y * H);
          ctx.stroke();
          if (!REDUCED && pulses.length < 14 && Math.random() < 0.0009) pulses.push({ a: i, b: j, t: 0 });
        }
      for (const p of pts) {
        ctx.fillStyle = "rgba(241, 237, 228, 0.75)";
        ctx.beginPath();
        ctx.arc(p.x * W, p.y * H, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let k = pulses.length - 1; k >= 0; k--) {
        const q = pulses[k];
        q.t += dt * 0.7;
        if (q.t >= 1) {
          pulses.splice(k, 1);
          continue;
        }
        const a = pts[q.a], b = pts[q.b];
        const x = (a.x + (b.x - a.x) * q.t) * W, y = (a.y + (b.y - a.y) * q.t) * H;
        const g = ctx.createRadialGradient(x, y, 0, x, y, 10);
        g.addColorStop(0, "rgba(200, 255, 66, 0.95)");
        g.addColorStop(1, "rgba(200, 255, 66, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    const loop = (now: number) => {
      raf = 0;
      if (!visible) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      draw(REDUCED ? 0 : dt);
      if (!REDUCED) raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
    });
    io.observe(cv);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);
  return <canvas ref={canvas} className="network" aria-hidden="true" />;
}
