import { useEffect, useRef, useState, type ReactNode } from "react";
import { CALENDAR, CHAT, COLLABORATIONS, COMPOSER, CONTACTS, MARQUEE, PROFILE, SERVICES, STATS, TESTIMONIALS, TODAY, TRAINING, WORKFLOW, WORKS, type WorkPiece } from "../content/site";
import { Composer } from "./Composer";
import { DesignReel, ProofGallery, type Open } from "./Galleries";
import { Marquee } from "./Marquee";
import { LogoRow, Toolkit } from "./Toolkit";

// The copy layer. Each floor of the building is one <section>; the blocks that
// carry data-shot="…" are where the camera arrives on its shot for that block
// (src/engine/rig.ts). The page reads top to bottom as an ordinary document, so
// it works without the 3D layer, with a screen reader and without motion.

type Go = (id: string) => void;

function Eyebrow({ level, name, children }: { level: string; name: string; children: ReactNode }) {
  return (
    <p className="eyebrow mono">
      <span className="eyebrow__level">
        Level {level} — {name}
      </span>
      <span className="eyebrow__rule" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

/** On upright and small screens: a clear view of the floor's shot before its copy (the camera arrives here). */
const Window = ({ shot }: { shot: string }) => <div className="window" data-shot-p={shot} aria-hidden="true" />;

const Arrow = () => (
  <span className="arrow" aria-hidden="true">
    ↗
  </span>
);

/* ===================================================================== G · Lobby */
export function Lobby({ onGo }: { onGo: Go }) {
  return (
    <section className="floor floor--lobby" id="lobby" aria-labelledby="lobby-title" data-shot="lobby" data-shot-p="lobby">
      <h1 className="sr-only" id="lobby-title">
        {PROFILE.wordmark} — {PROFILE.tagline}
      </h1>
      <div className="lobby__top" data-reveal>
        <p className="chip mono">
          <span className="chip__dot" aria-hidden="true" />
          {PROFILE.status}
        </p>
        <p className="title title--hero">
          {["Make", "room", "for", "better"].map((w, i) => (
            <span className="word" key={w} style={{ ["--i" as string]: i }}>
              <span>{w}</span>
            </span>
          ))}
          <em className="word" style={{ ["--i" as string]: 4 }}>
            <span>momentum.</span>
          </em>
        </p>
      </div>
      <p className="fallback-word" aria-hidden="true">
        {PROFILE.wordmark}
      </p>
      <div className="lobby__bottom" data-reveal>
        <p className="lede">{PROFILE.heroLine}</p>
        <div className="actions">
          <a className="pill pill--lime" href="#work" onClick={(e) => (e.preventDefault(), onGo("work"))}>
            Explore my work <Arrow />
          </a>
          <a className="pill pill--ghost" href="#contact" onClick={(e) => (e.preventDefault(), onGo("contact"))}>
            Let’s connect <Arrow />
          </a>
        </div>
        <p className="scroll-cue mono" aria-hidden="true">
          Scroll to go up <span>↑</span>
        </p>
      </div>
      <Marquee items={MARQUEE} className="marquee--lobby" />
    </section>
  );
}

/** A figure like "2,000+" counts up from zero the first time it is seen (figures like "2023–25" stay as they are). */
function CountUp({ value }: { value: string }) {
  const m = value.match(/^([\d,]+)(\+?)$/);
  const target = m ? parseInt(m[1].replace(/,/g, ""), 10) : 0;
  const [n, setN] = useState(m ? 0 : -1);
  const el = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!m || !el.current) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setN(target);
      return;
    }
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const step = (now: number) => {
        const k = Math.min(1, (now - t0) / 1600);
        setN(Math.round(target * (1 - Math.pow(1 - k, 4))));
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    });
    io.observe(el.current);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <span ref={el}>{n < 0 ? value : `${n.toLocaleString("en-US")}${m?.[2] ?? ""}`}</span>;
}

