# 测试记录

- 测试日期：2026-12-23（2026-12-24 补充手机端超时修复复测）
- 测试环境：macOS / Google Chrome 159.0.8154.113 headless（SwiftShader 软件 WebGL2）/ 本地静态服务 `python3 -m http.server 8123 --bind 127.0.0.1`；另实测零 Python 的 `npx --yes serve . -l tcp://127.0.0.1:8125`，根路径与 JS/CSS 均 HTTP 200
- 测试方式：Chrome DevTools Protocol 自动化驱动 + 截图目视检查 + 合成关键点单元测试
- 说明：本记录只列实际执行过的项目；未实测项明确标注「待验证」。

## 一、授权与静态检查

| 编号 | 项目 | 结果 | 备注 |
|---|---|---|---|
| T01 | 指定目录初始状态 | 通过 | 目录为空，无 README/LICENSE/源码，未触碰原始项目 |
| T02 | 参考仓库与上游 LICENSE 核查 | 通过 | sciyx 的 MIT 仅覆盖其新增修改；Hwescon 仓库无 LICENSE。结论：独立实现，未复制上游代码 |
| T03 | 10 个 JS 模块 ESM 语法检查 | 通过 | `node --input-type=module --check` 全部 OK |

## 二、功能实测

| 编号 | 项目 | 结果 | 实测数据 / 说明 |
|---|---|---|---|
| T04 | 首次加载与 WebGL 渲染 | 通过 | `__TREE_READY__=true`；桌面 1440×900 画布；粒子 3,800；无控制台异常、无失败请求；CDN 看门狗未触发 |
| T05 | 5 套主题切换 | 通过 | 冰雪极光 / 经典金色 / 粉色梦幻 / 东方新年 / 赛博霓虹均实际渲染并截图；CSS 主色与主题卡片同步更新 |
| T06 | 散开与聚合动画 | 通过 | 点击按钮与 `Z` / `空格` 均生效：`Z` 后 mode=scatter、spread≈0.51–0.68；`空格` 后 mode=tree、spread≈0.11–0.17 |
| T07 | 自定义祝福文字 / 字体 / 字号 / 颜色 | 通过 | 两行祝福、收礼对象、Ma Shan Zheng 字体、44px、`#ffd166` 实时生效；默认祝福单行完整显示（第二行 27.52px，高 41px） |
| T08 | 分享链接还原 | 通过 | 点击分享写入 `#w=...`；刷新后主题、两行祝福、字体、字号、文字颜色完全还原；URL 不含照片/音乐 |
| T09 | 照片上传与 3D 挂饰 | 通过 | 文件上传 → IndexedDB 持久化 → 刷新后仍有 1 张缩略图与 3D 带框挂饰；修复了初试发现的 `opts` 未定义异常 |
| T10 | 背景音乐上传与播放 | 通过 | WAV 上传后刷新仍保留文件名；面板内真实点击「播放 / 暂停」后 `paused` 由 `false`→`true` 可逆切换；音量滑杆已绑定 |
| T11 | PNG 导出 | 通过 | 生成 `christmas-tree-wishes-<时间戳>.png`，data URL 约 732 KB，含 WebGL 画面与 HTML 祝福文字合成 |
| T12 | 鼠标交互 | 通过 | 拖拽旋转无异常；滚轮缩放 zoom 1.0 → 0.763 |
| T13 | 键盘交互 | 通过 | `Z` / `空格` / `H` 隐藏界面均生效；其余快捷键已绑定 |
| T14 | 移动端视口与触控 | 通过（模拟） | 390×844 视口 + 触控模拟：底部工具条显示，画布 702×1519，双指捏合 zoom 0.763 → 0.6；无异常 |
| T15 | 摄像头手势管线 | 通过（模拟摄像头） | 使用 Chrome fake device 成功加载本地自托管模型 `./assets/hand_landmarker.task`（HTTP 200）并就绪，6 种手势状态文案同步，视频 readyState=4 |
| T16 | 手势分类逻辑（6 种） | 通过（合成关键点） | `classify()`：张开手掌 `open`、握拳 `fist`、V 字 `victory`、OK 捏合 `ok`、竖拇指 `thumb_up`、单指指向 `point` 全部 6/6 命中；面板图例 6 项与摄像头状态文案同步显示；虚拟摄像头下模型加载就绪，无异常 |
| T17 | CDN 加载失败提示 | 通过 | 阻断 CDN 后约 12 秒显示「3D 资源加载超时」覆盖层、重载按钮与「切换国内 / 海外 CDN 重试」按钮，未无限转圈 |

