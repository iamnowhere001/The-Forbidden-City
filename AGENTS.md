# AGENTS.md

> 面向接手本项目的 AI 编码代理。先读 [README.md](./README.md)、[docs/architecture.md](docs/architecture.md)、[docs/dev-tooling.md](docs/dev-tooling.md)。
> 本文件只写“是什么、改哪里、怎么验、哪里会炸”。事实以当前工作区为准；所有计数先跑脚本，不要手抄旧文档。
> 已打的最新 tag 是 `v3.0`（v2.4 – v3.0 七段内容一次发版，2026-11-07）。
> 发版流程见 `tools/release.sh`，人工验收清单见 `docs/release-checklist.md`。

## 一、项目是什么

紫禁城 / 故宫 3D 交互展示。米制尺度、示意性复原，宫城、皇城、内城、外城、天坛与四合院全部在运行时用代码生成，仓库里没有外部模型或贴图素材。

| 是 | 不是 |
| --- | --- |
| 桌面 Chrome 优先的离线建筑科普展示 | 移动端产品、测绘级复原 |
| 打开 `index.html` 即运行 | 需要 `npm install` / 构建链的项目 |
| 原生 JS + 本地 Three.js r187（自打 IIFE） | TypeScript、ES Module、运行时打包器 |

当前内容量（`node tools/stats.js`，2026-11-07）：98 条词条，97 条挂载到场景实体（`御花园` 为区域词条），85 块匾额（73 显式 + 六宫 12 自动），5 条导览线 / 59 站、6 组清单 / 59 项，引导覆盖 97 / 98，15197 行 JS。已打的最新 tag 是 `v3.0`（v2.4 – v3.0 七段内容一次发版）；A1 / A5 / `file://` 直开按 [人工验收清单](docs/release-checklist.md) 以人工检查处理，其余验收由 `tools/verify.sh` 闭环，见 [CHANGELOG.md](./CHANGELOG.md)。

## 二、运行与版本

```bash
# 方式一：直接打开（推荐）
open index.html

# 方式二：本地静态服务器
python3 -m http.server 8931 --protocol HTTP/1.1
# 访问 http://localhost:8931
```

- `--protocol HTTP/1.1` 不能省：Python 默认 HTTP/1.0，Chrome 复用连接时会被单方面关闭，页面卡在加载层而服务端日志全是 200。
- 直接运行不需要 Node / Python；`tools/` 下的统计、断言、截图脚本才需要 `node` 或 `python3`。
- 新模块禁用 ES Module 与 `fetch`：`file://` 下会因 CORS 失效。继续用 IIFE 挂 `window.GG`。
- 新增任何运行时依赖前先回答“断网还能不能打开”。

### vendor 里的 Three.js 是怎么来的

`js/vendor/three.min.js` **不是官方 UMD**：three.js 从 r160 起不再发布 UMD / 全局单文件，
只剩 ESM（`build/three.module.js` + `build/three.core.js`）。本项目的 `file://` 直开模式又不能
用 `<script type="module">`（CORS），所以把官方 ESM 产物离线打成一份 IIFE，挂到全局 `THREE`。
这是**维护者离线重建 vendor 文件**的动作，不是运行时构建链——项目运行仍然不需要 Node。

```bash
tools/vendor-build.sh --check                   # 离线校验：LICENSE / REVISION / sha256 / IIFE
tools/vendor-build.sh --build                  # dry-run：重建到临时目录并比对正文，不改仓库
tools/vendor-build.sh --build 0.188.0 --apply  # 换版本：替换产物并更新 tools/vendor.json
```

版本、esbuild 版本、LICENSE banner 与 sha256 都记在 **`tools/vendor.json`**（引擎版本唯一来源）；
banner 全文在 `tools/three-banner.txt`，由 `--banner:js` 注入，避免重演
`--legal-comments=none` 丢版权头的事故。三个硬约束：`--global-name=THREE` 不能改
（`index.html` 同步 `<script>` 加载）、`--format=iife` 不能改成 ESM、**MIT 许可证头必须保留**。
重建后跑 `tools/verify.sh --visual`，再按第十一节出一张 `capital` 确认没白屏；
换版本还要重测 `LEGACY_RNG_LEAD`（见 `docs/dev-tooling.md` 第十节）。
升级版本时先读官方 Migration Guide。r149→r187 实际踩到的迁移点有六类，改完都要重跑十机位：
色彩管理（`legacyMode` → `enabled`）、输出/贴图色彩空间（`outputEncoding` / `Texture.encoding`
→ `outputColorSpace` / `Texture.colorSpace`）、legacy 光照的 π 缩放、`scene.environment`
强度语义、`Clock` → `Timer`，以及两项**不写在 Migration Guide 主表里但会毁掉回归**的变化：
r158 的 `bumpScale` 语义与 `generateUUID()` 消耗的随机数数量。
详见 `js/renderer.js` 顶部注释与 `CHANGELOG.md` 的「引擎升级 r187」条目。

## 三、目录与模块职责

