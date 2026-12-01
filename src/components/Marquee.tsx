// A line that runs on its own, the content repeated so the loop never shows a seam. Still with reduced motion.

export function Marquee({ items, sep = "✳", speed = 38, reverse = false, className = "" }: { items: string[]; sep?: string; speed?: number; reverse?: boolean; className?: string }) {
  const run = (key: string, hidden: boolean) => (
    <div className="marquee__run" key={key} aria-hidden={hidden || undefined}>
      {items.map((t, i) => (
        <span key={i}>
          {t}
          <i aria-hidden="true">{sep}</i>
        </span>
      ))}
    </div>
  );
  return (
    <div className={`marquee ${className}`} style={{ ["--marquee-speed" as string]: `${speed}s`, ["--marquee-dir" as string]: reverse ? "reverse" : "normal" }}>
      <div className="marquee__track">
        {run("a", false)}
        {run("b", true)}
      </div>
    </div>
  );
}
