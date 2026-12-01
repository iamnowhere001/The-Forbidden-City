# AGENTS.md

> 面向接手本项目的 AI 编码代理。先读 [README.md](./README.md)、[docs/architecture.md](docs/architecture.md)、[docs/dev-tooling.md](docs/dev-tooling.md)。
> 本文件只写「是什么、改哪里、怎么验、哪里会炸」。事实以当前工作区为准；所有计数先跑脚本，不要手抄旧文档。
> 已打的最新 tag 是 `v4.0`（2026-11-25，一次收口 v3.1 – v4.0）；工作区另有 v4.1（细节分档）、2026-11-30 工程瘦身与 2026-12-01 的 M1 / M3 / M4（并入 v4.2），均未打 tag。v4.0 发版时 A1 / A5 / `file://` 直开三项人工记录栏仍空，由维护者以 `--confirm-manual` 声明按人工检查处理（`docs/release-checklist.md` 记录栏保持空白，模拟不能代打勾）。发版流程见 `tools/release.sh`，未完成计划见 `ROADMAP.md`。

**文档分工（一份事实只写一处）**：README 是产品与操作；本文件是硬约束索引；`architecture.md` 管代码结构、渲染管线与扩展步骤；`dev-tooling.md` 管验证脚本与基线口径；`content-guide.md` 管词条与匾额规范；`CHANGELOG.md` 是历史档案；`ROADMAP.md` 只写未完成的事；`docs/review-2026-12-01.md` 是 2026-12-01 的批判性审查与 v4.2+ 迭代证据档（一次性快照，不是长期规范）；`docs/archive/audit-v3.4.md` 是 v3.4 时点的梳理快照（已归档，只作追溯依据，不是长期规范）。改文档前先确认内容该落在哪一份，不要两边都写一遍。

## 一、项目是什么

紫禁城 / 故宫 3D 交互展示。米制尺度、示意性复原，宫城、皇城、内城、外城、天坛与四合院全部在运行时用代码生成，仓库里没有外部模型或贴图素材。

| 是 | 不是 |
| --- | --- |
| 桌面 Chrome 优先的离线建筑科普展示 | 移动端产品、测绘级复原 |
| 打开 `index.html` 即运行 | 需要 `npm install` / 构建链的项目 |
| 原生 JS + 本地 Three.js r187（自打 IIFE） | TypeScript、ES Module、运行时打包器 |

当前内容量（`node tools/stats.js`，2026-12-01）：105 条词条，104 条挂载到场景实体（`御花园` 为区域词条），85 块匾额（73 显式 + 六宫 12 自动），5 条导览线 / 65 站、7 组清单 / 67 项，引导覆盖 104 / 105，18346 行 JS。工作区已完成 v3.1 + v3.2 + v3.3 + v3.4 + v3.7 + v3.8 + v3.9 + v4.0 第 1–3 期，已一次打 tag `v4.0`；此后完成 v4.1（细节分档）、2026-11-30 工程瘦身与 2026-12-01 的 M1 正确性修复 / M3 动态帧性能 / M4 内容质量（并入 v4.2），均未打 tag；v3.5 · 清账已做到 C8（剩 C9）。宫城四面墙的 `ry` 与四门坐标口径见 ROADMAP 第四节（v3.9 口径表），`defenses()` 不改用 `geo.wallLine`（会把西墙翻面）。A1 / A5 / `file://` 直开的人工记录栏仍空：v3.1 按维护者指令以**模拟**代替，结果与「非人工验收」标注见 [人工验收清单](docs/release-checklist.md)，脚本不代打勾；其余验收由 `tools/verify.sh` 闭环。见 [CHANGELOG.md](./CHANGELOG.md)。

## 二、运行与版本

```bash
open index.html                                   # 直接打开（推荐）
python3 -m http.server 8931 --protocol HTTP/1.1   # 本地静态服务器，访问 http://localhost:8931
```

- `--protocol HTTP/1.1` 不能省：Python 默认 HTTP/1.0，Chrome 复用连接时会被单方面关闭，页面卡在加载层而服务端日志全是 200。
- 直接运行不需要 Node / Python；`tools/` 下的统计、断言、截图脚本才需要 `node` 或 `python3`。
- 新模块禁用 ES Module 与 `fetch`：`file://` 下会因 CORS 失效。继续用 IIFE 挂 `window.GG`。
- 新增任何运行时依赖前先回答「断网还能不能打开」。

### vendor 里的 Three.js 怎么来的

`js/vendor/three.min.js` **不是官方 UMD**：three.js 从 r160 起不再发布 UMD / 全局单文件，只剩 ESM；`file://` 直开又不能用 `<script type="module">`。所以把官方 ESM 产物**离线**打成一份 IIFE 挂到全局 `THREE`。这是维护者离线重建、产物入库，不是运行时构建链。

```bash
tools/vendor-build.sh --check                   # 离线校验：LICENSE / REVISION / sha256 / IIFE
tools/vendor-build.sh --build                  # dry-run：重建到临时目录并比对正文，不改仓库
tools/vendor-build.sh --build 0.188.0 --apply  # 换版本：替换产物并更新 tools/vendor.json
```

