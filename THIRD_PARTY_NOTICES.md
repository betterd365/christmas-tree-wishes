# 第三方依赖与版权声明

## 1. 授权核查结论

开发前已核查以下仓库与许可，确认**没有获得上游圣诞树代码的修改与公开分发授权**，因此本项目采用完全独立实现，未复制、改写或重新发布其中任何代码：

- `https://github.com/sciyx/christmas-tree-v17.6-enhanced`
  - README 声明：「本仓库不是重写，而是在上游 `index.html` 上做增量改动。原项目代码版权归原作者所有；本仓库新增与修改的部分采用 MIT 许可」。
  - LICENSE 原文进一步明确：「This MIT license applies only to the modifications and additions made in this repository, not to the upstream code.」
- `https://github.com/Hwescon/christmas-tree-v17.6`
  - 仓库无 LICENSE 文件（核查 `raw/main/LICENSE` 返回 404）。
  - README 说明代码转抄自公开飞书文档《12.13号圣诞树代码🎄V17.6版本》，未见原作者的修改 / 再发布许可声明。

本项目仅将上述仓库作为「功能需求与授权边界」的参考，源码全部独立编写。

## 2. 运行时第三方依赖（通过 CDN 加载）

| 依赖 | 版本 | 许可 | 用途 | 加载方式 |
|---|---|---|---|---|
| Three.js | 0.160.0 | MIT | 3D 场景、粒子、后期泛光 | 随项目自托管于 `assets/vendor/three/`（核心 + 4 个后期处理及依赖，共 11 个文件、1.30 MB；源自 npmmirror 的官方 0.160.0 包，静态 importmap） |
| `@mediapipe/tasks-vision` | 0.10.14 | Apache-2.0 | 手部关键点检测 | 开启手势时动态 import；npmmirror 优先，jsDelivr / unpkg 回退；WASM 同源 |
| `hand_landmarker.task` | float16/1 | Apache-2.0（并遵循 Google MediaPipe 模型条款） | 手部 21 关键点检测模型 | 随项目自托管于 `assets/hand_landmarker.task`（7,819,105 字节）；失败时回退 storage.googleapis.com / hf-mirror.com，仅手势开启时加载 |
| Google Fonts | — | SIL Open Font License 1.1 | Cinzel / Playfair Display / Cormorant Garamond / Marcellus / Ma Shan Zheng / Noto Serif SC | fonts.googleapis.cn（国内默认）/ fonts.googleapis.com，失败自动回退系统字体 |

各库版权归各自作者所有；Three.js 与 MediaPipe 官方模型文件随项目原样自托管（不修改源码），其余依赖在浏览器中通过 CDN 引用，均遵循对应许可与署名要求。

自托管文件说明：`assets/hand_landmarker.task` 为 Google 官方发布的原始文件，未做任何修改，SHA-256 为
`fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1`（与官方字节一致），用于避免国内直连 Google Storage 缓慢；其使用仍受 Google MediaPipe 模型条款约束（不得用于监控 / 身份识别或生命攸关决策）。若需完全离线部署，请自行在本地保存其余依赖并遵守对应许可与署名要求。

## 3. 用户数据

照片与背景音乐仅写入用户当前浏览器的 IndexedDB，不经过任何第三方服务器；分享链接仅编码主题、祝福文字、字体、字号、文字颜色等公开文本与视觉设置。

## 4. 礼物版素材（仅 `gift-for-daughters` 分支）

- `assets/gift/anan.jpg`、`qianqian.jpg`、`family.jpg`：用户本人提供的家庭照片，经尺寸优化（长边 ≤ 960 px）后随礼物页面静态提供，**不上传任何第三方服务器**；包含未成年人肖像，请勿公开分享部署链接或将本分支推送至公开仓库。
- `assets/gift/music-box.m4a`：本项目原创合成的八音盒旋律（C 大调，52.9 秒，AAC 104 kbps），无第三方音乐版权。
- 祝福文字由用户本人撰写，原样使用；照片与音乐随礼物页面一起呈现，因此任何获得礼物链接的人都可以看到 / 听到，这与通用版「仅存本机 IndexedDB、不随分享链接同步」的隐私模型不同。