```text
index.html               页面骨架与脚本加载顺序
css/style.css            唯一样式文件（CSS 变量 + 分区注释 + 媒体查询）
js/vendor/three.min.js   Three.js r187 本地 IIFE 副本，不要手改（重建见第二节）
js/debug.js              错误浮层、URL 参数、?seed=1 固定随机数
js/config.js             GG.CONFIG：颜色、光照、雾、标签阈值、机位表、屋顶参数
js/i18n.js               中英界面文案、分类/字段翻译、localStorage 语言记忆
js/sky.js                单 pass 天空穹顶
js/water.js              水面 ShaderMaterial 单例
js/weather.js            天候预设与雪/雨/落叶粒子
js/orbit.js              自实现轨道控制器（阻尼、触控、平移）
js/renderer.js           Stage：renderer、camera、光照、雾、环境贴图、setSun
js/views.js              从 CONFIG.views 生成按钮与相机飞行
js/labels.js             标签 DOM、投影、避让、优先级；分组跳转与命中高亮
js/picking.js            Raycaster 拾取、悬停高亮、地面光圈
js/lod.js                远景体量代理：620 m 分块、远机位换墙盒 + 坡顶
js/search.js             搜索命中纯函数：正文 / 模糊音 / 错字容错 / 四级 score
js/a11y.js               屏幕阅读器播报与画布文本摘要（sr-only）
js/ui.js                 侧栏索引、搜索、已阅、信息卡与互链；派发 gg:filter
js/tour.js               导览播放器（多路线、暂停、字幕）
js/textures.js           全部 Canvas 程序化贴图缓存、匾额贴图
js/geo.js                几何原语与静态合批，不碰材质
js/buildings.js          殿/门/楼/亭/廊/墙工厂与材质单例 MAT
js/tiantan.js            天坛坛域、坛墙、祈谷坛、圜丘、皇穹宇、斋宫、柏林
js/city.js               皇城/内城/外城、城门、三海、先农坛、胡同四合院
js/data/info.js          建筑词条纯数据 GG.INFO
js/data/tour.js          导览路线纯数据 GG.TOUR（5 线 / 59 站）
js/data/quests.js        探索清单纯数据 GG.QUESTS（6 组 / 59 项，只存 info key）
js/data/eras.js          明清差异纯数据 GG.ERAS（8 处，含年代与依据）
js/quests.js             清单面板、进度判定、一次性完成提示
js/eras.js               朝代 tab、差异清单、信息卡注记供稿
js/fps.js                第一人称：WASD / 碰撞 / 抬头看匾 / 退出反算 orbit
js/palace.js             总平面布置，内部五段函数；GG.layout 与 GG.REGISTRY
js/app.js                初始化编排、交互绑定、主循环，自执行
docs/                    架构、天坛、内容规范、开发工具、无障碍
tools/                   统计、断言、截图、探针、一键验证与发版
```

## 四、加载顺序与全局对象

`index.html` 的加载顺序是硬约束，后加载模块依赖前面挂在 `window.GG` 上的对象，调换会直接白屏：

```text
head:  debug → config → i18n
body:  three.min.js → sky → water → weather → orbit → renderer
       → views → labels → picking → lod → search → a11y → ui → tour → textures → geo
       → buildings → tiantan → city → data/info → data/tour
       → data/quests → data/eras → quests → eras → fps
       → palace → app
```

典型依赖：`buildings.js` 的 `MAT.water` 来自 `GG.water.create()`；`geo.js` / `buildings.js` 依赖 `GG.getTextures()`；`palace.js` 依赖 `GG.INFO`、`GG.build`、`GG.geo`、`GG.city`、`GG.tiantan`。

模块统一写成：

```js
(function () {
  const GG = (window.GG = window.GG || {});
  // ... 只挂 GG 命名空间，不污染 window
})();
```

外部调试入口：`GG.CONFIG`（漫游参数在 `CONFIG.fps`、标注分组在 `CONFIG.label.groups`、LOD 在 `CONFIG.lod`）、`GG.build.MAT`、`GG.getTextures()`、`GG.geo`、`GG.water`、`GG.city`、`GG.tiantan`、`GG.REGISTRY`、`GG.QUESTS`、`GG.ERAS`、`GG.Quests`、`GG.Eras`、`GG.FPS`、`GG.search`、`GG.a11y`、`GG.getPlaque()` / `GG.getStele()`（后者给下马碑刻字）；`app.js` 在布局完成后挂 `window.__dbg`（`stage` / `orbit` / `registry` / `picker` / `labels` / `views` / `ui` / `quests` / `eras` / `fps` / `lod` / `viewLink` / `setLabelGroup` / `updateSceneAlt` / `GG` / `THREE`）。`window.__mark` / `window.__cap` 只在 `?seed=1` 下存在，用于定位随机数消耗。

## 五、坐标与内容约定