三个硬约束：`--global-name=THREE` 不能改（`index.html` 同步 `<script>` 加载）、`--format=iife` 不能改成 ESM、**MIT 许可证头必须保留**（banner 全文在 `tools/three-banner.txt`，版本 / sha256 的唯一来源是 `tools/vendor.json`）。重建后跑 `tools/verify.sh --visual` 并出一张 `capital` 确认没白屏；换版本还要重测 `LEGACY_RNG_LEAD`。升级前先读官方 Migration Guide，逐项对照 [docs/dev-tooling.md](docs/dev-tooling.md) 第八节与 [CHANGELOG.md](./CHANGELOG.md) 的「引擎升级 r187」条目。

## 三、目录与模块职责

```text
index.html               页面骨架与脚本加载顺序
css/style.css            唯一样式文件（CSS 变量 + 分区注释 + 媒体查询）
js/vendor/three.min.js   Three.js r187 本地 IIFE 副本，不要手改
js/debug.js              错误浮层、URL 参数、?seed=1 固定随机数
js/config.js             GG.CONFIG：颜色、光照、雾、标签阈值、机位表、屋顶参数
js/i18n.js               中英界面文案、分类/字段翻译、localStorage 语言记忆
js/sky.js  js/water.js   天空穹顶 / 水面 ShaderMaterial 单例
js/weather.js            天候预设与雪 / 雨 / 落叶粒子
js/orbit.js              自实现轨道控制器（阻尼、触控、平移）
js/renderer.js           Stage：renderer、camera、光照、雾、环境贴图、setSun
js/cinematic.js          HDR 泛光 / 屏幕空间光束 / 景深 / 胶片调色 / 尘埃与飞鸟；首帧后懒创建
js/views.js              从 CONFIG.views 生成按钮与相机飞行
js/labels.js             标签 DOM、投影、避让、优先级；分组跳转与命中高亮
js/picking.js            Raycaster 拾取、悬停高亮、地面光圈
js/lod.js                远景体量代理：620 m 分块、远机位换墙盒 + 坡顶
js/detail-lod.js         细节分档：按三维距离收起 1000 m 外的建筑碎件（v4.1）
js/search.js             搜索命中纯函数：正文 / 模糊音 / 错字容错 / 四级 score
js/a11y.js               屏幕阅读器播报与画布文本摘要（sr-only）
js/ui.js                 侧栏索引、搜索、已阅、信息卡与互链；派发 gg:filter
js/tour.js               导览播放器（多路线、暂停、字幕）
js/textures.js           全部 Canvas 程序化贴图缓存、匾额贴图
js/geo.js                几何原语与静态合批，不碰材质
js/buildings.js          殿/门/楼/亭/廊/墙工厂与材质单例 MAT
js/tiantan.js            天坛坛域、坛墙、祈谷坛、圜丘、皇穹宇、斋宫、柏林
js/city.js               皇城/内城/外城、城门、三海、先农坛、胡同四合院
js/data/*.js             info（词条）/ tour（5 线 65 站）/ quests（7 组 67 项）/ eras（8 处差异）
js/quests.js js/eras.js  清单面板与进度判定 / 朝代 tab 与信息卡注记
js/fps.js                第一人称：WASD / 碰撞 / 抬头看匾 / 退出反算 orbit
js/plan-palaces.js      宫内各区建筑布置（v3.5 C8 从 palace.js 拆出，原 palaces() 段 324 行）
js/palace.js             总平面布置，五段编排（palaces 段已外移）；GG.layout 返回建筑索引数组
js/flora.js              园林点缀：垂柳 / 竹 / 荷叶 / 菖蒲 / 水草（v3.7），首帧后懒创建、独立 LCG、不进 REG
js/app.js                初始化编排、交互绑定、主循环，自执行
docs/ tools/             文档（分工见开头） / 统计、断言、截图、探针、验证与发版
```

`index.html` 的加载顺序是硬契约，后加载模块依赖前面挂在 `window.GG` 上的对象，调换会直接白屏；完整顺序与依赖规则由 `tools/load-order.json` + `check-load-order.js` 守护：

```text
head:  debug → config → i18n → util
body:  three.min.js → sky → water → weather → orbit → renderer → cinematic
       → views → labels → picking → lod → detail-lod → search → a11y → ui → tour → textures → geo
       → buildings → tiantan → city → data/info → data/tour
       → data/quests → data/eras → quests → eras → fps
       → plan-palaces → palace → flora → app
```

模块统一写成 `(function () { const GG = (window.GG = window.GG || {}); /* 只挂 GG */ })();`。

调试入口：`GG.CONFIG`（漫游 `CONFIG.fps`、标注分组 `CONFIG.label.groups`、LOD `CONFIG.lod`）、`GG.build.MAT`、`GG.getTextures()`、`GG.getPlaque()` / `GG.getStele()`、`GG.geo`、`GG.water`、`GG.city`、`GG.tiantan`、`GG.QUESTS`、`GG.ERAS`、`GG.Quests`、`GG.Eras`、`GG.FPS`、`GG.search`、`GG.a11y`；`app.js` 在布局完成后挂 `window.__dbg`（`stage` / `orbit` / `registry` / `picker` / `labels` / `views` / `ui` / `quests` / `eras` / `fps` / `lod` / `detailLod` / `quality` / `viewLink` / `setLabelGroup` / `updateSceneAlt` / `GG` / `THREE`）。`window.__mark` / `window.__cap` 只在 `?seed=1` 下存在，用于定位随机数消耗。

