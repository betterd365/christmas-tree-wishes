/**
 * christmas-tree-wishes · 礼物版互动玩法
 * 围绕三张照片：点照片听悄悄话 → 集齐三份心意 → 点树顶星许愿（星星挂上树，仅存本机）。
 */

const STORE_KEY = 'ctw-gift-wishes-v1';
const MAX_WISHES = 12;

const NOTES = [
  {
    id: 'anan',
    title: '给安安',
    photo: './assets/gift/anan.jpg',
    chime: 523.25, // C5
    text: '安安，你笑起来的时候，家里的光都会亮一点。愿你一直保有这份勇敢和好奇，不用急着长大，慢慢做自己喜欢的小公主。',
  },
  {
    id: 'qianqian',
    title: '给谦谦',
    photo: './assets/gift/qianqian.jpg',
    chime: 659.25, // E5
    text: '谦谦，你总能把平凡的一天变得软软甜甜。愿你慢慢长大，也永远知道：在爸爸妈妈心里，你一直是最特别的那一个。',
  },
  {
    id: 'family',
    title: '给爸爸妈妈和我们',
    photo: './assets/gift/family.jpg',
    chime: 783.99, // G5
    text: '这张照片里，是我们在一起最好的样子。不管以后走多远、长多大，回头看，爸爸妈妈都还站在这儿，一直爱着你们。',
  },
];

const SISTER_NOTE = {
  title: '写给姐妹俩的悄悄话',
  photo: './assets/gift/family.jpg',
  chime: 1046.5, // C6
  text: '安安和谦谦，是彼此最久的玩伴，也是爸爸妈妈最珍贵的两份礼物。愿你们以后一起拌嘴、也互相撑腰；一起长大，也一直一起过圣诞。',
};

function makeStarTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const cx = 64, cy = 64;
  const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 60);
  g.addColorStop(0, 'rgba(255,248,220,0.95)');
  g.addColorStop(0.25, 'rgba(255,214,140,0.55)');
  g.addColorStop(1, 'rgba(255,180,90,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#fff6d8';
  ctx.shadowColor = 'rgba(255,205,120,0.95)';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI / 8) * i - Math.PI / 2;
    const r = i % 2 === 0 ? 32 : 11;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGiftPlay(THREE, opts) {
  const { scene, camera, canvas, tree, photos, getTheme, toast, getMusicPlaying } = opts;
  const lit = new Set();
  let sisterShown = false;
  let audioCtx = null;
  let cardOpen = false;
  let inputOpen = false;
  let wishes = loadWishes();
  let theme = getTheme();
  const starTex = makeStarTexture(THREE);
  const wishGroup = new THREE.Group();
  tree.root.add(wishGroup);
  let wishSprites = [];

  function loadWishes() {
    try {
      const arr = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
      return Array.isArray(arr) ? arr.slice(0, MAX_WISHES) : [];
    } catch { return []; }
  }
  function saveWishes() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(wishes)); } catch { /* 隐私模式下忽略 */ }
  }

  function playChime(freq, delay = 0) {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const t0 = audioCtx.currentTime + delay;
      const osc = audioCtx.createOscillator();
      const overtone = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(freq, t0);
      overtone.type = 'triangle'; overtone.frequency.setValueAtTime(freq * 2, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.16, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.35);
      const og = audioCtx.createGain();
      og.gain.value = 0.22;
      osc.connect(gain); overtone.connect(og); og.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(t0); overtone.start(t0);
      osc.stop(t0 + 1.4); overtone.stop(t0 + 1.4);
    } catch { /* 音频不可用时静默降级 */ }
  }

  function updateProgress() {
    const badge = document.getElementById('btn-hearts');
    if (badge) badge.textContent = `✦ 心意 ${lit.size}/3`;
    const hint = document.getElementById('gift-hint');
    if (hint) {
      if (lit.size === 0) hint.textContent = '点一点树上的照片，听听悄悄话';
      else if (lit.size < 3) hint.textContent = `已点亮 ${lit.size}/3 份心意 · 继续点照片`;
      else if (wishes.length === 0) hint.textContent = '三份心意已集齐 · 点树顶星许个愿 ✦';
      else hint.textContent = `树上挂着 ${wishes.length} 颗愿望 · 点小星星能再读到`;
    }
  }

  function showCard(note, onClose) {
    cardOpen = true;
    const wrap = document.getElementById('note-card');
    document.getElementById('note-title').textContent = note.title;
    document.getElementById('note-text').textContent = note.text;
    const img = document.getElementById('note-photo');
    img.src = note.photo;
    img.alt = note.title;
    const close = () => {
      if (!cardOpen) return;
      cardOpen = false;
      wrap.classList.remove('open');
      setTimeout(() => { if (!cardOpen) wrap.hidden = true; }, 380);
      if (onClose) onClose();
    };
    wrap.hidden = false;
    requestAnimationFrame(() => wrap.classList.add('open'));
    wrap.onclick = (e) => { if (e.target === wrap || e.target.closest('#note-close')) close(); };
    document.getElementById('note-close').onclick = close;
    playChime(note.chime);
    playChime(note.chime * 1.25, 0.16);
  }

  function openWishInput() {
    if (lit.size < 3) {
      toast('先点亮三张照片，再向树顶星许愿吧 ✦');
      return;
    }
    if (wishes.length >= MAX_WISHES) {
      toast('树上已经挂满啦，明年再许新的愿望吧');
      return;
    }
    inputOpen = true;
    const wrap = document.getElementById('wish-input');
    wrap.hidden = false;
    requestAnimationFrame(() => wrap.classList.add('open'));
    const input = document.getElementById('wish-text');
    input.value = '';
    setTimeout(() => input.focus(), 120);
    playChime(880);
  }

  function closeWishInput() {
    if (!inputOpen) return;
    inputOpen = false;
    const wrap = document.getElementById('wish-input');
    wrap.classList.remove('open');
    setTimeout(() => { if (!inputOpen) wrap.hidden = true; }, 320);
  }

  function wishPosition(w, th) {
    const H = th.structure.height;
    const R = th.structure.radius;
    const t = w.t ?? 0.45;
    const y = -H / 2 + t * H;
    const r = R * Math.pow(1 - t, 0.78) + 0.75;
    const a = w.angle ?? 0;
    // 主要挂在面向镜头的前半球，旋转树时也能看到
    return new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r);
  }

  function rebuildWishes() {
    wishSprites.forEach((s) => {
      wishGroup.remove(s);
      s.material.dispose();
    });
    wishSprites = wishes.map((w, i) => {
      const mat = new THREE.SpriteMaterial({
        map: starTex, color: 0xfff2cf, transparent: true, opacity: 0.96,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.scale.set(1.55, 1.55, 1);
      sp.userData.wishIndex = i;
      sp.position.copy(wishPosition(w, theme));
      wishGroup.add(sp);
      return sp;
    });
  }

  function addWish(text) {
    if (lit.size < 3 || wishes.length >= MAX_WISHES) return false;
    const value = text.trim().slice(0, 40);
    if (!value) return false;
    const w = {
      text: value,
      t: 0.36 + Math.random() * 0.48,
      angle: (Math.random() - 0.5) * 2.0,
    };
    wishes.push(w);
    saveWishes();
    rebuildWishes();
    playChime(1046.5);
    playChime(1318.5, 0.18);
    toast('愿望已变成一颗小星星，挂在树上了 ✦');
    updateProgress();
    return true;
  }

  function chimeFor(id) {
    const note = NOTES.find((n) => n.id === id);
    if (note) playChime(note.chime);
  }

  function handlePhoto(id) {
    const note = NOTES.find((n) => n.id === id);
    if (!note) return;
    opts.onPhotoTap?.(id);
    if (lit.has(id)) { showCard(note); return; }
    lit.add(id);
    photos.setLit(id, true);
    showCard(note, () => {
      if (!sisterShown && lit.size === 3) {
        sisterShown = true;
        setTimeout(() => {
          showCard(SISTER_NOTE);
          toast('三份心意已集齐 · 可以点树顶星许愿啦');
        }, 650);
      }
    });
    updateProgress();
  }

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const proj = new THREE.Vector3();
  let down = null;

  function screenPos(obj) {
    obj.getWorldPosition(proj);
    proj.project(camera);
    return {
      x: (proj.x * 0.5 + 0.5) * window.innerWidth,
      y: (-proj.y * 0.5 + 0.5) * window.innerHeight,
      visible: proj.z > -1 && proj.z < 1,
    };
  }

  function onPointerDown(e) {
    if (cardOpen || inputOpen || !openedFlag()) return;
    if (down) return;
    down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
  }

  function onPointerUp(e) {
    const d = down;
    down = null;
    if (!d || cardOpen || inputOpen || !openedFlag()) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 9 || performance.now() - d.t > 500) return;
    const x = e.clientX, y = e.clientY;

    // 1) 许愿星（屏幕投影距离判定，容错更好）
    let hitWish = null, best = 28;
    for (const sp of wishSprites) {
      const p = screenPos(sp);
      if (!p.visible) continue;
      const dist = Math.hypot(p.x - x, p.y - y);
      if (dist < best) { best = dist; hitWish = sp; }
    }
    if (hitWish) {
      const w = wishes[hitWish.userData.wishIndex];
      if (w) showCard({ title: '树上的一颗愿望', photo: './assets/gift/family.jpg', text: `「${w.text}」\n\n星星替你保管着，愿它慢慢实现。`, chime: 1174.66 });
      return;
    }

    // 2) 树顶星（许愿入口）
    const topper = tree.topper;
    if (topper && topper.visible) {
      const p = screenPos(topper);
      const radius = window.innerWidth <= 760 ? 42 : 52;
      if (p.visible && Math.hypot(p.x - x, p.y - y) < radius) {
        openWishInput();
        return;
      }
    }

    // 3) 三张照片
    ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const id = photos.pick(raycaster);
    if (id) handlePhoto(id);
  }

  let opened = false;
  function openedFlag() { return opened; }
  function setOpened(v) { opened = v; }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', () => { down = null; });

  document.getElementById('btn-hearts').addEventListener('click', () => {
    if (lit.size < 3) {
      toast('点一点树上的三张照片，收集爸爸妈妈的悄悄话');
      return;
    }
    showCard(SISTER_NOTE);
  });
  document.getElementById('wish-submit').addEventListener('click', () => {
    const input = document.getElementById('wish-text');
    if (addWish(input.value)) closeWishInput();
  });
  document.getElementById('wish-text').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      if (addWish(e.target.value)) closeWishInput();
    } else if (e.key === 'Escape') closeWishInput();
  });
  document.getElementById('wish-cancel').addEventListener('click', closeWishInput);
  document.getElementById('wish-input').addEventListener('click', (e) => {
    if (e.target.id === 'wish-input') closeWishInput();
  });

  function setTheme(next) {
    theme = next;
    rebuildWishes();
  }

  function update(dt, elapsed) {
    for (let i = 0; i < wishSprites.length; i++) {
      const sp = wishSprites[i];
      const pulse = 0.86 + 0.14 * Math.sin(elapsed * 2.2 + i * 1.3);
      sp.scale.setScalar(1.55 * pulse);
      sp.material.opacity = 0.78 + 0.2 * pulse;
    }
  }

  rebuildWishes();
  updateProgress();

  return {
    setOpened,
    setTheme,
    chimeFor,
    update,
    getLit: () => [...lit],
    getWishes: () => wishes.map((w) => w.text),
    isCardOpen: () => cardOpen || inputOpen,
    openWishInput,
  };
}
