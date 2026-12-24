/**
 * christmas-tree-wishes · 鼠标 / 键盘 / 触控交互
 * 桌面：拖拽旋转、滚轮缩放；手机：单指旋转、双指捏合缩放。
 */

export function createControls(THREE, camera, canvas, treeRoot, opts = {}) {
  const pointers = new Map();
  let rotY = 0.35;
  let rotX = 0.04;
  let zoom = 1.0;
  let baseDist = 40;
  let pinchStart = 0;
  let pinchZoom = 1;
  let dragging = false;
  let lastX = 0, lastY = 0;
  let resetAnim = null;
  let resetRaf = 0;

  function cancelReset() {
    if (!resetAnim) return;
    resetAnim = null;
    cancelAnimationFrame(resetRaf);
  }

  function computeBaseDist() {
    const aspect = Math.max(0.35, window.innerWidth / Math.max(1, window.innerHeight));
    const halfTan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const distForH = 28.5 / (2 * halfTan);
    const distForW = 19.8 / (2 * halfTan * aspect);
    baseDist = Math.max(distForH, distForW);
    apply();
  }

  function apply() {
    treeRoot.rotation.y = rotY;
    treeRoot.rotation.x = rotX;
    camera.position.set(0, 1.4, baseDist * zoom);
    camera.lookAt(0, 0.6, 0);
  }

  function rotateBy(dx, dy) {
    cancelReset();
    rotY += dx * 0.0055;
    rotX = Math.max(-0.42, Math.min(0.42, rotX + dy * 0.0035));
    apply();
  }

  function zoomBy(factor) {
    cancelReset();
    zoom = Math.max(0.6, Math.min(1.75, zoom * factor));
    apply();
  }

  function resetView(smooth = false) {
    cancelReset();
    if (!smooth) {
      rotY = 0.35; rotX = 0.04; zoom = 1.0;
      apply();
      return;
    }
    // 取等价角中离目标最近的一圈，避免回正时长距离绕圈
    const targetY = 0.35;
    const fromY = rotY + Math.round((targetY - rotY) / (Math.PI * 2)) * Math.PI * 2;
    const fromX = rotX, fromZoom = zoom;
    const t0 = performance.now(), dur = 650;
    resetAnim = true;
    const tick = (now) => {
      if (!resetAnim) return;
      const p = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      rotY = fromY + (targetY - fromY) * e;
      rotX = fromX + (0.04 - fromX) * e;
      zoom = fromZoom + (1.0 - fromZoom) * e;
      apply();
      if (p < 1) resetRaf = requestAnimationFrame(tick);
      else resetAnim = null;
    };
    resetRaf = requestAnimationFrame(tick);
  }

  function onPointerDown(e) {
    if (e.target !== canvas && !canvas.contains(e.target)) return;
    try { canvas.setPointerCapture?.(e.pointerId); } catch { /* 合成事件或非活动指针可忽略 */ }
    cancelReset();
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      dragging = true; lastX = e.clientX; lastY = e.clientY;
    } else if (pointers.size === 2) {
      dragging = false;
      const pts = [...pointers.values()];
      pinchStart = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchZoom = zoom;
    }
  }

  function onPointerMove(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1 && dragging) {
      rotateBy(e.clientX - lastX, e.clientY - lastY);
      lastX = e.clientX; lastY = e.clientY;
    } else if (pointers.size >= 2 && pinchStart > 0) {
      const pts = [...pointers.values()];
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      cancelReset();
      zoom = Math.max(0.6, Math.min(1.75, pinchZoom * (pinchStart / Math.max(10, d))));
      apply();
    }
  }

  function onPointerUp(e) {
    pointers.delete(e.pointerId);
    if (pointers.size === 1) {
      const p = [...pointers.values()][0];
      dragging = true; lastX = p.x; lastY = p.y;
      pinchStart = 0;
    } else if (pointers.size === 0) {
      dragging = false; pinchStart = 0;
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoomBy(Math.exp(e.deltaY * 0.0009));
  }, { passive: false });

  window.addEventListener('resize', computeBaseDist);
  computeBaseDist();

  /** 可拖动的祝福标题（pointer capture，跨屏不中断） */
  function makeDraggable(el) {
    let active = false, sx = 0, sy = 0, ox = 0, oy = 0;
    el.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, input, a')) return;
      active = true;
      sx = e.clientX; sy = e.clientY;
      ox = parseFloat(el.dataset.ox || '0');
      oy = parseFloat(el.dataset.oy || '0');
      try { el.setPointerCapture?.(e.pointerId); } catch { /* 忽略无效指针捕获 */ }
      el.classList.add('dragging');
      e.preventDefault();
    });
    el.addEventListener('pointermove', (e) => {
      if (!active) return;
      const nx = ox + e.clientX - sx;
      const ny = oy + e.clientY - sy;
      const maxX = Math.max(20, window.innerWidth * 0.35);
      const maxY = Math.max(20, window.innerHeight * 0.3);
      const cx = Math.max(-maxX, Math.min(maxX, nx));
      const cy = Math.max(-maxY, Math.min(maxY, ny));
      el.dataset.ox = cx; el.dataset.oy = cy;
      el.style.transform = `translate(-50%, -50%) translate(${cx}px, ${cy}px)`;
    });
    const end = (e) => {
      if (!active) return;
      active = false;
      el.classList.remove('dragging');
      el.releasePointerCapture?.(e.pointerId);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }

  return { rotateBy, zoomBy, resetView, computeBaseDist, makeDraggable, get zoom() { return zoom; } };
}