## 四、坐标与内容约定（改之前先读）

1. **坐标**：`X` 向东，`Z` 向南，`Y` 向上，单位米，中轴在 `x = 0`。北是 `-Z`。
2. **建筑进索引的三件套**：`userData.isBuilding = true` 且 `userData.info.name` 非空，再由 `palace.js` 的 `add()` 收进 `REG`；`userData.labelY` 决定标签高度，`pickRadius` 可选。缺一项，建筑只是「模型」，不是可交互对象。
3. **不要注册没有名字的亭、廊、值房**：会变成「点得到、打开是空卡」的幽灵条目，也会拖慢射线检测。
4. **拾取取最外层**：`Picker.pickAt` 从命中点向上爬到最外层 `isBuilding` 祖先。城门楼的正楼自己带 `isBuilding`，不能在第一个命中祖先停下。
5. **机位只有一份**：`GG.CONFIG.views`。按钮、键盘、`?view=` 全部从它推导，不要在 `app.js` 或 `index.html` 另写一套。
6. **平面几何三个坑**：① 护城河 `Shape` 绕 X 轴转 −90°，形状 y = 世界 −z，南北不对称时符号写反会把南河翻到北边；② 三台走 `terraceGeometry(..., { waistCut })` 后，栏杆与螭首必须用 `GG.geo.terracePath()` 的折线，矩形那套会让束腰处的望柱悬空；③ 用 `GG.geo.box(w,h,d,{z,y,rx})` 拼多个同类构件时 **忘写 x 会把它们全叠在中轴上** —— 七座金水桥第一版就是这么错成一座的。
7. **城门工厂的可选参数**（`createGateTower`）：`plinthH` 须弥座高、`doorSpec[{x,w,h}]` 实测门洞、`ramps{w,len}` 两侧马道、`rampMat` 马道材质（缺省 `M.brick` 灰砖，是刻意做法，别声称天安门传了 `rampMat`）、`parapetStone` 城台顶栏板改汉白玉。`doors: n` 是旧口径，有 `doorSpec` 时以它为准。城台顶栏板是**一圈环形**，不是实心板；**不要给它补品字垛**——故宫博物院《紫禁城的城》记城台顶「周边嵌汉白玉石栏杆」，品字垛只属于城垣顶，两者不同制是史实。宫城四门（午门、神武门、东华门、西华门）现在同源：神武门 / 东西华门走 `createGateTower`（3 券门、城台与墙同高 9.9 m），午门手写凹字城台并补内侧马道。
8. **形制分档**：和玺 `MAT.caihuaHexi` + `cfg.hexi`，旋子 `MAT.caihua`。三段墙三套参数别混：院墙 `createWall({ crenel: false })`；宫城城墙 `createWall({ rampart: true, t: 8, h: 9.9 })`（外侧堞墙品字垛口 + 内侧宇墙 + 顶面海墁）；内城 / 外城 `createWall({ crenel: true })`。v2.6 及以前把宫城城墙做成 `doubleCap` 薄红墙、声称「没有垛口」是错的，依据见故宫博物院《紫禁城的城垣》，参数与分档表见 [architecture.md](docs/architecture.md) 第五节。
9. **屋顶样式**：`hip` / `xieshan` / `gable` / `pyramid` / `lu`（盝顶，v4.0 第 3 期新增，四坡收到矩形平顶 + 围脊，无正脊）。角楼的十字歇山是两个 `roofGeometry` 正交拼合，不是 `style`；八角 / 圆攒尖走 `createPavilion` 的 `sides` 参数（`8` / `0`）与 `radialRoofGeometry`（LatheGeometry），也只有景山五亭用。多层楼阁用 `createHall` 的 `storeys`（畅音阁三层），与 `double`（重檐）互斥。词条的 `form` 要与这几种写得到一起的样式对得上。
10. **日照时间轴**：`t = 0 / 1` 深夜，`0.25` 日出，`0.5` 正午，`0.75` 日落（v2.2 之后的语义，旧基线不可直接比）。**别和朝代对比混淆**：`?era=ming|qing` 只切说明文字，不改几何、不动日照。
11. **玩法边界**：完成条件是「看到即完成」，判定统一复用 `ui.hasVisited()`，不另存进度、不引入积分 / 排行 / 连续打卡。清单第三组是「五处点景」——日晷、嘉量、铜鼎没有词条，硬做会出现点开是空卡的幽灵条目。
12. **两套相机互斥**：`FPS.enter()` 置 `orbit.enabled=false` 并取消镜头飞行，主循环只让 `fps.update(dt)` 写相机；`FPS.exit()` 从当前相机反算 `orbit.target / theta / phi / radius`。`Orbit` 的 `move` / `wheel` / `down` 都检查 `enabled`，加新输入路径时别漏。
13. **布局阶段的随机数流不能改**：`textures.js` 的 `plaqueCanvas()` 里那段 1400 次 `Math.random` 噪点循环是懒生成、在布置建筑时才跑，删掉或改次数都会让 `?seed=1` 之后的树位、散布整体漂移。新增按需生成的贴图（如 `GG.getStele()`）必须**零 `Math.random`**；`city.js` / `tiantan.js` 本来就不碰 `Math.random`（前者独立 LCG、后者整数哈希），改 `blocked()` 只会重排那一带院落。
14. **南轴（v3.0）**：外金水河 `x=±260`（全长 520 m）、穿过 `x=±196` 皇城折返墙的三孔水关（`z 862…882`）；千步廊 `createCorridor({ bays })` 每侧 110 + 34 间、柱距 3.76 m，不传 `bays` 的连房保持旧柱距；长安左右门与 T 字广场外墙用**皇城规格**（h 7.5 / t 3.2）而非院墙。改这几个数要同步 `city.js` 的 `blocked()` 与 `docs/architecture.md` 的南轴表。
15. **首次打开（v3.1）**：`CONFIG.start` 是推荐起点的唯一来源（`view` / `label` / `quest` / `tour`），`CONFIG.label.defaultGroup` 让「全部」不再是默认值；`startPath()` 是按钮与 `?start=1` 深链共用的唯一落位函数，推荐卡按钮的「开始 / 下一处 / 已走完」不另存进度，只复用 `ui.visited`。**`?labelgroup=` 空值必须继续表示「全部」**：`tools/shot.sh` 的 `QEXTRA` 与 `tools/fps-bench.js` 的 URL 都靠它保住 v3.4 十机位基线与 v2.6 帧率口径，删掉会让整批 RMSE 因标签数量变化失真。清单七组是折叠的 `<button>` 组头，新增组要跟着写 `aria-expanded` / `aria-controls`。
16. **读得下去（v3.2）**：导览字幕**只**从 `info.desc` 取，`js/data/tour.js` 的站点只写 `target` / `dwell`，不要再加自撰史料；跨区域转场参数只在 `CONFIG.tour`，弧线由 `Views.transitPose()` 统一算（飞行与 `?transit=` 截图共用同一份控制点），切线先找同名站续播、落地后才 `_schedule()`。清单组内顺序由 `app.js` 的 `spatialOrder()` 按场景坐标算，数据文件只当集合；完成提示的「接下来」仍只认 `ui.hasVisited()`。命中原因只有 `GG.search.reason(kind, field)` 一份，`search.js` 的四级 `score` / `kind` 不许改。形制示意图是 `ui.js` 的 `formDiagram()` 生成的 inline SVG，零外部素材、零 `Math.random`（布局阶段随机流铁律见第 13 条）。
17. **耐看且稳（v3.3）**：质量档有效值只有 `GG.quality.get(k)` 一个入口（`CONFIG.quality.presets`），各模块**不要在模块加载时缓存** `CONFIG.quality.drs` 之类常量——那时 `Stage` 还没检测软渲染；`?quality=high|low` 强制，`Stage.autoDetect()` 只在未指定时落档。E12 的混合 RT / quad / ShaderMaterial **懒创建**（首次进入跨档窗口才建），提前到构造期会因 `generateUUID()` 消耗 `Math.random` 挪走 `?seed=1` 树位；`?noblend=1` 只关混合，是硬切对照专用。E11 的屋顶代理每块仍是 **2 个 InstancedMesh**（第二组实例画重檐副檐，单檐用零尺寸退化实例，且退化实例必须落在**主檐中心**而不是地面，否则包围球变大、阴影视锥多一次 draw call），瓦色走 `instanceColor`，参数只在 `CONFIG.lod.tiers`。**E13 的 `CONFIG.city.merlonBasePitch` 必须锁在 15**：`G.box()` 每建一个 `BufferGeometry` 消耗一次 `Math.random`，垛口数量变化会把宫城树位整体挪走（实测 garden 结构 RMSE 0.461% → 5.051%）；加密靠 `buildings.js` 的 `doubleInPlace()` 在**同一个 geometry 内**复制第二排垛，等效垛距 7.5 m 而对象数逐位不变。