## 三、测试中发现并已修复的问题

1. `tree.js` 首次调用 `applyTheme` 时 `uniforms` 尚未创建 → 改为判空后赋值。
2. `tree.js` 赛博霓虹 lattice 分支给 `const t` 重新赋值导致 TypeError → 改为 `let t` 并同步重算 `y`。
3. `photos.js` 亮度解码函数内引用了不可见的 `opts` → 改为显式传入 `maxAnisotropy`。
4. `gestures.js` 手指伸展判据的 `OR` 分支使握拳被误判为张开 → 改为仅用指尖/ PIP 到手腕距离比。
5. `controls.js` 合成指针或无效指针触发 `setPointerCapture` 抛 `NotFoundError` → 加 try/catch 降级。
6. 桌面端展开定制面板时右侧遮住祝福文字末尾 → 面板打开时将祝福居中区域左移并收窄，移动端保持原布局。

## 三-B、手势扩展补充测试（2026-12-23 16:50）

- 6 种手势合成关键点单元验证：全部命中预期类别，互斥无冲突。
- 面板「控制」页手势图例渲染 6 项，摄像头小窗实时标签与状态提示联动正常。
- 新增功能绑定：V 字切主题、OK 存 PNG、竖拇指播放/暂停音乐、单指指向连续旋转（按食指水平位置驱动 `controls.rotateBy`）；真实手掌连续旋转手感仍待真机验证。

## 三-C、国内访问加速补充测试（2026-12-23 17:20，17:30 补充直连复测）

> **测试环境说明**：本机开启了 VPN（系统 HTTP/SOCKS 代理 `127.0.0.1:7897` + 环境变量代理 `127.0.0.1:54691`）。首轮数据是在 VPN 代理下测得；随后用 `curl --noproxy '*'` 与 Chrome `--no-proxy-server` 绕过代理做了直连复测（默认路由 `en0` / `192.168.0.1`）。两组数据均列出，避免把代理环境误当国内直连。

- `curl` 实测对比（HTTP 状态 / 耗时 / 字节）：

| 资源 | VPN 代理下 | 绕过代理直连 |
|---|---|---|
| npmmirror · `three.module.js` | 200 / 1.73 s | 200 / 1.69 s / 1,272,972 B |
| npmmirror · `vision_bundle.mjs` | 200 / 0.40 s | 200 / 0.52 s / 136,870 B |
| npmmirror · `vision_wasm_internal.wasm` | 200 / 4.00 s | 200 / 4.70 s / 9,423,986 B |
| `fonts.googleapis.cn` CSS | 200 / 1.22 s | 200 / 0.41 s |
| `fonts.gstatic.cn` woff2 | 200 / 0.21 s | 200 / 0.35 s / 14,536 B |
| `cdn.jsdelivr.net` · `three.module.js` | 200 / 4.40 s | 200 / 2.33 s |
| `fonts.googleapis.com` CSS | 200 / 1.04 s | 200 / 0.38 s |
| `storage.googleapis.com` · `hand_landmarker.task` | 200 / 4.03 s | 200 / 6.31 s / 7,819,105 B |
| `hf-mirror.com` · `hand_landmarker.task` | 200 / 19.35 s | 308 重定向超时（25 s） |

- 官方模型已自托管至 `assets/hand_landmarker.task`，SHA-256 `fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1` 校验一致；因 `hf-mirror.com` 直连不稳定，模型回退顺序调整为「本地 → Google 官方 → hf-mirror」。
- 浏览器端（CDP）实测：
  - 代理环境默认加载：`__TREE_READY__=true`，外部请求仅命中 `registry.npmmirror.com`、`fonts.googleapis.cn`、`fonts.gstatic.cn`，零失败请求；`?cdn=global` 切为 jsDelivr 后同样就绪。
  - **直连环境**（Chrome `--no-proxy-server`）：`__TREE_READY__=true`，外部请求同样仅命中上述国内源，零失败请求，截图目视正常；开启手势加载 `http://127.0.0.1:8123/assets/hand_landmarker.task`（200），状态「手势已就绪」，无需访问 Google Storage。