1. **坐标**：`X` 向东，`Z` 向南，`Y` 向上，单位米，中轴在 `x = 0`。北是 `-Z`。
2. **建筑进索引的三件套**：`userData.isBuilding = true` 且 `userData.info.name` 非空，再由 `palace.js` 的 `add()` 收进 `REG`；`userData.labelY` 决定标签高度，`pickRadius` 可选。缺一项，建筑只是“模型”，不是可交互对象。
3. **不要注册没有名字的亭、廊、值房**：会变成“点得到、打开是空卡”的幽灵条目，也会拖慢射线检测。
4. **拾取取最外层**：`Picker.pickAt` 从命中点向上爬到最外层 `isBuilding` 祖先。城门楼的正楼自己带 `isBuilding`，不能在第一个命中祖先停下。
5. **机位只有一份**：`GG.CONFIG.views`。按钮、键盘、`?view=` 全部从它推导，不要在 `app.js` 或 `index.html` 另写一套。
6. **平面几何三个坑**：① 护城河 `Shape` 绕 X 轴转 −90°，形状 y = 世界 −z，南北不对称时符号写反会把南河翻到北边；② 三台走 `terraceGeometry(..., { waistCut })` 后，栏杆与螭首必须用 `GG.geo.terracePath()` 的折线，矩形那套会让束腰处的望柱悬空；③ 用 `GG.geo.box(w,h,d,{z,y,rx})` 拼多个同类构件时 **忘写 x 会把它们全叠在中轴上** —— 七座金水桥第一版就是这么错成一座的，症状是"只有中间那座桥有桥面"。
7. **城门工厂的四个可选参数**（`createGateTower`）：`plinthH` 汉白玉须弥座高、`doorSpec[{x,w,h}]` 实测门洞、`ramps{w,len}` 两侧马道、`rampMat` 马道材质。天安门用全套，端门、长安左右门按等级递减。`doors: n` 是旧口径（按城台宽度推），有 `doorSpec` 时以它为准。城台顶的女墙是**一圈环形**，不是一块实心板。
8. **形制分档**：和玺彩画 `MAT.caihuaHexi` 与 `cfg.hexi`；旋子 `MAT.caihua`。三段墙是三套参数，别混：院墙 `createWall({ crenel: false })`（两坡墙帽）；宫城城墙 `createWall({ rampart: true, t: 8, h: 9.9 })`（外侧堞墙带品字垛口 + 内侧宇墙 + 顶面海墁，墙厚 8 m）；内城 / 外城防御墙 `createWall({ crenel: true })`（通长压顶 + 垛口）。v2.6 及以前把宫城城墙做成 `doubleCap` 的薄红墙、并声称「紫禁城城墙没有垛口」，是错的——故宫博物院《紫禁城的城垣》明载外墙堞墙通高 1.34 m、厚 0.37 m，内侧另有女儿墙。
9. **屋顶只支持四种**：`hip` / `xieshan` / `gable` / `pyramid`。角楼的十字歇山是两个 `roofGeometry` 正交拼合，不是 `style`；盝顶未实现，词条里不要写。
10. **日照时间轴**：`t = 0 / 1` 深夜，`0.25` 日出，`0.5` 正午，`0.75` 日落。这是 v2.2 之后的语义，旧基线不可直接比。**别和朝代对比混淆**：`?era=ming|qing` 只切说明文字，不改几何、不动日照。
11. **玩法边界**：完成条件是「看到即完成」，判定统一复用 `ui.hasVisited()`，不另存进度、不引入积分 / 排行 / 连续打卡。清单第三组是「五处点景」——日晷、嘉量、铜鼎没有词条，硬做会出现点开是空卡的幽灵条目。
12. **两套相机互斥**：`FPS.enter()` 置 `orbit.enabled=false` 并取消镜头飞行，主循环只让 `fps.update(dt)` 写相机；`FPS.exit()` 从当前相机反算 `orbit.target / theta / phi / radius`。`Orbit` 的 `move` / `wheel` / `down` 都检查 `enabled`，加新输入路径时别漏。
13. **布局阶段的随机数流不能改**：`textures.js` 的 `plaqueCanvas()` 里那段 1400 次 `Math.random` 噪点循环是懒生成、在布置建筑时才跑，删掉或改次数都会让 `?seed=1` 之后的树位、散布整体漂移。新增按需生成的贴图（如 `GG.getStele()`）必须**零 `Math.random`**，用确定性纹路；`city.js` / `tiantan.js` 本来就不碰 `Math.random`，胡同用独立 LCG，改 `blocked()` 只会重排那一带院落，不影响宫城散布。
14. **南轴（v3.0）**：外金水河 `x=±260`（全长 520 m）、穿过 `x=±196` 皇城折返墙的三孔水关（`z 862…882`）；千步廊 `createCorridor({ bays })` 每侧 110 + 34 间、柱距 3.76 m，不传 `bays` 的连房保持旧柱距；长安左右门与 T 字广场外墙用 **皇城规格**（h 7.5 / t 3.2）而非院墙。改这几个数要同步 `city.js` 的 `blocked()` 与 `docs/architecture.md` 的南轴表。

## 六、新增建筑构件的挂载位置

### 宫城建筑