## 五、扩展要点（完整步骤见 architecture.md 第六节）

- `GG.layout` 内部五段函数按 `frontCourt() → palaces() → defenses() → environs() → scatterLayer()` 顺序调用，**顺序不可调整**，否则 `?seed=1` 随机流变化、全部截图基线失效。新建筑放进对应分段，不要在 `return REG` 前临时追加。v3.4 例外只限**纯装饰、不进 REG** 的陈设（宫灯、园苑盆花 / 奇石 / 铺装）：这些放在 `scatterLayer()` 之后的 layout 尾部，用固定坐标 + `InstancedMesh`、零 `Math.random`，前序树位随机流逐位不变。
- **电影画境资源必须在 `first-frame-done` 后创建**：`app.js` 先跑首帧、写随机流检查点，再调 `GG.Cinematic.ready()`。RT / quad / ShaderMaterial / 尘埃几何都会消耗 `Math.random`，提前到布局或首帧前会让 `rng-check.js` 的末位漂移。画境粒子用私有 LCG；`?still=1` 与低配默认关闭，以保住截图口径与软渲染性能。
- 宫城建筑走 `HALL()`（内部辅助）→ `GG.build.createHall()` → `add()`；完整配置示例见 [architecture.md](docs/architecture.md)「加一座殿」。自定义 Group 没有导出的注册函数，要么在 `palace.js` 内调 `add(scene, g, cfg)`，要么按三件套手工设置 `userData` 再 `REG.push(g)` + `scene.add(g)`。
- 城门 / 坛庙 / 三海走 `GG.city.build(scene, mark)`，天坛在 `tiantan.js` 内 `marks.push(...)` 后统一 flush；四合院、连排、街巷是实例化体块，不进索引。城内树位写进 `GG.city.treeSpots`，由 `scatterLayer()` 统一并入 `InstancedMesh`。
- `GG.geo.xform(geo, opts)` 是几何变换的统一入口（内部 `clone()` 再烘矩阵）。不要对共享几何直接 `scale` / `applyMatrix4`，会改到所有引用者。
- 合批两遍：`optimizeStatics(scene)`（Group 内按材质 × 投影 × 受影合并）→ `mergeWorldStatics(scene)`（非建筑的世界静态块跨组合并）→ `bakeDawnEnvs()`。`mergeGroup` 只合直属子 Mesh、不递归；`InstancedMesh` / `ShaderMaterial` / `userData.noMerge` 不参与。新增静态内容必须在 layout 内创建，merge 之后再加会绕过合批、直接抬高 draw call。
- 贴图单例 `GG.getTextures()`、匾额 `GG.getPlaque(text)`；大盒子 / 墙面用 `GG.geo.fitUV()`，多实例共享贴图把平铺密度写进几何 UV。不要加纵向渐变贴图（沿坡面会重复成条带），瓦面质感优先 bumpMap + 顶点色 AO。
- 材质单例在 `js/buildings.js` 的 `buildMaterials()`，暴露为 `GG.build.MAT`；颜色、曝光、光照、雾、标签阈值、机位、屋顶参数都进 `GG.CONFIG`。屋顶 `curv 1.55` / `liftRatio 0.042` / `hipTopFactor 0.76` 是长期调参结果，改任一项必须附前后截图。

