/**
 * christmas-tree-wishes · 环境、光照与后期泛光
 * 原创实现：着色器天幕、极光绸带、程序化雪花、景深光斑与赛博地平网格。
 */

import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uBottom;
  uniform float uTime;
  uniform float uStarStrength;
  varying vec3 vDir;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  void main() {
    float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 col = mix(uBottom, uTop, smoothstep(0.12, 0.92, h));
    // 中心柔光，让树背后有轻微亮度托底
    float centerGlow = pow(max(0.0, 1.0 - length(vDir.xy - vec2(0.0, 0.08)) * 1.15), 3.0);
    col += uBottom * centerGlow * 0.55;

    // 程序化星点
    vec3 cell = floor(vDir * 155.0);
    float rnd = hash(cell);
    if (rnd > 0.9925) {
      float twinkle = 0.55 + 0.45 * sin(uTime * (1.2 + rnd * 5.0) + rnd * 40.0);
      float dist = length(fract(vDir * 155.0) - 0.5);
      float star = smoothstep(0.22, 0.0, dist) * twinkle * uStarStrength;
      col += vec3(0.85, 0.94, 1.0) * star * 0.55;
    }
    gl_FragColor = vec4(col, 1.0);
  }
`;

const AURORA_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    p.x += sin(uv.y * 5.0 + uTime * 0.6 + uPhase) * 2.4;
    p.z += cos(uv.x * 4.0 + uTime * 0.45 + uPhase) * 1.6;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const AURORA_FRAG = /* glsl */ `
  uniform vec3 uColA;
  uniform vec3 uColB;
  uniform float uTime;
  uniform float uPhase;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    float band = 0.5 + sin(vUv.x * 6.0 + uTime * 0.45 + uPhase) * 0.18;
    float curtain = pow(sin(vUv.x * 3.14159), 0.75);
    float glow = exp(-pow((vUv.y - band) / 0.21, 2.0));
    float streak = 0.72 + 0.28 * sin(vUv.x * 34.0 + uTime * 0.75 + vUv.y * 3.0);
    vec3 col = mix(uColA, uColB, smoothstep(0.15, 0.85, vUv.y));
    float alpha = curtain * glow * streak * uOpacity * 1.25;
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

const GRID_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColor;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float d = length(p);
    float fade = smoothstep(0.95, 0.08, d);
    vec2 g = abs(fract(p * 16.0) - 0.5) / fwidth(p * 16.0);
    float line = 1.0 - min(min(g.x, g.y), 1.0);
    float pulse = 0.65 + 0.35 * sin(d * 14.0 - uTime * 2.2);
    float alpha = line * fade * pulse * 0.55;
    gl_FragColor = vec4(uColor * alpha * 1.4, alpha);
  }
