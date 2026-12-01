import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  CALENDAR,
  CHAT,
  COLLABORATIONS,
  CONTACTS,
  MARQUEE,
  PROFILE,
  SERVICES,
  STATS,
  TESTIMONIALS,
  TODAY,
  TOOLKIT,
  TRAINING,
  WORKFLOW,
  WORKS,
  type WorkPiece,
} from "../content/site";
import { Globe } from "../film/Globe";
import { Loop } from "../film/Loop";
import { Network } from "../film/Network";
import { REDUCED, onScroll, ramp, through, across } from "../film/scroll";
import { Composer } from "./Composer";
import { DesignReel, ProofGallery, type Open } from "./Galleries";
import { Marquee } from "./Marquee";
import { LogoRow, Toolkit } from "./Toolkit";

// The page after the opening, chapter by chapter. Paper chapters read like an editorial; ink chapters are the
// cinematic ones (services, the toolkit, the globe, contact). Every block is ordinary HTML in reading order, so the
// page works without motion, without WebGL and with a screen reader.

type Go = (id: string) => void;

function Head({ num, label, title, accent, lede, id }: { num: string; label: string; title: string; accent: string; lede?: string; id: string }) {
  return (
    <header className="head" data-reveal>
      <p className="label head__label">
        <span className="head__num">{num}</span>
        <span className="head__rule" aria-hidden="true" />
        {label}
      </p>
      <h2 className="display head__title" id={id}>
        {title} <em className="serif">{accent}</em>
      </h2>
      {lede ? <p className="lede head__lede">{lede}</p> : null}
    </header>
  );
}

function CountUp({ value }: { value: string }) {
  const m = value.match(/^([\d,]+)(\+?)$/);
  const target = m ? parseInt(m[1].replace(/,/g, ""), 10) : 0;
  const [n, setN] = useState(m && !REDUCED ? 0 : -1);
  const el = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!m || REDUCED || !el.current) return;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const step = (now: number) => {
        const k = Math.min(1, (now - t0) / 1800);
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
    // (once)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <span ref={el}>{n < 0 ? value : `${n.toLocaleString("en-US")}${m?.[2] ?? ""}`}</span>;
}

/* ============================================================================================== the statement */
export function Statement() {
  const box = useRef<HTMLDivElement>(null);
  const words = PROFILE.heroLine.split(" ");
  useEffect(() => {
    if (REDUCED) return;
    const el = box.current!;
    const spans = [...el.querySelectorAll<HTMLSpanElement>(".statement__w")];
    return onScroll((_y, vh) => {
      const p = ramp(0.12, 0.62, across(el, vh));
      spans.forEach((s, i) => {
        const at = i / spans.length;
        s.style.opacity = (0.16 + 0.84 * ramp(at - 0.06, at + 0.02, p)).toFixed(3);
      });
    });
  }, []);
  return (
    <section className="chapter tone-paper statement" aria-label="What I do">
      <div className="statement__text" ref={box}>
        <p className="label statement__label">
          {PROFILE.name} <span aria-hidden="true">·</span> also known as {PROFILE.alias} <span aria-hidden="true">·</span> {PROFILE.location}
        </p>
        <p className="statement__line">
          {words.map((w, i) => (
            <span className="statement__w" key={i}>
              {w}{" "}
            </span>
          ))}
        </p>
      </div>
      <ul className="stats" data-reveal>
        {STATS.map((s) => (
          <li key={s.label}>
            <b className="display">
              <CountUp value={s.value} />
            </b>
            <span className="label">{s.label}</span>
          </li>
        ))}
        <li>
          <b className="display">{TOOLKIT.length}</b>
          <span className="label">Tools and platforms</span>
        </li>
      </ul>
    </section>
  );
}

/* ================================================================================================== about */
export function About() {
  return (
    <section className="chapter tone-paper about" id="about" aria-labelledby="about-title">
      <Head num="01" label="About" id="about-title" title="A steady hand" accent="behind the scenes." />
      <div className="about__grid">
        <figure className="about__media frame" data-reveal>
          <Loop name="about" label="Hands typing on a laptop keyboard" />
          <figcaption className="label">
            <span className="chip__dot" aria-hidden="true" /> {PROFILE.status}
          </figcaption>
        </figure>
        <div className="about__text" data-reveal>
          <p className="about__intro">{PROFILE.intro}</p>
          {PROFILE.bio.map((b) => (
            <p className="body" key={b.slice(0, 20)}>
              {b}
            </p>
          ))}
          <ul className="about__roles">
            {PROFILE.roles.map((r) => (
              <li key={r} className="label">
                {r}
              </li>
            ))}
          </ul>
          <blockquote className="about__belief serif">“{PROFILE.belief}”</blockquote>
        </div>
      </div>
    </section>
  );
}

