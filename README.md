# MEZZANIN — The Immersive Creative Archive

An immersive, scroll-driven 3D portfolio for **Mezzanin** (also known as ewod): virtual assistance, community
management, social media and Web3 community support.

The site is one building. Scrolling rides an elevator up a tall atrium of floating floors, and each floor holds one
part of the story:

| Floor | Section | Set piece in 3D |
| --- | --- | --- |
| **G** Lobby | Introduction | The MEZZANIN wordmark (ivory stone, champagne sides) rising out of a polished floor, before a deep fluted wall with a gold light cove |
| **M** Mezzanine | About — "a steady hand behind the scenes" | The brand mark on a limestone plinth, a bronze rim and a lime arc that fills with scroll progress, before a reeded bronze wall |
| **1** Archive | Creative output and selected collaborations | Five curated works in champagne frames with ivory mounts on limestone pedestals, under bronze picture lights, before an emerald gallery wall; hover lifts and lights a work, click opens it |
| **2** Studio | Capabilities and toolkit | Four smoked, iridescent glass monoliths in champagne frames, one per service, each floating over a pad of light inside two turning rings, with that service's tools (their real logos, as the portfolio pairs them) circling it in a helix; under the pointer a monolith lifts and its tools open out |
| **3** Process | Workflow | A lime path of light from "your project" through Plan, Create, Engage, Report to real momentum, each card carrying the logos of the tools used in that step |
| **4** Records | Training and testimonials | A pale limestone stair with bronze nosings, one step per course, before an umber travertine wall |
| **R** Rooftop | Contact | A champagne and lime halo over the open roof, under a twilight sky, that completes as you arrive |

Every floor shares one architecture: polished stone-terrazzo floors with bronze fascias and champagne nosings, fluted
columns with bronze bases and capitals, coffered ceilings with a recessed light panel in every coffer, smoked-glass
balustrades round the void, and ceiling fixtures whose beams fall through the haze. The building is alive: lines of
light set into each feature wall carry that floor's colours slowly upwards, pulses of light run round the edges of the
floors, and a ring of titanium fins outside each has a line of light that a pulse climbs now and then. The roof is a
deck inlaid with lines of light that pulse outwards from the void. Round the tower lies a city at dusk: glass towers out
to the horizon (lower nearby, a skyline further off) with lit windows, setbacks, spires, light crowns and beacons,
lit streets far below, lanes of air traffic gliding round the tower, and an aurora over it all. Metal, glass and
polished stone reflect the building itself (each floor's reflections are captured once while the preloader is up). Arriving on a floor, its lights come up and its pieces
come in one after another (a GSAP timeline per floor, reversed when you leave); between floors the camera cranes up
through the opening on a gentle arc.

**The opening.** Bronze elevator doors carry the brand mark, its ring filling in lime as the building loads and the
floors lighting from G to R. The doors part high above the roof: the camera dives down the void on a turning spiral
past every floor (each edge flashing as it passes), comes in low over the lobby through a vortex of gold motes that
fly in and settle on the letters of MEZZANIN, the stone letters materialise behind a line of molten gold, a ring of
light runs out across the polished floor, and the headline rises word by word.

**Everything from the portfolio** is here: the five featured works on pedestals, all fourteen design pieces hung
salon-style on the emerald wall and in a reel (with the full design board), the collaborations with their taglines
and badges, the service scenes (the day's schedule, the community chat, the content calendar), all 37 tools and
platforms on a 3D sphere you can spin (or as a grid, filtered by tools or platforms), the in-person photos, social
posts and programme messages (with their boards), training, testimonials, and the "Tell me what you need" message
composer.

Everything is free and open source: React, Vite, TypeScript, three.js and GSAP, with the portfolio's own OFL typefaces
self-hosted. No paid APIs, assets or services. The architecture, city, materials, light and atmosphere are procedural
(no texture downloads); the only images are the portfolio's own work samples, photos and tool logos.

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
src/content/site.ts          every word on the page, and every picture with its title and alt text (edit here)
src/content/tools.json       the 37 tools and platforms (logos and colours), from tools/extract_portfolio.py
src/content/media.json       the pixel size of every picture in public/media/
src/components/              the copy layer: sections, nav + elevator, preloader doors, lightbox, callouts
src/styles/                  tokens (brand colours, fonts), global type, section layouts and breakpoints
src/engine/index.ts          the one render loop: scroll → camera → scene → lens
src/engine/rig.ts            the camera path: one shot per block of copy (SHOTS), lens shift, phone fitting
src/engine/scroll.ts         maps the page's scroll onto the camera path (elements with data-shot="…")
src/engine/world/            the building, the set pieces of each floor, the air (haze, light shaft, dust)
src/engine/world/future.ts   the living layer: city, streets, air traffic, ceiling panels, wall ribbons, light chases
src/engine/world/logos.ts    the tool logos drawn into one texture, for the logo chips in the studio and process
src/engine/materials.ts      procedural stone, the mirrored lobby floor, letter surfaces, lines of light
src/engine/post.ts           the lens: HDR bloom, anamorphic streak, colour grade, motion "rush", vignette, grain
src/engine/quality.ts        quality tiers and the frame-rate monitor
src/engine/pins.ts           callouts pinned to 3D points, and pointer picking
tools/extract_glyphs.py      rebuilds src/engine/data/glyphs.json from the brand display font
tools/extract_portfolio.py   copies the portfolio's own media and tool logos into public/ (from a saved copy of it)
public/media/                every work sample, board, photo, post and programme message from the portfolio
public/tools/                the raster tool logos
```

### Editing content

All copy is in `src/content/site.ts`. Pictures live in `public/media/`; each has an entry (`WORKS` for the five on
pedestals, `DESIGNS`, `BOARDS`, `PROOF`) with a short factual title, a note and alt text; their pixel sizes are read
from `media.json`. `radius` is the rounded corner already baked into the
file, as a share of its width: it is masked when shown, never cropped.

### How the scroll drives the camera

Blocks of copy carry `data-shot="name"` (wide screens) and `data-shot-p="name"` (phones and upright screens, where each
shot gets a clear "window" before its copy). When that block's middle reaches the middle of the window, the camera is
exactly on the shot of the same name in `SHOTS` (`src/engine/rig.ts`). Between shots it follows one smooth curve, eased
so it lingers on each shot. Moving copy around therefore never breaks the timing.

## Performance and accessibility

- **Adaptive quality.** Four tiers (`src/engine/quality.ts`) set resolution, multisampling, bloom, the floor mirror,
  shadows and dust. Computers start high, tablets in the middle, phones lower (still with 4× multisampling, so
  edges stay smooth). A tier that misses frames steps down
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

- **GitHub Pages** (live at https://mezzcastiler-creator.github.io/Anothertest/): `.github/workflows/deploy.yml` runs on
  every push to `main` and to `claude/eager-bell-t60bkd` (and by hand from the Actions tab). Each run lints and builds;
  the run on whichever of the two is the repository's default branch also publishes, because Pages only accepts
  deploys from the default branch. Changing the default branch later (Settings → General) needs no change to the
  workflow. The build uses relative paths, so it works under any `https://<user>.github.io/<repo>/`.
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
