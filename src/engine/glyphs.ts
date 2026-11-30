import * as THREE from "three";
import data from "./data/glyphs.json";

// Real outlines of the brand display face (Bricolage Grotesque Bold), extracted
// once by tools/extract_glyphs.py, turned into extruded solids here.

interface Glyph {
  advance: number;
  d: string;
}
const GLYPHS = data.glyphs as Record<string, Glyph>;
export const UNITS = data.unitsPerEm;
export const CAP = data.capHeight;

/** The contours of one character, in font units (y up, baseline at 0). */
function contours(ch: string): THREE.Vector2[][] {
  const g = GLYPHS[ch];
  if (!g) throw new Error(`No outline for "${ch}"`);
  const tokens = g.d.match(/[MLQCZ]|-?\d*\.?\d+/g) ?? [];
  const out: THREE.Vector2[][] = [];
  let path: THREE.Path | null = null;
  const num = (i: number) => parseFloat(tokens[i]);
  for (let i = 0; i < tokens.length; ) {
    const t = tokens[i++];
    if (t === "M") {
      path = new THREE.Path();
      path.moveTo(num(i), num(i + 1));
      i += 2;
    } else if (t === "L") {
      path!.lineTo(num(i), num(i + 1));
      i += 2;
    } else if (t === "Q") {
      path!.quadraticCurveTo(num(i), num(i + 1), num(i + 2), num(i + 3));
      i += 4;
    } else if (t === "C") {
      path!.bezierCurveTo(num(i), num(i + 1), num(i + 2), num(i + 3), num(i + 4), num(i + 5));
      i += 6;
    } else if (t === "Z") {
      if (path) out.push(path.getPoints(6));
      path = null;
    }
  }
  return out;
}

function inside(p: THREE.Vector2, poly: THREE.Vector2[]) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}

/** Shapes for one character scaled so its cap height is `cap` units; holes are found by winding and containment. */
export function glyphShapes(ch: string, cap: number): THREE.Shape[] {
  const k = cap / CAP;
  const loops = contours(ch).map((pts) => pts.map((p) => new THREE.Vector2(p.x * k, p.y * k)));
  const areas = loops.map((l) => THREE.ShapeUtils.area(l));
  let big = 0;
  areas.forEach((a, i) => {
    if (Math.abs(a) > Math.abs(areas[big])) big = i;
  });
  const outerSign = Math.sign(areas[big]);
  const shapes: { shape: THREE.Shape; pts: THREE.Vector2[] }[] = [];
  loops.forEach((l, i) => {
    if (Math.sign(areas[i]) === outerSign) shapes.push({ shape: new THREE.Shape(l), pts: l });
  });
  loops.forEach((l, i) => {
    if (Math.sign(areas[i]) === outerSign) return;
    const home = shapes.find((s) => inside(l[0], s.pts)) ?? shapes[0];
    home.shape.holes.push(new THREE.Path(l));
  });
  return shapes.map((s) => s.shape);
}

export const advance = (ch: string, cap: number) => (GLYPHS[ch].advance * cap) / CAP;

/** One extruded character, centred on x (its own advance) and on its depth, standing on y = 0. */
export function glyphGeometry(ch: string, cap: number, depth: number, bevel = 0.03) {
  const geo = new THREE.ExtrudeGeometry(glyphShapes(ch, cap), {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel * 0.8,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.translate(-advance(ch, cap) / 2, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

/** A short string (numerals) as one geometry, centred. */
export function textGeometry(text: string, cap: number, depth: number, tracking = 0.02) {
  const parts: THREE.BufferGeometry[] = [];
  let x = 0;
  const widths = [...text].map((c) => advance(c, cap));
  const total = widths.reduce((a, b) => a + b, 0) + tracking * cap * (text.length - 1);
  [...text].forEach((c, i) => {
    const g = glyphGeometry(c, cap, depth, Math.min(0.012, depth * 0.2));
    g.translate(-total / 2 + x + widths[i] / 2, 0, 0);
    parts.push(g);
    x += widths[i] + tracking * cap;
  });
  return mergeSimple(parts);
}

/** Merge non-indexed or indexed geometries that share the same attributes and groups layout (caps / sides). */
export function mergeSimple(list: THREE.BufferGeometry[]) {
  const geos = list.map((g) => (g.index ? g.toNonIndexed() : g));
  const names = ["position", "normal", "uv"] as const;
  const out = new THREE.BufferGeometry();
  for (const n of names) {
    const total = geos.reduce((s, g) => s + g.attributes[n].array.length, 0);
    const arr = new Float32Array(total);
    let o = 0;
    for (const g of geos) {
      arr.set(g.attributes[n].array as Float32Array, o);
      o += g.attributes[n].array.length;
    }
    out.setAttribute(n, new THREE.BufferAttribute(arr, n === "uv" ? 2 : 3));
  }
  // keep the material groups (0: faces, 1: sides) by concatenating each geometry's groups in order
  let start = 0;
  for (const g of geos) {
    for (const gr of g.groups) out.addGroup(start + gr.start, gr.count, gr.materialIndex);
    start += g.attributes.position.count;
  }
  list.forEach((g) => g.dispose());
  return out;
}
