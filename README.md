# MEZZANIN — The Immersive Creative Archive

An immersive, scroll-driven 3D portfolio for **Mezzanin** (also known as ewod): virtual assistance, community
management, social media and Web3 community support.

The site is one building. Scrolling rides an elevator up a tall atrium of floating floors, and each floor holds one
part of the story:

| Floor | Section | Set piece in 3D |
| --- | --- | --- |
| **G** Lobby | Introduction | The MEZZANIN wordmark, extruded from the brand display face, rising out of a polished floor |
| **M** Mezzanine | About — "a steady hand behind the scenes" | The brand mark (the M disc) ringed by a lime arc that fills with scroll progress |
| **1** Archive | Creative output and selected collaborations | Five curated work samples on stands; hover tilts them, click opens them full size |
| **2** Studio | Capabilities and toolkit | Four floating modules, one per service, that lift under the pointer |
| **3** Process | Workflow | A light path from "your project" through Plan, Create, Engage, Report to real momentum |
| **4** Records | Training and testimonials | A stair of four steps, one per course |
| **R** Rooftop | Contact | A halo over the open roof that completes as you arrive |

Everything is free and open source: React, Vite, TypeScript, three.js and GSAP, with the portfolio's own OFL typefaces
self-hosted. No paid APIs, assets or services. The architecture, materials, light and atmosphere are procedural (no
texture downloads); the only images are the five curated work samples (~100 KB in total).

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
src/content/site.ts          every word on the page, and the five work samples (edit here)
src/components/              the copy layer: sections, nav + elevator, preloader doors, lightbox, callouts
src/styles/                  tokens (brand colours, fonts), global type, section layouts and breakpoints
src/engine/index.ts          the one render loop: scroll → camera → scene → lens
src/engine/rig.ts            the camera path: one shot per block of copy (SHOTS), lens shift, phone fitting
src/engine/scroll.ts         maps the page's scroll onto the camera path (elements with data-shot="…")
src/engine/world/            the building, the set pieces of each floor, the air (haze, light shaft, dust)
src/engine/materials.ts      procedural stone, the mirrored lobby floor, letter surfaces, lines of light
src/engine/post.ts           the lens: HDR bloom, motion "rush", vignette, grain, tone mapping
src/engine/quality.ts        quality tiers and the frame-rate monitor
src/engine/pins.ts           callouts pinned to 3D points, and pointer picking
tools/extract_glyphs.py      rebuilds src/engine/data/glyphs.json from the brand display font
public/works/                the five curated work samples
```

### Editing content

All copy is in `src/content/site.ts`. To change a work sample, replace its file in `public/works/` and update its entry
in `WORKS` (size, a short factual title and note, and alt text). `radius` is the rounded corner already baked into the
file, as a share of its width: it is masked when shown, never cropped.

### How the scroll drives the camera

Blocks of copy carry `data-shot="name"` (wide screens) and `data-shot-p="name"` (phones and upright screens, where each
shot gets a clear "window" before its copy). When that block's middle reaches the middle of the window, the camera is
exactly on the shot of the same name in `SHOTS` (`src/engine/rig.ts`). Between shots it follows one smooth curve, eased
so it lingers on each shot. Moving copy around therefore never breaks the timing.

## Performance and accessibility

- **Adaptive quality.** Four tiers (`src/engine/quality.ts`) set resolution, multisampling, bloom, the floor mirror,
  shadows and dust. Computers start high, tablets in the middle, phones lower. A tier that misses frames steps down
  and never back up. Add `?q=0` … `?q=3` to the address to fix a tier.
- **One loop.** It renders at half rate when nothing moves, lowers resolution on slow machines, recovers from a lost
  GPU context, and draws only the floors near the camera.
- **Lazy 3D.** three.js and GSAP load in their own chunk after the copy has painted.
- **Reduced motion.** With `prefers-reduced-motion`, the opening is skipped, the camera follows the scroll without
  easing, and drift, dust motion and the motion smear are off.
- **No WebGL 2.** The page stays a complete document over a still backdrop, with the work samples shown inline.
- **Accessible markup.** Everything is real, ordered HTML with landmarks and headings, a keyboard-accessible
  lightbox (Esc, arrow keys, focus kept inside) and floor buttons.

## Deploying (free)

- **GitHub Pages** (live at https://mezzcastiler-creator.github.io/Anothertest/): `.github/workflows/deploy.yml` builds
  and publishes on every push to `main`, or by hand from the Actions tab ("Run workflow"). Pages only accepts deploys
  from the branch its `github-pages` environment allows, which is the repository's default branch: keep the default
  branch set to `main` (Settings → General → Default branch). The build uses relative paths, so it works under any
  `https://<user>.github.io/<repo>/`.
- **Link previews** use `public/og.jpg` and the full addresses in `index.html` (`og:url`, `og:image`); update both if
  the site moves to another address.
- **Netlify / Cloudflare Pages** (free tiers): build command `npm run build`, publish directory `dist`.

This project is separate from the existing portfolio at https://mezzaninportfolio.netlify.app/, which it does not
touch.

## Credits

- Typefaces: Bricolage Grotesque, Instrument Sans, Instrument Serif and DM Mono, all under the SIL Open Font License 1.1
  (`public/licenses/OFL-fonts.txt`).
- three.js (MIT), GSAP (free standard license), React (MIT), Vite (MIT).
- Two published build prompts were studied as technical references. The code here was written for this project and
  reimplements some of their techniques in its own way (a scroll-scrubbed camera flight, an HDR lens pass with a bloom
  chain, adaptive quality tiers, GSAP timelines seeked from one loop, pinned callouts, spring hovers). None of their
  scenes, models, art, film, sound or assets are used.