## 六、r187 兼容补丁（删之前先读）

当前是 Three.js **r187**，以下代码都是为了「引擎换新、画面不变」，删任一项都要准备重拍十机位基线：

| 位置 | 补丁 | 抵消的变化 |
| --- | --- | --- |
| `renderer.js` 顶部 | `ColorManagement.enabled` / `outputColorSpace` / `LIGHT_SCALE = Math.PI` / `restoreLegacyBumpScale()` | 色彩管理、legacy 光照的 π 缩放、r158 的 `bumpScale` 语义（关掉屋面多成片竖条纹） |
| `textures.js` | `t.colorSpace = SRGBColorSpace` | 漏改整座宫城发白发灰 |
| `debug.js` | `LEGACY_RNG_LEAD = 128` | r187 的 `generateUUID()` 比 r149 少消耗 128 次 `Math.random`，不补回树位与散布整体漂移 |
| `water.js` | `rawColor()` | `water.js` 排在 `renderer.js` 之前，自定义 shader 直接写 `gl_FragColor`，颜色管理默认开启会压暗水面；天空的 Color 创建在之后，不要一起改 |
| `renderer.js` | `normalizeEnvIntensity()` 逐材质显式挂 `envMap` | r163 起 `scene.environment` 只读全局 `environmentIntensity`；删掉任一半画面会整体发蓝（结构 RMSE 0.7% → 3.4%） |

升级验收与三条「保留 r149 语义」补丁的移除条件、逐机位 RMSE 见 [docs/dev-tooling.md](docs/dev-tooling.md) 第八节。

## 七、性能预算

目标 M4 真机 60fps；**A5 前台窗口复核仍未做，不能宣称达标**。headless 工程读数见 `tools/baseline/fps-v4.1.json`：`capital` 60.1 / `overview` 60.1 fps、draw call `capital` 884 / `overview` 1386（1600×1000、res 1.0、ANGLE Metal）；存档基线 `tools/baseline/fps-v2.6.json` 为 49.7 / 41.2 fps。用 `node tools/fps-bench.js` 复测，别用 `tools/probe.sh fps`（虚拟时钟）。建新基线用 `OUT=tools/baseline/fps-vX.json`，不要覆盖旧文件。完整口径见 [dev-tooling.md](docs/dev-tooling.md) 第七节。

- 同机位、同窗口前后对照，出现数百 draw call 或数十万三角形回退，必须在提交说明里给出理由并复测。
- 优先手段：共享 `MAT`、`GG.geo.merge()`、`InstancedMesh`、把静态块放进 layout 让两遍合并吸收。不要新增逐帧 `new Geometry` / `new Material` / 临时向量。
- 动态分辨率在 `GG.CONFIG.quality.drs`（低于 40fps 降到 0.92 / 0.84，稳定 58fps 以上升回），只救轻微掉帧。
- 远景 LOD 只在相机到注视点 > `CONFIG.lod.nearAll`（3200 m）时启用；改分块参数后跑 `tools/probe.sh lod`，确认 `close` 的 `farBlocks` 为 0。隐藏建筑只能用 `visible=false`，`scene.remove` 会让世界坐标几何丢变换。
- `?seed=1` 的随机流、`?still=1` 的冻结语义都是回归工具，不是运行时开关。

