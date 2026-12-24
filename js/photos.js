/**
 * christmas-tree-wishes · 照片挂饰（仅本地浏览器存储）
 * 解码统一走 sRGB 2D 画布并按平均亮度自适应压暗，避免穿过多-pass 泛光后过曝。
 */

import { LocalMedia } from './store.js?v=20261224b';

function decodeToCanvas(THREE, blob, maxAnisotropy = 4) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxEdge = 768;
      const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { colorSpace: 'srgb' });
      ctx.drawImage(img, 0, 0, w, h);
      const data = ctx.getImageData(0, 0, w, h).data;
      let sum = 0;
      for (let i = 0; i < data.length; i += 16) {
        sum += (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) / 255;
      }
      const lum = sum / Math.ceil(data.length / 16);
      const gain = lum > 0.58 ? Math.max(0.42, 0.52 / lum) : 0.82;
      ctx.fillStyle = `rgba(0,0,0,${(1 - gain).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(8, maxAnisotropy);
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      resolve({ tex, aspect: w / h });
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('无法解码这张图片')); };
    img.src = url;
  });
}

function makeWarmGlowTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,220,150,0.85)');
  g.addColorStop(0.35, 'rgba(255,190,105,0.35)');
  g.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeNameLabelTexture(THREE, text) {
  const c = document.createElement('canvas');
  c.width = 320; c.height = 88;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 320, 88);
  ctx.fillStyle = 'rgba(38, 22, 9, 0.88)';
  ctx.beginPath();
  ctx.roundRect(6, 10, 308, 68, 34);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 224, 165, 0.92)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.font = '600 38px "Noto Serif SC", "Songti SC", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff4da';
  ctx.shadowColor = 'rgba(255, 200, 120, 0.7)';
  ctx.shadowBlur = 6;
  ctx.fillText(text, 160, 45);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const ANIM_DURATION = 2.2;
const DEFAULT_ANIM = { anan: 'spin', qianqian: 'bounce', family: 'bloom' };

export function createPhotoManager(THREE, scene, camera, opts = {}) {
  const group = new THREE.Group();
  scene.add(group);
  let items = [];
  let theme = opts.theme;
  let glowTex = null;
  const onChange = opts.onChange || (() => {});

  function makeFrame(tex, aspect, frameColor) {
    const holder = new THREE.Group();
    const w = aspect >= 1 ? 2.6 : 2.0;
    const h = w / aspect;
    const frameMat = new THREE.MeshStandardMaterial({
      color: frameColor,
      roughness: 0.62,
      metalness: 0.32,
      toneMapped: false,
    });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, h + 0.22, 0.09), frameMat);
    holder.add(frame);
    const photoMat = new THREE.MeshBasicMaterial({
      map: tex,
      toneMapped: false,
      transparent: false,
    });
    const photo = new THREE.Mesh(new THREE.PlaneGeometry(w, h), photoMat);
    photo.position.z = 0.052;
    holder.add(photo);
    // 挂绳
    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.5, 6),
      new THREE.MeshBasicMaterial({ color: frameColor, toneMapped: false })
    );
    cord.position.y = h / 2 + 0.34;
    holder.add(cord);
    return holder;
  }

  function makeWarmFrame(tex, aspect, label) {
    if (!glowTex) glowTex = makeWarmGlowTexture(THREE);
    const holder = new THREE.Group();
    const w = aspect >= 1 ? 2.6 : 2.0;
    const h = w / aspect;
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.24, h + 0.24, 0.10),
      new THREE.MeshStandardMaterial({
        color: 0xf5d494, roughness: 0.34, metalness: 0.68,
        emissive: 0xffb968, emissiveIntensity: 0.28, toneMapped: false,
      })
    );
    holder.add(frame);
    const photo = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })
    );
    photo.position.z = 0.056;
    holder.add(photo);
    const glowMat = new THREE.SpriteMaterial({
      map: glowTex, color: 0xffd396, transparent: true, opacity: 0.46,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    glowMat.userData.sharedMap = true;
    const glow = new THREE.Sprite(glowMat);
    glow.scale.set(w * 2.5, h * 2.5, 1);
    glow.position.z = -0.14;
    holder.add(glow);
    // 右上角小星：未点亮时轻轻闪动提示可点，点亮后常亮为金色标记
    const sparkMat = new THREE.SpriteMaterial({
      map: glowTex, color: 0xfff3cf, transparent: true, opacity: 0.72,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    sparkMat.userData.sharedMap = true;
    const spark = new THREE.Sprite(sparkMat);
    spark.scale.set(0.62, 0.62, 1);
    spark.position.set(w / 2 + 0.04, h / 2 + 0.10, 0.22);
    holder.add(spark);
    if (label) {
      const namePlate = new THREE.Mesh(
        new THREE.PlaneGeometry(1.75, 0.48),
        new THREE.MeshBasicMaterial({ map: makeNameLabelTexture(THREE, label), transparent: true, toneMapped: false, depthWrite: false })
      );
      namePlate.position.set(0, -h / 2 - 0.42, 0.06);
      holder.add(namePlate);
    }
    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.5, 6),
      new THREE.MeshBasicMaterial({ color: 0xf5d494, toneMapped: false })
    );
    cord.position.y = h / 2 + 0.36;
    holder.add(cord);
    // 合照「绽放」动画用的 6 颗小星，平时隐藏
    const petals = [];
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.SpriteMaterial({
        map: glowTex, color: 0xffe0a0, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
      });
      mat.userData.sharedMap = true;
      const sp = new THREE.Sprite(mat);
      sp.scale.set(0.7, 0.7, 1);
      sp.visible = false;
      holder.add(sp);
      petals.push(sp);
    }
    holder.userData.warmParts = { frame, photo, glow, spark, petals };
    return holder;
  }

  function disposeItem(item) {
    group.remove(item.holder);
    item.holder.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (o.material.map && !o.material.userData?.sharedMap) o.material.map.dispose();
        o.material.dispose();
      }
    });
  }

  function buildItem(record, tex, aspect) {
    const frameColor = theme.palette.ornament[0];
    const holder = makeFrame(tex, aspect, frameColor);
    const idx = items.length;
    // 挂在中上部树冠，避开底部祝福文字区
    const t = 0.34 + ((idx * 0.29) % 0.52);
    const y = -theme.structure.height / 2 + t * theme.structure.height;
    const r = theme.structure.radius * Math.pow(1 - t, 0.78) + 0.55;
    const a = idx * 2.39996 + 0.6;
    const treePos = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    const ga = (idx + 1) * Math.PI * (3 - Math.sqrt(5));
    const scatterPos = new THREE.Vector3(Math.cos(ga) * 18, (Math.random() - 0.5) * 16, Math.sin(ga) * 18);
    holder.position.copy(treePos);
    group.add(holder);
    items.push({ id: record.id, holder, treePos, scatterPos, phase: Math.random() * 6.28, stagger: Math.random() * 0.35, baseScale: 1, reveal: 1, revealTarget: 1 });
  }

  async function loadAll() {
    try {
      const records = await LocalMedia.listPhotos();
      for (const rec of records) {
        const { tex, aspect } = await decodeToCanvas(THREE, rec.blob, opts.maxAnisotropy);
        buildItem(rec, tex, aspect);
      }
      onChange(items.length);
    } catch (err) {
      console.warn('[photos] 读取本地照片失败', err);
    }
  }

  async function addStaticPhoto(url, layout = {}) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`无法加载礼物照片：${url}`);
    const blob = await res.blob();
    const { tex, aspect } = await decodeToCanvas(THREE, blob, opts.maxAnisotropy);
    const holder = makeWarmFrame(tex, aspect, layout.label || '');
    const treePos = new THREE.Vector3(layout.x ?? 0, layout.y ?? 2, layout.z ?? 5);
    const ga = items.length * 2.39996 + 0.6;
    const scatterPos = new THREE.Vector3(Math.cos(ga) * 18, (Math.random() - 0.5) * 16, Math.sin(ga) * 18);
    const baseScale = layout.scale ?? 1;
    holder.position.copy(treePos);
    holder.scale.setScalar(0.001);
    group.add(holder);
    const id = layout.id || `gift-${items.length}`;
    const parts = holder.userData.warmParts;
    if (parts) {
      parts.photo.userData.photoId = id;
      parts.frame.userData.photoId = id;
    }
    const item = {
      id, holder, treePos, scatterPos,
      phase: Math.random() * 6.28,
      stagger: layout.stagger ?? 0.12 + items.length * 0.08,
      baseScale, reveal: 0, revealTarget: 0,
      lit: 0, litTarget: 0,
      anim: null, animT: 0,
    };
    items.push(item);
    onChange(items.length);
    return item.id;
  }

  function setLit(id, lit) {
    const it = items.find((x) => x.id === id);
    if (it) it.litTarget = lit ? 1 : 0;
  }

  function playAnimation(id, kind) {
    const it = items.find((x) => x.id === id);
    if (!it || !it.holder.userData.warmParts) return false;
    it.anim = kind || DEFAULT_ANIM[id] || 'bloom';
    it.animT = 0;
    return true;
  }

  function pick(raycaster) {
    const targets = [];
    for (const it of items) {
      if (it.reveal < 0.5) continue;
      const parts = it.holder.userData.warmParts;
      if (parts) targets.push(parts.photo, parts.frame);
    }
    const hits = raycaster.intersectObjects(targets, false);
    return hits.length ? hits[0].object.userData.photoId || null : null;
  }

  function setRevealCount(n) {
    items.forEach((it, i) => { it.revealTarget = i < n ? 1 : 0; });
  }

  async function addFile(file) {
    if (!file || !file.type.startsWith('image/')) throw new Error('请选择图片文件（JPG / PNG / WebP / GIF）');
    if (file.size > 12 * 1024 * 1024) throw new Error('单张照片请小于 12 MB');
    const { tex, aspect } = await decodeToCanvas(THREE, file, opts.maxAnisotropy);
    const id = await LocalMedia.addPhoto(file, Math.round(768 * Math.min(1, aspect)), Math.round(768 / Math.max(1, aspect)));
    buildItem({ id }, tex, aspect);
    onChange(items.length);
    return id;
  }

  async function remove(id) {
    const idx = items.findIndex((it) => it.id === id);
    if (idx >= 0) { disposeItem(items[idx]); items.splice(idx, 1); }
    await LocalMedia.deletePhoto(id);
    onChange(items.length);
  }

  async function clear() {
    items.forEach(disposeItem);
    items = [];
    await LocalMedia.clearPhotos();
    onChange(0);
  }

  function applyTheme(next) {
    theme = next;
    const frameColor = next.palette.ornament[0];
    items.forEach((it) => {
      const parts = it.holder.userData.warmParts;
      if (parts) {
        parts.frame.material.color.set(frameColor);
      } else {
        const frame = it.holder.children[0];
        const cord = it.holder.children[2];
        if (frame) frame.material.color.set(frameColor);
        if (cord) cord.material.color.set(frameColor);
      }
    });
  }

  function update(dt, elapsed, spread) {
    for (const it of items) {
      it.reveal += (it.revealTarget - it.reveal) * Math.min(1, dt * 2.8);
      it.holder.visible = it.reveal > 0.015;
      const local = Math.min(1, Math.max(0, (spread - it.stagger * 0.24) / 0.76));
      const e = local * local * (3 - 2 * local);
      it.holder.position.lerpVectors(it.treePos, it.scatterPos, e);

      let scaleMul = 1, extraY = 0, extraZ = 0, glowAdd = 0;
      const parts = it.holder.userData.warmParts;
      if (it.anim && parts) {
        const p = Math.min(1, it.animT / ANIM_DURATION);
        const wave = Math.sin(p * Math.PI);
        if (it.anim === 'spin') {
          const ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
          extraZ = ease * Math.PI * 2;
          extraY = Math.sin(p * Math.PI * 2) * 0.45 * (1 - p * 0.4);
          glowAdd = 0.28 * wave;
        } else if (it.anim === 'bounce') {
          const hop = Math.abs(Math.sin(p * Math.PI * 3)) * (1 - p);
          extraY = hop * 0.95;
          scaleMul = 1 + 0.14 * hop;
          glowAdd = 0.34 * hop;
        } else {
          scaleMul = 1 + 0.24 * wave;
          glowAdd = 0.36 * wave;
          extraZ = Math.sin(p * Math.PI * 4) * 0.09 * (1 - p);
          const petals = parts.petals || [];
          petals.forEach((sp, i) => {
            const a = (i / petals.length) * Math.PI * 2 + p * 1.2;
            const r = 1.0 + p * 2.8;
            sp.visible = p < 0.98;
            sp.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.30);
            sp.material.opacity = Math.max(0, (1 - p) * 0.9);
            const s = 0.55 + 0.45 * wave;
            sp.scale.set(s, s, 1);
          });
        }
        it.animT += dt;
        if (it.animT >= ANIM_DURATION) {
          it.anim = null;
          (parts.petals || []).forEach((sp) => { sp.visible = false; sp.material.opacity = 0; });
        }
      }

      it.holder.scale.setScalar(it.baseScale * it.reveal * scaleMul);
      it.holder.position.y += Math.sin(elapsed * 1.1 + it.phase) * 0.14 + extraY;
      it.holder.lookAt(camera.position);
      it.holder.rotation.z = Math.sin(elapsed * 0.7 + it.phase) * 0.04 + extraZ;
      if (it.lit !== undefined) {
        it.lit += (it.litTarget - it.lit) * Math.min(1, dt * 3.6);
        if (parts) {
          parts.frame.material.emissiveIntensity = 0.28 + 0.62 * it.lit + glowAdd * 0.6;
          parts.glow.material.opacity = 0.46 + 0.36 * it.lit + glowAdd;
          const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3.4 + it.phase);
          parts.spark.material.opacity = (1 - it.lit) * (0.42 + 0.48 * pulse) + it.lit * 0.96;
          parts.spark.material.color.setHex(it.lit > 0.5 ? 0xffd27a : 0xfff3cf);
          const s = 0.54 + (1 - it.lit) * 0.14 * pulse + it.lit * 0.14;
          parts.spark.scale.set(s, s, 1);
        }
      }
    }
  }

  return {
    group,
    loadAll,
    addStaticPhoto,
    setRevealCount,
    setLit,
    playAnimation,
    pick,
    addFile,
    remove,
    clear,
    applyTheme,
    update,
    getCount: () => items.length,
    getIds: () => items.map((it) => it.id),
    getWorldPosition: (id) => {
      const it = items.find((x) => x.id === id);
      return it ? it.holder.getWorldPosition(new THREE.Vector3()) : null;
    },
    getDebugInfo: () => items.map((it) => ({
      id: it.id, reveal: it.reveal, lit: it.lit, anim: it.anim, animT: it.animT,
      photoId: it.holder.userData.warmParts?.photo?.userData?.photoId,
      visible: it.holder.visible, scale: it.holder.scale.x,
    })),
  };
}
