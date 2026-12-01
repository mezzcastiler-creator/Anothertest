import { useEffect, useMemo, useRef, useState } from "react";
import { TOOLKIT, TOOLKIT_COPY, toolByName, type Tool } from "../content/site";

// "My digital universe": the 37 tools and platforms as app-style tiles on a slowly turning sphere. Drag or swipe
// it to spin it (it keeps turning, then settles back to its own pace), filter tools or platforms, or lay them out
// as a grid. The tiles are an ordinary list underneath, so the names are read out in order and work without motion.

export function ToolLogo({ tool }: { tool: Tool }) {
  if (tool.img) return <img src={tool.img} alt="" width={96} height={96} loading="lazy" decoding="async" />;
  if (!tool.svg) return null;
  return (
    <svg viewBox={tool.svg.viewBox} aria-hidden="true">
      {tool.svg.paths.map((d, i) => (
        <path key={i} d={d} fill={tool.fg ?? "#fff"} />
      ))}
    </svg>
  );
}

type Filter = "all" | "tool" | "platform";

export function Toolkit({ reduced }: { reduced: boolean }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [view, setView] = useState<"orbit" | "grid">("orbit");
  const stage = useRef<HTMLDivElement>(null);
  const tiles = useRef<(HTMLLIElement | null)[]>([]);
  const state = useRef({ yaw: 0.4, pitch: -0.25, vy: 0.0025, vp: 0, drag: false, lx: 0, ly: 0, visible: true });
  const points = useMemo(() => {
    // evenly over a sphere (a Fibonacci lattice)
    const n = TOOLKIT.length, golden = Math.PI * (3 - Math.sqrt(5));
    return TOOLKIT.map((_, i) => {
      const y = 1 - (i / (n - 1)) * 2, r = Math.sqrt(1 - y * y), th = golden * i;
      return [Math.cos(th) * r, y, Math.sin(th) * r] as const;
    });
  }, []);

  useEffect(() => {
    if (view !== "orbit") return;
    const el = stage.current!;
    const s = state.current;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => (s.visible = e.isIntersecting));
    io.observe(el);
    const draw = () => {
      raf = requestAnimationFrame(draw);
      if (!s.visible) return;
      const size = el.clientWidth;
      const R = size * 0.4;
      if (!s.drag) {
        s.vy += ((reduced ? 0 : 0.0028) - s.vy) * 0.02;
        s.vp += (0 - s.vp) * 0.05;
        s.pitch += (-0.22 - s.pitch) * 0.01;
      }
      s.yaw += s.vy;
      s.pitch = Math.max(-1.1, Math.min(1.1, s.pitch + s.vp));
      const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw), cp = Math.cos(s.pitch), sp = Math.sin(s.pitch);
      points.forEach(([x, y, z], i) => {
        const t = tiles.current[i];
        if (!t) return;
        const x1 = x * cy - z * sy, z1 = x * sy + z * cy; // turn round the vertical
        const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp; // then tip towards the viewer
        const depth = (z2 + 1) / 2; // 0 at the back, 1 at the front
        const scale = 0.55 + 0.6 * depth;
        t.style.transform = `translate3d(${(x1 * R).toFixed(1)}px, ${(y2 * R).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
        t.style.zIndex = String(Math.round(depth * 100));
        t.style.setProperty("--depth", depth.toFixed(3));
      });
    };
    draw();
    const down = (e: PointerEvent) => {
      s.drag = true;
      s.lx = e.clientX;
      s.ly = e.clientY;
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!s.drag) return;
      s.vy = (e.clientX - s.lx) * 0.005;
      s.vp = -(e.clientY - s.ly) * 0.004;
      s.lx = e.clientX;
      s.ly = e.clientY;
    };
    const up = () => (s.drag = false);
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
  }, [view, points, reduced]);

  const count = TOOLKIT.filter((t) => filter === "all" || t.group === filter).length;
  return (
    <div className="toolkit3d">
      <div className="toolkit3d__head">
        <p className="eyebrow mono">
          <span className="eyebrow__level">{TOOLKIT_COPY.eyebrow}</span>
          <span className="eyebrow__rule" aria-hidden="true" />
          <span>
            {TOOLKIT.filter((t) => t.group === "tool").length} tools · {TOOLKIT.filter((t) => t.group === "platform").length} platforms
          </span>
        </p>
        <h3 className="title title--small">
          {TOOLKIT_COPY.title[0]} <em>{TOOLKIT_COPY.title[1]}</em>
        </h3>
        <p className="body">{TOOLKIT_COPY.lede}</p>
        <div className="toolkit3d__controls">
          <div className="segmented" role="group" aria-label="Show">
            {(["all", "tool", "platform"] as Filter[]).map((f) => (
              <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
                {f === "all" ? "All" : f === "tool" ? "Tools" : "Platforms"}
              </button>
            ))}
          </div>
          <div className="segmented" role="group" aria-label="View">
            <button type="button" aria-pressed={view === "orbit"} onClick={() => setView("orbit")}>
              3D orbit
            </button>
            <button type="button" aria-pressed={view === "grid"} onClick={() => setView("grid")}>
              Grid
            </button>
          </div>
        </div>
        <p className="fine">{TOOLKIT_COPY.note}</p>
      </div>
      <div className={`toolkit3d__stage toolkit3d__stage--${view}`} ref={stage} data-cursor={view === "orbit" ? "drag" : undefined}>
        {view === "orbit" ? <span className="toolkit3d__count" aria-hidden="true">{count}</span> : null}
        <ul className="toolkit3d__tiles" aria-label="Tools and platforms">
          {TOOLKIT.map((t, i) => (
            <li
              key={t.name}
              ref={(el) => {
                tiles.current[i] = el;
              }}
              className={`tool${filter !== "all" && t.group !== filter ? " is-out" : ""}`}
              style={view === "grid" ? { transform: "none" } : undefined}
            >
              <span className="tool__icon" style={{ background: t.bg ?? (t.img ? "#fff" : "#f4efe4"), boxShadow: t.edge ? `0 4px 0 ${t.edge}` : undefined }}>
                <ToolLogo tool={t} />
              </span>
              <span className="tool__name">{t.name}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** A row of tool logos, by name, next to the description they belong to (as the portfolio pairs them). */
export function LogoRow({ names, size = "md" }: { names: string[]; size?: "sm" | "md" }) {
  const tools = names.map((n) => toolByName(n)).filter((t) => t !== undefined);
  return (
    <ul className={`logorow logorow--${size}`} aria-label={`Tools: ${tools.map((t) => t.name).join(", ")}`}>
      {tools.map((t) => (
        <li key={t.name} title={t.name}>
          <span className="tool__icon" style={{ background: t.bg ?? (t.img ? "#fff" : "#f4efe4"), boxShadow: t.edge ? `0 2px 0 ${t.edge}` : undefined }}>
            <ToolLogo tool={t} />
          </span>
        </li>
      ))}
    </ul>
  );
}
