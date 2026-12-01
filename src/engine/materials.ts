import * as THREE from "three";
import { NOISE } from "./glsl";

// Every surface of the building is procedural: no texture is downloaded for it.
// Standard (PBR) materials are kept, so the lights, the shadows, the fog and the
// environment reflections all work as usual; small shader patches add what a
// photograph would otherwise give:
//   - stone: mottling, veining and seams (polished limestone, travertine, cast stone)
//   - metal: a brushed grain in the roughness, and a slow sweep of light that runs
//     along bronze and champagne edges like a gallery light passing over them
//   - every surface: the colour of the floor it stands on (a soft bounce of that
//     floor's light), so each level has its own atmosphere at no extra light cost
//   - the polished lobby floor mirrors the room

/** The art direction: warm ivory and limestone, champagne gold, bronze, emerald, a little teal, graphite and
    warm charcoal. Lime stays the signature accent (the active floor, the paths of light, the calls to action). */
export const PALETTE = {
  ivory: "#f1e8d6",
  limestone: "#d9ccb4",
  travertine: "#cdb48f",
  champagne: "#d8b878",
  gold: "#c9a35f",
  bronze: "#9c6a3a",
  emerald: "#1d5e4a",
  teal: "#3d8584",
  graphite: "#2e2d2c",
  charcoal: "#221d18",
  lime: "#c8ff42",
} as const;

/** One soft bounce colour per floor (G, M, 1, 2, 3, 4, R), mixed in by height. */
export const ZONE_COLORS = ["#c6c0b6", "#b9834f", "#3f9a78", "#4a9c9a", "#a9b98a", "#c99a5e", "#7fa6a6"];

/** Uniforms every patched material shares: the floor colours, the floors' heights, and the light sweep's clock. */
export const SHARED = {
  uMzZone: { value: ZONE_COLORS.map((c) => new THREE.Color(c)) },
  uMzZoneY: { value: [0, 0, 0, 0, 0, 0, 0] as number[] },
  uMzZoneK: { value: 0.12 },
  uMzSweep: { value: 0 },
};

/** Floors' heights for the zone colours: each floor's colour starts just under the slab it stands on. */
export function setZoneHeights(levels: number[], thick: number) {
  SHARED.uMzZoneY.value = levels.map((y, i) => (i === 0 ? -100 : y - thick));
}

const ZONE_GLSL = /* glsl */ `
  uniform vec3 uMzZone[7];
  uniform float uMzZoneY[7];
  uniform float uMzZoneK;
  uniform float uMzSweep;
  vec3 mzZone(float y) {
    vec3 c = uMzZone[0];
    for (int i = 1; i < 7; i++) c = mix(c, uMzZone[i], smoothstep(uMzZoneY[i] - 0.7, uMzZoneY[i] + 0.5, y));
    return c;
  }
`;

/** Adds world position and world normal varyings, the noise, and the floor colours (instancing aware). */
function withWorld(sh: THREE.WebGLProgramParametersWithUniforms, octaves: number) {
  Object.assign(sh.uniforms, SHARED);
  sh.vertexShader = sh.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vMzW;\nvarying vec3 vMzN;")
    .replace(
      "#include <project_vertex>",
      `#include <project_vertex>
      {
        vec4 mzP = vec4(transformed, 1.0);
        vec3 mzN = objectNormal;
        #ifdef USE_INSTANCING
          mzP = instanceMatrix * mzP;
          mzN = mat3(instanceMatrix) * mzN;
        #endif
        vMzW = (modelMatrix * mzP).xyz;
        vMzN = normalize(mat3(modelMatrix) * mzN);
      }`,
    );
  sh.fragmentShader = sh.fragmentShader
    .replace("#include <common>", `#include <common>\nvarying vec3 vMzW;\nvarying vec3 vMzN;\n#define MZ_OCTAVES ${octaves}\n${NOISE}\n${ZONE_GLSL}`)
    .replace(
      "#include <lights_fragment_end>",
      `#include <lights_fragment_end>
      {
        vec3 mzZ = mzZone(vMzW.y) * uMzZoneK;
        reflectedLight.indirectDiffuse += material.diffuseColor * mzZ;
        reflectedLight.indirectSpecular += material.specularColor * mzZ * 0.6;
      }`,
    );
}

