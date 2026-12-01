import * as THREE from "three";
import { toolByName } from "../../content/site";

// The tools' own logos, as app icons, drawn once into one picture (an atlas) that the 3D pieces cut their logo
// chips from: the studio's monoliths carry the tools of each service, the process cards the tools of each step,
// exactly as the portfolio pairs them. Vector logos are drawn at once; raster ones as they arrive.

const CELL = 128;
const COLS = 8;

export interface LogoAtlas {
  texture: THREE.CanvasTexture;
  /** A square plane of `size` showing that tool's icon, or null for a name with no logo. */
  chip(name: string, size: number): THREE.BufferGeometry | null;
}

/** A CSS background (a colour, or a simple linear or radial gradient of hex colours) as a canvas fill. */
function fillFor(ctx: CanvasRenderingContext2D, bg: string, x: number, y: number, s: number): string | CanvasGradient {
  const stops = [...bg.matchAll(/(#[0-9a-fA-F]{3,8})(?:\s+(\d+)%)?/g)];
  if (!bg.includes("gradient") || stops.length < 2) return stops[0]?.[1] ?? bg;
  const g = bg.startsWith("radial")
    ? ctx.createRadialGradient(x + s * 0.3, y + s * 1.07, 0, x + s * 0.3, y + s * 1.07, s * 1.25)
    : ctx.createLinearGradient(x, y, x + s * 0.25, y + s);
  stops.forEach((m, i) => g.addColorStop(m[2] !== undefined ? +m[2] / 100 : i / (stops.length - 1), m[1]));
  return g;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function logoAtlas(names: string[]): LogoAtlas {
  const tools = [...new Set(names)].map((n) => toolByName(n)).filter((t) => t !== undefined);
  const rows = Math.max(1, Math.ceil(tools.length / COLS));
  const canvas = document.createElement("canvas");
  canvas.width = COLS * CELL;
  canvas.height = THREE.MathUtils.ceilPowerOfTwo(rows * CELL);
  const ctx = canvas.getContext("2d")!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const where = new Map<string, [number, number]>();

  tools.forEach((t, i) => {
    const c = i % COLS, r = Math.floor(i / COLS);
    const x = c * CELL + 6, y = r * CELL + 6, s = CELL - 12;
    where.set(t.name, [c, r]);
    // the tile: the tool's own colour (white behind raster logos, ivory behind dark marks), a darker lip below
    roundRect(ctx, x, y + 3, s, s, 28);
    ctx.fillStyle = t.edge ?? "#b9ad98";
    ctx.fill();
    roundRect(ctx, x, y, s, s, 28);
    ctx.fillStyle = fillFor(ctx, t.bg ?? (t.img ? "#ffffff" : "#f4efe4"), x, y, s);
    ctx.fill();
    // a soft sheen across the top, as on a glazed icon
    const sheen = ctx.createLinearGradient(0, y, 0, y + s * 0.6);
    sheen.addColorStop(0, "rgba(255,255,255,0.28)");
    sheen.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = sheen;
    roundRect(ctx, x + 2, y + 2, s - 4, s * 0.55, 26);
    ctx.fill();
    if (t.svg) {
      const [, , vw, vh] = t.svg.viewBox.split(/\s+/).map(Number);
      const k = (s * 0.58) / Math.max(vw, vh);
      ctx.save();
      ctx.translate(x + s / 2 - (vw * k) / 2, y + s / 2 - (vh * k) / 2);
      ctx.scale(k, k);
      ctx.fillStyle = t.fg ?? "#fff";
      t.svg.paths.forEach((d) => ctx.fill(new Path2D(d)));
      ctx.restore();
    } else if (t.img) {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        const k = (s * 0.7) / Math.max(img.width, img.height);
        const w = img.width * k, h = img.height * k;
        ctx.save();
        roundRect(ctx, x, y, s, s, 28);
        ctx.clip();
        ctx.drawImage(img, x + (s - w) / 2, y + (s - h) / 2, w, h);
        ctx.restore();
        texture.needsUpdate = true;
      };
      img.src = t.img;
    }
  });
  texture.needsUpdate = true;

  function chip(name: string, size: number) {
    const at = where.get(name);
    if (!at) return null;
    const [c, r] = at;
    const u0 = (c * CELL + 2) / canvas.width, u1 = ((c + 1) * CELL - 2) / canvas.width;
    const v1 = 1 - (r * CELL + 2) / canvas.height, v0 = 1 - ((r + 1) * CELL - 2) / canvas.height;
    const g = new THREE.PlaneGeometry(size, size);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
    return g;
  }
  return { texture, chip };
}

/** The material the chips are drawn with: the icons as they are, a little brighter than a print, as on a screen. */
export function chipMaterial(atlas: LogoAtlas) {
  return new THREE.MeshBasicMaterial({ map: atlas.texture, color: new THREE.Color(1.12, 1.12, 1.12), alphaTest: 0.5, side: THREE.DoubleSide, fog: false });
}