在 `js/palace.js` 的 `GG.layout` 内，放进五段函数之一：`frontCourt()` → `palaces()` → `defenses()` → `environs()` → `scatterLayer()`。当前顺序不可调整，否则 `?seed=1` 的随机数流变化，截图基线全部失效。

```js
// 只在 GG.layout 内部可用；HALL 是局部辅助函数
HALL({
  x: 0, z: -520,
  w: 34, d: 20, h: 11, roofH: 8,
  style: 'xieshan',       // hip | xieshan | gable | pyramid
  tiers: 1, tierH: 1.4,
  double: false,
  eave: 2.2,
  plaque: '体元殿',
  info: {
    name: '体元殿',
    en: 'Hall of Primordial Origin',
    py: 'tiyuandian', pyi: 'tyd',
    cat: '西路', year: '清',
    form: '单檐歇山顶',
    desc: '……',
    note: '……',           // 可选
    rel: ['shoukanggong']  // 可选，key 必须存在
  }
});
```

`HALL()` 会调用 `GG.build.createHall()`，再走 `add()`：设置 `position` / `rotation.y`、把带词条的组推进 `REG`、`scene.add()`。不要在 `return REG` 前临时追加；新建筑放进对应分段函数，才能进入后续两遍静态合并。

### 自定义 Group / 城门 / 坛庙

- 没有导出的注册函数。要么在 `palace.js` 内调用 `add(scene, g, cfg)`，要么按 `add()` 的约定手工设置 `userData.isBuilding`、`userData.info`、`userData.labelY`，再 `REG.push(g)` 并 `scene.add(g)`。
- 城门、坛庙、三海走 `GG.city.build(scene, mark)`。第二个参数由 `palace.js` 注入；`city.js` 内部用 `mark(group, 'infoKey', labelY, radius)` 挂进 `REG`。
- 天坛在 `tiantan.js` 内先 `marks.push(group, 'infoKey', labelY, radius)`，再由 `GG.tiantan.build` 统一 flush。
- 四合院、连排、街巷是实例化/合并体块，不进索引。

### 树木与小件

- 城内树位写进 `GG.city.treeSpots`，由 `palace.js` 的 `scatterLayer()` 统一并进 `InstancedMesh`。
- `city.js` 与 `tiantan.js` 不消耗 `Math.random`：前者用独立 LCG，后者用整数哈希。新增内容也必须遵守，否则 `?seed=1` 下宫城树木会整体漂移。

## 七、几何、变换与静态合并

### `xform` 是几何变换的统一入口

```js
GG.geo.xform(geo, { x, y, z, rx, ry, rz, sx, sy, sz })
GG.geo.box(w, h, d, opts)   // 内部就是 xform(BoxGeometry, opts)
```

`xform` 会 `clone()` 输入几何再烘入矩阵，不改原几何。所有构件拼装、树木、栏杆柱、屋面瓦件都走它。不要对共享几何直接 `scale` / `rotate` / `applyMatrix4`，否则会改到所有引用者，也绕开统一合并管线。

### 合并管线

`app.js` 在 `GG.layout` 完成后按顺序执行：

```text
optimizeStatics(scene)      // 每个 Group 内部按材质 × 投影 × 受影 合并
mergeWorldStatics(scene)    // 不属于建筑的世界静态块跨组合并
bakeDawnEnvs()
```

约束：

- `mergeGroup` 只合直属子 Mesh，不递归；`InstancedMesh`、`ShaderMaterial`、`userData.noMerge` 不参与。
- `mergeWorldStatics` 跳过所有 `isBuilding` 祖先下的 Mesh，只合不透明、非材质数组的 `MeshStandardMaterial`，并按材质 × 投影 × 受影 × 是否有 `color` / `uv` 属性分桶；`InstancedMesh` / `ShaderMaterial` / `Points` 不参与。
- 新增静态内容要在 layout 内创建，才能进入两遍合并；在 merge 之后再加静态 Mesh 会绕过合批，直接抬高 draw call。
- 同类小构件优先 `GG.geo.merge()` 或 `InstancedMesh`，不要为每座建筑新建材质。

### 贴图与 UV

- 贴图单例：`GG.getTextures()`；匾额：`GG.getPlaque(text)`。新贴图加进 `textures.js` 的 `cache`，不要重复生成。
- 大盒子 / 墙面用 `GG.geo.fitUV()`；多实例共享一张贴图时，把平铺密度写进几何 UV，用 `GG.geo.uvScale()`。
- 不要加纵向渐变贴图：沿坡面会重复成条带。瓦面质感优先 bumpMap + 顶点色 AO。

## 八、材质与配置