## 三-D、手机端线上初始化超时排查与修复（2026-12-24 09:00）

- 现象：用户手机访问 `https://demo.fover.top/christmas-tree-wishes/` 出现「3D 资源加载超时」覆盖层；线上 `index.html`（11,831 B）与本地修复前一致，`js/`、`css/`、`assets/hand_landmarker.task` 均 HTTP 200。
- **线上复现（Chrome `--no-proxy-server` + 390×844 手机视口，未做任何代理）**：10 个本地 JS 模块全部 200（说明动态 importmap 在 Chrome 下已生效），唯一失败请求为 `https://registry.npmmirror.com/three/0.160.0/files/build/three.module.js` → `net::ERR_FAILED`（curl 直连同 URL 为 200 且 CORS 头正常，属浏览器侧网络 / TLS 差异），导致 `three` 模块加载失败、12 秒看门狗触发。
- 原因结论：**直接原因是外部 CDN 的 Three.js 在用户实际网络 / 浏览器下加载失败**；同时上一轮为支持 `?cdn=global` 改为动态注入 importmap，对部分移动内核仍有兼容风险，故一并改回静态 importmap + 本地自托管，双保险。
- 修复：
  1. 将 Three.js 0.160.0 核心与 4 个后期处理及其依赖（共 11 个文件、1,303,011 字节）递归下载到 `assets/vendor/three/`，恢复**静态 importmap** 指向本地相对路径，3D 主场景不再依赖任何外部 CDN。
  2. 看门狗增加 `error` / `unhandledrejection` 捕获，失败面板显示具体诊断信息；`?cdn=global` 仅切换手势库 CDN 顺序。
- 实测（Chrome `--no-proxy-server` + 手机视口 390×844 / DPR 2）：11/11 vendor 文件 200，外部请求仅 `fonts.googleapis.cn` / `fonts.gstatic.cn`，零失败请求，`__TREE_READY__=true`，错误面板隐藏，截图视觉正常；桌面全量回归（主题、散开聚合、分享还原、键盘/鼠标/触控、手势分类）全部通过。

## 三-E、礼物版实测（2026-12-24 09:25，`gift-for-daughters` 分支）

- 素材：3 张照片优化为 960 px 长边（268 KB / 180 KB / 352 KB）；原创八音盒 52.9 s / 685 KB AAC（原创合成，无第三方版权）。
- 浏览器实测（Chrome headless + CDP，`--no-proxy-server` 直连，真实鼠标点击事件）：
  - 页面就绪 `window.__GIFT_READY__=true`，3 张照片与八音盒全部 HTTP 200，零失败请求、零异常；外部仅字体域名。
  - 祝福文案与用户原文逐字一致（两行完整呈现）；开场封面淡出、聚树、三张照片依次点亮、祝福浮现均正常。
  - 真实点击「拆开礼物」后八音盒播放并淡入至 0.55；点击「暂停音乐」→ 暂停，再次点击 → 恢复播放。
  - 主题切换「经典金色 ↔ 粉色梦幻」正常；散开 / 聚合（spread 0.0016 → 0.625）、回正视角正常。
  - PNG 导出生成有效文件 `给安安和谦谦的圣诞礼物-*.png`（1440×813，388 KB，含祝福文字）。
  - 手机视口 390×844 / DPR 2 截图目视正常，长祝福完整显示、未遮挡照片与底部工具条。
- 视觉微调：提高照片下方名字小牌对比度；树顶星改为轻摆（避免 3D 自转侧转时成细线）。

## 三-F、礼物版互动玩法实测（2026-12-24 09:40，`gift-for-daughters` 分支）

- 新增 `js/gift-play.js`：三张照片专属悄悄话卡片、点亮进度、姐妹彩蛋、Web Audio 八音盒铃音、点树顶星许愿与 3D 八芒星（`localStorage` 仅存本机）；`js/photos.js` 扩展 `pick()` / `setLit()` / `getWorldPosition()`。
- 桌面 1440×900 与手机 390×844 / DPR 2 真实点击测试（Chrome headless，直连）：
  - 逐张点击安安 / 谦谦 / 合照：卡片标题与文案正确，进度 `0/3 → 1/3 → 2/3 → 3/3`，相框暖光与小星点亮；已点亮照片再次点击可重看卡片。
  - 三张集齐后自动弹出「写给姐妹俩的悄悄话」，底部提示切换为「点树顶星许个愿 ✦」；点击「✦ 心意 3/3」徽章可重看。
  - 点击树顶星打开许愿输入框，提交后树上出现 3D 许愿星，刷新页面后愿望仍在（`localStorage` 持久化）；切换至粉色梦幻主题后愿望与星星位置同步保留。
  - 手机端竖排卡片 358.8×431.7 px，无溢出；PNG 导出生成 1440×900 / 465 KB 有效文件（含 3D 许愿星与祝福文字）；零失败请求、零运行时异常。
