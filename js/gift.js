/**
 * christmas-tree-wishes · 送给安安 & 谦谦的礼物版
 * 复用独立实现的 3D 引擎；照片与原创八音盒随礼物静态资源提供，不上传第三方。
 */

import * as THREE from 'three';
import { getTheme } from './themes.js';
import { createEnvironment } from './environment.js';
import { createTree } from './tree.js';
import { createControls } from './controls.js';
import { createPhotoManager } from './photos.js';
import { createGiftPlay } from './gift-play.js';

const GIFT = {
  dedication: '致 安安 & 谦谦',
  line1: '亲爱的宝贝们，圣诞老人今晚会路过我们的屋顶。他可能不会带很多礼物，但他会带走你们这一年所有的害怕和难过。',
  line2: '剩下的，是糖、星星、还有爸爸妈妈永远爱你们这件事。圣诞快乐，我的两个小公主。',
  themeOrder: ['gilded', 'rose'],
  photos: [
    { id: 'anan', url: './assets/gift/anan.jpg', label: '安安', x: -4.15, y: 2.75, z: 5.55, scale: 0.94, stagger: 0.24 },
    { id: 'qianqian', url: './assets/gift/qianqian.jpg', label: '谦谦', x: 4.15, y: 2.75, z: 5.55, scale: 0.94, stagger: 0.32 },
    { id: 'family', url: './assets/gift/family.jpg', label: '爸爸妈妈和我们', x: 0, y: 6.55, z: 3.65, scale: 0.84, stagger: 0.40 },
  ],
};

function detectMobile() {
  const coarse = window.matchMedia?.('(hover: none) and (pointer: coarse)').matches;
  return window.innerWidth <= 760 || (coarse && window.innerWidth < 1024);
}

const isMobile = detectMobile();
const quality = 'auto';
let theme = getTheme(GIFT.themeOrder[0]);
let mode = 'scatter';
let opened = false;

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
renderer.toneMappingExposure = 1.06;
renderer.outputColorSpace = THREE.SRGBColorSpace;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 400);
const env = createEnvironment(THREE, scene, camera, renderer, theme, { isMobile, quality });
const tree = createTree(THREE, scene, theme, { isMobile, quality });
const controls = createControls(THREE, camera, renderer.domElement, tree.root);
const photos = createPhotoManager(THREE, scene, camera, {
  theme,
  maxAnisotropy: renderer.capabilities.getMaxAnisotropy(),
});

// 祝福文案（父母原话，一字不改）
document.getElementById('blessing-dedication').textContent = GIFT.dedication;
document.getElementById('blessing-line1').textContent = GIFT.line1;
document.getElementById('blessing-line2').textContent = GIFT.line2;

// 内置原创八音盒
const music = new Audio('./assets/gift/music-box.m4a');
music.loop = true;
music.preload = 'auto';
music.volume = 0;
let volumeTimer = null;

function fadeMusic(to, duration = 1500) {
  clearInterval(volumeTimer);
  const from = music.volume;
  const t0 = performance.now();
  volumeTimer = setInterval(() => {
    const p = Math.min(1, (performance.now() - t0) / duration);
    music.volume = Math.max(0, Math.min(1, from + (to - from) * p));
    if (p >= 1) clearInterval(volumeTimer);
  }, 40);
}
async function startMusic() {
  try {
    await music.play();
    fadeMusic(0.55, 1800);
    updateAudioBtn();
    return true;
  } catch (err) {
    console.warn('[gift] 音频播放被浏览器拦截', err);
    return false;
  }
}
function updateAudioBtn() {
  const b = document.getElementById('btn-audio');
  b.textContent = music.paused ? '♪ 播放音乐' : '♪ 暂停音乐';
  b.classList.toggle('on', !music.paused);
}
music.addEventListener('play', updateAudioBtn);
music.addEventListener('pause', updateAudioBtn);

let play = null;

function applyTheme(id) {
  theme = getTheme(id);
  env.applyTheme(theme);
  tree.applyTheme(theme, quality);
  photos.applyTheme(theme);
  play?.setTheme(theme);
  const root = document.documentElement.style;
  root.setProperty('--accent', theme.palette.ui);
  root.setProperty('--accent-soft', theme.palette.uiSoft);
  root.setProperty('--text', theme.palette.text);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.palette.bgTop);
  document.getElementById('btn-theme').textContent = theme.name;
  document.documentElement.dataset.giftTheme = theme.id;
}

function setMode(next) {
  mode = next === 'scatter' ? 'scatter' : 'tree';
  tree.setSpreadTarget(mode === 'scatter');
  document.getElementById('btn-scatter').textContent = mode === 'scatter' ? '聚成圣诞树' : '散开星云';
}

function toast(text) {
  const wrap = document.getElementById('toast-wrap');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 2200);
}

