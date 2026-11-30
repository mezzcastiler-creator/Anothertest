import * as THREE from "three";
import { clamp } from "./util";

// Callouts pinned to points in the scene. React renders them (elements with
// data-pin="id"); every frame each one is moved to where its point is on
// screen and faded in while the camera is near the shot it belongs to.

export interface Pin {
  id: string;
  world: () => THREE.Vector3;
  at: number[]; // the path times (anchor numbers) around which it shows
}

export class Pins {
  private els = new Map<string, HTMLElement>();
  private pins: Pin[] = [];
  private v = new THREE.Vector3();
  private hot = "";

  constructor(root: HTMLElement | null, pins: Pin[]) {
    this.pins = pins;
    root?.querySelectorAll<HTMLElement>("[data-pin]").forEach((el) => this.els.set(el.dataset.pin!, el));
  }

  setHot(id: string) {
    if (id === this.hot) return;
    this.els.get(this.hot)?.classList.remove("is-hot");
    this.hot = id;
    this.els.get(id)?.classList.add("is-hot");
  }

  update(camera: THREE.Camera, t: number, w: number, h: number, enabled: boolean) {
    for (const p of this.pins) {
      const el = this.els.get(p.id);
      if (!el) continue;
      const near = Math.min(...p.at.map((a) => Math.abs(t - a)));
      let alpha = enabled ? 1 - clamp((near - 0.18) / 0.3) : 0;
      if (alpha > 0.01) {
        this.v.copy(p.world()).project(camera);
        if (this.v.z > 1 || Math.abs(this.v.x) > 1.2 || Math.abs(this.v.y) > 1.2) alpha = 0;
        const x = (this.v.x * 0.5 + 0.5) * w, y = (-this.v.y * 0.5 + 0.5) * h;
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      }
      el.style.opacity = alpha.toFixed(3);
      el.style.visibility = alpha > 0.01 ? "visible" : "hidden";
    }
  }
}

// Pointer picking: the scene objects that answer to the pointer.
export class Picker {
  readonly ndc = new THREE.Vector2(9, 9);
  inside = false;
  moved = 0; // time of the last pointer movement
  private ray = new THREE.Raycaster();

  constructor(signal: AbortSignal) {
    addEventListener(
      "pointermove",
      (e) => {
        this.ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
        this.inside = true;
        this.moved = performance.now();
      },
      { signal, passive: true },
    );
    document.documentElement.addEventListener("pointerleave", () => (this.inside = false), { signal });
    // a finger lifting off should not leave anything raised
    addEventListener("pointerup", (e) => e.pointerType !== "mouse" && (this.inside = false), { signal, passive: true });
  }

  /** The first hit among `objects`, with its point in the object's own frame. */
  pick(camera: THREE.Camera, objects: THREE.Object3D[]) {
    if (!this.inside) return null;
    this.ray.setFromCamera(this.ndc, camera);
    const hit = this.ray.intersectObjects(objects, false)[0];
    return hit ?? null;
  }

  /** Where the pointer's ray meets the plane z = `z` (world). */
  onPlaneZ(camera: THREE.Camera, z: number, out: THREE.Vector3) {
    if (!this.inside) return null;
    this.ray.setFromCamera(this.ndc, camera);
    return this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -z), out);
  }
}
