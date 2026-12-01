import * as THREE from "three";
import { NOISE, SCREEN_VERT } from "./glsl";
import type { Tier } from "./quality";

// The lens. The scene is drawn into a picture with more range than a screen
// has (a line of light can be far brighter than white), then:
//   bloom   the brightest parts, blurred wide through a chain of ever smaller
//           pictures and laid back over, as a lens glows around lights;
//   rush    while the camera moves fast, the picture is drawn out towards its
//           edges and red and blue part a little, as at the rim of a lens;
//   streak  the brightest lights also draw a faint horizontal line, as an
//           anamorphic cinema lens does;
//   grade   a little more colour, cool in the shadows and warm in the light;
//   then the tone mapping (brand colours kept true), a soft vignette and a
//   fine grain, put on at the screen's own sharpness.
// If the GPU cannot draw into a high-range picture, the scene goes straight to
// the screen with the same tone mapping and none of the rest.

export class Post {
  readonly direct: boolean;
  private renderer: THREE.WebGLRenderer;
  private sceneRT: THREE.WebGLRenderTarget;
  private down: THREE.WebGLRenderTarget[] = [];
  private up: THREE.WebGLRenderTarget[] = [];
  private quad: THREE.Mesh;
  private stage = new THREE.Scene();
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private bright: THREE.ShaderMaterial;
  private smaller: THREE.ShaderMaterial;
  private larger: THREE.ShaderMaterial;
  readonly composite: THREE.ShaderMaterial;
  private levels = 5;
  private bloomOn = true;
  width = 1;
  height = 1;