function wrapText(ctx, text, maxWidth) {
  const lines = [];
  let cur = '';
  for (const ch of text) {
    const t = cur + ch;
    if (ctx.measureText(t).width > maxWidth && cur) { lines.push(cur); cur = ch; }
    else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

async function exportPNG() {
  env.composer.render();
  const src = renderer.domElement;
  const out = document.createElement('canvas');
  out.width = src.width; out.height = src.height;
  const ctx = out.getContext('2d');
  ctx.drawImage(src, 0, 0);
  const scale = out.width / Math.max(1, window.innerWidth);
  const rect = document.getElementById('blessing').getBoundingClientRect();
  const cx = (rect.left + rect.width / 2) * scale;
  let y = rect.top * scale;
  const cells = [
    { text: GIFT.dedication, size: parseFloat(getComputedStyle(document.getElementById('blessing-dedication')).fontSize) * scale, weight: 400, family: '"Ma Shan Zheng", "Noto Serif SC", serif', gap: 14 * scale, color: '#f3d394' },
    { text: GIFT.line1, size: parseFloat(getComputedStyle(document.getElementById('blessing-line1')).fontSize) * scale, weight: 500, family: '"Noto Serif SC", serif', gap: 10 * scale, color: '#ffebc7' },
    { text: GIFT.line2, size: parseFloat(getComputedStyle(document.getElementById('blessing-line2')).fontSize) * scale, weight: 500, family: '"Noto Serif SC", serif', gap: 0, color: '#ffebc7' },
  ];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.shadowColor = 'rgba(0,0,0,0.92)';
  ctx.shadowBlur = 14 * scale;
  for (const c of cells) {
    ctx.font = `${c.weight} ${c.size}px ${c.family}`;
    ctx.fillStyle = c.color;
    const lines = wrapText(ctx, c.text, Math.min(out.width * 0.86, 900 * scale));
    for (const ln of lines) {
      ctx.fillText(ln, cx, y);
      y += c.size * 1.7;
    }
    y += c.gap;
  }
  const a = document.createElement('a');
  a.download = `给安安和谦谦的圣诞礼物-${Date.now()}.png`;
  a.href = out.toDataURL('image/png');
  a.click();
  toast('已保存礼物画面');
}

function openGift() {
  if (opened) return;
  opened = true;
  play?.setOpened(true);
  document.getElementById('btn-open').disabled = true;
  document.getElementById('gift-cover').classList.add('opened');
  startMusic();
  setMode('tree');
  setTimeout(() => document.getElementById('blessing').classList.add('visible'), 1100);
  setTimeout(() => photos.setRevealCount(1), 1800);
  setTimeout(() => photos.setRevealCount(2), 2600);
  setTimeout(() => photos.setRevealCount(3), 3400);
}

document.getElementById('btn-open').addEventListener('click', openGift);
document.getElementById('btn-theme').addEventListener('click', () => {
  const i = GIFT.themeOrder.indexOf(theme.id);
  applyTheme(GIFT.themeOrder[(i + 1) % GIFT.themeOrder.length]);
  toast(`已切换：${theme.name}`);
});
document.getElementById('btn-audio').addEventListener('click', () => {
  if (music.paused) startMusic();
  else { fadeMusic(0, 400); setTimeout(() => music.pause(), 420); }
});
document.getElementById('btn-save').addEventListener('click', exportPNG);
document.getElementById('btn-scatter').addEventListener('click', () => setMode(mode === 'scatter' ? 'tree' : 'scatter'));
document.getElementById('btn-reset').addEventListener('click', () => { controls.resetView(); toast('视角已回正'); });
window.addEventListener('keydown', (e) => {
  if (e.key === 'h' || e.key === 'H') {
    document.body.classList.toggle('gift-ui-hidden');
  } else if (e.key === ' ') {
    e.preventDefault(); setMode(mode === 'scatter' ? 'tree' : 'scatter');
  }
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

setMode('scatter');

play = createGiftPlay(THREE, {
  scene, camera, canvas: renderer.domElement, tree, photos,
  getTheme: () => theme,
  toast,
  getMusicPlaying: () => !music.paused,
});
applyTheme(GIFT.themeOrder[0]);

// 预置三张照片（静态资源，不写入 IndexedDB）
Promise.all(GIFT.photos.map((p) => photos.addStaticPhoto(p.url, p)))
  .then(() => {
    photos.setRevealCount(0);
    const clock = new THREE.Clock();
    let elapsed = 0;
    function animate() {
      requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt;
      env.update(dt, elapsed);
      tree.update(dt, elapsed, quality);
      photos.update(dt, elapsed, tree.getSpread());
      play.update(dt, elapsed);
      env.composer.render();
    }
    animate();
    window.__TREE_READY__ = true;
    window.__GIFT_READY__ = true;
    clearTimeout(window.__TREE_WATCHDOG__);
    window.__GIFT_DEBUG__ = {
      getTheme: () => theme.id,
      getMode: () => mode,
      getSpread: () => tree.getSpread(),
      getPhotoCount: () => photos.getCount(),
      getMusicPlaying: () => !music.paused,
      getMusicVolume: () => music.volume,
      isOpened: () => opened,
      getLit: () => play.getLit(),
      getWishes: () => play.getWishes(),
      isCardOpen: () => play.isCardOpen(),
      openWishInput: () => play.openWishInput(),
      getTargets: () => {
        const proj = (v) => {
          const p = v.clone().project(camera);
          return { x: (p.x * 0.5 + 0.5) * window.innerWidth, y: (-p.y * 0.5 + 0.5) * window.innerHeight };
        };
        const out = {};
        for (const id of ['anan', 'qianqian', 'family']) {
          const v = photos.getWorldPosition(id);
          if (v) out[id] = proj(v);
        }
        if (tree.topper) out.topper = proj(tree.topper.getWorldPosition(new THREE.Vector3()));
        return out;
      },
      diagnosePick: (x, y) => {
        const r = new THREE.Raycaster();
        r.setFromCamera(new THREE.Vector2((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1), camera);
        return { picked: photos.pick(r), items: photos.getDebugInfo() };
      },
      getBlessing: () => ({
        dedication: document.getElementById('blessing-dedication').textContent,
        line1: document.getElementById('blessing-line1').textContent,
        line2: document.getElementById('blessing-line2').textContent,
      }),
      openGift,
    };
  })
  .catch((err) => {
    window.__TREE_LOAD_ERROR__ = `礼物照片加载失败：${err.message}`;
    console.error('[gift] 初始化失败', err);
  });
