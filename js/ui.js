/**
 * christmas-tree-wishes · 界面绑定与交互反馈
 */

import { THEMES, THEME_ORDER, FONT_OPTIONS } from './themes.js?v=20261224b';
import { GESTURE_META } from './gestures.js?v=20261224b';
import { LocalMedia } from './store.js?v=20261224b';

const $ = (id) => document.getElementById(id);
const SWATCHES = ['#f2fbff', '#ffe7a8', '#ffd0e6', '#9ff4ff', '#ffc478', '#d8b4ff'];

export function createUI(handlers) {
  const themeGrid = $('theme-grid');
  const fontSelect = $('inp-font');
  const swatches = $('swatches');
  const toastWrap = $('toast-wrap');
  let thumbUrls = [];
  let statusText = '未开启 · 可使用鼠标与键盘完整控制';

  function toast(msg, tone = 'info', ms = 2800) {
    const el = document.createElement('div');
    el.className = 'toast ' + tone;
    el.textContent = msg;
    toastWrap.appendChild(el);
    setTimeout(() => el.remove(), ms);
  }

  function applyThemeVars(theme) {
    const root = document.documentElement.style;
    root.setProperty('--accent', theme.palette.ui);
    root.setProperty('--accent-soft', theme.palette.uiSoft);
    root.setProperty('--text', theme.palette.text);
    $('brand-sub').textContent = `${theme.name} · ${theme.subtitle}`;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.palette.bgTop);
  }

  function applyBlessing(state) {
    const root = document.documentElement.style;
    root.setProperty('--blessing-size', `${state.size}px`);
    root.setProperty('--blessing-font', FONT_OPTIONS.find((f) => f.id === state.font)?.css || FONT_OPTIONS[0].css);
    root.setProperty('--blessing-color', state.color);
    $('blessing-dedication').textContent = state.dedication;
    $('blessing-line1').textContent = state.line1;
    $('blessing-line2').textContent = state.line2;
    $('inp-dedication').value = state.dedication;
    $('inp-line1').value = state.line1;
    $('inp-line2').value = state.line2;
    $('inp-font').value = state.font;
    $('inp-size').value = state.size;
    $('size-val').textContent = `${state.size}px`;
    $('inp-color').value = /^#[0-9a-fA-F]{6}$/.test(state.color) ? state.color : '#f2fbff';
    $('quality').value = state.quality || 'auto';
  }

  function renderThemes(active) {
    themeGrid.innerHTML = '';
    for (const id of THEME_ORDER) {
      const t = THEMES[id];
      const btn = document.createElement('button');
      btn.className = 'theme-card' + (id === active ? ' active' : '');
      btn.dataset.theme = id;
      btn.innerHTML = `
        <div class="theme-dots">
          <i style="background:${t.palette.core}"></i>
          <i style="background:${t.palette.mid}"></i>
          <i style="background:${t.palette.outer}"></i>
          <i style="background:${t.palette.star}"></i>
        </div>
        <div class="theme-name">${t.name}</div>
        <div class="theme-tag">${t.tag}</div>
        <div class="theme-desc">${t.subtitle}</div>
      `;
      btn.addEventListener('click', () => handlers.onTheme(id));
      themeGrid.appendChild(btn);
    }
  }

  function renderFonts(active) {
    fontSelect.innerHTML = '';
    for (const f of FONT_OPTIONS) {
      const o = document.createElement('option');
      o.value = f.id; o.textContent = f.label;
      fontSelect.appendChild(o);
    }
    fontSelect.value = active;
  }

  function renderSwatches() {
    swatches.innerHTML = '';
    for (const c of SWATCHES) {
      const b = document.createElement('button');
      b.className = 'swatch'; b.style.background = c; b.title = c;
      b.addEventListener('click', () => {
        $('inp-color').value = c;
        handlers.onPatch({ color: c });
      });
      swatches.appendChild(b);
    }
  }

  function setParticleCount(n) {
    $('particle-count').textContent = n.toLocaleString('zh-CN');
  }

  function setGestureStatus(text, tone = 'info') {
    statusText = text;
    $('gesture-status').textContent = text;
    $('cam-label').textContent = text.length > 28 ? text.slice(0, 28) + '…' : text;
    $('btn-gesture').classList.toggle('btn-primary', tone === 'ok');
  }

  function setGestureLabel(text, color) {
    const el = $('cam-label');
    el.textContent = text || statusText;
    el.style.color = color || '';
  }

  function renderGestureLegend() {
    const box = $('gesture-legend');
    if (!box) return;
    box.innerHTML = '';
    for (const meta of Object.values(GESTURE_META)) {
      const row = document.createElement('li');
      row.innerHTML = `<span class="gesture-dot" style="background:${meta.color}"></span><kbd>${meta.label}</kbd> ${meta.action}`;
      box.appendChild(row);
    }
  }

  function setCameraVisible(visible) {
    $('cam-widget').hidden = !visible;
    $('btn-gesture-panel').textContent = visible ? '关闭摄像头手势' : '开启摄像头手势';
  }

  function syncPanelClass() {
    document.body.classList.toggle('panel-open', $('panel').classList.contains('open'));
  }
  function openPanel() {
    $('panel').classList.add('open');
    syncPanelClass();
  }
  function closePanel() {
    $('panel').classList.remove('open');
    syncPanelClass();
  }
  function togglePanel() {
    $('panel').classList.toggle('open');
    syncPanelClass();
  }
  function toggleUI() {
    document.body.classList.toggle('ui-hidden');
    $('ui-toggle').hidden = !document.body.classList.contains('ui-hidden');
  }

  async function renderPhotoList() {
    thumbUrls.forEach((u) => URL.revokeObjectURL(u));
    thumbUrls = [];
    const list = $('photo-list');
    list.innerHTML = '';
    let records = [];
    try { records = await LocalMedia.listPhotos(); } catch { /* ignore */ }
    $('photo-count').textContent = `${records.length} 张`;
    for (const r of records) {
      const url = URL.createObjectURL(r.blob);
      thumbUrls.push(url);
      const div = document.createElement('div');
      div.className = 'photo-thumb';
      div.innerHTML = `<img src="${url}" alt="${(r.name || '照片').replace(/"/g, '&quot;')}"><button title="删除">×</button>`;
      div.querySelector('button').addEventListener('click', async () => {
        await handlers.onRemovePhoto(r.id);
        renderPhotoList();
      });
      list.appendChild(div);
    }
  }

  function setAudioState(info) {
    $('audio-name').textContent = info.name ? info.name : '未选择';
    if (info.blocked) toast('浏览器拦截了自动播放，请点击「播放 / 暂停」', 'error');
  }

  // 事件绑定
  $('btn-panel').addEventListener('click', togglePanel);
  $('m-panel').addEventListener('click', togglePanel);
  $('panel-close').addEventListener('click', closePanel);
  $('ui-toggle').addEventListener('click', toggleUI);
  $('btn-png').addEventListener('click', handlers.onSavePNG);
  $('m-png').addEventListener('click', handlers.onSavePNG);
  $('btn-share').addEventListener('click', handlers.onShare);
  $('btn-gesture').addEventListener('click', handlers.onGestureToggle);
  $('btn-gesture-panel').addEventListener('click', handlers.onGestureToggle);
  $('m-cam').addEventListener('click', handlers.onGestureToggle);
  $('cam-close').addEventListener('click', handlers.onGestureToggle);
  $('btn-scatter').addEventListener('click', () => handlers.onMode('scatter'));
  $('btn-gather').addEventListener('click', () => handlers.onMode('tree'));
  $('m-scatter').addEventListener('click', () => handlers.onMode('scatter'));
  $('m-gather').addEventListener('click', () => handlers.onMode('tree'));
  $('btn-reset-view').addEventListener('click', handlers.onResetView);

  document.querySelectorAll('.tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t === tab));
      document.querySelectorAll('.tab-pane').forEach((p) => p.classList.toggle('active', p.dataset.pane === tab.dataset.tab));
    });
  });

  $('quality').addEventListener('change', (e) => handlers.onPatch({ quality: e.target.value }));
  $('inp-dedication').addEventListener('input', (e) => handlers.onPatch({ dedication: e.target.value }));
  $('inp-line1').addEventListener('input', (e) => handlers.onPatch({ line1: e.target.value }));
  $('inp-line2').addEventListener('input', (e) => handlers.onPatch({ line2: e.target.value }));
  $('inp-font').addEventListener('change', (e) => handlers.onPatch({ font: e.target.value }));
  $('inp-size').addEventListener('input', (e) => handlers.onPatch({ size: Number(e.target.value) }));
  $('inp-color').addEventListener('input', (e) => handlers.onPatch({ color: e.target.value }));
  $('btn-reset-wish').addEventListener('click', handlers.onResetWish);
  $('btn-reset-title').addEventListener('click', handlers.onResetTitle);

  $('photo-input').addEventListener('change', async (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    for (const f of files) await handlers.onAddPhoto(f);
    renderPhotoList();
  });
  $('btn-clear-photos').addEventListener('click', async () => {
    await handlers.onClearPhotos();
    renderPhotoList();
  });
  $('audio-input').addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (f) await handlers.onAddAudio(f);
  });
  $('btn-audio-toggle').addEventListener('click', handlers.onToggleAudio);
  $('btn-clear-audio').addEventListener('click', handlers.onClearAudio);
  $('audio-volume').addEventListener('input', (e) => handlers.onVolume(Number(e.target.value) / 100));

  renderSwatches();
  renderGestureLegend();
  return {
    toast, applyThemeVars, applyBlessing, renderThemes, renderFonts,
    setParticleCount, setGestureStatus, setGestureLabel, renderGestureLegend,
    setCameraVisible, openPanel, closePanel,
    togglePanel, toggleUI, renderPhotoList, setAudioState,
  };
}