  constructor(renderer: THREE.WebGLRenderer, tier: Tier) {
    this.renderer = renderer;
    const ext = renderer.extensions;
    this.direct = !(ext.has("EXT_color_buffer_float") || ext.has("EXT_color_buffer_half_float"));
    const half = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
    this.sceneRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: tier.samples, depthBuffer: true });
    for (let i = 0; i < 6; i++) {
      this.down.push(new THREE.WebGLRenderTarget(4, 4, half));
      this.up.push(new THREE.WebGLRenderTarget(4, 4, half));
    }
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.stage.add(this.quad);

    const pass = (body: string, extra: Record<string, THREE.IUniform> = {}) =>
      new THREE.ShaderMaterial({
        uniforms: { t: { value: null }, px: { value: new THREE.Vector2() }, ...extra },
        vertexShader: SCREEN_VERT,
        depthTest: false,
        depthWrite: false,
        fragmentShader: /* glsl */ `
          uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
          vec3 four(vec2 d) {
            return (texture2D(t, vUv + px * vec2(-d.x, -d.y)).rgb + texture2D(t, vUv + px * vec2(d.x, -d.y)).rgb
                  + texture2D(t, vUv + px * vec2(-d.x, d.y)).rgb + texture2D(t, vUv + px * d).rgb) * 0.25;
          }
          ${body}`,
      });
    // brightest parts only (a soft knee above white), and never a stray bad value spread into a blot
    this.bright = pass(`void main() {
      vec3 c = four(vec2(0.5));
      if (any(isnan(c))) c = vec3(0.0);
      c = clamp(c, 0.0, 32.0);
      float l = max(c.r, max(c.g, c.b));
      float k = smoothstep(1.15, 2.6, l);   // lights and lines, not lit surfaces
      gl_FragColor = vec4(c * k + c * 0.012, 1.0);
    }`);
    this.smaller = pass(`void main() { gl_FragColor = vec4(four(vec2(1.0)), 1.0); }`);
    this.larger = pass(
      `uniform sampler2D tAdd; void main() {
        vec3 c = four(vec2(1.0)) * 0.5 + (four(vec2(2.0, 0.0)) + four(vec2(0.0, 2.0))) * 0.25;
        gl_FragColor = vec4(c + texture2D(tAdd, vUv).rgb, 1.0);
      }`,
      { tAdd: { value: null } },
    );

    this.composite = new THREE.ShaderMaterial({
      uniforms: {
        tScene: { value: null },
        tBloom: { value: null },
        tStreak: { value: null },
        uStreak: { value: 0 },
        uBloom: { value: 0.22 },
        uTime: { value: 0 },
        uGrain: { value: 0.03 },
        uRush: { value: 0 },
        uAspect: { value: 1 },
        uVignette: { value: 0.24 },
      },
      vertexShader: SCREEN_VERT,
      depthTest: false,
      depthWrite: false,
      fragmentShader: /* glsl */ `
        #define MZ_OCTAVES 1
        uniform sampler2D tScene, tBloom, tStreak; uniform float uBloom, uStreak, uTime, uGrain, uRush, uAspect, uVignette; varying vec2 vUv;
        ${NOISE}
        void main() {
          vec2 d = vUv - 0.5;
          vec2 m = d * vec2(uAspect, 1.0);
          vec3 c;
          if (uRush > 0.002) {
            float pull = uRush * 0.075 * smoothstep(0.08, 0.85, dot(m, m));
            vec3 sum = vec3(0.0);
            for (int i = 0; i < 6; i++) {
              float f = (float(i) + 0.5) / 6.0;
              vec2 o = d * pull * f;
              sum += vec3(texture2D(tScene, vUv - o * 1.25).r, texture2D(tScene, vUv - o).g, texture2D(tScene, vUv - o * 0.75).b);
            }
            c = sum / 6.0;
          } else {
            c = texture2D(tScene, vUv).rgb;
          }
          c += texture2D(tBloom, vUv).rgb * uBloom;
          if (uStreak > 0.0) {
            vec3 st = vec3(0.0);
            for (int i = 1; i <= 8; i++) {
              float o = float(i) * 0.018;
              float w = exp(-float(i) * 0.32);
              st += (texture2D(tStreak, vUv + vec2(o, 0.0)).rgb + texture2D(tStreak, vUv - vec2(o, 0.0)).rgb) * w;
            }
            c += st * vec3(0.55, 0.8, 1.0) * uStreak;
          }
          {
            // the grade: a touch more colour; shadows a breath cooler, light a breath warmer
            float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
            c = max(mix(vec3(l), c, 1.14), 0.0);
            c *= mix(vec3(0.95, 1.0, 1.05), vec3(1.04, 1.0, 0.95), smoothstep(0.01, 0.5, l));
          }
          c *= 1.0 - uVignette * smoothstep(0.25, 1.15, length(d * vec2(1.0, 0.92)) * 1.42);
          gl_FragColor = vec4(max(c, 0.0), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          float n = mzHash2(gl_FragCoord.xy + fract(uTime * 7.31) * 97.0) - 0.5;
          gl_FragColor.rgb += n * uGrain * (0.4 + 0.6 * smoothstep(0.0, 0.3, dot(gl_FragColor.rgb, vec3(0.333))));
        }`,
    });
    this.setTier(tier);
  }

  setTier(tier: Tier) {
    this.levels = Math.max(1, Math.min(6, tier.bloom || 1));
    this.bloomOn = tier.bloom > 0;
    if (this.sceneRT.samples !== tier.samples) {
      this.sceneRT.samples = tier.samples;
      this.sceneRT.dispose();
    }
    this.composite.uniforms.uGrain.value = tier.grain ? 0.02 : 0;
  }

  setSize(w: number, h: number) {
    this.width = w;
    this.height = h;
    this.sceneRT.setSize(w, h);
    let bw = w, bh = h;
    for (let i = 0; i < 6; i++) {
      bw = Math.max(2, bw >> 1);
      bh = Math.max(2, bh >> 1);
      this.down[i].setSize(bw, bh);
      this.up[i].setSize(bw, bh);
    }
    this.composite.uniforms.uAspect.value = w / h;
  }

  private run(mat: THREE.ShaderMaterial, source: THREE.Texture, sw: number, sh: number, target: THREE.WebGLRenderTarget | null) {
    mat.uniforms.t.value = source;
    mat.uniforms.px.value.set(1 / sw, 1 / sh);
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.stage, this.flat);
  }

  render(scene: THREE.Scene, camera: THREE.Camera, time: number, rush: number) {
    const r = this.renderer;
    if (this.direct) {
      r.setRenderTarget(null);
      r.render(scene, camera);
      return;
    }
    r.setRenderTarget(this.sceneRT);
    r.render(scene, camera);
    const u = this.composite.uniforms;
    if (this.bloomOn) {
      const L = this.levels;
      this.run(this.bright, this.sceneRT.texture, this.width, this.height, this.down[0]);
      for (let i = 1; i < L; i++) this.run(this.smaller, this.down[i - 1].texture, this.down[i - 1].width, this.down[i - 1].height, this.down[i]);
      let acc = this.down[L - 1];
      for (let i = L - 2; i >= 0; i--) {
        this.larger.uniforms.tAdd.value = this.down[i].texture;
        this.run(this.larger, acc.texture, acc.width, acc.height, this.up[i]);
        acc = this.up[i];
      }
      u.tBloom.value = acc.texture;
      u.uBloom.value = 0.26;
      u.tStreak.value = this.down[Math.min(2, L - 1)].texture;
      u.uStreak.value = 0.05;
    } else {
      u.tBloom.value = this.down[0].texture;
      u.uBloom.value = 0;
      u.tStreak.value = this.down[0].texture;
      u.uStreak.value = 0;
    }
    u.tScene.value = this.sceneRT.texture;
    u.uTime.value = time;
    u.uRush.value = rush;
    this.quad.material = this.composite;
    r.setRenderTarget(null);
    r.render(this.stage, this.flat);
  }

  dispose() {
    this.sceneRT.dispose();
    [...this.down, ...this.up].forEach((t) => t.dispose());
    [this.bright, this.smaller, this.larger, this.composite].forEach((m) => m.dispose());
    this.quad.geometry.dispose();
  }
}
