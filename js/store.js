/**
 * christmas-tree-wishes · 本地存储与分享链接编解码
 * 照片与音乐只写入本机浏览器 IndexedDB，绝不发起任何上传请求。
 */

const DB_NAME = 'christmas-tree-wishes-local';
const DB_VERSION = 1;
export const SETTINGS_KEY = 'christmas-tree-wishes-settings-v1';

export const DEFAULT_STATE = {
  theme: 'aurora',
  dedication: '小徐 · 小刘 · 小班 · 小吴 · 小司',
  line1: '圣诞快乐，祝你新的一年：',
  line2: 'CPU不烧，头发不掉，精神状态稳定地发疯，钱包膨胀得像刚充完气的气球。',
  font: 'cinzel',
  size: 32,
  color: '#f2fbff',
  quality: 'auto',
};

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('当前浏览器不支持 IndexedDB'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('photos')) {
        db.createObjectStore('photos', { keyPath: 'id', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains('audio')) {
        db.createObjectStore('audio', { keyPath: 'id', autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB 打开失败'));
  });
  return dbPromise;
}

async function idbPut(storeName, record) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const req = tx.objectStore(storeName).add(record);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('写入本地数据库失败'));
  });
}

async function idbAll(storeName) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error || new Error('读取本地数据库失败'));
  });
}

async function idbDelete(storeName, id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const req = tx.objectStore(storeName).delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error || new Error('删除本地记录失败'));
  });
}

async function idbClear(storeName) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const req = tx.objectStore(storeName).clear();
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error || new Error('清空本地记录失败'));
  });
}

export const LocalMedia = {
  addPhoto(file, width, height) {
    return idbPut('photos', {
      name: file.name || '照片',
      type: file.type || 'image/png',
      blob: file,
      width,
      height,
      createdAt: Date.now(),
    });
  },
  listPhotos() {
    return idbAll('photos');
  },
  deletePhoto(id) {
    return idbDelete('photos', id);
  },
  clearPhotos() {
    return idbClear('photos');
  },
  setAudio(file) {
    return idbClear('audio').then(() =>
      idbPut('audio', {
        name: file.name || '背景音乐',
        type: file.type || 'audio/mpeg',
        blob: file,
        createdAt: Date.now(),
      })
    );
  },
  getAudio() {
    return idbAll('audio').then((rows) => rows[0] || null);
  },
  clearAudio() {
    return idbClear('audio');
  },
};

export function loadLocalSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    return { ...DEFAULT_STATE, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

export function saveLocalSettings(state) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(state));
  } catch {
    // 隐私模式下 localStorage 可能不可用，忽略即可
  }
}

function toBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64) {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** 仅编码可安全公开的文本与视觉设置；不编码照片、音乐或摄像头数据 */
export function encodeShareState(state) {
  const payload = {
    v: 1,
    t: state.theme,
    d: state.dedication,
    l1: state.line1,
    l2: state.line2,
    f: state.font,
    s: Number(state.size),
    c: state.color,
  };
  return '#w=' + toBase64Url(JSON.stringify(payload));
}

export function decodeShareState(hash) {
  if (!hash || !hash.includes('w=')) return null;
  try {
    const match = hash.match(/(?:^#|&)w=([A-Za-z0-9_-]+)/);
    if (!match) return null;
    const obj = JSON.parse(fromBase64Url(match[1]));
    if (!obj || typeof obj !== 'object') return null;
    return {
      theme: typeof obj.t === 'string' ? obj.t : DEFAULT_STATE.theme,
      dedication: typeof obj.d === 'string' ? obj.d.slice(0, 120) : DEFAULT_STATE.dedication,
      line1: typeof obj.l1 === 'string' ? obj.l1.slice(0, 200) : DEFAULT_STATE.line1,
      line2: typeof obj.l2 === 'string' ? obj.l2.slice(0, 300) : DEFAULT_STATE.line2,
      font: typeof obj.f === 'string' ? obj.f : DEFAULT_STATE.font,
      size: Number.isFinite(Number(obj.s)) ? Math.min(64, Math.max(14, Number(obj.s))) : DEFAULT_STATE.size,
      color: /^#[0-9a-fA-F]{6}$/.test(obj.c || '') ? obj.c : DEFAULT_STATE.color,
    };
  } catch {
    return null;
  }
}
