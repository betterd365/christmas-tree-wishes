# christmas-tree-wishes

一棵完全独立实现的 3D 粒子互动圣诞树网页：支持手掌 / 拳头手势、鼠标与触控、7 套差异化原创视觉主题、自定义祝福排版、照片挂饰、本地背景音乐、PNG 导出与个性化分享链接。

## 一、来源与授权核查（开发前已完成）

| 核查项 | 结果 |
|---|---|
| 指定目录 `/Users/mac/Workspaces/Projects/christmas-tree-wishes` | 初始为空，无 README / LICENSE / 代码；未修改或覆盖任何原始项目 |
| 参考仓库 `sciyx/christmas-tree-v17.6-enhanced` | MIT **仅覆盖其新增与修改部分**；README 明确声明"本仓库不是重写，而是在上游 index.html 上做增量改动"，上游代码版权归原作者所有 |
| 上游 `Hwescon/christmas-tree-v17.6` | **无 LICENSE 文件**；代码转抄自公开飞书文档，未找到原作者授予修改 / 再发布的明确许可 |
| 本项目处理方式 | **不复制、不改写、不重新发布**上述任一仓库的代码；从零独立设计树体结构、粒子系统、着色器、交互与界面，仅使用有明确开源许可的第三方库 |

详见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) 与 [LICENSE](./LICENSE)。

## 二、目录结构

```text
christmas-tree-wishes/
├── index.html                 # 通用版入口、静态 importmap、看门狗
├── gift.html                  # 礼物版入口（安安 & 谦谦专属）
├── assets/
│   ├── hand_landmarker.task   # 官方 MediaPipe 手势模型（7.8 MB，自托管，免 Google Storage）
│   ├── vendor/three/          # Three.js 0.160.0 核心与后期处理（11 个文件，1.3 MB，自托管）
│   └── gift/                  # 礼物版素材：3 张照片 + 原创八音盒（仅 gift-for-daughters 分支）
├── css/
│   ├── style.css              # 响应式玻璃拟态界面与祝福排版
│   └── gift.css               # 礼物版暖金封面、名牌与长祝福排版
├── js/
│   ├── main.js                # 通用版启动、主循环、PNG 合成导出、分享链接、快捷键
│   ├── gift.js                # 礼物版开场仪式、三张照片定位、内置八音盒与主题切换
│   ├── gift-play.js           # 礼物版玩法：悄悄话卡片、点亮进度、许愿星与铃音
│   ├── themes.js              # 7 套主题参数（树形、粒子、配色、光照、节奏）
│   ├── tree.js                # 程序化粒子树、散开/聚合、树顶星与 3D 挂饰
│   ├── environment.js         # 着色器天幕、极光、雪花、光斑、网格、泛光
│   ├── controls.js            # 鼠标/键盘/触控旋转缩放、标题拖动
│   ├── photos.js              # 照片挂饰与 sRGB 亮度归一化
│   ├── audio.js               # 本地音乐播放
│   ├── gestures.js            # MediaPipe 手势识别与防抖
│   ├── store.js               # IndexedDB、localStorage、分享链接编解码
│   └── ui.js                  # 面板绑定与提示
├── README.md
├── LICENSE
├── THIRD_PARTY_NOTICES.md
└── TEST_RECORD.md             # 实测记录与待验证项
```

## 三、本地启动

本项目是**纯静态站点**（HTML / CSS / ES Module JS + CDN 依赖），没有后端、构建步骤或 Python 依赖。本地只需任意静态 HTTP 服务器：直接双击 `file://` 打开时 ES module 会被 CORS 拦截，且摄像头要求 `localhost` 或 HTTPS 安全上下文。

推荐方式（Node，无需 Python）：

```bash
cd /Users/mac/Workspaces/Projects/christmas-tree-wishes
npx --yes serve . -l tcp://127.0.0.1:8123
```

浏览器打开：<http://127.0.0.1:8123/>

可选方式（用 `uv` 临时起静态文件服务，Python 仅是工具、非项目依赖）：

```bash
uv run --no-project python -m http.server 8123 --bind 127.0.0.1
# 如需固定版本：uv run --no-project --python 3.13 python -m http.server 8123 --bind 127.0.0.1
```

摄像头权限在 `localhost` 或 HTTPS 下才可用；手机真机访问需在同局域网 HTTPS 环境或部署到 GitHub Pages 等 HTTPS 静态托管。部署后直接访问线上 HTTPS 地址，无需本地服务。

### 国内访问加速

默认全部走国内可达源，避免 Google / jsDelivr 直连缓慢：