/* =================================================================================================== work */
function Featured({ onOpen }: { onOpen: Open }) {
  const wrap = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = wrap.current!, tr = track.current!;
    const wide = matchMedia("(min-width: 900px) and (min-aspect-ratio: 1/1)");
    let off: (() => void) | null = null;
    const setup = () => {
      off?.();
      off = null;
      el.style.height = "";
      tr.style.transform = "";
      if (!wide.matches || REDUCED) return;
      // the gallery moves sideways as the page scrolls down: the section is as tall as the gallery is wide
      const size = () => {
        const extra = Math.max(0, tr.scrollWidth - innerWidth);
        el.style.height = `${extra + innerHeight}px`;
        return extra;
      };
      let extra = size();
      const ro = new ResizeObserver(() => (extra = size()));
      ro.observe(tr);
      const stop = onScroll((y, vh) => {
        tr.style.transform = `translate3d(${(-through(el, y, vh) * extra).toFixed(1)}px, 0, 0)`;
      });
      off = () => {
        stop();
        ro.disconnect();
      };
    };
    setup();
    wide.addEventListener("change", setup);
    return () => {
      wide.removeEventListener("change", setup);
      off?.();
    };
  }, []);
  return (
    <div className="featured" ref={wrap}>
      <div className="featured__stage">
        <div className="featured__track" ref={track}>
          <div className="featured__intro">
            <p className="label">Featured · {WORKS.length} pieces</p>
            <p className="featured__big display">
              Five pieces, <em className="serif">up close.</em>
            </p>
            <p className="body">Original campaign graphics, educational posts, announcements, and community content created across project collaborations.</p>
          </div>
          {WORKS.map((w, i) => (
            <FeaturedCard key={w.id} piece={w} index={i} onOpen={() => onOpen(WORKS, i, "Featured")} />
          ))}
        </div>
      </div>
    </div>
  );
}

function FeaturedCard({ piece, index, onOpen }: { piece: WorkPiece; index: number; onOpen: () => void }) {
  const r = piece.radius * 100;
  const wide = piece.width > piece.height;
  return (
    <button type="button" className={`fcard${wide ? " fcard--wide" : ""}`} onClick={onOpen} data-cursor="view" aria-label={`View “${piece.title}”`}>
      <span className="fcard__img">
        <img
          src={piece.src}
          width={piece.width}
          height={piece.height}
          alt={piece.alt}
          loading="lazy"
          decoding="async"
          style={{ borderRadius: r ? `${r}% / ${(r * piece.width) / piece.height}%` : undefined }}
        />
      </span>
      <span className="fcard__cap">
        <span className="label">
          {String(index + 1).padStart(2, "0")} / {String(WORKS.length).padStart(2, "0")} · {piece.kind}
        </span>
        <b>{piece.title}</b>
        <span className="fcard__note">{piece.note}</span>
      </span>
    </button>
  );
}