- 本轮发现并修复：① `.gift-modal` 的 `display: grid` 覆盖了 HTML `hidden`，导致透明弹层一直拦截画布点击 → 补 `.gift-modal[hidden] { display: none; }`；② 并行加载照片时 `gift-N` 编号顺序不确定 → 改为显式 `id`（anan/qianqian/family）；③ 手机底部新增心意徽章后按钮文字换行 → 加 `white-space: nowrap` 并收窄窄屏内边距；④ `addWish` 补上未集齐三份心意时的防御判断。

## 三-G、礼物版手势与三张照片独立动画实测（2026-12-24 09:50，`gift-for-daughters` 分支）

- 新增：`js/photos.js` 的 `playAnimation(id, kind)` 与三套动画（安安 `spin` 星光旋转 / 谦谦 `bounce` 开心弹跳 / 合照 `bloom` 星光绽放）；`js/gestures.js` 支持自定义 `meta` 与 `readyText`；`gift.html` / `css/gift.css` 增加「开启手势」按钮、摄像头小窗与手势图例、三张照片动画按钮；`js/gift.js` 绑定手势映射与单指指向照片。
- 桌面 1440×900 实测（Chrome headless + CDP，直连，虚拟摄像头）：
  - 三个照片动画按钮真实点击：`spin` / `bounce` / `bloom` 均触发成功，`animT` 正常推进，截图可见安安照片旋转倾斜与合照暖光绽放；点击照片本身也会触发对应动画并弹出悄悄话卡片。
  - 手势映射：`open` → `scatter`（spread 0.698）、`fist` → `tree`（spread 0.173）、`victory` → `gilded ↔ rose`、`thumb_up` → 音乐播放/暂停、`ok` → PNG 导出（455 KB 有效文件）；`handleFrame` 单指指向安安照片 → `spin` 动画触发。
  - 点击「开启手势」后虚拟摄像头模型从 `./assets/hand_landmarker.task` 加载 200，`getGestureActive()=true`，状态文案与 6 项礼物版图例正确；关闭后摄像头彻底释放。
  - `classify()` 合成关键点 6/6 分类命中且互斥；零失败请求、零运行时异常。
- 桌面与手机 390×844 回归：悄悄话卡片、心意 3/3、姐妹彩蛋、树顶星许愿与刷新持久化、主题切换均无异常；手机底部按钮 3+3 两行，祝福与工具条无重叠；顶部 4 个按钮一行显示。
- 本轮修复：通用版 `style.css` 的 `#btn-gesture { display:none }` 误伤礼物版手机端 → 在 `gift.css` 手机媒体查询覆盖；手机端 dock 增加三按钮后换行不均 → 用分隔元素强制 3+3 分组，祝福上移避免遮挡。

## 三-H、树顶星许愿提交后缺陷修复与回归（2026-12-24 10:00，`gift-for-daughters` 分支）

- 问题定位：桌面 1280×900、手机 390×844 复现「点亮三份心意 → 点树顶星 → 提交愿望」完整流程，发现提交后存在多处交互与状态缺陷。
- 本轮修复：
  1. 愿望星原先只挂在 `tree.root` 且不参与树体自转与散开，提交后点「散开星云」会留在原树形位置 → 改为随 `tree.treeGroup.rotation.y` 同步自转，并按 `tree.getSpread()` 平滑融入星云；
  2. 命中优先级原为「愿望星 → 树顶星 → 照片」，愿望星随机生成或随树转到照片/树顶星附近时会抢走点击 → 改为「树顶星 → 照片 → 愿望星」，并新增 `pickWishSlot()` 生成时避开照片、树顶星与已有愿望星；
  3. 许愿弹层与悄悄话卡片状态机混乱、延迟隐藏定时器可能误伤新弹层、姐妹彩蛋可能叠在许愿框上 → 统一互斥关闭并 `clearTimeout` 管理计时器；关闭动画期间加 `pointer-events: none`；
  4. 空输入点「挂上树」无反馈、中文输入法按 Enter 选字会误提交 → 空值提示并保持焦点；Enter 忽略 `isComposing` / `keyCode 229`；
  5. 手机端延迟 120ms 聚焦可能导致软键盘不弹出 → 改为同步 `focus({ preventScroll: true })`，并加 `enterkeyhint="done"`；
  6. 顶部居中 toast 提交后遮挡树顶星 2.2 s → 礼物版 toast 改为右上对齐；
  7. 刷新后已有愿望但心意归零时提示语只提示点照片 → 提示语同时反映已挂愿望数量；散开态点树顶星给出「先聚成圣诞树」提示。
