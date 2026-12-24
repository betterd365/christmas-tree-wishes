/**
 * christmas-tree-wishes · 应用入口（独立实现）
 * 仅依赖 MIT 许可的 Three.js 与 Apache-2.0 许可的 MediaPipe，无上游圣诞树代码。
 */

import * as THREE from 'three';
import { getTheme, THEMES, THEME_ORDER } from './themes.js?v=20261224b';
import { DEFAULT_STATE, loadLocalSettings, saveLocalSettings, encodeShareState, decodeShareState } from './store.js?v=20261224b';
import { createEnvironment } from './environment.js?v=20261224b';
import { createTree } from './tree.js?v=20261224b';
import { createControls } from './controls.js?v=20261224b';
import { createPhotoManager } from './photos.js?v=20261224b';
import { createAudioManager } from './audio.js?v=20261224b';
import { createGestureController } from './gestures.js?v=20261224b';
import { createUI } from './ui.js?v=20261224b';

function detectMobile() {
  const coarse = window.matchMedia?.('(hover: none) and (pointer: coarse)').matches;
  return window.innerWidth <= 760 || (coarse && window.innerWidth < 1024);
}

function mergeState(...sources) {
  const out = { ...DEFAULT_STATE };
  for (const s of sources) {
    if (!s) continue;
    for (const k of Object.keys(out)) {
      if (s[k] !== undefined && s[k] !== null && s[k] !== '') out[k] = s[k];
    }
  }
  return out;
}

const isMobile = detectMobile();
const hashState = decodeShareState(location.hash);
let state = mergeState(loadLocalSettings(), hashState);
if (hashState) saveLocalSettings(state);

let theme = getTheme(state.theme);
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({
  antialias: !isMobile,
  alpha: false,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.4 : 1.8));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.outputColorSpace = THREE.SRGBColorSpace;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 400);
const env = createEnvironment(THREE, scene, camera, renderer, theme, { isMobile, quality: state.quality });
const tree = createTree(THREE, scene, theme, { isMobile, quality: state.quality });
const controls = createControls(THREE, camera, renderer.domElement, tree.root);
const photos = createPhotoManager(THREE, scene, camera, {
  theme,
  maxAnisotropy: renderer.capabilities.getMaxAnisotropy(),
});
const audio = createAudioManager({ onChange: (info) => ui?.setAudioState(info) });

let mode = 'tree';
let ui = null;

function setMode(next) {
  mode = next === 'scatter' ? 'scatter' : 'tree';
  tree.setSpreadTarget(mode === 'scatter');
}

function patchState(patch) {
  state = { ...state, ...patch };
  saveLocalSettings(state);
  if (patch.theme && patch.theme !== theme.id && THEMES[patch.theme]) {
    theme = getTheme(patch.theme);
    env.applyTheme(theme);
    tree.applyTheme(theme, state.quality);
    photos.applyTheme(theme);
    ui.applyThemeVars(theme);
    ui.renderThemes(state.theme);
  }
  if (patch.quality) {
    tree.setQuality(patch.quality);
    ui.setParticleCount(tree.getParticleCount());
  }
  ui.applyBlessing(state);
}

async function exportPNG() {
  try {
    env.composer.render();
    const src = renderer.domElement;
    const out = document.createElement('canvas');
    out.width = src.width; out.height = src.height;
    const ctx = out.getContext('2d');
    ctx.drawImage(src, 0, 0);
    const scale = out.width / Math.max(1, window.innerWidth);

    // 将 HTML 祝福排版合成进 PNG
    const rect = document.getElementById('blessing').getBoundingClientRect();
    const cx = (rect.left + rect.width / 2) * scale;
    let y = rect.top * scale;
    const cells = [
      { text: state.dedication, size: parseFloat(getComputedStyle(document.getElementById('blessing-dedication')).fontSize) * scale, weight: 400, spacing: 0.24, alpha: 0.78, mb: 10 * scale },
      { text: state.line1, size: parseFloat(getComputedStyle(document.getElementById('blessing-line1')).fontSize) * scale, weight: 600, spacing: 0.04, alpha: 1, mb: 8 * scale },
      { text: state.line2, size: parseFloat(getComputedStyle(document.getElementById('blessing-line2')).fontSize) * scale, weight: 500, spacing: 0, alpha: 0.95, mb: 0 },
    ];
    const family = getComputedStyle(document.getElementById('blessing-line1')).fontFamily;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = state.color;
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 16 * scale;
    const maxW = rect.width * scale * 0.98;
    for (const c of cells) {
      if (!c.text) continue;
      ctx.font = `${c.weight} ${c.size}px ${family}`;
      ctx.globalAlpha = c.alpha;
      const lines = wrapText(ctx, c.text, maxW);
      const lineH = c.size * 1.4;
      for (const line of lines) {
        if (Math.abs(c.spacing) > 0.001 && ctx.letterSpacing !== undefined) ctx.letterSpacing = `${c.spacing * c.size}px`;
        ctx.fillText(line, cx, y);
        y += lineH;
      }
      if (ctx.letterSpacing !== undefined) ctx.letterSpacing = '0px';
      y += c.mb;
    }
    ctx.globalAlpha = 1;

    const link = document.createElement('a');
    const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    link.download = `christmas-tree-wishes-${ts}.png`;
    link.href = out.toDataURL('image/png');
    link.click();
    ui.toast('画面已保存为 PNG', 'ok');
  } catch (err) {
    console.error('[png] 导出失败', err);
    ui.toast('PNG 导出失败：' + (err?.message || '未知错误'), 'error');
  }
}