- 材质单例在 `js/buildings.js` 的 `buildMaterials()` 里，暴露为 `GG.build.MAT`。新材质加进同一个 `MAT` 对象复用，不要在每座建筑里 `new MeshStandardMaterial`。
- 水面、天空是自定义 ShaderMaterial，各自单独成模块（`js/water.js`、`js/sky.js`），只建一份。
- 颜色、曝光、光照、雾、标签阈值、机位、屋顶参数都进 `GG.CONFIG`，不要在业务代码里散落常量。
- 屋顶参数是长期调出来的：`GG.CONFIG.roof` 当前为 `curv: 1.55`、`liftRatio: 0.042`、`hipTopFactor: 0.76`。改任何一项都必须附前后截图。
- 当前是 **Three.js r187**。以下兼容代码都是为了「引擎换新、画面不变」，删之前先看
  `CHANGELOG.md` 的「引擎升级 r187」条目，并准备重拍十机位基线：
  - `renderer.js` 顶部：`ColorManagement.enabled = true`（取代 `legacyMode`）、
    `outputColorSpace = SRGBColorSpace`（取代 `outputEncoding`）、`LIGHT_SCALE = Math.PI`
    （r155 移除 legacy 光照，CONFIG 的亮度全按旧语义调过）、`restoreLegacyBumpScale()`
    （r158 给 bump 导数加了 `normalize()`，把旧公式补回 `ShaderChunk`；关掉它屋面会多出成片竖条纹）。
  - `textures.js` 的 `t.colorSpace = SRGBColorSpace`（取代 `t.encoding`）；漏改不报错，但整座宫城会发白发灰。
  - `debug.js` 的 `LEGACY_RNG_LEAD = 128`：r187 的 `generateUUID()` 在进入 `GG.getTextures()`
    前比 r149 少消耗 128 次 `Math.random`，不补回树位与散布会整体漂移。
  - `water.js` 的 `rawColor()`：`water.js` 排在 `renderer.js` 之前，r149 那时颜色管理还没开，
    自定义 shader 的 uniform 拿的是未转换的 sRGB 原值；r187 默认开启，直接写 `gl_FragColor`
    的水面会被压暗。天空的 Color 创建在 `renderer.js` 之后，两版一致，不要一起改。
- 环境贴图强度按材质逐项调过（金瓦 0.75 / 青铜 0.8 / 铺装 0.15 …）。r163 起 `scene.environment`
  只读 `scene.environmentIntensity`，**忽略材质的 `envMapIntensity`**；因此 `normalizeEnvIntensity()`
  会给每个 Standard 材质显式挂 `envMap`，`setSun()` 换昼夜档时必须同步这些 `envMap`。
  删掉任一半，画面就会整体被环境光打亮发蓝（实测结构 RMSE 从 0.7% 涨到 3.4%）。

## 九、性能预算

性能目标：M4 真机 60fps。**60fps 只是交接口径，实测未达到**：`tools/baseline/fps-v2.6.json` 记录
`capital` 49.7 / `overview` 41.2 fps（1600×1000、res 1.0、headless ANGLE Metal）。
用 `node tools/fps-bench.js` 复测，别用 `tools/probe.sh fps`（虚拟时钟）。前台窗口复核仍待人工。
建新基线用 `OUT=tools/baseline/fps-vX.json`，不要覆盖旧文件。

运行时实测（2026-11-05，Apple M4 / ANGLE Metal，`tools/probe.sh`）：

| 口径 | draw call | 三角形 | 其他 |
| --- | --- | --- | --- |
| 探针默认 `view=capital`（LOD 代理） | 1465 | 单帧 2,641,857 | 29 块代理 / 101 建筑；v2.4 同机位是 3146 / 3.55 M |
| `view=capital&lod=0` | 3146 | 场景总三角形 3,532,659 | 3311 mesh / 15 InstancedMesh（48,330 实例） |
| `view=overview`（全精度） | 2743 | 单帧 3,549,586 | 近景斗拱 +22 万三角形 |
| README 状态表 | 1465 / 2743 | 2.64 M / 3.55 M | 与上表一致 |

- 交接口径的 `2830 draw call / 2.97 M 三角形` 与当前 HEAD 实测不一致；draw call 与三角形随 `?view=`、窗口尺寸和视锥裁剪变化，比较时必须固定同一机位和窗口。该口径来自哪个机位待确认。
- 新增内容不得让同机位指标明显恶化。用 `tools/probe.sh stats` 或 `?stats=1` 做前后对照；出现数百 draw call 或数十万三角形的回退，必须在提交说明里给出理由并复测。
- 优先手段：共享 `MAT`、`GG.geo.merge()`、`InstancedMesh`、把静态块放进 layout 让两遍合并吸收。不要新增逐帧 `new Geometry` / `new Material` / 临时向量。
- 动态分辨率在 `GG.CONFIG.quality.drs`：低于 40fps 逐级降到 0.92 / 0.84，稳定到 58fps 以上再升回。它只救轻微掉帧，不能掩盖结构性的 draw call 增长。
- 远景 LOD 只在相机到注视点 > `CONFIG.lod.nearAll`（3200 m）时启用，`capital` 走代理、`overview` 及近景全精度。
  新增建筑会自动进块；改分块参数后跑 `tools/probe.sh lod`，确认 `close` 的 `farBlocks` 必须为 0。