export function Work({ onOpen }: { onOpen: Open }) {
  return (
    <section className="chapter tone-paper work" id="work" aria-labelledby="work-title">
      <Head num="02" label="Selected work" id="work-title" title="Content with" accent="a point of view." />
      <Featured onOpen={onOpen} />
      <div className="work__more">
        <DesignReel onOpen={onOpen} />
      </div>
      <div className="collabs">
        <div className="collabs__head" data-reveal>
          <p className="label">Selected collaborations</p>
          <h3 className="display collabs__title">
            Programs I’ve <em className="serif">grown with.</em>
          </h3>
        </div>
        <ol className="collabs__list">
          {COLLABORATIONS.map((c, i) => (
            <li className="collab" key={c.name} data-reveal>
              <span className="collab__num label">{String(i + 1).padStart(2, "0")}</span>
              <span className="collab__mark">
                {c.logo ? <img src={c.logo} alt={`${c.name} logo`} width={64} height={64} loading="lazy" /> : <span className="collab__badge label">{c.badge}</span>}
              </span>
              <span className="collab__name">
                <b className="display">{c.name}</b>
                <span className="serif">
                  {c.tagline[0]} {c.tagline[1]}
                </span>
              </span>
              <span className="collab__meta">
                <span className="label">
                  {c.category} · {c.tags}
                </span>
                <span className="collab__hl">{c.highlight}</span>
                <span className="body">{c.text}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* =============================================================================================== services */
function Today() {
  return (
    <div className="float float--today" aria-hidden="true">
      <p className="label">Today</p>
      <ul>
        {TODAY.map((t) => (
          <li key={t.task}>
            <span className="label">{t.time}</span>
            {t.task}
            <i>✓</i>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Chat() {
  return (
    <div className="float float--chat" aria-hidden="true">
      {CHAT.map((m, i) => (
        <p key={i} className={`bubble bubble--${m.who}`} style={{ ["--i" as string]: i }}>
          {m.mark ? <span className="bubble__mark">{m.mark}</span> : null}
          {m.text}
        </p>
      ))}
    </div>
  );
}

function Calendar() {
  const days = ["Mon", "Tue", "Wed", "Thu"];
  return (
    <div className="float float--calendar" aria-hidden="true">
      <p className="label">Content calendar</p>
      <ul>
        {CALENDAR.map((c, i) => (
          <li key={c}>
            <span className="label">{days[i]}</span>
            <b>{c}</b>
            <i style={{ ["--w" as string]: `${55 + ((i * 17) % 40)}%` }} />
          </li>
        ))}
      </ul>
    </div>
  );
}

const MEDIA: { loop?: string; label: string; extra: ReactNode }[] = [
  { loop: "va", label: "Planning a schedule on a tablet calendar", extra: <Today /> },
  { loop: "community", label: "Replying to messages in a chat on a phone", extra: <Chat /> },
  { loop: "social", label: "A creator recording himself on camera", extra: <Calendar /> },
  { label: "A network of people, linked", extra: null },
];

export function Services() {
  return (
    <section className="chapter tone-ink services" id="services" aria-labelledby="services-title">
      <Head
        num="03"
        label="Services"
        id="services-title"
        title="Useful skills."
        accent="Real follow-through."
        lede="Flexible support across the work that keeps a business organized, visible, and connected to its audience."
      />
      <ol className="svcs">
        {SERVICES.map((s, i) => {
          const m = MEDIA[i];
          return (
            <li className="svc" key={s.title} style={{ ["--i" as string]: i }}>
              <article className="svc__card">
                <div className="svc__text">
                  <p className="label svc__area">
                    <span className="svc__num display">{s.num}</span> {s.area}
                  </p>
                  <h3 className="display svc__title">{s.title}</h3>
                  <p className="body svc__body">{s.text}</p>
                  <LogoRow names={[...new Set([...s.logos, ...s.more])]} />
                </div>
                <div className={`svc__media frame${m.loop ? "" : " svc__media--net"}`}>
                  {m.loop ? <Loop name={m.loop} label={m.label} /> : <Network />}
                  {m.loop ? null : (
                    <div className="svc__web3">
                      <LogoRow names={s.more} />
                      <p className="label">Campaigns · Education · Onboarding</p>
                    </div>
                  )}
                  {m.extra}
                </div>
              </article>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/* ================================================================================================ toolkit */
export function ToolkitChapter() {
  return (
    <section className="chapter tone-ink toolkit-chapter" id="toolkit" aria-label="Tools and platforms">
      <Toolkit reduced={REDUCED} />
    </section>
  );
}

/* ================================================================================================== reach */
export function Reach() {
  return (
    <section className="chapter tone-ink reach" id="reach" aria-labelledby="reach-title">
      <div className="reach__globe">
        <Globe />
      </div>
      <div className="reach__text" data-reveal>
        <p className="label head__label">
          <span className="chip__dot" aria-hidden="true" /> Based in the {PROFILE.location}
        </p>
        <h2 className="display reach__title" id="reach-title">
          From the Philippines, <em className="serif">to wherever you are.</em>
        </h2>
        <p className="lede">Independent support, open to opportunities — for teams and communities wherever they work.</p>
        <dl className="reach__facts">
          <div>
            <dt className="label">Services</dt>
            <dd className="display">{SERVICES.length}</dd>
          </div>
          <div>
            <dt className="label">Tools &amp; platforms</dt>
            <dd className="display">{TOOLKIT.length}</dd>
          </div>
          <div>
            <dt className="label">Courses completed</dt>
            <dd className="display">{TRAINING.length}</dd>
          </div>
          <div>
            <dt className="label">Users invited (Wowearn)</dt>
            <dd className="display">2,000+</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

/* ================================================================================================ process */
export function Process() {
  return (
    <section className="chapter tone-paper process" id="process" aria-labelledby="process-title">
      <Head num="04" label="How I work" id="process-title" title="From idea" accent="to momentum." lede="A simple loop that keeps the work clear and moving: from your project, to real momentum." />
      <div className="process__grid">
        <figure className="process__media frame" data-reveal>
          <Loop name="plan" label="Writing a plan in a spiral notebook" />
        </figure>
        <ol className="steps">
          {WORKFLOW.map((s) => (
            <li className="step" key={s.num} data-reveal>
              <span className="step__num display">{s.num}</span>
              <div>
                <h3 className="display step__title">{s.title}</h3>
                <p className="body">{s.text}</p>
                <LogoRow names={s.logos} size="sm" />
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ================================================================================================== proof */
export function Proof({ onOpen }: { onOpen: Open }) {
  return (
    <section className="chapter tone-paper proof-chapter" id="proof" aria-label="Proof in practice">
      <ProofGallery onOpen={onOpen} />
    </section>
  );
}

/* ================================================================================================ records */
export function Records() {
  return (
    <section className="chapter tone-paper records" id="records" aria-labelledby="records-title">
      <Head num="06" label="Learning & development" id="records-title" title="Built on" accent="continuous learning." lede="Formal training across virtual assistance, community management, social media, and digital marketing." />
      <ol className="training">
        {TRAINING.map((t) => (
          <li key={t.course} data-reveal>
            <span className="label">{t.dates}</span>
            <b className="display">{t.course}</b>
            <span className="training__school">{t.school}</span>
          </li>
        ))}
      </ol>
      <div className="quotes">
        <p className="label">Kind words</p>
        {TESTIMONIALS.map((q) => (
          <figure className="quote" key={q.name} data-reveal>
            <blockquote className="serif">“{q.quote}”</blockquote>
            <figcaption>
              <b>{q.name}</b>
              <span className="label">{q.role}</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

/* ================================================================================================ contact */
function CopyButton({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="copy label"
      aria-label={`Copy ${label}`}
      onClick={() =>
        navigator.clipboard?.writeText(value).then(
          () => {
            setDone(true);
            setTimeout(() => setDone(false), 1600);
          },
          () => undefined,
        )
      }
    >
      {done ? "Copied" : "Copy"}
    </button>
  );
}

export function Contact({ onGo }: { onGo: Go }) {
  return (
    <section className="chapter tone-ink contact" id="contact" aria-labelledby="contact-title">
      <div className="contact__film" aria-hidden="true">
        <ContactLoop />
        <div className="contact__shade" />
      </div>
      <div className="contact__inner">
        <p className="label head__label">
          <span className="head__num">07</span>
          <span className="head__rule" aria-hidden="true" />
          Have something in motion?
        </p>
        <h2 className="display contact__title" id="contact-title">
          Let’s make <em className="serif">it happen.</em>
        </h2>
        <p className="lede">Need dependable support for your operations, content, or community? Let’s talk about what you’re building and where I can help.</p>
        <div className="contact__grid">
          <ul className="contacts">
            {CONTACTS.map((c) => (
              <li key={c.label}>
                <span className="contacts__label label">
                  {c.logo ? <LogoRow names={[c.logo]} size="sm" /> : <span className="contacts__phone" aria-hidden="true">☎</span>}
                  {c.label}
                </span>
                <a href={c.href} target={c.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">
                  {c.value} <span aria-hidden="true">↗</span>
                </a>
                <CopyButton value={c.value} label={c.label} />
              </li>
            ))}
          </ul>
          <Composer />
        </div>
        <p className="label contact__avail">
          <span className="chip__dot" aria-hidden="true" /> Open to opportunities · {PROFILE.location}
        </p>
      </div>
      <Marquee items={MARQUEE} className="contact__marquee" speed={46} />
      <footer className="footer">
        <span className="display footer__word">{PROFILE.wordmark}</span>
        <span className="footer__tag">{PROFILE.tagline}</span>
        <span className="label footer__credits">
          Footage: Mixkit (free license) · Type: SIL Open Font License · Tool and project logos belong to their owners
        </span>
        <a className="label footer__top" href="#top" onClick={(e) => (e.preventDefault(), onGo("top"))}>
          Back to top ↑
        </a>
      </footer>
    </section>
  );
}

function ContactLoop() {
  const [upright] = useState(() => matchMedia("(max-aspect-ratio: 1/1)").matches);
  return <Loop name={upright ? "contact-p" : "contact"} label="" className="contact__video" />;
}
