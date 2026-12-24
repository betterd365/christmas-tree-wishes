/**
 * christmas-tree-wishes · 程序化 3D 粒子圣诞树
 * 树体轮廓、粒子纹理、饰物几何均由主题参数生成；散开/聚合按高度波浪错峰插值。
 */

const PARTICLE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uTwinkle;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aPhase;
  attribute float aAlpha;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float pulse = 0.84 + 0.16 * sin(uTime * uTwinkle + aPhase);
    gl_PointSize = aSize * uPixelRatio * (270.0 / max(1.0, -mv.z)) * pulse;
    gl_Position = projectionMatrix * mv;
    vColor = aColor;
    vAlpha = aAlpha * (0.78 + 0.22 * sin(uTime * uTwinkle * 1.25 + aPhase * 1.7));
  }
`;

const PARTICLE_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec4 tex = texture2D(uMap, gl_PointCoord);
    float a = tex.a * vAlpha;
    if (a < 0.012) discard;
    gl_FragColor = vec4(vColor * tex.rgb, a);
  }
`;

function createSpriteTexture(THREE, type) {
  const size = 96;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const mid = size / 2;

  if (type === 'crystal') {
    const g = ctx.createRadialGradient(mid, mid, 2, mid, mid, mid);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.22, 'rgba(235,250,255,0.85)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(mid, mid, mid, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ctx.beginPath();
    ctx.moveTo(mid, 6); ctx.lineTo(mid + 8, mid - 8); ctx.lineTo(size - 6, mid);
    ctx.lineTo(mid + 8, mid + 8); ctx.lineTo(mid, size - 6); ctx.lineTo(mid - 8, mid + 8);
    ctx.lineTo(6, mid); ctx.lineTo(mid - 8, mid - 8); ctx.closePath(); ctx.fill();
  } else if (type === 'glitter') {
    const g = ctx.createRadialGradient(mid, mid, 1, mid, mid, mid);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.3, 'rgba(255,255,255,0.62)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(mid, 8); ctx.lineTo(mid, size - 8);
    ctx.moveTo(8, mid); ctx.lineTo(size - 8, mid); ctx.stroke();
  } else if (type === 'petal') {
    ctx.save(); ctx.translate(mid, mid); ctx.rotate(-Math.PI / 5);
    const g = ctx.createRadialGradient(0, -8, 2, 0, 0, 42);
    g.addColorStop(0, 'rgba(255,255,255,0.98)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.7)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 0, 24, 42, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  } else if (type === 'lantern') {
    const g = ctx.createRadialGradient(mid, mid, 2, mid, mid, mid);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.42, 'rgba(255,255,255,0.48)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath(); ctx.roundRect(mid - 14, mid - 19, 28, 38, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(mid - 6, mid - 15); ctx.lineTo(mid - 6, mid + 15);
    ctx.moveTo(mid + 6, mid - 15); ctx.lineTo(mid + 6, mid + 15); ctx.stroke();
  } else if (type === 'snowflake') {
    const g = ctx.createRadialGradient(mid, mid, 1, mid, mid, mid);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.35, 'rgba(235,250,255,0.42)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
    ctx.save(); ctx.translate(mid, mid);
    ctx.strokeStyle = 'rgba(255,255,255,0.96)';
    ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      ctx.save(); ctx.rotate(i * Math.PI / 3);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -36); ctx.stroke();
      ctx.lineWidth = 2;
      for (const [y, len] of [[-16, 9], [-26, 7]]) {
        ctx.beginPath();
        ctx.moveTo(0, y); ctx.lineTo(-len, y - len * 0.7);
        ctx.moveTo(0, y); ctx.lineTo(len, y - len * 0.7);
        ctx.stroke();
      }
      ctx.lineWidth = 3.2;
      ctx.restore();
    }
    ctx.restore();
  } else if (type === 'spark') {
    const g = ctx.createRadialGradient(mid, mid, 1, mid, mid, mid);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.26, 'rgba(255,244,214,0.72)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.moveTo(mid, 6); ctx.lineTo(mid + 5, mid - 5); ctx.lineTo(size - 6, mid);
    ctx.lineTo(mid + 5, mid + 5); ctx.lineTo(mid, size - 6);
    ctx.lineTo(mid - 5, mid + 5); ctx.lineTo(6, mid); ctx.lineTo(mid - 5, mid - 5);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (const [dx, dy] of [[-22, -18], [20, -22], [-19, 21], [22, 18]]) {
      ctx.beginPath(); ctx.arc(mid + dx, mid + dy, 2.4, 0, Math.PI * 2); ctx.fill();
    }
  } else { // voxel
    const g = ctx.createRadialGradient(mid, mid, 2, mid, mid, mid);
    g.addColorStop(0, 'rgba(255,255,255,0.8)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.25)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.fillRect(mid - 16, mid - 16, 32, 32);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 3;
    ctx.strokeRect(mid - 24, mid - 24, 48, 48);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeStarGeometry(THREE, points, outerR, innerR, depth) {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.6,
    bevelSize: innerR * 0.14,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function createTopper(THREE, theme) {
  const group = new THREE.Group();
  const p = theme.palette;
  const shape = theme.star.shape;
  let points = 5, outer = 1.25, inner = 0.52;
  if (shape === 'ice8') { points = 8; outer = 1.35; inner = 0.32; }
  else if (shape === 'brass5') { points = 5; outer = 1.3; inner = 0.54; }
  else if (shape === 'rose') { points = 6; outer = 1.25; inner = 0.58; }
  else if (shape === 'oriental') { points = 4; outer = 1.4; inner = 0.44; }
  else if (shape === 'neon') { points = 4; outer = 1.4; inner = 0.28; }
  else if (shape === 'frost6') { points = 6; outer = 1.38; inner = 0.24; }
  else if (shape === 'spring') { points = 8; outer = 1.32; inner = 0.56; }

  const starMat = new THREE.MeshBasicMaterial({
    color: p.star,
    transparent: true,
    opacity: 0.96,
    toneMapped: false,
  });
  const star = new THREE.Mesh(makeStarGeometry(THREE, points, outer, inner, 0.24), starMat);
  group.add(star);

  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(shape === 'oriental' || shape === 'spring' ? 0.52 : 0.36, 0),
    new THREE.MeshBasicMaterial({ color: p.accent, toneMapped: false })
  );
  group.add(core);

  if (shape === 'neon' || shape === 'ice8' || shape === 'frost6' || shape === 'spring') {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.72, 0.028, 6, 48),
      new THREE.MeshBasicMaterial({ color: p.core, transparent: true, opacity: 0.55, toneMapped: false })
    );
    ring.rotation.x = Math.PI / 2.6;
    group.add(ring);
  }

  const light = new THREE.PointLight(p.star, 12, 24, 2);
  group.add(light);

  group.position.set(0, theme.structure.height / 2 + 0.55, 0);
  group.scale.setScalar(theme.star.scale * 0.60);
  group.userData = { star, core, light, shape };
  return group;
}

