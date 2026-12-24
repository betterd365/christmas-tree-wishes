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
  let hideCardTimer = null;
  let hideWishTimer = null;
  let sisterTimer = null;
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
      if (lit.size === 0 && wishes.length > 0) hint.textContent = `树上挂着 ${wishes.length} 颗愿望 · 点亮三张照片可再许愿`;
      else if (lit.size === 0) hint.textContent = '点一点树上的照片，听听悄悄话';
      else if (lit.size < 3) hint.textContent = `已点亮 ${lit.size}/3 份心意 · 继续点照片`;
      else if (wishes.length === 0) hint.textContent = '三份心意已集齐 · 点树顶星许个愿 ✦';
      else hint.textContent = `树上挂着 ${wishes.length} 颗愿望 · 点小星星能再读到`;
    }
  }

  function closeCard(immediate = false) {
    if (!cardOpen) return;
    clearTimeout(hideCardTimer);
    cardOpen = false;
    const wrap = document.getElementById('note-card');
    wrap.classList.remove('open');
    if (immediate) wrap.hidden = true;
    else hideCardTimer = setTimeout(() => { if (!cardOpen) wrap.hidden = true; }, 380);
  }

  function showCard(note, onClose) {
    clearTimeout(hideCardTimer);
    clearTimeout(sisterTimer);
    closeWishInput(true);
    cardOpen = true;
    const wrap = document.getElementById('note-card');
    document.getElementById('note-title').textContent = note.title;
    document.getElementById('note-text').textContent = note.text;
    const img = document.getElementById('note-photo');
    img.src = note.photo;
    img.alt = note.title;
    const close = () => {
      if (!cardOpen) return;
      const cb = onClose;
      onClose = null;
      closeCard();
      if (cb) cb();
    };
    wrap.hidden = false;
    wrap.classList.remove('open');
    requestAnimationFrame(() => { if (cardOpen) wrap.classList.add('open'); });
    wrap.onclick = (e) => { if (e.target === wrap || e.target.closest('#note-close')) close(); };
    document.getElementById('note-close').onclick = close;
    playChime(note.chime);
    playChime(note.chime * 1.25, 0.16);
  }

  function openWishInput() {
    if (tree.getSpread() > 0.85) {
      toast('先聚成圣诞树，再向树顶星许愿吧 ✦');
      return;
    }
    if (lit.size < 3) {
      toast('先点亮三张照片，再向树顶星许愿吧 ✦');
      return;
    }
    if (wishes.length >= MAX_WISHES) {
      toast('树上已经挂满啦，明年再许新的愿望吧');
      return;
    }
    clearTimeout(hideWishTimer);
    clearTimeout(sisterTimer);
    closeCard(true);
    inputOpen = true;
    const wrap = document.getElementById('wish-input');
    wrap.hidden = false;
    wrap.classList.remove('open');
    requestAnimationFrame(() => { if (inputOpen) wrap.classList.add('open'); });
    const input = document.getElementById('wish-text');
    input.value = '';
    // 同步聚焦，保留用户手势，确保手机端软键盘正常弹出
    input.focus({ preventScroll: true });
    playChime(880);
  }

  function closeWishInput(immediate = false) {
    if (!inputOpen) return;
    clearTimeout(hideWishTimer);
    inputOpen = false;
    const wrap = document.getElementById('wish-input');
    wrap.classList.remove('open');
    if (immediate) wrap.hidden = true;
    else hideWishTimer = setTimeout(() => { if (!inputOpen) wrap.hidden = true; }, 320);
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

  // 与树粒子散开形态一致的确定性星云位置，避免愿望星留在原树形位置
  function wishScatter(i, total) {
    const golden = Math.PI * (3 - Math.sqrt(5));
    const a = i * golden + 0.6;
    const y = ((i + 0.5) / Math.max(1, total) - 0.5) * 14 + 1.5;
    const r = 10 + (i % 4) * 1.8;
    return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
  }

  // 尽量避开树顶星、三张照片和已有愿望星，防止点击判定互相抢命中
  function pickWishSlot() {
    const photoPos = ['anan', 'qianqian', 'family']
      .map((id) => photos.getWorldPosition(id))
      .filter(Boolean)
      .map((p) => wishGroup.worldToLocal(p.clone()));
    const existing = wishes.map((w) => wishPosition(w, theme));
    let best = { t: 0.5, angle: 0 }, bestScore = -1;
    for (let k = 0; k < 28; k++) {
      const t = 0.28 + Math.random() * 0.42;
      const angle = (Math.random() - 0.5) * 2.1;
      const pos = wishPosition({ t, angle }, theme);
      let minPhoto = Infinity, minWish = Infinity;
      for (const p of photoPos) minPhoto = Math.min(minPhoto, pos.distanceTo(p));
      for (const p of existing) minWish = Math.min(minWish, pos.distanceTo(p));
      const score = Math.min(minPhoto / 2.4, minWish / 1.8);
      if (score >= 1) return { t, angle };
      if (score > bestScore) { bestScore = score; best = { t, angle }; }
    }
    return best;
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
    const { t, angle } = pickWishSlot();
    wishes.push({ text: value, t, angle });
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
        clearTimeout(sisterTimer);
        sisterTimer = setTimeout(() => {
          if (cardOpen || inputOpen) {
            toast('三份心意已集齐 · 可以点树顶星许愿啦');
            return;
          }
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

    // 1) 树顶星（许愿入口优先，避免被许愿星抢命中）
    const topper = tree.topper;
    if (topper && topper.visible) {
      const p = screenPos(topper);
      const radius = window.innerWidth <= 760 ? 42 : 52;
      if (p.visible && Math.hypot(p.x - x, p.y - y) < radius) {
        openWishInput();
        return;
      }
    }

    // 2) 三张照片是主体交互，优先于愿望星，避免星星转到照片前时抢命中
    ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const id = photos.pick(raycaster);
    if (id) { handlePhoto(id); return; }

    // 3) 许愿星（屏幕投影距离判定，容错更好）
    let hitWish = null, best = window.innerWidth <= 760 ? 30 : 24;
    for (const sp of wishSprites) {
      const p = screenPos(sp);
      if (!p.visible) continue;
      const dist = Math.hypot(p.x - x, p.y - y);
      if (dist < best) { best = dist; hitWish = sp; }
    }
    if (hitWish) {
      const w = wishes[hitWish.userData.wishIndex];
      if (w) showCard({ title: '树上的一颗愿望', photo: './assets/gift/family.jpg', text: `「${w.text}」\n\n星星替你保管着，愿它慢慢实现。`, chime: 1174.66 });
    }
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
  function submitWish() {
    const input = document.getElementById('wish-text');
    if (!input.value.trim()) {
      toast('先写下一句心愿吧 ✦');
      input.focus({ preventScroll: true });
      return;
    }
    if (addWish(input.value)) closeWishInput();
  }
  document.getElementById('wish-submit').addEventListener('click', submitWish);
  document.getElementById('wish-text').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      submitWish();
    } else if (e.key === 'Escape') closeWishInput();
  });
  document.getElementById('wish-cancel').addEventListener('click', () => closeWishInput());
  document.getElementById('wish-input').addEventListener('click', (e) => {
    if (e.target.id === 'wish-input') closeWishInput();
  });

  function setTheme(next) {
    theme = next;
    rebuildWishes();
  }

  function update(dt, elapsed) {
    const spread = tree.getSpread();
    const rot = tree.treeGroup.rotation.y;
    const cos = Math.cos(rot), sin = Math.sin(rot);
    const drift = elapsed * 0.08 * (theme.rhythm?.swirl ?? 1);
    const dc = Math.cos(drift), ds = Math.sin(drift);
    const total = wishes.length;
    for (let i = 0; i < wishSprites.length; i++) {
      const sp = wishSprites[i];
      const base = wishPosition(wishes[i], theme);
      // 与树粒子同步自转，散开时融入星云
      const bx = base.x * cos + base.z * sin;
      const bz = -base.x * sin + base.z * cos;
      const sc = wishScatter(i, total);
      const sx = sc.x * dc - sc.z * ds;
      const sz = sc.x * ds + sc.z * dc;
      sp.position.set(
        bx + (sx - bx) * spread,
        base.y + (sc.y - base.y) * spread,
        bz + (sz - bz) * spread
      );
      const pulse = 0.86 + 0.14 * Math.sin(elapsed * 2.2 + i * 1.3);
      sp.scale.set(1.55 * pulse, 1.55 * pulse, 1);
      sp.material.opacity = 0.78 + 0.2 * pulse;
    }
  }

  function getWishTargets() {
    return wishSprites.map((sp) => {
      const p = screenPos(sp);
      return { x: p.x, y: p.y, visible: p.visible };
    });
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
    getWishTargets,
    isCardOpen: () => cardOpen || inputOpen,
    openWishInput,
  };
}