/* ===================================================================== M · About */
export function About() {
  return (
    <section className="floor floor--about" id="about" aria-labelledby="about-title">
      <Window shot="about" />
      <div className="panel" data-shot="about" data-reveal>
        <Eyebrow level="M" name="Mezzanine">
          The person behind the work
        </Eyebrow>
        <h2 className="title" id="about-title" tabIndex={-1}>
          A steady hand <em>behind the scenes.</em>
        </h2>
        <p className="lede">{PROFILE.intro}</p>
        {PROFILE.bio.map((p) => (
          <p key={p.slice(0, 20)} className="body">
            {p}
          </p>
        ))}
      </div>
      <div className="panel panel--follow" data-reveal>
        <blockquote className="belief">
          <p>{PROFILE.belief}</p>
          <footer className="mono">
            {PROFILE.name} / also known as {PROFILE.alias}
          </footer>
        </blockquote>
        <ul className="roles" aria-label="Roles">
          {PROFILE.roles.map((r) => (
            <li key={r} className="chip mono">
              {r}
            </li>
          ))}
        </ul>
        <dl className="stats">
          {STATS.map((s) => (
            <div key={s.label}>
              <dt className="mono">{s.label}</dt>
              <dd>
                <CountUp value={s.value} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/* ===================================================================== 1 · Work */
function PieceImage({ piece, className }: { piece: WorkPiece; className?: string }) {
  const r = piece.radius * 100;
  return (
    <img
      className={className}
      src={piece.src}
      width={piece.width}
      height={piece.height}
      alt={piece.alt}
      loading="lazy"
      decoding="async"
      style={{ borderRadius: `${r}% / ${(r * piece.width) / piece.height}%` }}
    />
  );
}

export function Work({ onOpen }: { onOpen: Open }) {
  return (
    <section className="floor floor--work" id="work" aria-labelledby="work-title">
      <Window shot="work" />
      <div className="panel" data-shot="work" data-reveal>
        <Eyebrow level="1" name="Archive">
          Creative output
        </Eyebrow>
        <h2 className="title" id="work-title">
          Content with <em>a point of view.</em>
        </h2>
        <p className="lede">Original campaign graphics, educational posts, announcements, and community content created across project collaborations.</p>
        <p className="body">Five pieces stand in the archive. Select one to see it whole.</p>
      </div>

      <ol className="pieces">
        {WORKS.map((w, i) => (
          <li key={w.id} className="piece" data-shot={`work-${i}`}>
            <Window shot={`work-${i}`} />
            <article className="panel panel--piece" data-reveal>
              <p className="piece__index mono">
                {String(i + 1).padStart(2, "0")} / {String(WORKS.length).padStart(2, "0")} · {w.kind}
              </p>
              <h3 className="piece__title">{w.title}</h3>
              <p className="body">{w.note}</p>
              <button type="button" className="piece__open" onClick={() => onOpen(WORKS, i, "Featured")} aria-label={`View “${w.title}” full size`} data-cursor="view">
                <PieceImage piece={w} className="piece__thumb" />
                <span className="pill pill--ghost pill--small">
                  View the piece <Arrow />
                </span>
              </button>
            </article>
          </li>
        ))}
      </ol>

      <DesignReel onOpen={onOpen} />

      <div className="collabs" data-shot="collabs" data-shot-p="collabs">
        <div className="collabs__head" data-reveal>
          <p className="eyebrow mono">
            <span className="eyebrow__level">Selected collaborations</span>
          </p>
          <h3 className="title title--small">
            Work that <em>moves people.</em>
          </h3>
          <p className="body">A selection of community, content, and growth contributions across digital and Web3 projects.</p>
        </div>
        <ul className="cards">
          {COLLABORATIONS.map((c) => (
            <li key={c.name} className="card" data-reveal>
              <div className="card__top">
                {c.logo ? <img className="card__logo" src={c.logo} alt={`${c.name} mark`} width={48} height={48} loading="lazy" /> : <span className="card__logo card__logo--text mono">{c.badge}</span>}
                <span className="mono card__cat">{c.category}</span>
                <span className="card__badge mono">{c.badge}</span>
              </div>
              <h4 className="card__name">{c.name}</h4>
              <p className="card__tagline">
                {c.tagline[0]} <em>{c.tagline[1]}</em>
              </p>
              <p className="card__tags mono">{c.tags}</p>
              <p className="card__highlight">{c.highlight}</p>
              <p className="body">{c.text}</p>
              <p className="card__label mono">{c.label}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ===================================================================== 2 · Capabilities */
export function Capabilities({ reduced }: { reduced: boolean }) {
  return (
    <section className="floor floor--capabilities" id="capabilities" aria-labelledby="cap-title">
      <Window shot="capabilities" />
      <div className="panel panel--services" data-shot="capabilities" data-reveal>
        <Eyebrow level="2" name="Studio">
          What I bring
        </Eyebrow>
        <h2 className="title" id="cap-title">
          Useful skills. <em>Real follow-through.</em>
        </h2>
        <p className="lede">Flexible support across the work that keeps a business organized, visible, and connected to its audience.</p>
        <ol className="services">
          {SERVICES.map((s) => (
            <li key={s.num}>
              <p className="mono services__num">
                {s.num} / {s.area}
              </p>
              <h3>{s.title}</h3>
              <p className="body">{s.text}</p>
              <LogoRow names={s.more} size="sm" />
            </li>
          ))}
        </ol>
      </div>
      <ul className="vignettes" aria-label="What the work looks like day to day">
        <li className="vignette" data-reveal>
          <p className="mono vignette__k">01 / Operations · Today</p>
          <ol className="today">
            {TODAY.map((t) => (
              <li key={t.task}>
                <span className="today__tick" aria-hidden="true" />
                <span>{t.task}</span>
                <span className="mono">{t.time}</span>
              </li>
            ))}
          </ol>
        </li>
        <li className="vignette" data-reveal>
          <p className="mono vignette__k">02 / People · Community</p>
          <ul className="chat">
            {CHAT.map((c) => (
              <li key={c.text} className={`chat__msg chat__msg--${c.who}`}>
                {c.mark ? (
                  <span className="chat__mark" aria-hidden="true">
                    {c.mark}
                  </span>
                ) : null}
                <span>{c.text}</span>
              </li>
            ))}
          </ul>
        </li>
        <li className="vignette" data-reveal>
          <p className="mono vignette__k">03 / Presence · Content calendar</p>
          <div className="calendar" aria-hidden="true">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d, i) => (
              <span key={d} className={i % 3 === 0 ? "is-on" : i % 3 === 1 ? "is-half" : ""}>
                {d}
              </span>
            ))}
          </div>
          <Marquee items={CALENDAR} speed={18} className="marquee--small" />
        </li>
        <li className="vignette" data-reveal>
          <p className="mono vignette__k">04 / Ambassador · Web3</p>
          <ul className="badges">
            {COLLABORATIONS.map((c) => (
              <li key={c.name}>
                <span>{c.name}</span>
                <b className="mono">{c.badge}</b>
              </li>
            ))}
          </ul>
        </li>
      </ul>
      <Toolkit reduced={reduced} />
    </section>
  );
}

/* ===================================================================== 3 · Workflow */
export function Workflow() {
  return (
    <section className="floor floor--workflow" id="workflow" aria-labelledby="flow-title">
      <Window shot="workflow" />
      <div className="flow" data-shot="workflow">
        <div className="panel panel--wide" data-reveal>
          <Eyebrow level="3" name="Process">
            How I work
          </Eyebrow>
          <h2 className="title" id="flow-title">
            From idea <em>to momentum.</em>
          </h2>
          <p className="lede">A simple loop that keeps the work clear and moving: from your project, to real momentum.</p>
        </div>
        <ol className="steps" data-reveal>
          {WORKFLOW.map((s) => (
            <li key={s.num}>
              <p className="mono steps__num">{s.num}</p>
              <h3>{s.title}</h3>
              <p className="body">{s.text}</p>
              <LogoRow names={s.logos} size="sm" />
            </li>
          ))}
        </ol>
      </div>
      <div className="panel panel--center handled" data-reveal>
        <p className="title title--small">
          Good work. <em>Handled.</em>
        </p>
        <p className="body">Clear systems, consistent communication, and creative support that moves projects forward.</p>
      </div>
    </section>
  );
}

/* ===================================================================== 4 · Records */
export function Records({ onOpen }: { onOpen: Open }) {
  return (
    <section className="floor floor--records" id="records" aria-labelledby="rec-title">
      <Window shot="records" />
      <div className="panel" data-shot="records" data-reveal>
        <Eyebrow level="4" name="Records">
          Learning &amp; development
        </Eyebrow>
        <h2 className="title" id="rec-title">
          Built on <em>continuous learning.</em>
        </h2>
        <p className="lede">Formal training across virtual assistance, community management, social media, and digital marketing.</p>
        <ol className="training">
          {TRAINING.map((t) => (
            <li key={t.course}>
              <p className="mono">{t.dates}</p>
              <h3>
                {t.school} — {t.course}
              </h3>
            </li>
          ))}
        </ol>
      </div>
      <ProofGallery onOpen={onOpen} />
      <div className="words" data-reveal>
        <p className="eyebrow mono">
          <span className="eyebrow__level">Words from collaborators</span>
        </p>
        <p className="title title--small">
          Good work gets <em>remembered.</em>
        </p>
        <div className="quotes">
          {TESTIMONIALS.map((q) => (
            <figure key={q.name} className="quote">
              <blockquote>
                <p>“{q.quote}”</p>
              </blockquote>
              <figcaption>
                <span className="quote__mark" aria-hidden="true">
                  {q.name.replace("@", "").slice(0, 1)}
                </span>
                <span>
                  <b>{q.name}</b>
                  <span className="mono">{q.role}</span>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ===================================================================== R · Contact */
function CopyButton({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="copy mono"
      aria-label={`Copy ${label}`}
      onClick={() => {
        navigator.clipboard?.writeText(value).then(
          () => {
            setDone(true);
            setTimeout(() => setDone(false), 1600);
          },
          () => undefined,
        );
      }}
    >
      {done ? "Copied" : "Copy"}
    </button>
  );
}

export function Contact({ onGo }: { onGo: Go }) {
  return (
    <section className="floor floor--contact" id="contact" aria-labelledby="contact-title">
      <Window shot="contact" />
      <div className="panel panel--center" data-shot="contact" data-reveal>
        <Eyebrow level="R" name="Rooftop">
          Have something in motion?
        </Eyebrow>
        <h2 className="title title--big" id="contact-title">
          Let’s make <em>it happen.</em>
        </h2>
        <p className="lede">Need dependable support for your operations, content, or community? Let’s talk about what you’re building and where I can help.</p>
        <ul className="contacts">
          {CONTACTS.map((c) => (
            <li key={c.label}>
              <span className="mono contacts__label">
                {c.logo ? <LogoRow names={[c.logo]} size="sm" /> : <span className="contacts__phone" aria-hidden="true">☎</span>}
                {c.label}
              </span>
              <a href={c.href} target={c.href.startsWith("http") ? "_blank" : undefined} rel={c.href.startsWith("http") ? "noreferrer" : undefined}>
                {c.value} <Arrow />
              </a>
              <CopyButton value={c.value} label={c.label} />
            </li>
          ))}
        </ul>
        <p className="mono availability">
          <span className="chip__dot" aria-hidden="true" /> Open to opportunities · {PROFILE.location}
        </p>
      </div>
      <div className="contact__compose" data-reveal>
        <Composer />
      </div>
      <Marquee items={COMPOSER.marquee} speed={22} className="marquee--big" />
      <footer className="foot mono">
        <span>© 2026 {PROFILE.wordmark}®</span>
        <span>{PROFILE.tagline}</span>
        <a href="#lobby" onClick={(e) => (e.preventDefault(), onGo("lobby"))}>
          Back to the lobby ↓
        </a>
      </footer>
    </section>
  );
}