- 回归结果（Chrome headless + CDP，桌面与手机视口、真实点击）：空输入提示、正常提交、点愿望星读回、连续 6 条愿望、散开/聚合跟随、刷新恢复、手机端 390×844 完整流程全部 PASS；愿望星与最近照片/树顶星投影距离均大于命中阈值；零运行时异常。

## 三-I、动画收归手势与素材映射规划（2026-12-24 10:10，`gift-for-daughters` 分支）

- 规划原则：一张素材只对应一套专属动画，动画入口全部收归手势与画布点击，页面不再重复排动画按钮。
  - 整棵树 → 张开手掌散开为星云 / 握紧拳头聚成圣诞树并平滑回正视角；
  - 三张照片 → 统一由「单指指向」按素材分发：安安 `spin` 星光旋转、谦谦 `bounce` 开心弹跳、合照 `bloom` 星光绽放（与 `photos.js` 的 `DEFAULT_ANIM` 一一对应）；指向空白处旋转视角；
  - 其他 → V 字切主题、竖大拇指音乐、OK 存图；点击照片播放同一套专属动画并弹悄悄话，不新增第二套动画。
- 改动：`gift.html` 删除 5 个动画/视角按钮并把摄像头图例重组为「整棵树 / 三张照片 · 单指指向 / 其他」三组；`css/gift.css` 简化底部 dock、图例分组与滚动、手机端保留简短动态提示；`gift.js` 移除按钮绑定、更新手势元数据、按素材独立冷却（1400 ms）+ 全局节流（320 ms）分发动画、指向照片时小窗实时显示「素材 → 动画」；`controls.js` 新增 `resetView(smooth)` 供握拳聚合平滑回正；`gestures.js` 支持 `fallbackHint` 自定义无摄像头提示。
- 回归（Chrome headless + CDP，桌面 1280×900 与手机 390×844，全部 PASS）：页面无动画按钮、底部仅心意徽章、图例 3 组 9 行；三份心意与许愿提交正常；`handleFrame` 指向三张照片分别命中 `spin`/`bounce`/`bloom` 且小窗文案正确，指向空白恢复默认并旋转视角；`open`/`fist`/`victory` 手势及愿望星跟随散开、平滑回正均正常；手机端底部单行不拥挤、祝福与工具条无重叠；零运行时异常。

## 三-J、新增「冰雪世界」与「中国春节」主题（2026-12-24 10:24，`gift-for-daughters` 分支）

- 新增 `frost`（冰雪世界）与 `spring`（中国春节）两套完整主题参数并加入 `THEME_ORDER`（通用版共 7 套），不是简单换色：
  - 冰雪世界：`snowflake` 六瓣主枝 + 侧向晶枝轮廓、`snowflake` 六角雪花粒子纹理、`snowflake` 六角冰片挂饰、`frost6` 六角冰晶树顶星、漫天大雪与冰蓝极光、霜白暖光相框；
  - 中国春节：`firework` 层叠烟花放射金线轮廓、`spark` 四角金箔火星纹理、`knot` 中国结挂饰、`spring` 八瓣福星、金红烟花余晖与金箔飘落、烫金暖光相框。
