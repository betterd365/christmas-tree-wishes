/**
 * christmas-tree-wishes · 桌面端摄像头手势识别（MediaPipe HandLandmarker）
 * 6 种手势：张开手掌散开 / 握拳聚合 / V 字切主题 / OK 存图 / 竖拇指切音乐 / 单指指向旋转视角。
 * 连续帧防抖、缩放不变的距离阈值、GPU→CPU 回退与失败降级。
 */

const GLOBAL_CDN = new URLSearchParams(location.search).get('cdn') === 'global';
const NPMMIRROR = 'https://registry.npmmirror.com/@mediapipe/tasks-vision/0.10.14/files';
const JSD = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const UNPKG = 'https://unpkg.com/@mediapipe/tasks-vision@0.10.14';

// 默认国内镜像优先；?cdn=global 切换海外 CDN 优先（均保留多源回退）
const VISION_URLS = GLOBAL_CDN
  ? [`${JSD}/vision_bundle.mjs`, `${NPMMIRROR}/vision_bundle.mjs`, `${UNPKG}/vision_bundle.mjs`]
  : [`${NPMMIRROR}/vision_bundle.mjs`, `${JSD}/vision_bundle.mjs`, `${UNPKG}/vision_bundle.mjs`];
const WASM_BASES = GLOBAL_CDN
  ? [`${JSD}/wasm`, `${NPMMIRROR}/wasm`]
  : [`${NPMMIRROR}/wasm`, `${JSD}/wasm`];
const GOOGLE_MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const HF_MIRROR_MODEL = 'https://hf-mirror.com/litert-community/MediaPipe-HandLandmarker-Full/resolve/main/hand_landmarker.task';
const LOCAL_MODEL = new URL('../assets/hand_landmarker.task', import.meta.url).href;
// 本地自托管优先；其后的回退源按实测稳定性排序（hf-mirror 直连可能重定向超时，放最后）
const MODEL_URLS = [LOCAL_MODEL, GOOGLE_MODEL, HF_MIRROR_MODEL];

export const GESTURE_META = {
  open: { label: '张开手掌', action: '散开为星云', color: '#ffd479' },
  fist: { label: '握紧拳头', action: '聚合为圣诞树', color: '#7ce8ff' },
  victory: { label: 'V 字手势', action: '切换下一套主题', color: '#c4a6ff' },
  ok: { label: 'OK 捏合', action: '保存画面 PNG', color: '#8ff0b0' },
  thumb_up: { label: '竖大拇指', action: '播放 / 暂停音乐', color: '#ffb86c' },
  point: { label: '单指指向', action: '左右移动旋转视角', color: '#ff8fb8' },
};

