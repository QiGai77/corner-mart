// On touch devices, cache the camera image. The main framebuffer still gets a
// tiny textured quad each frame, so its normal clear never blanks the monitor.
import * as THREE from 'three';

export const CCTV_INTERVAL_MS = 100;
export const CCTV_MAX_WIDTH = 144;

let target, display, displayCamera;
let sampledAt = -Infinity;
let cachedAspect = 0;
const viewport = new THREE.Vector4();
const scissor = new THREE.Vector4();

export function invalidateCctv() { sampledAt = -Infinity; }

export function drawCctv(renderer, world, camera, rect, now, touch) {
  const { x, y, w, h } = rect;
  if (w <= 0 || h <= 0) { invalidateCctv(); return; }
  const aspect = w / h;
  if (camera.aspect !== aspect) {
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }
  const aspectChanged = cachedAspect !== aspect;
  cachedAspect = aspect;

  renderer.getViewport(viewport);
  renderer.getScissor(scissor);
  const scissorTest = renderer.getScissorTest();
  const autoClear = renderer.autoClear;

  try {
    if (touch) {
      const width = Math.min(CCTV_MAX_WIDTH, w);
      const height = Math.max(1, Math.round(width / aspect));
      if (!target) {
        target = new THREE.WebGLRenderTarget(width, height);
        const material = new THREE.MeshBasicMaterial({
          map: target.texture, depthTest: false, depthWrite: false
        });
        const screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
        screen.frustumCulled = false;
        display = new THREE.Scene();
        display.add(screen);
        displayCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
        displayCamera.position.z = 1;
      } else if (target.width !== width || target.height !== height) {
        target.setSize(width, height);
        invalidateCctv();
      }

      if (aspectChanged || now - sampledAt >= CCTV_INTERVAL_MS - 0.01) {
        const priorTarget = renderer.getRenderTarget();
        const autoShadows = renderer.shadowMap.autoUpdate;
        try {
          // Reuse the main pass's shadow maps; do not rasterize them again.
          renderer.shadowMap.autoUpdate = false;
          renderer.setRenderTarget(target);
          renderer.setScissorTest(false);
          renderer.autoClear = true;
          renderer.render(world, camera);
          sampledAt = now;
        } finally {
          renderer.shadowMap.autoUpdate = autoShadows;
          renderer.setRenderTarget(priorTarget);
        }
      }
      renderer.autoClear = false;
    } else {
      invalidateCctv();
    }

    renderer.setViewport(x, y, w, h);
    renderer.setScissor(x, y, w, h);
    renderer.setScissorTest(true);
    if (touch) renderer.render(display, displayCamera);
    else renderer.render(world, camera);
  } finally {
    renderer.autoClear = autoClear;
    renderer.setViewport(viewport);
    renderer.setScissor(scissor);
    renderer.setScissorTest(scissorTest);
  }
}
