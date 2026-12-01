# MEZZANIN — a scroll film

A cinematic, scroll-driven portfolio for **Mezzanin** (also known as ewod): virtual assistance, community management,
social media and Web3 community support, from the Philippines.

The page is one film you scroll through:

| Chapter | What happens |
| --- | --- |
| **Opening** | Real footage that the scroll plays: over a city at blue hour the camera tilts up from the streets to the skyline. The page says who this is in three beats while the giant MEZZANIN wordmark parts to let the skyline through, then the film draws in to a framed picture and the page turns to paper. |
| **Statement** | The headline line, its words lighting up as you read down, and the numbers (2,000+ and 300+ users invited, the Wowearn tenure, 37 tools). |
| **01 About** | Who Mezzanin is, the roles, the belief, beside a loop of hands at work. |
| **02 Work** | The five featured pieces in a gallery that moves sideways as you scroll down (swiped on phones), every design piece in a reel with the full board, and the collaborations (Wowearn, Soil_Farm, Dexifier, LazAI) with their marks, taglines and results. |
| **03 Services** | Four cards that stack as you scroll, each with its footage (a calendar on a tablet, a chat on a phone, a creator filming), the portfolio's own little scenes floating over it (the day's schedule, the community chat, the content calendar), and the logos of the tools that service uses. Web3 has a living network instead of footage. |
| **Toolkit** | All 37 tools and platforms on a sphere you can spin, or as a grid, filtered by tools or platforms. |
| **Reach** | A dotted 3D globe (land from Natural Earth) with the Philippines marked in lime, rings spreading from it and arcs of light leaving it: "From the Philippines, to wherever you are." |
| **04 Process** | Plan, Create, Engage, Report, each with its tools, beside a loop of a plan being written. |
| **05 Proof** | In-person photos, social posts and programme messages, with their boards. |
| **06 Records** | Training (Chaindustry Academy, ALX) and testimonials. |
| **07 Contact** | Over night footage of a city interchange: "Let's make it happen.", every contact with a copy button, and a message composer that writes the email or Telegram message for you. |

Every fact comes from the portfolio at https://mezzaninportfolio.netlify.app/ (the source of truth); nothing is
invented. That site is separate and is not touched.

## Free and open

- **Code:** React, Vite, TypeScript, Lenis (smooth scrolling), three.js (the globe only). All MIT/ISC.
- **Typefaces:** the portfolio's own, self-hosted: Bricolage Grotesque, Instrument Serif, Instrument Sans, DM Mono
  (SIL Open Font License 1.1, `public/licenses/OFL-fonts.txt`).
- **Footage:** [Mixkit](https://mixkit.co/), only clips under the *Mixkit Stock Video Free License* (free for
  commercial and personal use, no attribution required; credited in the footer anyway):
  - Opening: "Movement in a city at night in an aerial shot" (42343)
  - Contact: "Aerial view of city traffic at night" (11)
  - Loops: "Checking the calendar on a tablet" (42629), "Man texting on WhatsApp" (41173), "YouTuber recording
    himself" (41289), "Hands of a woman typing on a laptop keyboard" (42662), "A woman writing in her spiral
    notebook" (42655)
- **Map data:** Natural Earth (public domain), through the `world-atlas` package, at build time only.
- No paid APIs, services or assets.

## Run it

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # type-check and build into dist/
npm run preview   # serve dist/ locally
npm run lint
```

## Where things are

```
src/content/site.ts          every word on the page and every picture with its title and alt text (edit here)
src/content/tools.json       the 37 tools and platforms (logos and colours)
src/content/globe-dots.json  the globe's land dots (from tools/globe-dots.mjs)
src/App.tsx                  the page, chapter by chapter
src/components/Hero.tsx      the opening: the scroll film, the parting wordmark, the three beats
src/components/Chapters.tsx  every chapter after the opening
src/components/              nav and menu, preloader, galleries, toolkit sphere, composer, lightbox, cursor
src/film/scroll.ts           the one scroll clock (Lenis) every scroll-driven piece reads
src/film/frames.ts           the frame player: draws the right frame for the scroll, loading coarse to fine
src/film/Loop.tsx            footage loops: load when near, play in view, still with reduced motion
src/film/globe-scene.ts      the dotted globe (three.js)
src/film/Network.tsx         the Web3 network (2D canvas)
src/styles/                  tokens (paper, ink, lime, type), base styles, the site
public/film/hero/{d,p}/      the opening as 147 frames each: d for wide screens, p for upright screens
public/film/loops/           the loops (H.264) and their still frames
public/media/                every work sample, board, photo, post and programme message from the portfolio
tools/globe-dots.mjs         rebuilds the globe's dots
tools/extract_portfolio.py   copies the portfolio's own media and tool logos into public/
```

### How the footage was made

The clips were graded and cut with ffmpeg. The opening is 21 seconds at 7 frames a second, as WebP frames (1440×810
for wide screens, a 720×1280 upright crop for phones). Each loop is a 4:5 crop that crossfades its end into its
start, so it never shows a seam.

## Performance and accessibility

- The opening's frames load coarse to fine (every 16th frame first), so it can be scrolled at once and sharpens as
  the rest arrive. Phones get the smaller upright frames.
- Loops load only as they come near and play only while in view. three.js loads only when the globe comes near.
- **Reduced motion:** no smooth-scroll weight, the opening rests on its last frame, loops stay on their still frame,
  nothing parts or slides.
- Real, ordered HTML with landmarks and headings, a keyboard-accessible lightbox (Esc, arrows, focus kept inside), a
  menu that closes with Esc, and visible focus. Without WebGL the globe is left out and the chapter stands on its
  words.

## Deploying (free)

- **GitHub Pages** (live at https://mezzcastiler-creator.github.io/Anothertest/): `.github/workflows/deploy.yml` runs on
  every push to `main` and to `claude/eager-bell-t60bkd`; the run on the repository's default branch also publishes.
  The build uses relative paths, so it works under any `https://<user>.github.io/<repo>/`.
- **Link previews** use `public/og.jpg` and the full addresses in `index.html` (`og:url`, `og:image`).
- **Netlify / Cloudflare Pages** (free tiers): build command `npm run build`, publish directory `dist`.