- LOD 隐藏建筑只能用 `visible=false`，不能用 `scene.remove`：六宫这类几何在世界坐标、Group `position` 为 0 的建筑会丢世界变换。
- v2.4 三块玩法都是 DOM / 相机逻辑，不新增场景几何或材质，**默认机位 draw call 应保持不变**。第一人称把相机放到地面，视锥与 `capital` / `overview` 完全不同，那一口径的 draw call 不能拿来和轨道机位比。
- 第一人称的准星匾额判定每 8 帧遍历一次注册表条目数组（约百级），不做逐帧 Raycaster；碰撞体在 `enter()` 时一次性烘好，主循环只做 AABB 数值比较。

## 十、验证方式

### 一键验证（发版前先跑这个）

```bash
tools/verify.sh                # 静态档：语法 / 加载顺序 / 统计 / 断言 / 文档 / vendor
tools/verify.sh --browser      # 追加运行时探针（pick / v24 / v25 / deepLink / lod）
tools/verify.sh --visual       # 再追加十机位截图 + 结构 RMSE 回归
tools/release.sh v3.0          # 验证 → 人工检查关卡 → 分发包 → 打 tag
```

`verify.sh` 把 `ROADMAP.md` 变更控制第 3 条的清单变成一条命令；静态档不需要浏览器与 GPU。
加载顺序契约在 `tools/load-order.json`，改 `index.html` 的 `<script>` 顺序或新增模块必须同步它，
否则 `check-load-order.js` 直接失败。文档数字由 `check-docs.js` 对 `stats.js --json` 校验，
不再靠手工同步。

### 先跑数据脚本

```bash
node tools/stats.js            # 词条 / 挂载 / 匾额 / 引导覆盖 / 代码行数
node tools/stats.js --json     # 机器可读（含 guided 块）
node tools/stats.js --plaques  # 列出全部显式匾额
node tools/search-check.js     # 83 条断言：搜索（含正文/模糊音/错字）/ 分类 / 年代 / 导览 / rel / 清单 / 朝代 / 引导覆盖
```

- 改 `js/data/info.js` 或 `palace.js` 的建筑挂载后，跑 `stats.js`；同步 README 状态表，不要手写数字。
- 改拼音、分类、导览站点、清单分组、`rel`、`js/search.js` 后，跑 `search-check.js`。失败会非零退出。
  搜索断言直接 require `js/search.js`，不要在测试里另写一套命中规则。
- `stats.js` 靠正则扫 `palace.js` / `city.js` / `tiantan.js` 的 `INFO.<key>`、`key: 'x'`、`mark(group, 'x')`、`marks.push(..., 'x')`。新增挂载写法后要同步脚本，否则会静默漏计。

### 运行时探针

```bash
tools/probe.sh pick     # 逐建筑投影 + 真实拾取路径，报告未命中
tools/probe.sh layers   # 实例化图层：数量、三角形、包围盒、可见性
tools/probe.sh stats    # mesh / 实例 / 三角形 / draw call / geo / tex
tools/probe.sh water    # 水面 ShaderMaterial 与 uniform 自检
tools/probe.sh city     # GG.city.stats：四合院、连排、胡同数量
tools/probe.sh fps      # 无头 rAF 帧率；虚拟时钟下不可信，只取 calls/tris
tools/probe.sh v24      # 27 项：清单 / 朝代 / 第一人称的端到端交互断言
tools/probe.sh v25      # 27 项：搜索 / 标签分组 / 深链 / 无障碍
tools/probe.sh deepLink 'q=weather%3Dsnow%26era%3Dming%26quest%3D1%26labelgroup%3D%E4%B8%9C%E8%B7%AF'
                        # 5 项：URL 状态回读
tools/probe.sh lod      # LOD：块数、各机位 farBlocks、draw call、REG 完整性
```

探针固定以 `../index.html?nofade=1&seed=1&still=1&view=capital` 载入 iframe；可用 `q=` 透传查询串，例如 `tools/probe.sh stats 'q=view%3Doverview'`。`deepLink` 的 `q=` 里 `&` 必须编码成 `%26`，否则会被外层 URL 拆开。

### 截图回归

```bash
tools/shot.sh tools/after/head
python3 -m venv /tmp/venv-pillow
/tmp/venv-pillow/bin/pip install pillow
/tmp/venv-pillow/bin/python tools/diff.py tools/baseline/v2.1 tools/after/head --map /tmp/diffmap
open /tmp/diffmap
```

- 默认十机位：`capital overview axis taihe close inner garden shenwu top corner`，自动带 `?seed=1&nofade=1`。
- 重机位 `corner` 加 `still=1` 和 `#1500`：`tools/shot.sh out "corner:view=corner&still=1#1500"`。
- 本机快速回归：`ANGLE=metal tools/shot.sh ...`。Metal 与 SwiftShader 基线不能跨后端逐像素比。
- **当前对照基准是 `tools/baseline/v3.0/`（十张，Metal + `seed=1` + `nofade=1` + `still=1` +
  `time=noon` + `BUDGET=4000`）**。v2.4 / v2.6 – v3.0 也是 Metal 十张；`v0.9` / `v1.2` / `v2.1`
  是 SwiftShader 历史基线，不要跨后端直接判“通过”。
