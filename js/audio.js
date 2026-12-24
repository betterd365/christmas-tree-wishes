/**
 * christmas-tree-wishes · 本地背景音乐（仅浏览器 IndexedDB，不上传）
 */

import { LocalMedia } from './store.js?v=20261224b';

export function createAudioManager(opts = {}) {
  const audio = new Audio();
  audio.loop = true;
  audio.preload = 'auto';
  audio.volume = 0.5;
  let objectUrl = null;
  let current = null;
  let lastError = null;
  const onChange = opts.onChange || (() => {});

  function revoke() {
    if (objectUrl) { URL.revokeObjectURL(objectUrl); objectUrl = null; }
  }

  audio.addEventListener('play', () => onChange({ playing: true, name: current?.name || '' }));
  audio.addEventListener('pause', () => onChange({ playing: false, name: current?.name || '' }));
  audio.addEventListener('ended', () => onChange({ playing: false, name: current?.name || '' }));

  async function loadSaved() {
    try {
      const rec = await LocalMedia.getAudio();
      if (!rec) return null;
      revoke();
      objectUrl = URL.createObjectURL(rec.blob);
      audio.src = objectUrl;
      audio.load();
      current = rec;
      onChange({ playing: false, name: rec.name });
      return rec;
    } catch (err) {
      console.warn('[audio] 读取本地音乐失败', err);
      return null;
    }
  }

  async function setFile(file) {
    if (!file) throw new Error('请选择音频文件');
    if (!file.type.startsWith('audio/') && !/\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(file.name || '')) {
      throw new Error('请选择音频文件（MP3 / WAV / OGG / M4A）');
    }
    if (file.size > 25 * 1024 * 1024) throw new Error('音频文件请小于 25 MB');
    await LocalMedia.setAudio(file);
    revoke();
    objectUrl = URL.createObjectURL(file);
    audio.src = objectUrl;
    audio.load();
    current = { name: file.name };
    onChange({ playing: false, name: file.name });
    return current;
  }

  async function play() {
    if (!audio.src) return false;
    try {
      await audio.play();
      lastError = null;
      return true;
    } catch (err) {
      lastError = err?.name || String(err);
      onChange({ playing: false, name: current?.name || '', blocked: true });
      return false;
    }
  }

  function pause() {
    audio.pause();
  }

  async function toggle() {
    if (audio.paused) return play();
    pause();
    return false;
  }

  function setVolume(v) {
    audio.volume = Math.min(1, Math.max(0, Number(v) || 0));
  }

  async function clear() {
    audio.pause();
    revoke();
    audio.removeAttribute('src');
    audio.load();
    current = null;
    await LocalMedia.clearAudio();
    onChange({ playing: false, name: '' });
  }

  return {
    loadSaved, setFile, play, pause, toggle, setVolume, clear,
    get name() { return current?.name || ''; },
    get playing() { return !audio.paused; },
    get hasAudio() { return !!audio.src; },
    get debug() {
      return { paused: audio.paused, readyState: audio.readyState, src: !!audio.src, error: audio.error?.code || null, lastError };
    },
  };
}