| 资源 | 默认源（国内优先） | 回退源 |
|---|---|---|
| Three.js 0.160.0（核心 + 后期处理） | `./assets/vendor/three/`（随项目自托管，静态 importmap） | 不需要 CDN |
| `@mediapipe/tasks-vision` JS + WASM | `registry.npmmirror.com` | `cdn.jsdelivr.net` / `unpkg.com`（`?cdn=global` 时优先） |
| `hand_landmarker.task`（7.8 MB） | `./assets/hand_landmarker.task`（随项目自托管，官方原文件） | `storage.googleapis.com` → `hf-mirror.com` |
| 装饰字体 | `fonts.googleapis.cn` / `fonts.gstatic.cn` | `fonts.googleapis.com`，再回退系统字体 |

- 3D 主场景**完全不依赖外部 CDN**，手机浏览器与无代理国内网络下首屏更快，也避免动态 importmap 在部分移动内核上不兼容的问题。
- 在地址后加 `?cdn=global` 可切换手势库的海外 CDN 优先（如 `<http://127.0.0.1:8123/index.html?cdn=global>`）；初始化失败面板会显示诊断信息，并提供「切换手势库 CDN 重试」按钮。
- 若需**完全离线部署**，再把 `@mediapipe/tasks-vision` 的 JS/WASM 下载到 `assets/`，修改 `js/gestures.js` 的 `VISION_URLS` / `WASM_BASES` 为相对路径，并移除 `index.html` 的字体 `<link>` 即可。
- 自研 CSS / JS 引用统一带 `?v=20261224b` 版本参数，避免静态托管 / CDN 的 `immutable` 长缓存导致新旧模块混用（例如旧 `photos.js` 缺少新函数而报 `addStaticPhoto is not a function`）。以后每次修改前端代码，同步递增所有 `v=` 版本号即可。

## 四、功能说明

### 视觉设计（7 套原创主题，非简单换色）

| 主题 | 树体结构 | 粒子形态 | 环境 | 节奏 |
|---|---|---|---|---|
| **冰雪极光**（默认） | 三臂螺旋 + 锥面晶格 | 八芒冰晶 | 流动极光绸带、冰蓝紫点光、细雪 | 缓慢呼吸 |
| **经典金色** | 11 层收束枝塔 | 十字星芒金粉 | 暖金 bokeh、墨绿衬光 | 庄重舒缓 |
| **粉色梦幻** | 5 臂花瓣旋涡 | 柔边花瓣 | 香槟雾光、粉紫柔光 | 轻盈华尔兹 |
| **东方新年** | 7 层重檐飞檐 | 宫灯方晶 | 朱金灯影、暖色脉冲 | 灯火呼吸 |
| **赛博霓虹** | 26 层 × 36 列矩阵点阵 | 发光体素方块 | 地平网格、青品红双光 | 明快脉冲 |
| **冰雪世界** | 六瓣雪花主枝 + 侧向晶枝 | 六角雪花晶片 | 漫天大雪、冰蓝极光、六角冰片挂饰 | 安静清冷 |
| **中国春节** | 层叠烟花放射金线 | 四角金箔火星 | 金红烟花余晖、金箔飘落、中国结挂饰 | 热烈喜庆 |

### 交互

- **桌面摄像头手势（6 种）**：3 帧连续确认 + 220 ms 防抖；距离按掌宽归一化，支持 GPU/CPU 自动回退；摄像头小窗实时显示当前识别到的手势与动作。

| 手势 | 动作 |
|---|---|
| 张开手掌 | 粒子散开为星云 |
| 握紧拳头 | 粒子聚合为圣诞树 |
| V 字手势（食指 + 中指） | 切换下一套主题 |
| OK 捏合（拇指 + 食指成环，其余三指伸直） | 保存当前画面为 PNG |
| 竖大拇指 | 播放 / 暂停本地背景音乐 |
| 单指指向（仅食指伸出） | 左右移动手指连续旋转视角 |
- **鼠标**：拖拽旋转、滚轮缩放；**键盘**：见下表。
- **手机**：单指拖动旋转、双指捏合缩放；底部工具条提供聚合 / 散开 / 镜头 / 存图 / 设置。
- **无摄像头时**：所有功能均可通过鼠标、键盘、触控与面板按钮完成，摄像头不是必需条件。

| 按键 | 作用 |
|---|---|
| `空格` | 聚合为圣诞树 |
| `Z` | 散开为星云 |
| `← → ↑ ↓` | 手动旋转 |
| `+ / -` | 缩放 |
| `S` | 保存当前画面为 PNG（含祝福文字） |
| `H` | 隐藏 / 显示界面 |
| `G` | 开启 / 关闭摄像头手势 |
| `M` | 播放 / 暂停本地音乐 |

### 个性化与分享

