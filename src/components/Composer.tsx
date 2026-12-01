import { useState } from "react";
import { COMPOSER, CONTACTS } from "../content/site";

// "Tell me what you need": pick one or more, add a note, and the message is written for you, ready to send by
// email or Telegram (nothing is sent from the page itself).

export function Composer() {
  const [picked, setPicked] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const email = CONTACTS.find((c) => c.label === "Email")!.value;
  const telegram = CONTACTS.find((c) => c.label === "Telegram")!.value.replace("@", "");
  const message = [
    "Hi Mezzanin,",
    picked.length ? `I’d like help with: ${picked.join(", ")}.` : "I’d like to talk about a project.",
    note.trim() ? note.trim() : "",
  ]
    .filter(Boolean)
    .join("\n\n");
  const subject = picked.length ? `Project enquiry: ${picked.join(", ")}` : "Project enquiry";
  return (
    <form className="composer" onSubmit={(e) => e.preventDefault()} aria-labelledby="composer-title">
      <h3 id="composer-title" className="composer__title">
        {COMPOSER.title}
      </h3>
      <p className="body">{COMPOSER.text}</p>
      <div className="composer__chips" role="group" aria-label="What do you need?">
        {COMPOSER.options.map((o) => {
          const on = picked.includes(o);
          return (
            <button key={o} type="button" className="chipbtn" aria-pressed={on} onClick={() => setPicked((p) => (on ? p.filter((x) => x !== o) : [...p, o]))}>
              <span aria-hidden="true">{on ? "✓" : "+"}</span> {o}
            </button>
          );
        })}
      </div>
      <label className="composer__note">
        <span className="mono">A note (optional)</span>
        <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What are you building, and where could I help?" />
      </label>
      <div className="composer__send">
        <a className="pill pill--lime" href={`mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`}>
          Send via Email <span aria-hidden="true">↗</span>
        </a>
        <a className="pill pill--ghost" href={`https://t.me/${telegram}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">
          Send via Telegram <span aria-hidden="true">↗</span>
        </a>
      </div>
    </form>
  );
}