function wrapText(ctx, text, maxWidth) {
  const chars = [...text];
  const lines = [];
  let cur = '';
  for (const ch of chars) {
    const test = cur + ch;
    if (ctx.measureText(test).width > maxWidth && cur) {
      lines.push(cur); cur = ch;
    } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}

async function shareLink() {
  const url = location.origin + location.pathname + encodeShareState(state);
  history.replaceState(null, '', encodeShareState(state));
  try {
    await navigator.clipboard.writeText(url);
    ui.toast('分享链接已复制（仅含主题与祝福文字，不含照片/音乐）', 'ok', 3800);
  } catch {
    const input = document.createElement('textarea');
    input.value = url; input.style.position = 'fixed'; input.style.opacity = '0';
    document.body.appendChild(input); input.select();
    const ok = document.execCommand('copy');
    input.remove();
    ui.toast(ok ? '链接已复制' : '复制失败，请手动复制地址栏链接', ok ? 'ok' : 'error', 3800);
  }
}

const gesture = createGestureController({
  video: document.getElementById('cam-video'),
  overlay: document.getElementById('cam-overlay'),
  preview: document.getElementById('cam-widget'),
  onGesture: (g) => {
    switch (g) {
      case 'open':
        setMode('scatter');
        ui.toast('张开手掌 · 粒子散开', 'ok', 1400);
        break;
      case 'fist':
        setMode('tree');
        ui.toast('握紧拳头 · 粒子聚合', 'ok', 1400);
        break;
      case 'victory': {
        const idx = THEME_ORDER.indexOf(state.theme);
        const next = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
        patchState({ theme: next });
        ui.toast(`V 字手势 · 已切换至「${getTheme(next).name}」`, 'ok', 1800);
        break;
      }
      case 'ok':
        exportPNG();
        break;
      case 'thumb_up':
        if (audio.hasAudio) {
          audio.toggle();
          ui.toast('竖大拇指 · 播放 / 暂停背景音乐', 'ok', 1600);
        } else {
          ui.toast('竖大拇指 · 尚未上传背景音乐，可在「照片音乐」中添加', 'info', 2200);
        }
        break;
      case 'point':
        ui.toast('单指指向 · 左右移动手指旋转视角', 'ok', 1800);
        break;
      default:
        break;
    }
  },
  onFrame: (frame) => {
    // 单指指向：按食指相对画面中心的水平位置连续旋转（画面为镜像显示）
    if (frame.stable === 'point' && frame.point) {
      controls.rotateBy((0.5 - frame.point.x) * 16, 0);
    }
  },
  onLabel: (text, color) => ui.setGestureLabel(text, color),
  onStatus: (s) => {
    ui.setGestureStatus(s.text, s.tone);
    ui.setCameraVisible(gesture.active || s.tone === 'loading');
  },
});

async function toggleGesture() {
  if (gesture.active) { gesture.stop(); ui.setCameraVisible(false); return; }
  try { await gesture.start(); } catch { /* 状态已由 onStatus 提示 */ }
}

ui = createUI({
  onTheme: (id) => patchState({ theme: id }),
  onPatch: patchState,
  onMode: (m) => setMode(m),
  onSavePNG: exportPNG,
  onShare: shareLink,
  onGestureToggle: toggleGesture,
  onResetView: () => controls.resetView(),
  onResetWish: () => {
    patchState({
      dedication: DEFAULT_STATE.dedication,
      line1: DEFAULT_STATE.line1,
      line2: DEFAULT_STATE.line2,
      font: DEFAULT_STATE.font,
      size: DEFAULT_STATE.size,
      color: theme.palette.text,
    });
    ui.toast('已恢复默认祝福', 'ok');
  },
  onResetTitle: () => {
    const el = document.getElementById('blessing');
    el.dataset.ox = '0'; el.dataset.oy = '0';
    el.style.transform = 'translate(-50%, -50%)';
    ui.toast('文字位置已复位', 'ok');
  },
  onAddPhoto: async (file) => {
    try { await photos.addFile(file); ui.toast('照片已加入本地挂饰', 'ok'); }
    catch (e) { ui.toast(e.message || '照片添加失败', 'error'); }
  },
  onRemovePhoto: async (id) => { await photos.remove(id); ui.toast('已删除照片', 'ok'); },
  onClearPhotos: async () => { await photos.clear(); ui.toast('已清空本地照片', 'ok'); },
  onAddAudio: async (file) => {
    try { await audio.setFile(file); ui.toast('音乐已保存到本机浏览器，点击播放', 'ok'); }
    catch (e) { ui.toast(e.message || '音乐添加失败', 'error'); }
  },
  onToggleAudio: async () => {
    if (!audio.hasAudio) { ui.toast('请先上传本地音乐', 'error'); return; }
    await audio.toggle();
  },
  onClearAudio: async () => { await audio.clear(); ui.toast('已移除本地音乐', 'ok'); },
  onVolume: (v) => audio.setVolume(v),
});

ui.applyThemeVars(theme);
ui.renderThemes(state.theme);
ui.renderFonts(state.font);
ui.applyBlessing(state);
ui.setParticleCount(tree.getParticleCount());
controls.makeDraggable(document.getElementById('blessing'));

photos.loadAll().then(() => ui.renderPhotoList());
audio.loadSaved().then((rec) => { if (rec) ui.setAudioState({ name: rec.name }); });

window.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  const k = e.key.toLowerCase();
  if (e.code === 'Space') { e.preventDefault(); setMode('tree'); }
  else if (k === 'z') setMode('scatter');
  else if (k === 's') { e.preventDefault(); exportPNG(); }
  else if (k === 'h') ui.toggleUI();
  else if (k === 'g') toggleGesture();
  else if (k === 'm') { if (audio.hasAudio) audio.toggle(); else ui.toast('请先上传本地音乐', 'error'); }
  else if (k === 'arrowleft') controls.rotateBy(-60, 0);
  else if (k === 'arrowright') controls.rotateBy(60, 0);
  else if (k === 'arrowup') controls.rotateBy(0, -45);
  else if (k === 'arrowdown') controls.rotateBy(0, 45);
  else if (k === '+' || k === '=') controls.zoomBy(0.9);
  else if (k === '-' || k === '_') controls.zoomBy(1.1);
  else if (k === 'escape') ui.closePanel();
});

window.addEventListener('hashchange', () => {
  const s = decodeShareState(location.hash);
  if (s) { patchState(s); ui.toast('已从分享链接还原设置', 'ok'); }
});

function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.4 : 1.8));
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  tree.setPixelRatio(renderer.getPixelRatio());
  env.resize(w, h);
}
window.addEventListener('resize', onResize);

const clock = new THREE.Clock();
let elapsed = 0;
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;
  env.update(dt, elapsed);
  tree.update(dt, elapsed, state.quality);
  photos.update(dt, elapsed, tree.getSpread());
  env.composer.render();
}
animate();

window.__TREE_READY__ = true;
clearTimeout(window.__TREE_WATCHDOG__);
window.__TREE_DEBUG__ = {
  getMode: () => mode,
  getSpread: () => tree.getSpread(),
  getParticleCount: () => tree.getParticleCount(),
  getTheme: () => theme.id,
  getPhotoCount: () => photos.getCount(),
  getZoom: () => controls.zoom,
  getAudioPlaying: () => audio.playing,
  getAudioName: () => audio.name,
  audioDebug: () => audio.debug,
};
console.info('[christmas-tree-wishes] 独立实现已启动 · 粒子数', tree.getParticleCount(), '· 主题', theme.name);