## 八、验证方式

```bash
tools/verify.sh                # 静态档：语法 / 加载顺序 / 统计 / 断言 / 文档数字 / vendor
tools/verify.sh --browser      # 追加运行时探针（pick / v24 / v25 / entry / cards / tour / deepLink / lod / detail / env / quality×2 / cinema / cinemaFallback / file-check / rng-check）
tools/verify.sh --visual       # 再追加十机位 RMSE、E12 定点序列（混合 + 硬切）、E14 低配十机位白屏检查
                               # （pillow 可用 DIFF_PY= 指向临时 venv；共出 30 张图）
tools/release.sh <tag>         # 验证 → 人工检查关卡 → 分发包 → 本地 annotated tag
```

`verify.sh` 把 [ROADMAP.md](./ROADMAP.md) 变更控制章节的发版清单变成一条命令；静态档不需要浏览器与 GPU。加载顺序契约在 `tools/load-order.json`，改 `<script>` 顺序或新增模块必须同步它；文档数字由 `check-docs.js` 对 `stats.js --json` 校验。

数据断言：`node tools/stats.js`（`--json` / `--plaques`）与 `node tools/search-check.js`（120 条）。改词条 / 挂载后跑前者并同步 README 状态表；改拼音、分类、导览站点、清单分组、`rel`、`js/search.js` 后跑后者。搜索断言直接 require `js/search.js`，**不要在测试里另写一套命中规则**；v3.2 起 `field` / `reason` 也在这里断言。`stats.js` 靠正则扫挂载写法，新增写法要同步脚本，否则静默漏计。

运行时探针：`tools/probe.sh pick | layers | stats | water | city | fps | v24 | v25 | entry | cards | tour | deepLink <q> | lod | detail | env | quality | cinema | cinemaFallback`，另有 `node tools/file-check.js` 做 `file://` 直开模拟（**不是真人双击**）；逐项用途与 `q=` 的编码要求见 [dev-tooling.md](docs/dev-tooling.md) 第六节。`entry` 断言真实默认状态（前朝分组 / 中轴机位 / 折叠组头），`v25` 开头显式 `setLabelGroup('')` 回到「全部」以沿用 v2.5 口径，两者不要合并；`cards` 抽查 6 类信息卡并断言全部挂载实体的词条完整性，`tour` 逐站走完六宫线 / 京师线并核对转场弧线，`env` 检查跨档权重连续性与正午不混合，`quality` 按档位分支检查高 / 低配有效值（低配传 `q=quality=low%26weather=snow`），`detail` 检查细节分档的收起量与近景保留，`cinemaFallback` 模拟浮点 RT 不可用、断言画境静默回退。转场出图用 `?transit=<路线>:<站号>:<进度>`（`tools/shot.sh "name:transit=outer:3:0.5"`），与 `start` / `tour` 互斥。整批追加参数用 `EXTRA_Q=`（低配十机位 / `noblend=1` 硬切对照），不要改默认十机位规格。截图回归：`tools/shot.sh <目录>` + `python3 tools/diff.py tools/baseline/v4.2 <目录>`，当前对照基准是 `tools/baseline/v4.2/`（Metal + `seed=1` + `still=1` + `time=noon`），结构 RMSE 阈值 2.0%；两套渲染后端不能跨后端逐像素比。`tools/visual-check.py` 的 `blend` / `white` 两个子命令分别量化 E12 阶跃与 E14 白屏，由 `verify.sh --visual` 调用。

最低门槛：控制台无报错、`probe.sh pick` 无未命中、`search-check.js` 全绿；改 v2.4 三块交互补 `v24`，改搜索 / 标注 / 深链 / 无障碍补 `v25` 与 `deepLink`，改默认状态 / 主路径 / 清单折叠补 `entry`，改信息卡 / 示意图 / 互链补 `cards`，改导览字幕 / 转场 / 续播补 `tour`，改 `file://` 可运行性补 `file-check.js`，改 LOD / 代理 / 城市肌理补 `lod` + 十机位 RMSE，改细节分档 / 远景碎件补 `detail` + 十机位 RMSE，改环境贴图 / 昼夜档位补 `env` + 定点序列，改质量档 / 阴影 / DRS 补 `quality` + 低配十机位；改画境 / 后期 / 积雪着色补 `cinema` 与动态画面人工复核。单个探针看门狗默认 150 s（`PROBE_WATCHDOG=` 可覆盖）。`GG.errors` 收集脚本异常，页面顶部出现红色错误浮层时先修它。**任何改了布局期对象创建数量的提交，都必须用 `?seed=1` 的十机位 RMSE 反查树位是否漂移**（见第 13 / 17 条）。

## 九、易踩的坑

