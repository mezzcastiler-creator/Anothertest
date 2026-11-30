import * as THREE from "three";
import { NOISE } from "./glsl";

// Every surface of the building is procedural: no texture is downloaded for it.
// Standard (PBR) materials are kept, so the lights, the shadows, the fog and the
// environment reflections all work as usual; small shader patches add what a
// photograph would otherwise give: grain in the stone, formwork seams, the
// polished lobby floor that mirrors the room, a lime glow where a light line
// meets a surface.

export const BRAND = {
  bg: new THREE.Color("#0d0b09"),
  ink: new THREE.Color("#f4efe4"),
  lime: new THREE.Color("#c8ff42"),
  muted: new THREE.Color("#aaa193"),
};

/** Adds world position and world normal varyings to a built-in material's shaders (instancing aware). */
function withWorld(sh: THREE.WebGLProgramParametersWithUniforms, octaves: number) {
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
  sh.fragmentShader = sh.fragmentShader.replace(
    "#include <common>",
    `#include <common>\nvarying vec3 vMzW;\nvarying vec3 vMzN;\n#define MZ_OCTAVES ${octaves}\n${NOISE}`,
  );
}

export interface StoneOptions {
  color: THREE.ColorRepresentation;
  roughness?: number;
  grain?: number; // how strongly the stone is mottled
  scale?: number; // size of the mottling (world units per cycle)
  seams?: number; // formwork seams on horizontal faces (0: none)
  envMapIntensity?: number;
}

/** Cast stone / concrete. Mottled colour and roughness from 3D noise, seams every 2.4 units on floors. */
export function stoneMaterial(o: StoneOptions, octaves: number) {
  const m = new THREE.MeshStandardMaterial({
    color: o.color,
    roughness: o.roughness ?? 0.82,
    metalness: 0,
    envMapIntensity: o.envMapIntensity ?? 0.55,
  });
  const grain = (o.grain ?? 1).toFixed(3);
  const freq = (1 / (o.scale ?? 3.2)).toFixed(4);
  const seams = (o.seams ?? 0).toFixed(3);
  m.onBeforeCompile = (sh) => {
    withWorld(sh, octaves);
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float mzG = mzFbm(vMzW * ${freq});
        float mzF = mzNoise(vMzW * 5.3);
        diffuseColor.rgb *= 1.0 + ${grain} * (0.42 * (mzG - 0.5) + 0.1 * (mzF - 0.5));
        {
          float up = smoothstep(0.6, 0.95, vMzN.y);
          vec2 g = abs(fract(vMzW.xz / 2.4 + 0.5) - 0.5) * 2.4;
          float seam = (1.0 - smoothstep(0.0, 0.03, min(g.x, g.y))) * up;
          diffuseColor.rgb *= 1.0 - ${seams} * seam;
        }`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (0.5 - mzG) * 0.3 * ${grain}, 0.12, 1.0);`,
      );
  };
  m.customProgramCacheKey = () => `mz-stone-${octaves}-${grain}-${freq}-${seams}`;
  return m;
}

/** The lobby floor: dark polished stone, a faint drawn grid that spreads out from the wordmark, and the mirror. */
export function lobbyFloorMaterial(octaves: number) {
  const u = {
    tMzRefl: { value: null as THREE.Texture | null },
    uMzReflM: { value: new THREE.Matrix4() },
    uMzRefl: { value: 0 },
    uMzGrid: { value: 0 },
  };
  const m = new THREE.MeshStandardMaterial({ color: "#14110d", roughness: 0.3, metalness: 0, envMapIntensity: 0.35 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    withWorld(sh, octaves);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform mat4 uMzReflM;\nvarying vec4 vMzR;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvMzR = uMzReflM * modelMatrix * vec4(transformed, 1.0);");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D tMzRefl;\nuniform float uMzRefl, uMzGrid;\nvarying vec4 vMzR;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float mzG = mzFbm(vMzW * 0.45);
        diffuseColor.rgb *= 0.85 + 0.3 * mzG;`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (mzG - 0.5) * 0.25, 0.08, 1.0);`,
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
          totalEmissiveRadiance += vec3(0.957, 0.937, 0.894) * line * 0.05 * reach * exp(-r * 0.045);
          // the mirror: the room drawn from under the floor, smeared a little along the view, faint looking down
          vec2 ruv = vMzR.xy / vMzR.w;
          float cosT = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0);
          float fres = 0.05 + 0.55 * pow(1.0 - cosT, 4.0);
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

/** The faces and sides of extruded letters and numerals: plaster-cream faces, warm grey sides, a lime glow at their feet. */
export function letterMaterials(octaves: number) {
  const lime = { value: 0 };
  const patch = (m: THREE.MeshStandardMaterial, key: string) => {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uMzLime = lime;
      withWorld(sh, octaves);
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uMzLime;")
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          diffuseColor.rgb *= 0.93 + 0.12 * mzNoise(vMzW * 9.0);`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          totalEmissiveRadiance += vec3(0.78, 1.0, 0.26) * 0.14 * uMzLime * exp(-max(vMzW.y, 0.0) * 4.5) * smoothstep(-0.6, 0.6, vMzN.z + 0.4);`,
        );
    };
    m.customProgramCacheKey = () => `mz-letter-${key}-${octaves}`;
    return m;
  };
  const face = patch(new THREE.MeshStandardMaterial({ color: "#ede6d8", roughness: 0.42, metalness: 0, envMapIntensity: 0.9 }), "face");
  const side = patch(new THREE.MeshStandardMaterial({ color: "#a39a8b", roughness: 0.6, metalness: 0, envMapIntensity: 0.7 }), "side");
  return { face, side, lime };
}

/** A line of light. `power` above 1 is brighter than white, so the bloom catches it. */
export function glowMaterial(color: THREE.ColorRepresentation, power: number) {
  const c = new THREE.Color(color).multiplyScalar(power);
  return new THREE.MeshBasicMaterial({ color: c, toneMapped: true });
}