- 改动：`js/themes.js`、`js/tree.js`（新增 2 种轮廓、2 种粒子纹理、2 种饰物几何、2 种树顶星及材质微调）、`js/environment.js`（泛光强度微调）、`js/gift.js` 与 `gift.html`（礼物版主题循环改为经典金色 → 粉色梦幻 → 冰雪世界 → 中国春节，同步手势图例与按钮说明）、`css/gift.css`（新主题 UI 强调色与弹层配色）、`index.html` / `gift.html`（内联 SVG favicon，消除浏览器默认 `/favicon.ico` 404）、`README.md`。
- 回归（Chrome headless + CDP，桌面 1280×900 与手机 390×844，全部 PASS）：
  - 通用版 7 张主题卡片、两套新主题渲染与 `--accent` 同步、分享链接 `#w=` 还原 `frost` / `spring`；
  - 礼物版默认经典金色、顶部按钮与 V 字手势均按 4 套主题循环、按钮文字与 `data-gift-theme` 同步；
  - 冰雪世界下三张照片点击心意 3/3、树顶星许愿提交、散开为星云（spread 0.75）与聚合回正（2.6 s 后 spread < 0.05）、愿望星持久化；
  - 手机端 390×844 主题轮换与祝福/工具条排版正常；零运行时异常、零失败请求。

## 三-K、线上旧版 JS 强缓存导致的版本错配修复（2026-12-24 10:50，`master` 分支）

- 线上故障：手机打开 `https://demo.fover.top/christmas-tree-wishes/gift.html` 出现「3D 场景初始化超时」，诊断 `Uncaught TypeError: photos.addStaticPhoto is not a function`。
- 根因核实：线上 `gift.html`、`js/photos.js`、`js/themes.js` 与本地逐字节一致（`diff` 无差异），但托管服务对无版本号静态 JS 返回 `cache-control: public, max-age=2592000, immutable`、`cf-cache-status: HIT`。手机此前缓存了旧版 `js/photos.js`，新版 `gift.js` 导入旧模块导致缺少 `addStaticPhoto`。非代码逻辑缺陷，是 30 天不可变强缓存引起的版本错配。
- 修复：给所有自研 JS / CSS 引用统一加版本参数 `?v=20261224b`——`index.html`、`gift.html` 的入口 CSS/JS，以及 `js/gift.js`、`js/main.js`、`js/photos.js`、`js/audio.js`、`js/ui.js` 内的相对模块 import（Three.js vendor 与 importmap 保持不变，避免多实例）。后续每次改代码只需递增该版本号即可绕过旧缓存。
- 回归（Chrome headless + CDP，并用请求拦截模拟手机里存在旧版无参数 `js/photos.js`）：礼物版三张照片全部加载、11 个自研 JS/CSS 请求全部带版本号、零 HTTP 失败；通用版 3D 场景与冰雪世界主题切换正常；零运行时异常。

## 四、待验证项（未实测，不得视为已完成）

| 项目 | 原因 / 建议 |
|---|---|
| 真实手掌手势识别稳定性（含 6 种新手势） | 仅用虚拟摄像头与合成关键点验证；需在真实摄像头、不同光照 / 距离 / 手型下验收连续帧防抖与 6 种手势的互斥准确率 |
| 真实手机浏览器（iOS Safari / Android Chrome / 微信内置浏览器） | 仅用桌面 Chrome 手机视口 + 触控模拟；本次已消除动态 importmap 兼容风险，但仍需在用户手机上重新部署后确认真机 WebGL2、摄像头权限、音频自动播放与刘海屏适配 |
| Microsoft Edge 桌面版 | 本机未安装 Edge，需用户侧复测（同 Chromium 内核，兼容性预期良好） |
| 真机 GPU 帧率与内存 | 测试环境为 SwiftShader 软件渲染；真实 GPU 下帧率、显存与长时间运行稳定性需实测 |
| 纯国内无海外直连环境 / 弱网下 CDN 耗时 | 已在本机 VPN 代理与绕过代理直连两种模式实测；但本机直连仍可访问部分海外源，不同运营商与移动弱网下的真实首屏耗时仍需用户侧验收 |
| 摄像头权限拒绝 / 无摄像头设备提示 | 代码路径已实现（`NotAllowedError` / `NotFoundError` 提示并保留其他控制方式），未在真机拒绝权限场景实测 |
| 礼物版真机验收（女儿手机 / 微信内置浏览器） | 已在桌面 Chrome 手机视口实测照片悄悄话、心意进度、许愿星与三张照片动画；真机 WebGL2、音频播放策略、点选精度、无痕模式下 `localStorage` 持久化及真实手掌手势稳定性需实际打开 `gift.html` 确认 |
| GitHub Pages 部署与线上访问 | 按要求未自动推送或发布，无线上链接 |