- 两行祝福 + 收礼对象（默认：`小徐 · 小刘 · 小班 · 小吴 · 小司` 与专属祝福全文），7 种字体、字号 14–64 px、自定义文字颜色；祝福文字可直接拖动定位。
- 主题、性能档位、祝福文字、字体、字号、颜色均保存在本机 `localStorage`。
- **分享链接**通过 URL hash 还原：主题、收礼对象、两行祝福、字体、字号、文字颜色。
- **隐私**：照片与音乐仅写入本机浏览器 IndexedDB，**不上传任何服务器**；分享链接**不包含也不同步照片和音乐**，页面「照片音乐」面板与左下角提示中均已明确说明。
- 照片上传后自动压暗高光并制作成带框 3D 挂饰，随树聚合 / 散开；音乐上传后循环播放，可调音量。

## 五、性能与兼容性

- 自适应粒子数：桌面自动 3800、手机自动 1500；提供高 / 中 / 低 / 自动四档手动切换。
- `devicePixelRatio` 封顶（桌面 1.8 / 手机 1.4），`dt` 限幅 0.05 s；手机关闭 MSAA 并降低泛光强度。
- 窗口尺寸变化重算相机距离、渲染器、像素比与后期合成尺寸。
- 初始化失败时有 12 秒看门狗，显示依赖清单、捕获到的具体错误诊断、重载按钮与「切换手势库 CDN 重试」按钮，不会无限转圈。
- 目标环境：Chrome / Edge 桌面版、iOS Safari / Android Chrome 等现代移动浏览器（需 WebGL2）。

## 六、部署说明（GitHub Pages）

> **尚未执行任何公开仓库创建、代码推送或网页发布。** 以下步骤供你确认后自行操作。

1. 在 GitHub 新建仓库（建议 Public，例如 `christmas-tree-wishes`），**不要**勾选初始化 README / LICENSE，以免与本地文件冲突。
2. 在本地项目目录执行：
   ```bash
   git init
   git add .
   git commit -m "Init christmas-tree-wishes"
   git branch -M main
   git remote add origin https://github.com/<你的用户名>/christmas-tree-wishes.git
   git push -u origin main
   ```
3. 仓库页面 → **Settings → Pages → Build and deployment** → Source 选 `Deploy from a branch`，Branch 选 `main / (root)` → Save。
4. 等待约 1 分钟，访问 `https://<你的用户名>.github.io/christmas-tree-wishes/`（HTTPS 下摄像头权限可用）。
5. 发布前检查清单：
   - 发布根目录包含 `index.html` ✅
   - 所有资源使用 `./css/...`、`./js/...`、`./assets/...` 相对路径，无盘符或绝对路径 ✅
   - `assets/vendor/three/`（11 个文件）与 `assets/hand_landmarker.task` 已一并上传 ✅
   - 第三方依赖授权见 `THIRD_PARTY_NOTICES.md` ✅
   - 页面无账号、密钥、个人路径等隐私信息 ✅
   - 仓库若需私有，GitHub Pages 私有仓库需付费计划；公开仓库则任何人都可访问源码与分享链接内容

**实际访问链接：暂无（未部署）。** 当前仅提供本地访问地址 `http://127.0.0.1:8123/index.html`。

## 七、已知问题

1. Three.js 与手势模型已随项目自托管，3D 主场景不依赖外部 CDN；MediaPipe JS+WASM（仅开启手势时）与装饰字体仍走国内镜像并保留多源回退，全部失败则有超时提示与 CDN 切换按钮。
2. 真实手掌姿态下的手势识别稳定性尚未在真机多光照环境验收；建议手掌距摄像头 20–30 cm、光线充足、背景简洁；识别失败时请使用鼠标 / 键盘 / 底部工具条。
3. iOS Safari 对 `getUserMedia` 与自动播放音频限制较严格，需用户手动点击触发；手机端手势预览窗口较小。
4. `preserveDrawingBuffer: true` 用于可靠 PNG 导出，相比关闭时有轻微性能开销。
5. 分享链接不携带照片和音乐（设计如此，出于隐私与无后端考虑）。

## 八、版权与依赖

本项目原创代码采用 MIT 许可，见 [LICENSE](./LICENSE)。第三方运行依赖：

- Three.js `0.160.0` — MIT
- `@mediapipe/tasks-vision` `0.10.14` — Apache-2.0（仅手势开启时动态加载）
- `hand_landmarker.task`（Google MediaPipe 官方模型，随项目自托管于 `assets/`）— Apache-2.0 / Google MediaPipe 模型条款
- Google Fonts（Cinzel / Playfair Display / Cormorant Garamond / Marcellus / Ma Shan Zheng / Noto Serif SC）— SIL OFL