async function importVision() {
  let lastErr;
  for (const url of VISION_URLS) {
    try { return await import(/* @vite-ignore */ url); } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('手势识别库 CDN 加载失败');
}

function dist(a, b) {
  const dx = a.x - b.x, dy = a.y - b.y, dz = (a.z || 0) - (b.z || 0);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

export function classify(landmarks) {
  const wrist = landmarks[0];
  const palm = Math.max(0.04, dist(wrist, landmarks[9]));
  const fingerPairs = [[8, 6, 5], [12, 10, 9], [16, 14, 13], [20, 18, 17]];
  const flags = [];
  for (const [tip, pip] of fingerPairs) {
    // 以指尖到手腕的距离相对 PIP 到手腕的距离判定伸展；对手掌倾斜更稳健
    flags.push(dist(landmarks[tip], wrist) > dist(landmarks[pip], wrist) * 1.08);
  }
  const [indexExt, middleExt, ringExt, pinkyExt] = flags;
  const allFourExt = flags.every(Boolean);
  const allFourCurled = flags.every((f) => !f);
  const thumbFromMcp = dist(landmarks[4], landmarks[17]) > dist(landmarks[3], landmarks[17]) * 1.12;
  const thumbFromWrist = dist(landmarks[4], wrist) > dist(landmarks[3], wrist) * 1.25;
  const thumbUp = thumbFromMcp && thumbFromWrist && landmarks[4].y < landmarks[3].y - 0.012;
  const thumbExt = thumbFromMcp || thumbUp;

  // 1) OK 捏合：拇指与食指指尖成环，其余三指伸直（按掌宽归一化，远近手都稳定）
  const pinchRatio = dist(landmarks[4], landmarks[8]) / palm;
  if (pinchRatio < 0.45 && middleExt && ringExt && pinkyExt) return 'ok';

  // 2) 张开手掌
  if (allFourExt && (thumbExt || flags.filter(Boolean).length >= 4)) return 'open';

  // 3) V 字：食指 + 中指伸出，无名指 + 小指弯曲
  if (indexExt && middleExt && !ringExt && !pinkyExt) return 'victory';

  // 4) 单指指向：仅食指伸出
  if (indexExt && !middleExt && !ringExt && !pinkyExt && !thumbExt) return 'point';

  // 5) 竖大拇指：仅拇指向上伸出
  if (allFourCurled && thumbUp) return 'thumb_up';

  // 6) 握紧拳头
  if (allFourCurled) return 'fist';

  return null;
}

function drawSkeleton(ctx, landmarks, w, h, label, meta = GESTURE_META) {
  ctx.clearRect(0, 0, w, h);
  const conns = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
  const px = (p) => ({ x: (1 - p.x) * w, y: p.y * h });
  ctx.strokeStyle = meta[label]?.color || 'rgba(220,240,255,0.75)';
  ctx.lineWidth = 1.8;
  for (const [a, b] of conns) {
    const pa = px(landmarks[a]), pb = px(landmarks[b]);
    ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  for (const p of landmarks) {
    const q = px(p);
    ctx.beginPath(); ctx.arc(q.x, q.y, 2, 0, Math.PI * 2); ctx.fill();
  }
}

export function createGestureController(opts = {}) {
  const video = opts.video;
  const overlay = opts.overlay;
  const onGesture = opts.onGesture || (() => {});
  const onStatus = opts.onStatus || (() => {});
  const onFrame = opts.onFrame || (() => {});
  const onLabel = opts.onLabel || (() => {});
  const META = opts.meta || GESTURE_META;

  let stream = null;
  let landmarker = null;
  let running = false;
  let rafId = 0;
  let lastVideoTime = -1;
  let candidate = null;
  let candidateFrames = 0;
  let stable = null;
  let lastEmit = 0;
  let lastLabel = null;
  let ctx = overlay ? overlay.getContext('2d') : null;

  function setStatus(text, tone = 'info') {
    onStatus({ text, tone, active: running });
  }

  function updateLabel(label) {
    if (label === lastLabel) return;
    lastLabel = label;
    if (label && META[label]) {
      onLabel(`${META[label].label} · ${META[label].action}`, META[label].color);
    } else {
      onLabel('未识别手势 · 请正对手掌', null);
    }
  }

  async function initLandmarker() {
    if (landmarker) return landmarker;
    onStatus({ text: '正在加载手势模型…', tone: 'loading', active: false });
    const vision = await importVision();
    let lastErr;
    for (const wasmBase of WASM_BASES) {
      let fileset;
      try {
        fileset = await vision.FilesetResolver.forVisionTasks(wasmBase);
      } catch (e) {
        lastErr = e;
        continue;
      }
      for (const modelUrl of MODEL_URLS) {
        for (const delegate of ['GPU', 'CPU']) {
          try {
            landmarker = await vision.HandLandmarker.createFromOptions(fileset, {
              baseOptions: { modelAssetPath: modelUrl, delegate },
              runningMode: 'VIDEO',
              numHands: 1,
              minHandDetectionConfidence: 0.55,
              minHandPresenceConfidence: 0.55,
              minTrackingConfidence: 0.5,
            });
            return landmarker;
          } catch (e) {
            lastErr = e;
          }
        }
      }
    }
    throw lastErr || new Error('手势模型或 WASM 加载失败');
  }

  async function start() {
    if (running) return true;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setStatus('摄像头需要 HTTPS 或 localhost 环境，当前不可用', 'error');
      throw new Error('当前环境不支持摄像头（需 HTTPS 或 localhost）');
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      video.srcObject = stream;
      await video.play();
      await initLandmarker();
      running = true;
      setStatus(opts.readyText || '手势已就绪：手掌散开 · 握拳聚合 · V 切主题 · OK 存图 · 拇指音乐 · 单指旋转', 'ok');
      loop();
      return true;
    } catch (err) {
      if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
      const fallback = opts.fallbackHint || '鼠标 / 键盘 / 按钮控制';
      const msg = err?.name === 'NotAllowedError'
        ? `摄像头权限被拒绝；请允许权限，或使用${fallback}`
        : err?.name === 'NotFoundError'
          ? `未检测到摄像头设备；可使用${fallback}`
          : `手势启动失败：${err?.message || '模型或 CDN 不可达'}；其他控制方式不受影响`;
      setStatus(msg, 'error');
      throw err;
    }
  }

  function loop() {
    if (!running) return;
    rafId = requestAnimationFrame(loop);
    if (!landmarker || video.readyState < 2) return;
    if (video.currentTime === lastVideoTime) return;
    lastVideoTime = video.currentTime;
    let result;
    try {
      result = landmarker.detectForVideo(video, performance.now());
    } catch (err) {
      console.warn('[gestures] 检测异常', err);
      return;
    }
    const lm = result?.landmarks?.[0];
    if (!lm) {
      candidate = null; candidateFrames = 0;
      updateLabel(null);
      onFrame({ gesture: null, stable: null, point: null });
      if (ctx) ctx.clearRect(0, 0, overlay.width, overlay.height);
      return;
    }
    const g = classify(lm);
    if (g && g === candidate) candidateFrames++;
    else { candidate = g; candidateFrames = 1; }
    let label = stable;
    if (candidateFrames >= 3 && candidate !== stable && candidate) {
      const now = performance.now();
      if (now - lastEmit > 220) {
        stable = candidate;
        lastEmit = now;
        label = stable;
        onGesture(stable);
      }
    } else if (!candidate && candidateFrames >= 6) {
      stable = null;
      label = null;
    }
    updateLabel(label);
    onFrame({ gesture: label, stable, point: lm[8], landmarks: lm });
    if (ctx) drawSkeleton(ctx, lm, overlay.width, overlay.height, label, META);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(rafId);
    if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
    if (video) video.srcObject = null;
    if (ctx) ctx.clearRect(0, 0, overlay.width, overlay.height);
    candidate = null; candidateFrames = 0; stable = null; lastLabel = null;
    updateLabel(null);
    setStatus('摄像头已关闭', 'idle');
  }

  return { start, stop, get active() { return running; } };
}