export interface StoneOptions {
  color: THREE.ColorRepresentation;
  roughness?: number;
  grain?: number; // how strongly the stone is mottled
  scale?: number; // size of the mottling (world units per cycle)
  seams?: number; // seams every 2.4 units on horizontal faces (0: none)
  veins?: number; // fine veining, as in limestone and marble (0: none)
  bands?: number; // horizontal banding, as in travertine (0: none)
  chips?: number; // terrazzo: fine chips of ivory, bronze and green stone set in it (0: none)
  envMapIntensity?: number;
}

/** Stone. Mottled colour and roughness from 3D noise; optional seams, veins and bands. */
export function stoneMaterial(o: StoneOptions, octaves: number) {
  const m = new THREE.MeshStandardMaterial({
    color: o.color,
    roughness: o.roughness ?? 0.82,
    metalness: 0,
    envMapIntensity: o.envMapIntensity ?? 0.6,
  });
  const grain = (o.grain ?? 1).toFixed(3);
  const freq = (1 / (o.scale ?? 3.2)).toFixed(4);
  const seams = (o.seams ?? 0).toFixed(3);
  const veins = (o.veins ?? 0).toFixed(3);
  const bands = (o.bands ?? 0).toFixed(3);
  const chips = (o.chips ?? 0).toFixed(3);
  m.onBeforeCompile = (sh) => {
    withWorld(sh, octaves);
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float mzG = mzFbm(vMzW * ${freq});
        float mzF = mzNoise(vMzW * 5.3);
        diffuseColor.rgb *= 1.0 + ${grain} * (0.36 * (mzG - 0.5) + 0.08 * (mzF - 0.5));
        float mzVein = 0.0;
        if (${veins} > 0.0) {
          float w = mzFbm(vMzW * 0.42 + 7.0) * 3.4;
          float v = abs(sin((vMzW.x * 0.31 + vMzW.z * 0.19 + vMzW.y * 0.23 + w) * 3.2));
          mzVein = (1.0 - smoothstep(0.0, 0.02, v)) * ${veins};
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.84, 0.77, 0.66), mzVein * 0.7);
        }
        if (${bands} > 0.0) {
          float b = mzNoise(vec3(vMzW.y * 3.1, vMzW.x * 0.05 + vMzW.z * 0.05, 0.5));
          diffuseColor.rgb *= 1.0 - ${bands} * smoothstep(0.55, 0.85, b) * 0.35;
        }
        float mzChip = 0.0;
        if (${chips} > 0.0) {
          // two sizes of aggregate, their colour picked by a third noise
          float c1 = smoothstep(0.76, 0.785, mzNoise(vMzW * 19.0 + 1.7));
          float c2 = smoothstep(0.79, 0.815, mzNoise(vMzW * 43.0 + 9.1));
          float pick = mzNoise(vMzW * 3.1 + 5.0);
          vec3 chipC = pick < 0.45 ? vec3(1.1, 1.06, 1.0) : pick < 0.62 ? vec3(0.8, 0.7, 0.6) : vec3(0.78, 0.86, 0.82);
          // (faded out where they would be smaller than a pixel, so the floor never sparkles in the distance)
          float px = length(fwidth(vMzW));
          mzChip = max(c1 * (1.0 - smoothstep(0.02, 0.05, px)), c2 * 0.8 * (1.0 - smoothstep(0.008, 0.02, px))) * ${chips};
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * chipC, mzChip);
        }
        {
          float up = smoothstep(0.6, 0.95, vMzN.y);
          vec2 g = abs(fract(vMzW.xz / 2.4 + 0.5) - 0.5) * 2.4;
          float seam = (1.0 - smoothstep(0.0, 0.025, min(g.x, g.y))) * up;
          diffuseColor.rgb *= 1.0 - ${seams} * seam;
        }`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (0.5 - mzG) * 0.24 * ${grain} + mzVein * 0.2 - mzChip * 0.08, 0.06, 1.0);`,
      );
  };
  m.customProgramCacheKey = () => `mz-stone-${octaves}-${grain}-${freq}-${seams}-${veins}-${bands}-${chips}`;
  return m;
}

export interface MetalOptions {
  color: THREE.ColorRepresentation;
  roughness?: number;
  metalness?: number;
  brushed?: number; // strength of the brushed grain (0: none)
  sweep?: number; // strength of the passing gallery light (0: none)
  envMapIntensity?: number;
}