- r187 引擎升级后仍用 v3.0 作基准：`ANGLE=metal STILL=1 BUDGET=4000 NOSANDBOX=1 WATCHDOG=120
  tools/shot.sh tools/after/r187-final`，再 `python3 tools/diff.py tools/baseline/v3.0 tools/after/r187-final`
  → 最大结构 RMSE **1.117%**（阈值 2.0%），**通过**。兼容性补丁清单见第八节。
- `diff.py` **默认有阈值**：降采样 1/8 的结构 RMSE > 2.0% 判失败并退出码 1（`--max-rmse` / `--scale` 可调），全分辨率数值仅作参考。纯重构应 ≤0.01%；预期内改动应表现为差异集中在固定区域，结论仍以差异图为准。

### 真机与控制台

```text
http://localhost:8931/?stats=1          # 看 fps / draw / tri / geo / tex / res / shdw
http://localhost:8931/?seed=1&still=1   # 固定种子 + 冻结动画，适合对照
http://localhost:8931/?nofade=1         # 隐藏加载层，截图专用
```

- `window.__dbg` 在布局完成后可用；`__dbg.stage.renderer.info` 可读 `render.calls` / `render.triangles`。
- `GG.errors` 收集脚本异常与 `unhandledrejection`；页面顶部出现红色错误浮层时先修它，不要只看加载层。
- 控制台无报错、`tools/probe.sh pick` 无未命中、`search-check.js` 全绿，是改内容后的最低门槛；
  改 v2.4 三块交互补 `tools/probe.sh v24`（27 项），改搜索 / 标注 / 深链 / 无障碍补 `tools/probe.sh v25`（27 项）与 `deepLink`（5 项），全部必须全绿。

## 十一、易踩的坑

| 坑 | 现象 / 对策 |
| --- | --- |
| 调换脚本顺序 | 白屏。后加载模块依赖前面的 `window.GG`，尤其 `MAT.water`。 |
| 截图不加 `?seed=1` | 同版本连拍 RMSE 也有 3%–4%；贴图与树木用 `Math.random()`。 |
| 截图加 `--disable-gpu` | WebGL 上下文创建失败，页面停在加载层。软渲染用 `--use-angle=swiftshader --enable-unsafe-swiftshader`。 |
| 服务器用 HTTP/1.0 | 页面卡加载层，服务端全是 200。必须 `--protocol HTTP/1.1`。 |
| 多个 Chrome 并行截图 | profile 冲突，产出约 22 KB 假图。串行跑。 |
| `corner` 截图超时 | 满屏几何，动画等不到稳定帧。加 `still=1`、`#1500`、看门狗 300 s。 |
| 调整五段布局顺序 | `?seed=1` 随机流变化，全部截图基线失效。 |
| 在 `city.js` / `tiantan.js` 用 `Math.random` | 宫城树木与散布整体漂移。用独立 LCG / 整数哈希。 |
| 注册没名字的建筑 | 幽灵条目：点得到、打开空卡。必须 `isBuilding + info.name`。 |
| 每座建筑新建材质 | draw call 与 shader 编译暴涨。走 `GG.build.MAT`。 |
| 改了屋顶参数不附截图 | `curv` / `liftRatio` / `hipTopFactor` 是长期调参结果，回归很难靠肉眼复现。 |
| 在 merge 之后加静态 Mesh | 绕过合批，draw call 直接上涨。静态内容放进 layout。 |
| 把 `?still=1` 当暂停按钮 | 它冻结相机、导览、昼夜、云、水面与天候粒子，是截图确定性工具。 |
| 手改 README 数字 | 文档已漂移；先跑 `tools/stats.js` / `tools/probe.sh` 再改。 |
| 新界面用 `opacity` / `visibility` 淡出隐藏 | 虚拟时间截图里半透明旧界面被截进画面。CSS 过渡不跟虚拟时钟走，用 `display:none` |
| 清单 / 朝代面板不隐藏侧栏 | 侧栏下半截从面板底下露出来。`body.quests-on` / `body.eras-on` 下必须整块隐藏侧栏 |
| 用射线做「抬头看匾」 | 平视时射线从台基侧面穿过去，打不到高处匾额。改前方最近建筑 + 方位角 + 仰角的几何判定 |
| 一次排多张重机位截图 | 命令被系统终止、一张都没出。拆成单张跑，降 `BUDGET`，界面自查可 `CHECK=0` |
| 让 `orbit` 与 `fps` 同时写相机 | 两者互相抢 `lookAt`，表现为视角乱跳。`orbit.enabled` 是唯一开关 |
| 在断言脚本里另写一套搜索匹配 | 规则漂移，测试全绿但界面搜不到。只用 `GG.search.match` |
| 搜索结果重排后不重建 `ui.items` | 「上一座 / 下一座」按旧顺序走。重排是搬 DOM 节点，必须同步映射 |
| 分组时只隐藏标签、不改 `tabIndex` | 屏幕阅读器与键盘仍会 Tab 到看不见的标签 |
| LOD 用 `scene.remove` 隐藏建筑 | 六宫这类几何在世界坐标、Group `position` 为 0 的建筑丢世界变换，`pick` 掉 12 条。用 `visible=false` |
| 改天候只核对材质色 | `renderer.setSun` 读 `GG.weather.tint`；该对象没导出时天空与雾完全不变（v2.6 修） |