`;

const GRID_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

function makeSoftDiscTexture(THREE, inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createEnvironment(THREE, scene, camera, renderer, theme, opts = {}) {
  const isMobile = !!opts.isMobile;
  const quality = opts.quality || 'high';

  const skyUniforms = {
    uTop: { value: new THREE.Color(theme.palette.bgTop) },
    uBottom: { value: new THREE.Color(theme.palette.bgBottom) },
    uTime: { value: 0 },
    uStarStrength: { value: 1.0 },
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(170, 32, 24),
    new THREE.ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
    })
  );
  scene.add(sky);

  scene.fog = new THREE.FogExp2(theme.palette.fog, 0.0055);

  // 极光绸带（可随主题显隐）
  const auroraGroup = new THREE.Group();
  const auroraUniformsList = [];
  const ribbonColors = theme.palette.ribbon;
  for (let i = 0; i < 3; i++) {
    const geo = new THREE.PlaneGeometry(70, 26, 36, 12);
    const uniforms = {
      uColA: { value: new THREE.Color(ribbonColors[i % ribbonColors.length]) },
      uColB: { value: new THREE.Color(ribbonColors[(i + 1) % ribbonColors.length]) },
      uTime: { value: 0 },
      uPhase: { value: i * 2.1 },
      uOpacity: { value: theme.environment.aurora.intensity * 0.32 },
    };
    const mesh = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        vertexShader: AURORA_VERT,
        fragmentShader: AURORA_FRAG,
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
    );
    mesh.position.set((i - 1) * 9, 12 + i * 3, -32 - i * 8);
    mesh.rotation.y = (i - 1) * 0.28;
    mesh.rotation.z = (i - 1) * 0.14;
    auroraGroup.add(mesh);
    auroraUniformsList.push(uniforms);
  }
  scene.add(auroraGroup);

  // 赛博地平网格
  const gridUniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(theme.palette.core) },
  };
  const grid = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 120),
    new THREE.ShaderMaterial({
      vertexShader: GRID_VERT,
      fragmentShader: GRID_FRAG,
      uniforms: gridUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  grid.rotation.x = -Math.PI / 2;
  grid.position.y = -12.4;
  scene.add(grid);

  // 光照
  const ambient = new THREE.AmbientLight(0xffffff, 0.42);
  scene.add(ambient);
  const pointLights = theme.environment.lights.map((cfg) => {
    const light = new THREE.PointLight(cfg.color, cfg.intensity, 75, 1.8);
    light.position.set(...cfg.pos);
    scene.add(light);
    return light;
  });

  // 雪花
  const discTex = makeSoftDiscTexture(THREE);
  const snowBase = quality === 'low' ? 220 : isMobile ? 320 : 720;
  const snowCount = Math.max(120, Math.round(snowBase * theme.environment.snow.count));
  const snowGeo = new THREE.BufferGeometry();
  const snowPos = new Float32Array(snowCount * 3);
  const snowSeed = new Float32Array(snowCount * 2);
  for (let i = 0; i < snowCount; i++) {
    snowPos[i * 3] = (Math.random() - 0.5) * 62;
    snowPos[i * 3 + 1] = (Math.random() - 0.5) * 44;
    snowPos[i * 3 + 2] = (Math.random() - 0.5) * 46;
    snowSeed[i * 2] = 0.4 + Math.random() * 1.2;
    snowSeed[i * 2 + 1] = Math.random() * Math.PI * 2;
  }
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowMat = new THREE.PointsMaterial({
    color: theme.environment.snow.color,
    map: discTex,
    size: 0.36,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const snow = new THREE.Points(snowGeo, snowMat);
  scene.add(snow);

  // 景深光斑（暖金 / 梦幻主题更明显）
  const bokehCount = isMobile ? 18 : 36;
  const bokehGeo = new THREE.BufferGeometry();
  const bokehPos = new Float32Array(bokehCount * 3);
  for (let i = 0; i < bokehCount; i++) {
    bokehPos[i * 3] = (Math.random() - 0.5) * 46;
    bokehPos[i * 3 + 1] = (Math.random() - 0.5) * 30;
    bokehPos[i * 3 + 2] = -8 - Math.random() * 26;
  }
  bokehGeo.setAttribute('position', new THREE.BufferAttribute(bokehPos, 3));
  const bokehMat = new THREE.PointsMaterial({
    color: theme.palette.ornament[0],
    map: discTex,
    size: 2.6,
    transparent: true,
    opacity: 0.16 * theme.environment.bokeh,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const bokeh = new THREE.Points(bokehGeo, bokehMat);
  scene.add(bokeh);

  // 后期泛光
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    isMobile ? 0.42 : 0.62,
    0.55,
    0.90
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  let snowSpeed = theme.environment.snow.speed;
  let auroraEnabled = theme.environment.aurora.enabled;
  let auroraIntensity = theme.environment.aurora.intensity;

  function applyTheme(next) {
    skyUniforms.uTop.value.set(next.palette.bgTop);
    skyUniforms.uBottom.value.set(next.palette.bgBottom);
    scene.fog.color.set(next.palette.fog);
    const rc = next.palette.ribbon;
    auroraUniformsList.forEach((u, i) => {
      u.uColA.value.set(rc[i % rc.length]);
      u.uColB.value.set(rc[(i + 1) % rc.length]);
    });
    auroraEnabled = next.environment.aurora.enabled;
    auroraIntensity = next.environment.aurora.intensity;
    auroraUniformsList.forEach((u) => { u.uOpacity.value = auroraIntensity * 0.32; });
    auroraGroup.visible = auroraEnabled;
    grid.visible = next.environment.gridFloor;
    gridUniforms.uColor.value.set(next.palette.core);
    snowSpeed = next.environment.snow.speed;
    snowMat.color.set(next.environment.snow.color);
    bokehMat.color.set(next.palette.ornament[0]);
    bokehMat.opacity = 0.16 * next.environment.bokeh;
    next.environment.lights.forEach((cfg, i) => {
      if (pointLights[i]) {
        pointLights[i].color.set(cfg.color);
        pointLights[i].intensity = cfg.intensity;
      }
    });
    bloomPass.strength = isMobile ? 0.42 : (next.id === 'cyber' ? 0.72 : next.id === 'spring' ? 0.68 : next.id === 'frost' ? 0.56 : 0.62);
  }

  function update(dt, elapsed) {
    skyUniforms.uTime.value = elapsed;
    if (auroraEnabled) {
      auroraUniformsList.forEach((u) => { u.uTime.value = elapsed * (0.4 + auroraIntensity * 0.6); });
    }
    gridUniforms.uTime.value = elapsed;
    const pos = snowGeo.attributes.position.array;
    for (let i = 0; i < snowCount; i++) {
      const sp = snowSeed[i * 2];
      const ph = snowSeed[i * 2 + 1];
      pos[i * 3] += Math.sin(elapsed * 0.4 + ph) * 0.012 * sp;
      pos[i * 3 + 1] -= dt * snowSpeed * sp * 1.55;
      if (pos[i * 3 + 1] < -22) pos[i * 3 + 1] = 22;
    }
    snowGeo.attributes.position.needsUpdate = true;
    bokeh.rotation.y = elapsed * 0.015;
  }

  function resize(w, h) {
    composer.setSize(w, h);
    bloomPass.setSize(w, h);
  }

  applyTheme(theme);
  return { composer, bloomPass, sky, auroraGroup, applyTheme, update, resize, discTex };
}