/** Brushed or satin metal: bronze, champagne gold, graphite. */
export function metalMaterial(o: MetalOptions, octaves: number) {
  const m = new THREE.MeshStandardMaterial({
    color: o.color,
    roughness: o.roughness ?? 0.36,
    metalness: o.metalness ?? 1,
    envMapIntensity: o.envMapIntensity ?? 1.05,
  });
  const brushed = (o.brushed ?? 0.6).toFixed(3);
  const sweep = (o.sweep ?? 0.5).toFixed(3);
  m.onBeforeCompile = (sh) => {
    withWorld(sh, octaves);
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        {
          // brushed: fine streaks along the longest horizontal run of the surface
          vec3 q = vMzW * vec3(0.6, 26.0, 0.6);
          float s = mzNoise(q + vec3(0.0, 0.0, vMzW.x * 40.0)) * 0.6 + mzNoise(q * 2.3 + 4.0) * 0.4;
          roughnessFactor = clamp(roughnessFactor + (s - 0.5) * 0.22 * ${brushed}, 0.05, 1.0);
          diffuseColor.rgb *= 1.0 + (s - 0.5) * 0.08 * ${brushed};
        }`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        {
          // a band of light that drifts slowly along the metal, brightest where it is seen edge-on
          float ph = fract((vMzW.x * 0.6 + vMzW.y * 0.3 + vMzW.z * 0.45) * 0.045 - uMzSweep * 0.03);
          float band = exp(-pow(ph - 0.5, 2.0) * 1400.0);
          float fr = pow(1.0 - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 1.5);
          totalEmissiveRadiance += diffuseColor.rgb * band * (0.25 + 0.75 * fr) * ${sweep} * 0.9;
        }`,
      );
  };
  m.customProgramCacheKey = () => `mz-metal-${octaves}-${brushed}-${sweep}`;
  return m;
}

/** Smoked glass with a faint teal cast: reflections from the room, the space behind seen through it. */
export function glassMaterial(tint: THREE.ColorRepresentation = "#22403d", opacity = 0.26) {
  return new THREE.MeshPhysicalMaterial({
    color: tint,
    metalness: 0,
    roughness: 0.06,
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.DoubleSide,
    envMapIntensity: 1.8,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
  });
}