完整声明见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。

## 九、礼物版（安安 & 谦谦专属，仅 `gift-for-daughters` 分支）

入口：`gift.html`（通用版 `index.html` 保持不变）。本地启动方式与第三节相同，打开 <http://127.0.0.1:8123/gift.html>。

- **开场仪式**：封面「拆开礼物」→ 粒子从星云聚成圣诞树 → 三张照片依次点亮 → 暖金八音盒淡入 → 父母祝福浮现。
- **照片**：`assets/gift/anan.jpg`（安安）、`qianqian.jpg`（谦谦）、`family.jpg`（爸爸妈妈和我们），带暖光相框与名字小牌，均为随页面提供的静态资源，不写入 IndexedDB、不上传第三方。
- **祝福**：父母原话一字不改，分为两行，称呼「致 安安 & 谦谦」。
- **音乐**：`assets/gift/music-box.m4a`，本项目原创合成的 52.9 秒八音盒旋律（C 大调、76 BPM、循环播放），无第三方版权；支持暂停 / 继续与淡入淡出。
- **风格**：默认「经典金色」，一键轮换「经典金色 → 粉色梦幻 → 冰雪世界 → 中国春节」四套主题；相框保持暖光质感，名牌与弹层随主题调整色温。
- **互动玩法（围绕三张照片）**：
  1. **点照片 · 听悄悄话**：点击安安 / 谦谦 / 合照任意一张，弹出对应的专属卡片与八音盒铃音，暖光相框被点亮并亮起小星；已点亮的照片可再次点击重看。
  2. **集齐三份心意**：底部「✦ 心意 0/3」随点亮进度增长；三张全部点亮后自动解锁「写给姐妹俩的悄悄话」，点击徽章可随时重看。
  3. **点树顶星 · 许愿星**：集齐三份心意后，点树顶星写下愿望（最多 40 字、最多 12 颗），愿望会变成挂在树上的发光八芒星，点击小星可重读；愿望仅保存在当前浏览器的 `localStorage`，不上传，切换主题后仍留在树上，导出 PNG 时也会包含。
- **动画与素材的唯一映射（全部由手势驱动，页面不排动画按钮）**：复用通用版 MediaPipe 手部关键点模型（`assets/hand_landmarker.task`），点顶部「开启手势」启用；摄像头小窗图例按「整棵树 / 三张照片 / 其他」分组展示，单指指向照片时小窗实时显示当前素材与动画名：

  | 手势 | 作用素材 | 动画 / 效果 |
  |---|---|---|
  | 张开手掌 | 整棵树（粒子、装饰、三张照片、愿望星） | 波浪错峰散开为星云 |
  | 握紧拳头 | 整棵树 + 视角 | 聚成圣诞树并平滑回正视角 |
  | 单指指向 → 安安 | `anan.jpg` | **星光旋转**（绕自身转一圈 + 轻浮 + 暖光增强，约 2.2 s） |
  | 单指指向 → 谦谦 | `qianqian.jpg` | **开心弹跳**（三次衰减弹跳 + 光晕呼吸，约 2.2 s） |
  | 单指指向 → 合照 | `family.jpg` | **星光绽放**（放大回弹 + 六颗小星向外扩散，约 2.2 s） |
  | 单指指向 → 空白处 | 视角 | 左右移动连续旋转视角 |
  | V 字手势 | 主题 | 轮换经典金色 / 粉色梦幻 / 冰雪世界 / 中国春节 |
  | 竖大拇指 | 八音盒 | 播放 / 暂停（淡入淡出） |
  | OK 捏合 | 当前画面 | 导出含祝福文字的 PNG |

  点击照片本身也会播放该照片的同一套专属动画并弹出悄悄话卡片——**一张素材只对应一套动画，动画入口只来自手势与画布点击，不额外排按钮**。未开启摄像头或无摄像头设备时，仍可通过鼠标 / 触摸点击照片、拖拽旋转、双指缩放与空格键切换散开/聚合，不会阻塞礼物浏览。
- **其他交互**：拖拽旋转、滚轮缩放、手机单指旋转 / 双指缩放、保存含祝福文字的 PNG、点树顶星许愿与心意徽章重看彩蛋。礼物版隐藏定制面板，避免孩子误改设置。
- **隐私提醒**：照片、音乐与悄悄话随礼物页面一起呈现，任何拿到链接的人都能看到，请勿公开分享链接；许愿星仅存本机浏览器，不会同步给其他设备。如需更私密，可离线打包整个目录拷贝给家人，或部署在需密码访问的环境。
- **照片 / 音乐版权**：由用户本人提供与本项目原创生成，仅用于这份家庭礼物，详见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。
