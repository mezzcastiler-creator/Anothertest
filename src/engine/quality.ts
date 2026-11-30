// How much is drawn, fitted to the machine.
//
// Each tier, from the finest:
//   pixels   the most points the 3D picture may hold (millions); the canvas is scaled to fit, never past 2× CSS pixels
//   samples  multisampling of the scene picture (smooth edges)
//   bloom    the glow around bright things (levels of the blur chain; 0 = off)
//   mirror   the polished lobby floor reflects the room (one more drawing of the scene, at half size)
//   shadows  the skylight casts shadows (fixed at start: switching them later rebuilds every shader)
//   dust     how many motes float in the atrium
//   octaves  detail of the procedural stone grain
// A computer starts on the first, a tablet on the second, a phone on the third. While the site runs, a tier
// that misses frames steps down (never back up, so it does not hunt). ?q=0…3 fixes the tier.

export interface Tier {
  pixels: number;
  samples: number;
  bloom: number;
  mirror: boolean;
  shadows: boolean;
  dust: number;
  octaves: number;
  grain: boolean;
}

export const TIERS: Tier[] = [
  { pixels: 4.2, samples: 4, bloom: 5, mirror: true, shadows: true, dust: 1800, octaves: 3, grain: true },
  { pixels: 2.6, samples: 4, bloom: 5, mirror: false, shadows: true, dust: 1300, octaves: 3, grain: true },
  { pixels: 1.5, samples: 2, bloom: 4, mirror: false, shadows: false, dust: 800, octaves: 2, grain: true },
  { pixels: 0.85, samples: 0, bloom: 0, mirror: false, shadows: false, dust: 450, octaves: 1, grain: false },
];

export function initialTier(): { index: number; fixed: boolean } {
  const asked = new URLSearchParams(location.search).get("q");
  if (asked !== null && asked !== "" && TIERS[+asked]) return { index: +asked, fixed: true };
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const small = Math.min(screen.width, screen.height) < 600;
  const cores = navigator.hardwareConcurrency || 4;
  if (small) return { index: 2, fixed: false };
  if (!fine) return { index: 1, fixed: false };
  return { index: cores <= 4 ? 1 : 0, fixed: false };
}

/** Watches real frame intervals; reports when the current tier should step down. */
export class PaceMonitor {
  private slow = 0;
  private skip = 45;
  check(interval: number, busy: boolean): boolean {
    if (!busy || interval > 0.25) return false; // a tab held back by the browser, or nothing moving: not a slow drawing
    if (this.skip > 0) {
      this.skip--;
      return false;
    }
    if (interval > 1 / 38) this.slow += interval;
    else this.slow = Math.max(0, this.slow - interval * 0.6);
    if (this.slow > 1.6) {
      this.slow = 0;
      this.skip = 60;
      return true;
    }
    return false;
  }
}