/** The lobby floor: polished warm stone with fine veins, a drawn gold grid that spreads out from the wordmark, and the mirror. */
export function lobbyFloorMaterial(octaves: number) {
  const u = {
    tMzRefl: { value: null as THREE.Texture | null },
    uMzReflM: { value: new THREE.Matrix4() },
    uMzRefl: { value: 0 },
    uMzGrid: { value: 0 },
    uMzWave: { value: 0 },
  };
  const m = new THREE.MeshStandardMaterial({ color: "#3e362e", roughness: 0.2, metalness: 0, envMapIntensity: 0.6 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    withWorld(sh, octaves);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform mat4 uMzReflM;\nvarying vec4 vMzR;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvMzR = uMzReflM * modelMatrix * vec4(transformed, 1.0);");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D tMzRefl;\nuniform float uMzRefl, uMzGrid, uMzWave;\nvarying vec4 vMzR;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float mzG = mzFbm(vMzW * 0.45);
        diffuseColor.rgb *= 0.82 + 0.34 * mzG;
        {
          float w = mzFbm(vMzW * 0.35 + 3.0) * 3.0;
          float v = abs(sin((vMzW.x * 0.27 + vMzW.z * 0.21 + w) * 2.6));
          float vein = 1.0 - smoothstep(0.0, 0.014, v);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 1.05, 0.85), vein * 0.35);
        }`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (mzG - 0.5) * 0.2, 0.06, 1.0);`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        {
          float r = length(vMzW.xz);
          vec2 g = abs(fract(vMzW.xz / 2.4 + 0.5) - 0.5) * 2.4;
          float w = 0.012 + r * 0.0007;
          float line = 1.0 - smoothstep(0.0, w, min(g.x, g.y));
          float reach = 1.0 - smoothstep(uMzGrid * 44.0 - 5.0, uMzGrid * 44.0, r);
          totalEmissiveRadiance += vec3(0.85, 0.7, 0.42) * line * 0.07 * reach * exp(-r * 0.04);
          // the landing: a ring of light runs out from the wordmark across the floor, lime at its leading edge
          if (uMzWave > 0.001 && uMzWave < 0.999) {
            float rw = uMzWave * 52.0, d = r - rw;
            float ring = exp(-d * d / 2.2) * (1.0 - uMzWave);
            float lead = exp(-pow(d - 0.9, 2.0) / 0.08) * (1.0 - uMzWave);
            totalEmissiveRadiance += vec3(1.0, 0.78, 0.45) * ring * 2.4 + vec3(0.78, 1.0, 0.26) * lead * 1.6 + vec3(0.85, 0.7, 0.42) * line * smoothstep(rw, rw - 6.0, r) * (1.0 - uMzWave) * 0.6;
          }
          // the mirror: the room drawn from under the floor, smeared a little along the view, faint looking down
          vec2 ruv = vMzR.xy / vMzR.w;
          float cosT = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0);
          float fres = 0.06 + 0.6 * pow(1.0 - cosT, 4.0);
          vec3 rc = texture2D(tMzRefl, ruv).rgb * 0.4
            + (texture2D(tMzRefl, ruv + vec2(0.0, 0.006)).rgb + texture2D(tMzRefl, ruv - vec2(0.0, 0.006)).rgb) * 0.2
            + (texture2D(tMzRefl, ruv + vec2(0.0, 0.015)).rgb + texture2D(tMzRefl, ruv - vec2(0.0, 0.015)).rgb) * 0.1;
          totalEmissiveRadiance += max(rc, 0.0) * fres * uMzRefl * (0.85 + 0.3 * mzG) * step(0.0, vMzR.w);
        }`,
      );
  };
  m.customProgramCacheKey = () => `mz-floor-${octaves}`;
  return { material: m, uniforms: u };
}

/** Letters that materialise: below the `dissolve` level they are not there yet, and along the edge of what has
    appeared a fine line of molten gold burns. At 1 they are whole. (A shader patch added to a built-in material.) */
function withDissolve(m: THREE.MeshStandardMaterial, dissolve: { value: number }) {
  const before = m.onBeforeCompile.bind(m);
  m.onBeforeCompile = (sh, r) => {
    before(sh, r);
    sh.uniforms.uMzDissolve = dissolve;
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uMzDissolve;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float mzDn = mzNoise(vMzW * 2.4 + 3.0) * 0.7 + mzNoise(vMzW * 9.0) * 0.3;
        float mzEdge = mzDn + vMzW.y * 0.06 - (1.12 - uMzDissolve * 1.3);
        if (uMzDissolve < 0.999 && mzEdge < 0.0) discard;`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        if (uMzDissolve < 0.999) totalEmissiveRadiance += vec3(1.0, 0.72, 0.32) * 6.0 * (1.0 - smoothstep(0.0, 0.06, mzEdge));`,
      );
  };
  const key = m.customProgramCacheKey.bind(m);
  m.customProgramCacheKey = () => key() + "-dissolve";
  return m;
}

/** Extruded letters and numerals: polished ivory limestone faces, champagne-gold metal sides, a lime glow at their feet.
    With `dissolve`, they materialise (the wordmark in the opening). */
export function letterMaterials(octaves: number, dissolve?: { value: number }) {
  const lime = { value: 0 };
  const face = new THREE.MeshStandardMaterial({ color: "#e4d8c1", roughness: 0.32, metalness: 0, envMapIntensity: 0.9 });
  face.onBeforeCompile = (sh) => {
    sh.uniforms.uMzLime = lime;
    withWorld(sh, octaves);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uMzLime;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        diffuseColor.rgb *= 0.94 + 0.1 * mzNoise(vMzW * 9.0);
        {
          float w = mzFbm(vMzW * 0.9 + 2.0) * 2.6;
          float v = abs(sin((vMzW.x * 0.8 + vMzW.y * 0.5 + w) * 2.2));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.86, 0.8, 0.7), (1.0 - smoothstep(0.0, 0.05, v)) * 0.6);
        }`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(0.78, 1.0, 0.26) * 0.12 * uMzLime * exp(-max(vMzW.y, 0.0) * 4.5) * smoothstep(-0.6, 0.6, vMzN.z + 0.4);`,
      );
  };
  face.customProgramCacheKey = () => `mz-letter-face-${octaves}`;
  const side = metalMaterial({ color: PALETTE.champagne, roughness: 0.36, brushed: 0.8, sweep: 0.4 }, octaves);
  if (dissolve) {
    withDissolve(face, dissolve);
    withDissolve(side, dissolve);
  }
  return { face, side, lime };
}

/** A line of light. `power` above 1 is brighter than white, so the bloom catches it. */
export function glowMaterial(color: THREE.ColorRepresentation, power: number) {
  const c = new THREE.Color(color).multiplyScalar(power);
  return new THREE.MeshBasicMaterial({ color: c, toneMapped: true });
}