| 坑 | 现象 / 对策 |
| --- | --- |
| 调换脚本顺序 | 白屏。后加载模块依赖前面的 `window.GG`，尤其 `MAT.water`。 |
| 截图不加 `?seed=1` | 同版本连拍 RMSE 也有 3%–4%；贴图与树木用 `Math.random()`。 |
| 截图加 `--disable-gpu` | WebGL 上下文创建失败，页面停在加载层。软渲染用 `--use-angle=swiftshader --enable-unsafe-swiftshader`。 |
| 服务器用 HTTP/1.0 | 页面卡加载层，服务端全是 200。必须 `--protocol HTTP/1.1`。 |
| 多个 Chrome 并行 / 一次排多张重机位 | profile 冲突产出约 22 KB 假图；命令被系统终止。串行跑、拆成单张、降 `BUDGET`。 |
| `corner` 截图超时 | 满屏几何等不到稳定帧。加 `still=1`、`#1500`、看门狗 300 s。 |
| 调整五段布局顺序 / 在 `city.js`、`tiantan.js` 用 `Math.random` | `?seed=1` 随机流变化，宫城树木与散布整体漂移。 |
| 注册没名字的建筑 | 幽灵条目：点得到、打开空卡。必须 `isBuilding + info.name`。 |
| 每座建筑新建材质 / merge 之后加静态 Mesh | draw call 与 shader 编译暴涨；绕过合批。走 `GG.build.MAT`，静态内容放进 layout。 |
| 改屋顶参数不附截图 | `curv` / `liftRatio` / `hipTopFactor` 长期调参，回归很难靠肉眼复现。 |
| 把 `?still=1` 当暂停按钮 | 它冻结相机、导览、昼夜、云、水面与天候粒子，是截图确定性工具。 |
| 手改 README 数字 | 文档漂移；先跑 `tools/stats.js` / `tools/probe.sh`。 |
| 新界面用 `opacity` / `visibility` 淡出隐藏 | 虚拟时间截图里半透明旧界面被截进画面；CSS 过渡不跟虚拟时钟走，用 `display:none`。 |
| 清单 / 朝代面板不隐藏侧栏 | 侧栏下半截从面板底下露出来。`body.quests-on` / `body.eras-on` 下必须整块隐藏。 |
| 用射线做「抬头看匾」 | 平视时射线从台基侧面穿过去；改前方最近建筑 + 方位角 + 仰角的几何判定。 |
| 让 `orbit` 与 `fps` 同时写相机 | 互相抢 `lookAt`，视角乱跳。`orbit.enabled` 是唯一开关。 |
| 在断言脚本里另写一套搜索匹配 / 重排后不重建 `ui.items` | 规则漂移、测试全绿但界面搜不到；「上一座 / 下一座」按旧顺序走。 |
| 分组时只隐藏标签、不改 `tabIndex` | 屏幕阅读器与键盘仍会 Tab 到看不见的标签。 |
| LOD 用 `scene.remove` 隐藏建筑 | 世界坐标几何丢变换，`pick` 掉 12 条。用 `visible=false`。 |
| 改天候只核对材质色 | `renderer.setSun` 读 `GG.weather.tint`；该对象没导出时天空与雾完全不变。 |
| 截图 / 帧率 URL 漏掉 `labelgroup=` 空值 | v3.1 起默认只显示「前朝」标注，标签密度和当前 v4.2 基线不同，十机位 RMSE 会整批失真；空值显式回到「全部」。 |
| 往 `data/tour.js` 站点里加 `zh` / `en` 字幕 | 字幕又变成第二套史料，`search-check.js` 的「站点不另写自撰字幕」直接失败；v3.2 起字幕一律取 `info.desc` | 要补内容改词条正文，不要改路线数据 |
| `Views` 的贝塞尔把终点传成 `null` | `Cannot read properties of null (reading 'x')`，`tour` 探针整段 ERROR | 二次分支签名 `(p0, mid, p1, null, u)`、三次 `(p0, c1, c2, p1, u)`；`bezier()` 靠第 4 参是否为 `null` 分支，二次的终点在第 3 参 |
| 直接改垛口 `pitch` / 任何布局期几何对象数量 | `G.box()` 每次 `generateUUID()` 消耗 `Math.random`，宫城树位整体漂移，`garden` 结构 RMSE 0.461% → 5.051% | 用 `doubleInPlace()` 在同一 geometry 内复制，`CONFIG.city.merlonBasePitch` 锁 15；改完必跑十机位 RMSE |
| 质量档直接读 `CONFIG.quality.*`，或在模块加载时把 `drs` 缓存成常量 | 低配预设漏项（软渲染检测发生在 `Stage` 构造里，晚于多数模块加载） | 一律 `GG.quality.get(k)` 动态取 |
| E12 的 RT / quad / ShaderMaterial 提前到 `Stage` 构造期创建 | three 对象构造消耗 `Math.random`，挪走 `?seed=1` 随机流 | 懒创建：首次进入跨档混合窗口才建；正午默认路径完全不建 |

## 十、代码风格