function createOrnamentGeometry(THREE, shape) {
  switch (shape) {
    case 'icicle': return new THREE.ConeGeometry(0.11, 0.48, 5);
    case 'bauble': return new THREE.SphereGeometry(0.20, 10, 8);
    case 'pearl': return new THREE.SphereGeometry(0.17, 10, 8);
    case 'lantern': return new THREE.CylinderGeometry(0.15, 0.15, 0.34, 8);
    case 'chip': return new THREE.BoxGeometry(0.26, 0.26, 0.10);
    case 'snowflake': return new THREE.CylinderGeometry(0.22, 0.22, 0.045, 6);
    case 'knot': return new THREE.TorusKnotGeometry(0.12, 0.042, 36, 6, 2, 3);
    default: return new THREE.SphereGeometry(0.22, 8, 8);
  }
}

function sampleTreePoint(THREE, theme, index, total) {
  const s = theme.structure;
  const H = s.height;
  const R = s.radius;
  let t = Math.pow(Math.random(), 0.86); // 略偏向树底，形成稳重底座
  let y = -H / 2 + t * H;
  let baseR = R * Math.pow(1 - t, 0.78);
  let angle = Math.random() * Math.PI * 2;

  const isRibbon = Math.random() < 0.17;
  const arm = Math.floor(Math.random() * s.helixArms);
  const helixAngle = arm * (Math.PI * 2 / s.helixArms) + t * s.helixTurns * Math.PI * 2;

  switch (s.profile) {
    case 'helix': {
      baseR *= 0.86 + 0.14 * Math.cos(t * s.helixTurns * Math.PI * 4);
      if (isRibbon) { angle = helixAngle + (Math.random() - 0.5) * 0.22; baseR *= 1.08; }
      break;
    }
    case 'tiered': {
      const phase = (t * s.tiers) % 1;
      baseR *= 0.78 + s.tierAmp * 1.4 * Math.pow(phase, 0.75);
      if (isRibbon) { angle = helixAngle + (Math.random() - 0.5) * 0.28; baseR *= 1.05; }
      break;
    }
    case 'petal': {
      baseR *= 0.80 + 0.20 * Math.sin(t * 22 + arm * 1.3);
      if (isRibbon) { angle = helixAngle + (Math.random() - 0.5) * 0.45; baseR *= 1.12; }
      break;
    }
    case 'pagoda': {
      const phase = (t * s.tiers) % 1;
      baseR *= 0.68 + s.tierAmp * 1.25 * Math.pow(1 - phase, 0.45);
      if (isRibbon) { angle = arm * (Math.PI / 2) + (Math.random() - 0.5) * 0.3; baseR *= 1.02; }
      break;
    }
    case 'lattice': {
      const levels = 26, segs = 36;
      const qt = Math.round(t * levels) / levels;
      const qa = Math.round(angle / (Math.PI * 2 / segs)) * (Math.PI * 2 / segs);
      t = qt; angle = qa;
      y = -H / 2 + t * H;
      baseR = R * Math.pow(1 - t, 0.8) * (isRibbon ? 1.10 : 0.94);
      break;
    }
    case 'snowflake': {
      // 六瓣雪花主枝 + 侧向晶枝，辅以冰雾锥面填充
      const arm = Math.floor(Math.random() * s.helixArms);
      const spoke = (t * s.tiers) % 1;
      if (isRibbon || Math.random() < 0.62) {
        const twig = Math.floor(Math.random() * 3) - 1;
        angle = arm * (Math.PI * 2 / s.helixArms)
          + twig * 0.16 * (1 - spoke)
          + (Math.random() - 0.5) * 0.10;
        baseR *= 0.70 + 0.34 * Math.sin(spoke * Math.PI);
      } else {
        baseR *= 0.88 + 0.12 * Math.cos(t * 18);
      }
      break;
    }
    case 'firework': {
      // 每层烟花沿 12 道放射金线绽开，层间以金色螺旋束收拢
      const burst = (t * s.tiers) % 1;
      if (isRibbon || Math.random() < 0.55) {
        const rays = 12;
        angle = Math.round(angle / (Math.PI * 2 / rays)) * (Math.PI * 2 / rays)
          + (Math.random() - 0.5) * 0.06;
        baseR *= 0.66 + 0.38 * Math.pow(Math.sin(burst * Math.PI), 0.7);
      } else {
        angle = helixAngle + (Math.random() - 0.5) * 0.4;
        baseR *= 0.86 + 0.14 * Math.sin(t * s.tiers * Math.PI * 2);
      }
      break;
    }
  }

  const radial = s.hollow + (1 - s.hollow) * Math.sqrt(Math.random());
  let r = baseR * radial;
  if (isRibbon && s.profile !== 'lattice') r = baseR * (0.96 + Math.random() * 0.08);
  r += (Math.random() - 0.5) * s.jitter * (isRibbon ? 0.4 : 1.0);
  r = Math.max(0.05, r);

  const x = Math.cos(angle) * r;
  const z = Math.sin(angle) * r;
  const pos = new THREE.Vector3(x, y + (Math.random() - 0.5) * s.jitter * 0.7, z);

  // 散开目标：围绕原处的螺旋星云球壳
  const golden = Math.PI * (3 - Math.sqrt(5));
  const ga = index * golden;
  const gy = (Math.random() - 0.5) * 2;
  const nr = 13 + Math.random() * 16;
  const rr = Math.sqrt(Math.max(0.02, 1 - gy * gy)) * nr;
  const scatter = new THREE.Vector3(
    Math.cos(ga) * rr,
    gy * nr * 0.78 + 1.5,
    Math.sin(ga) * rr
  );

  const cCore = new THREE.Color(theme.palette.core);
  const cMid = new THREE.Color(theme.palette.mid);
  const cOuter = new THREE.Color(theme.palette.outer);
  const cAccent = new THREE.Color(theme.palette.accent);
  let color;
  if (isRibbon) {
    color = cAccent.clone().lerp(cMid, Math.random() * 0.35);
  } else {
    const f = Math.random();
    color = f < 0.38 ? cCore.clone() : f < 0.75 ? cMid.clone() : cOuter.clone();
    color.lerp(cAccent, Math.random() * 0.18);
  }
  const size = theme.particle.size * (1 + (Math.random() - 0.5) * theme.particle.sizeVariance) * (isRibbon ? 0.85 : 1);
  const stagger = Math.min(1, Math.max(0, (1 - t) * 0.55 + Math.random() * 0.45));
  return { pos, scatter, color, size, stagger, phase: Math.random() * Math.PI * 2, alpha: isRibbon ? 0.95 : 0.68 + Math.random() * 0.32 };
}

