import * as THREE from "three";
import dots from "../content/globe-dots.json";

// The dotted globe: every land dot from Natural Earth's outlines, ivory on a near-black sphere with a soft rim of
// light. The Philippines is marked in lime and sends out slow rings, and arcs of light leave it for the rest of the
// world (no place is named: it says "anywhere", not "these clients"). It turns on its own, a drag spins it, and it
// starts with the Philippines facing you.

const PH = { lat: 12.88, lon: 121.77 };
const rad = (d: number) => (d * Math.PI) / 180;
function toXYZ(lat: number, lon: number, r = 1) {
  const φ = rad(lat), λ = rad(lon);
  return new THREE.Vector3(r * Math.cos(φ) * Math.sin(λ), r * Math.sin(φ), r * Math.cos(φ) * Math.cos(λ));
}

export function createGlobe(canvas: HTMLCanvasElement, reduced: boolean) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0, 4.4);

  const tilt = new THREE.Group(), spin = new THREE.Group();
  tilt.add(spin);
  scene.add(tilt);
  tilt.rotation.x = rad(PH.lat) * 0.85;
  const home = -rad(PH.lon);
  spin.rotation.y = home;

  // the sphere itself (it hides the dots on the far side)
  spin.add(new THREE.Mesh(new THREE.SphereGeometry(0.985, 64, 48), new THREE.MeshBasicMaterial({ color: 0x0f0e0c })));

  // land dots
  const data = dots as number[];
  const n = data.length / 2, pos = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const v = toXYZ(data[i * 2] / 10, data[i * 2 + 1] / 10);
    pos.set([v.x, v.y, v.z], i * 3);
    seed[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
  const phDir = toXYZ(PH.lat, PH.lon);
  const dotMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uPH: { value: phDir } },
    vertexShader: /* glsl */ `
      attribute float seed; uniform float uTime, uScale; uniform vec3 uPH; varying float vA; varying float vNear;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(mat3(modelViewMatrix) * position);
        float facing = clamp(dot(n, vec3(0.0, 0.0, 1.0)), 0.0, 1.0);
        vNear = smoothstep(0.985, 0.999, dot(normalize(position), uPH));
        float tw = 0.75 + 0.25 * sin(uTime * 1.3 + seed * 40.0);
        vA = (0.25 + 0.75 * facing) * tw;
        gl_PointSize = (2.1 + vNear * 2.0) * uScale;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA; varying float vNear;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        vec3 c = mix(vec3(0.93, 0.9, 0.84), vec3(0.78, 1.0, 0.26), vNear);
        gl_FragColor = vec4(c, vA * smoothstep(0.5, 0.3, d));
      }`,
  });
  spin.add(new THREE.Points(g, dotMat));

  // the rim of light
  const rim = new THREE.Mesh(
    new THREE.SphereGeometry(1.05, 64, 48),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `varying vec3 vN; void main() { vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `varying vec3 vN; void main() { float k = pow(clamp(1.0 - abs(vN.z), 0.0, 1.0), 5.0); gl_FragColor = vec4(vec3(0.6, 0.8, 0.5) * k * 0.3, 1.0); }`,
    }),
  );
  scene.add(rim);

  // the Philippines: a lime point and rings spreading over the surface
  const marker = new THREE.Mesh(new THREE.SphereGeometry(0.018, 16, 12), new THREE.MeshBasicMaterial({ color: 0xd8ff6a }));
  marker.position.copy(toXYZ(PH.lat, PH.lon, 1.005));
  spin.add(marker);
  const ringMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; varying vec2 vUv;
      void main() {
        float r = length(vUv - 0.5) * 2.0;
        float a = 0.0;
        for (int i = 0; i < 3; i++) {
          float t = fract(uTime * 0.28 + float(i) / 3.0);
          a += exp(-pow((r - t) * 22.0, 2.0)) * (1.0 - t);
        }
        gl_FragColor = vec4(vec3(0.78, 1.0, 0.26) * a, 1.0);
      }`,
  });
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), ringMat);
  ring.position.copy(toXYZ(PH.lat, PH.lon, 1.006));
  ring.lookAt(toXYZ(PH.lat, PH.lon, 2));
  spin.add(ring);

  // arcs of light leaving the Philippines for the rest of the world
  const arcMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `attribute float t; attribute float phase; varying float vT; varying float vP; void main() { vT = t; vP = phase; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; varying float vT; varying float vP;
      void main() {
        float head = fract(uTime * 0.16 + vP);
        float d = head - vT;
        float a = d >= 0.0 ? exp(-d * 9.0) : 0.0;
        gl_FragColor = vec4(vec3(0.82, 1.0, 0.4) * a * 1.4 + vec3(0.9, 0.88, 0.82) * 0.05, 1.0);
      }`,
  });
  const targets: [number, number][] = [[51, 0], [40, -74], [35, 139], [1.3, 103.8], [-33.9, 151], [25, 55], [52, 13], [-23.5, -46.6], [37.6, -122], [19, 72.8], [6.5, 3.4], [43.7, -79.4]];
  const arcPos: number[] = [], arcT: number[] = [], arcPhase: number[] = [];
  targets.forEach(([lat, lon], k) => {
    const a = phDir.clone(), b = toXYZ(lat, lon);
    const angle = a.angleTo(b), lift = 1 + angle * 0.07;
    const S = 64;
    for (let i = 0; i < S; i++) {
      for (const j of [i, i + 1]) {
        const t = j / S;
        const p = new THREE.Vector3().copy(a).lerp(b, t).normalize().multiplyScalar(1 + Math.sin(Math.PI * t) * (lift - 1));
        arcPos.push(p.x, p.y, p.z);
        arcT.push(t);
        arcPhase.push(k / targets.length);
      }
    }
  });
  const ag = new THREE.BufferGeometry();
  ag.setAttribute("position", new THREE.Float32BufferAttribute(arcPos, 3));
  ag.setAttribute("t", new THREE.Float32BufferAttribute(arcT, 1));
  ag.setAttribute("phase", new THREE.Float32BufferAttribute(arcPhase, 1));
  spin.add(new THREE.LineSegments(ag, arcMat));

  // size, and a drag that spins it with a little inertia
  let W = 0, H = 0;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w === W && h === H) return;
    W = w;
    H = h;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = w / h < 1 ? 5.4 : 4.4;
    camera.updateProjectionMatrix();
    dotMat.uniforms.uScale.value = dpr * Math.min(1.25, Math.max(0.8, h / 700));
  }
  const s = { v: reduced ? 0 : 0.0016, drag: false, x: 0, extra: 0 };
  const down = (e: PointerEvent) => {
    s.drag = true;
    s.x = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (!s.drag) return;
    const dx = e.clientX - s.x;
    s.x = e.clientX;
    s.extra = dx * 0.005;
    spin.rotation.y += s.extra;
  };
  const up = () => (s.drag = false);
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);

  let visible = false, raf = 0, time = 0, last = performance.now();
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
  });
  io.observe(canvas);
  function loop(now: number) {
    raf = 0;
    if (!visible) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += reduced ? 0 : dt;
    resize();
    if (!s.drag) {
      s.extra *= 0.94;
      spin.rotation.y += s.v + s.extra;
    }
    dotMat.uniforms.uTime.value = time;
    ringMat.uniforms.uTime.value = time;
    arcMat.uniforms.uTime.value = time;
    renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  }

  return {
    dispose() {
      io.disconnect();
      cancelAnimationFrame(raf);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.LineSegments) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
      renderer.dispose();
    },
  };
}