- 2 空格缩进，语句结尾加分号；`const` / `let`，不用 `var`。
- 注释写「为什么」，不写「是什么」。现状注释已大量解释取舍，改动时保留有用的「为什么」。
- **删除死代码，避免冗余**：改完顺手清掉不再引用的函数、变量、CSS 与注释，不留「以后可能用」的分支。
- 单一数据源：机位 / 配置进 `CONFIG`，词条进 `info.js`，路线进 `tour.js`，清单进 `quests.js`，朝代差异进 `eras.js`，搜索命中进 `search.js`，材质进 `MAT`，贴图进 `getTextures()`，已阅进度只认 `ui.visited`。不要在第二个地方复制一份。
- 新界面文案必须双语：静态节点写 `data-zh` / `data-en`（标题类再加 `data-title-zh` / `data-title-en`），JS 用 `GG.i18n.t(zh, en)`；新增控件补 `aria-label` / `aria-pressed`，并同步 `docs/accessibility.md`。
- 不引入 UI 框架、CSS 预处理器、构建链或第二份 Three.js；优先用现有 `GG.geo` / `GG.build` / `MAT` / `InstancedMesh`。「无构建链」指**运行时**：vendor 离线重建是唯一例外，`tools/` 只由维护者执行。
- 改渲染相关代码按 [dev-tooling.md](docs/dev-tooling.md) 跑截图回归；改内容数据跑 `search-check.js` 与 `stats.js`。

## 十一、未闭合口径

以下仍需人工或复核，已校准项见 README 与 [architecture.md](docs/architecture.md)。

- **帧率**：`fps-v2.6.json` 是存档基线；r187 升级时做过 r149 / r187 同场次 A/B（42.4→44.1、35.7→36.7 fps），差在采样噪声内，**不覆盖基线、不作为性能结论**。60fps 只是交接口径；v4.1 headless 读数与 A5 口径见第七节。早期 `2830 draw call / 2.97 M 三角形` 来源机位已无法确认，以 `stats.js` / `probe.sh stats` 与 README 状态表为准。
- **A5 前台窗口帧率复核未做**：headless 数字不等于前台读数；用 `WINDOWED=1 VIEWS=capital node tools/fps-bench.js` 单视图复核。v3.1 只补了 headless 模拟（Metal 43.5 / 37.3 fps，与 r187 同场次 A/B 44.1 / 36.7 在 ±5% 内，draw call 零回退；SwiftShader 0.6 fps），**不覆盖 v2.6 存档基线、也不算前台读数**，见 [release-checklist.md](docs/release-checklist.md)。
- **截图基线**：当前基准 **`tools/baseline/v4.2/` 十张（Metal）**；基线目录名按 v4.0 三期阶段命名，与工作区版本 v4.2 不是同一套编号。v4.2 因第 3 期形制补全（钦安殿重檐盝顶、万春 / 千秋上圆下方、畅音阁三层、符望阁重檐、景山五亭三形制三瓦色）重拍，2026-12-01 又因 M3 动态帧优化（阴影锚点量化、中距细节档、LOD 三维距离）重拍（对上一版最大结构 RMSE 1.048%）；v4.1 因外西路 / 宁寿宫后区方位归位与景山五亭回山脊重拍；v4.0 因城门灰瓦 / 单门洞、中和殿三间、寿皇殿庑殿、寿安宫单檐、太和殿外檐匾额与文渊阁黑瓦重拍；v3.9 因午门 / 神武门对准墙线、四墙堞墙翻面重拍；v3.8 因 v3.7 树形 / 水面 / 桥券改动与导航按钮布局变化重拍；v3.4 改了城门形制（`doors` / `plinthH` / `ramps` / 东西华门换工厂）。工作区与索引只保留 v4.2；其余历史基线已移出，需要时按 tag 检出（见 dev-tooling 第四节），`v0.9` / `v1.2` / `v2.1` 是 SwiftShader 历史基线。r187 升级过程图未入库，需要复查时按 dev-tooling 第八节命令重出（当时对 v3.0 最大结构 RMSE 1.117%）。**跨 v4.0 的回归一律对新基线比，不要再拿 v3.9 / v3.0 / v3.4 / v3.8 的数字当阈值结论**。
- **版本号**：最新 tag 是 `v4.0`；工作区 v4.2（v4.1 细节分档 + 2026-12-01 的 M1 / M3 / M4 + 2026-11-30 工程瘦身）未打 tag。r149 → r187 引擎升级不占内容版本号；`tools/vendor.json` 是引擎版本唯一来源。
- **人工验收**：A1 / A5 / `file://` 直开按 [release-checklist.md](docs/release-checklist.md) 以人工检查处理，结果以记录栏为准，自动化部分由 `verify.sh` 闭环。v3.1 按维护者指令用 `entry` 探针 / `fps-bench.js` 模拟档 / `file-check.js` 做了**模拟**，三张人工记录栏仍为空白；模拟不能代为打勾。v4.0 发版时维护者以 `--confirm-manual` 显式声明三项按人工检查处理，`tools/release.sh` 已打本地 tag `v4.0` 并生成 `dist/forbidden-city-v4.0.zip`；**记录栏仍是空的，不得据此宣称 P0 全绿**。
- **v3.3 帧率口径**：`fps-v3.3.json` 的 `capital` 60.1 fps 触发「疑似 headless rAF 空转」告警，不作帧率基线；硬指标只看 draw call / 三角形。SwiftShader 自动低配档仍 0.6 fps（`still=1` 冻结 DRS，测不到动态降倍率收益），**低配档让极端软渲染走完导览的目标未达成**，见 [release-checklist.md](docs/release-checklist.md)。

CHANGELOG 历史条目里保留着当时的旧计数，是版本记录、不是现状；引用现状一律以 `node tools/stats.js`、`tools/probe.sh city` 与 README 为准。