function countForQuality(quality, isMobile) {
  if (quality === 'low') return isMobile ? 900 : 1800;
  if (quality === 'medium') return isMobile ? 1400 : 3000;
  if (quality === 'high') return isMobile ? 2000 : 4400;
  return isMobile ? 1500 : 3800; // auto
}

export function createTree(THREE, scene, theme, opts = {}) {
  const isMobile = !!opts.isMobile;
  const root = new THREE.Group();
  const treeGroup = new THREE.Group();
  const ornamentGroup = new THREE.Group();
  root.add(treeGroup, ornamentGroup);
  scene.add(root);

  let spriteTex = createSpriteTexture(THREE, theme.particle.sprite);
  let uniforms = null;
  let points = null;
  let data = [];
  let positions = null;
  let topper = null;
  let ornaments = null;
  let ornamentData = [];
  let currentTheme = theme;
  let spread = 0;
  let targetSpread = 0;
  let spriteMat = null;

  function buildParticles(th, quality) {
    if (points) {
      treeGroup.remove(points);
      points.geometry.dispose();
      spriteMat.dispose();
    }
    spriteTex.dispose();
    spriteTex = createSpriteTexture(THREE, th.particle.sprite);
    const count = countForQuality(quality, isMobile);
    data = [];
    positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const alphas = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const d = sampleTreePoint(THREE, th, i, count);
      data.push(d);
      positions[i * 3] = d.pos.x;
      positions[i * 3 + 1] = d.pos.y;
      positions[i * 3 + 2] = d.pos.z;
      colors[i * 3] = d.color.r;
      colors[i * 3 + 1] = d.color.g;
      colors[i * 3 + 2] = d.color.b;
      sizes[i] = d.size;
      phases[i] = d.phase;
      alphas[i] = d.alpha;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 60);

    uniforms = {
      uMap: { value: spriteTex },
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, isMobile ? 1.4 : 1.8) },
      uTwinkle: { value: th.rhythm.twinkle },
    };
    spriteMat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: th.particle.blending === 'normal' ? THREE.NormalBlending : THREE.AdditiveBlending,
    });
    points = new THREE.Points(geo, spriteMat);
    points.frustumCulled = false;
    treeGroup.add(points);
  }

  function buildOrnaments(th, quality) {
    if (ornaments) {
      ornamentGroup.remove(ornaments);
      ornaments.geometry.dispose();
      ornaments.material.dispose();
    }
    const count = quality === 'low' ? 36 : isMobile ? 48 : 96;
    const geo = createOrnamentGeometry(THREE, th.ornament.shape);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: th.id === 'frost' ? 0.16 : th.id === 'cyber' ? 0.25 : 0.36,
      metalness: th.id === 'gilded' || th.id === 'spring' ? 0.75 : th.id === 'frost' ? 0.55 : 0.35,
      emissive: new THREE.Color(th.palette.mid),
      emissiveIntensity: 0.28,
    });
    ornaments = new THREE.InstancedMesh(geo, mat, count);
    ornaments.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    ornamentData = [];
    const s = th.structure;
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const y = -s.height / 2 + t * s.height * 0.94;
      const r = s.radius * Math.pow(1 - t, 0.78) * 1.02;
      const a = i * 2.39996 + t * s.helixTurns * Math.PI * 2;
      const p = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
      const golden = Math.PI * (3 - Math.sqrt(5));
      const ga = (i + 1) * golden;
      const sc = new THREE.Vector3(Math.cos(ga) * (12 + Math.random() * 8), (Math.random() - 0.5) * 16, Math.sin(ga) * (12 + Math.random() * 8));
      ornamentData.push({ p, sc, rot: new THREE.Euler(Math.random() * 3, a, Math.random() * 3), stagger: (i / count) * 0.5 + Math.random() * 0.3 });
      ornaments.setColorAt(i, new THREE.Color(th.ornament.colors[i % th.ornament.colors.length]));
    }
    if (ornaments.instanceColor) ornaments.instanceColor.needsUpdate = true;
    ornamentGroup.add(ornaments);
  }

  function buildTopper(th) {
    if (topper) {
      root.remove(topper);
      topper.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
    }
    topper = createTopper(THREE, th);
    root.add(topper);
  }

  const dummy = new THREE.Object3D();
  const tmp = new THREE.Vector3();

  function update(dt, elapsed, quality) {
    const r = currentTheme.rhythm;
    const speed = Math.min(dt, 0.05);
    spread += (targetSpread - spread) * Math.min(1, speed * r.ease);
    uniforms.uTime.value = elapsed;

    const breath = 1 + Math.sin(elapsed * r.breath) * 0.014;
    const n = data.length;
    for (let i = 0; i < n; i++) {
      const d = data[i];
      const local = Math.min(1, Math.max(0, (spread - d.stagger * 0.24) / 0.76));
      const e = local * local * (3 - 2 * local); // smoothstep
      const sway = Math.sin(elapsed * 0.9 + d.phase) * 0.09 * (1 - e);
      const x = d.pos.x * breath + sway;
      const y = d.pos.y * breath + Math.cos(elapsed * 0.7 + d.phase) * 0.07 * (1 - e);
      const z = d.pos.z * breath + Math.cos(elapsed * 0.8 + d.phase) * 0.09 * (1 - e);
      // 散开态加入缓慢公转
      const drift = elapsed * 0.08 * r.swirl;
      const sx = d.scatter.x * Math.cos(drift) - d.scatter.z * Math.sin(drift);
      const sz = d.scatter.x * Math.sin(drift) + d.scatter.z * Math.cos(drift);
      positions[i * 3] = x + (sx - x) * e;
      positions[i * 3 + 1] = y + (d.scatter.y - y) * e + Math.sin(elapsed * 0.6 + d.phase) * 0.35 * e;
      positions[i * 3 + 2] = z + (sz - z) * e;
    }
    points.geometry.attributes.position.needsUpdate = true;

    // 装饰物跟随散开/聚合
    if (ornaments) {
      for (let i = 0; i < ornamentData.length; i++) {
        const od = ornamentData[i];
        const local = Math.min(1, Math.max(0, (spread - od.stagger * 0.24) / 0.76));
        const e = local * local * (3 - 2 * local);
        tmp.copy(od.p).lerp(od.sc, e);
        dummy.position.copy(tmp);
        dummy.rotation.set(od.rot.x + elapsed * 0.25, od.rot.y + elapsed * 0.32, od.rot.z);
        const s = (1 + Math.sin(elapsed * r.breath + i) * 0.05) * (1 - e * 0.28);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        ornaments.setMatrixAt(i, dummy.matrix);
      }
      ornaments.instanceMatrix.needsUpdate = true;
    }

    if (topper) {
      topper.rotation.y = Math.sin(elapsed * 0.45) * 0.35; // 轻摆而非整圈自转，避免树顶星侧转时变成细线
      const pulse = 1 + Math.sin(elapsed * (r.breath * 1.6 + 0.6)) * 0.06;
      const base = currentTheme.star.scale * 0.60;
      topper.scale.setScalar(base * pulse * (1 - spread * 0.3));
      topper.position.y = currentTheme.structure.height / 2 + 0.55 + spread * 2.5;
      topper.visible = spread < 0.96;
    }
    treeGroup.rotation.y = elapsed * r.swirl * 0.25;
  }

  function applyTheme(next, quality) {
    currentTheme = next;
    if (uniforms) uniforms.uTwinkle.value = next.rhythm.twinkle;
    buildParticles(next, quality);
    buildOrnaments(next, quality);
    buildTopper(next);
  }

  function setQuality(quality) {
    buildParticles(currentTheme, quality);
    buildOrnaments(currentTheme, quality);
  }

  function setSpreadTarget(v) {
    targetSpread = v ? 1 : 0;
  }

  function getSpread() {
    return spread;
  }

  function setPixelRatio(pr) {
    if (uniforms) uniforms.uPixelRatio.value = pr;
  }

  function getParticleCount() {
    return data.length;
  }

  applyTheme(theme, opts.quality || 'auto');

  return {
    root,
    treeGroup,
    ornamentGroup,
    get topper() { return topper; },
    update,
    applyTheme,
    setQuality,
    setSpreadTarget,
    getSpread,
    setPixelRatio,
    getParticleCount,
  };
}