## 十二、代码风格

- 2 空格缩进，语句结尾加分号；`const` / `let`，不用 `var`。
- 注释写“为什么”，不写“是什么”。现状注释已大量解释取舍，改动时保留有用的“为什么”。
- **删除死代码，避免冗余**：改完顺手清掉不再引用的函数、变量、CSS 与注释；不要留“以后可能用”的分支。
- 单一数据源：机位进 `CONFIG.views`，配置进 `CONFIG`（漫游参数进 `CONFIG.fps`、标注分组进 `CONFIG.label.groups`），词条进 `info.js`，路线进 `tour.js`，清单进 `quests.js`，朝代差异进 `eras.js`，搜索命中进 `search.js`，材质进 `MAT`，贴图进 `getTextures()`，已阅进度只认 `ui.visited`。不要在第二个地方复制一份。
- 新界面文案必须双语：静态节点写 `data-zh` / `data-en`（标题类再加 `data-title-zh` / `data-title-en`），JS 用 `GG.i18n.t(zh, en)`；新增控件补 `aria-label` / `aria-pressed`，并同步 `docs/accessibility.md`。
- 不引入 UI 框架、CSS 预处理器、构建链或第二份 Three.js；优先用现有 `GG.geo` / `GG.build` / `MAT` / `InstancedMesh`。
  「无构建链」指**运行时**：vendor 文件的离线重建（第二节）是唯一的例外，产物入库、使用者无需执行。
  `tools/` 下的验证、打包、发版脚本只由维护者执行，不参与运行时，也不引入项目依赖。
- 改渲染相关代码，按 [docs/dev-tooling.md](docs/dev-tooling.md) 跑截图回归；改内容数据，跑 `search-check.js` 与 `stats.js`。

## 十三、待确认

以下为仍未闭合的口径；已校准项见 README 与 docs/architecture.md。

- **帧率**：`tools/baseline/fps-v2.6.json` 仍是存档基线（`capital` 49.7 / `overview` 41.2 fps，
  1600×1000、res 1.0、`still=1`、headless ANGLE Metal、M4 / Chrome 156），v2.4 旧基线保留对照。
  引擎升级 r187 时做过 r149 / r187 同场次 A/B（42.4→44.1、35.7→36.7 fps），差在采样噪声内，
  **不覆盖存档基线**，也不作为性能结论；60fps 只是交接口径，没有达到。
  不要拿 `tools/probe.sh fps` 的 fps 数字当基线（虚拟时钟），详见 `docs/dev-tooling.md` 第九节。
- **前台窗口帧率复核（A5）仍未做**：headless 数字不等于前台读数；可见窗口在本环境会被系统回收，
  用 `WINDOWED=1 VIEWS=capital node tools/fps-bench.js` 单视图复核，见 ROADMAP A5。
- **`2830 draw call / 2.97 M 三角形`**：早期记录，来源机位已无法确认。当前 r187 headless 实测
  `capital` 1904 / 2.74 M、`overview` 3205 / 3.64 M（`renderer.info` 口径，比 r149 少约 6% 属统计口径差异）；
  以 `node tools/stats.js` / `tools/probe.sh stats` 与 README 状态表为准。
- **截图基线**：当前对照基准是 **`tools/baseline/v3.0/` 十张**（Metal + `seed=1` + `nofade=1` +
  `still=1` + `time=noon` + `BUDGET=4000`）；v2.4 / v2.6 – v3.0 各十张同为 Metal 历史对照，
  `v0.9` / `v1.2` / `v2.1` 是 SwiftShader 历史基线，`v2.2` 只有 1 张自查图、`v2.3` / `v2.5` 未归档。
  两套后端不能逐像素比。r187 升级验收产物在 `tools/after/r187-final/`（十张，对 v3.0 最大结构 RMSE
  1.117%，阈值 2.0%，通过），**不新建 r187 基线**、v3.0 继续有效。
- **版本号**：已打 `v3.0`（v2.4 – v3.0 七段内容一次发版），另叠加一次不占内容版本号的
  Three.js r149 → r187 引擎升级（见 CHANGELOG 开头条目）。`tools/vendor.json` 是引擎版本的唯一来源。
- **M7 人工动作**：A1 / A5 与 `file://` 直开按 `docs/release-checklist.md` **以人工检查处理**，
  未由自动化闭环，结果以清单记录栏为准；A2 / A3 基线已补齐。自动化部分由 `tools/verify.sh` 闭环
  （83 条纯函数 / 数据断言 + `v24` 27 项 + `v25` 27 项 + `deepLink` 5 项 + `pick` 101 条 + 十机位 RMSE）。

CHANGELOG 的历史条目仍保留当时的 1928 / 8364 / 577 与 1600+ 行，是版本记录，不是现状；引用现状以 README、`tools/probe.sh city` 与 `node tools/stats.js` 为准。
