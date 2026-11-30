import * as THREE from "three";

// The polished lobby floor mirrors the room: the scene is drawn once more, at
// half size, from as far under the floor as the camera is above it, and the
// floor's shader finds each of its points in that picture (materials.ts). Only
// on the finest tier, and only while the camera is down in the lobby.

export class Mirror {
  readonly rt: THREE.WebGLRenderTarget;
  readonly cam = new THREE.PerspectiveCamera();
  private bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  private v = new THREE.Vector3();
  private dir = new THREE.Vector3();

  constructor() {
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 });
  }

  setSize(w: number, h: number) {
    this.rt.setSize(Math.max(16, Math.round(w * 0.5)), Math.max(16, Math.round(h * 0.5)));
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, hide: THREE.Object3D[], out: THREE.Matrix4) {
    const c = this.cam;
    c.position.copy(camera.position).setY(-camera.position.y);
    camera.getWorldDirection(this.dir);
    this.dir.y = -this.dir.y;
    this.v.set(0, 1, 0).applyQuaternion(camera.quaternion);
    this.v.y = -this.v.y;
    c.up.copy(this.v);
    c.lookAt(this.v.copy(c.position).add(this.dir));
    c.updateMatrixWorld();
    c.projectionMatrix.copy(camera.projectionMatrix);
    c.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    out.copy(this.bias).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const was = hide.map((o) => o.visible);
    hide.forEach((o) => (o.visible = false));
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(this.rt);
    renderer.render(scene, c);
    renderer.setRenderTarget(prev);
    hide.forEach((o, i) => (o.visible = was[i]));
  }

  dispose() {
    this.rt.dispose();
  }
}
