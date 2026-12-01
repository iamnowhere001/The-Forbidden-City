# 架构与扩展

> 适用版本：v4.1（引擎 Three.js r187）。描述「代码怎么组织、改哪里、怎么加东西」，不重复产品说明。
> **分工**：硬约束速查见 [AGENTS.md](../AGENTS.md)，验证脚本见 [dev-tooling.md](dev-tooling.md)，词条规范见 [content-guide.md](content-guide.md)。数字口径见 `node tools/stats.js`，本文不手写计数。

---

## 一、技术选型

| 层面 | 选型 | 说明 |
| --- | --- | --- |
| 渲染引擎 | Three.js r187（本地 IIFE 副本，约 734 KB） | 官方 ESM 离线打包成 IIFE，保留 `file://` 直开；重建见 `AGENTS.md` 第二节 |
| 语言 | 原生 JavaScript（ES2017+），IIFE + `window.GG` | 无 TypeScript、无打包器 |
| 着色器 | GLSL ES（天空 / 云 / 水面） | `js/sky.js`、`js/water.js` |
| 贴图 | Canvas 2D → `THREE.CanvasTexture` | 全部运行时生成 |
| 样式 | 原生 CSS（自定义属性 + 媒体查询） | 无预处理器、无 UI 框架 |
| 构建 | 无（运行时） | 没有 `package.json` / `npm install`；仅 vendor 由维护者离线重建后入库 |

**为什么不加构建链**：项目价值在于「打开即看」。引入打包器会同时抬高部署、调试与二次修改成本，而当前规模用 IIFE 分层仍然可控；v2.0 加了中英双语与导览后重评过一次，结论不变。新增任何运行时依赖都要先回答「断网还能不能开」。

## 二、脚本加载顺序

完整顺序与依赖规则由 `tools/load-order.json` + `check-load-order.js` 守护，正文见 [AGENTS.md](../AGENTS.md) 第三节。要点只有一个：**后面的模块依赖前面挂在 `window.GG` 上的对象，调换会白屏**（典型：`buildings.js` 的 `MAT.water` 取自 `water.js`）。调换顺序或新增模块不同步契约，`verify.sh` 会直接失败。

---

## 三、模块职责与对外暴露

| 文件 | 职责 | 对外暴露 |
| --- | --- | --- |
| `debug.js` | 错误浮层、URL 参数解析、`?seed=1` 固定随机数 | `GG.query`、`GG.debug` |
| `config.js` | 颜色、曝光、光照、标签阈值、机位表、首次打开起点（`CONFIG.start` / `label.defaultGroup`）、LOD 与城市肌理参数、**分档质量预设**（`CONFIG.quality.presets`）的唯一来源 | `GG.CONFIG`；`GG.quality.get(k)` 是质量档有效值的唯一入口 |
| `i18n.js` | 中英界面文案、分类与字段名翻译 | `GG.i18n`（`t` / `toggle` / `applyStatic`） |
| `sky.js` | 单 pass 天空材质与穹顶 | `GG.createSky(C, sunDir)` |
| `water.js` | 水面单例材质：波纹、菲涅耳、日光高光、雾、雨滴涟漪 | `GG.water`（`create` / `sync` / `tick` / `setRain`） |
| `weather.js` | 天候预设：材质色调、雾与云参数、双层粒子 | `GG.weather`（`apply` / `tick` / `tint` / `presets` / `name`） |
| `orbit.js` | 球坐标轨道控制、阻尼、触控、平移 | `GG.Orbit`、`syncFromCamera()` |
| `renderer.js` | 渲染器、相机、环境贴图、光照、雾、`setSun(t)`；六档 PMREM 的跨档 RT 混合与软渲染档位决策 | `GG.Stage`（`envState()` / `setSun` / `bakeDawnEnvs`） |
| `cinematic.js` | 电影画境：HDR 泛光、屏幕空间光束、景深、镜头幽灵、暖冷调色、胶片颗粒、尘埃与飞鸟；首帧后懒创建，低配 / `still` / 减少动效默认关闭 | `GG.Cinematic`（`init` / `ready` / `set` / `toggle` / `tick` / `resize` / `render`） |
| `views.js` | 从 `CONFIG.views` 生成按钮，管理飞行与落位；跨区域抬升转场（三次贝塞尔）与 `?transit=` 截图共用弧线 | `GG.Views`（`set` / `applyInstant` / `flyTo` / `moveTo` / `transitPose`） |
| `labels.js` | 标签 DOM、投影、避让、优先级；分组跳转与命中高亮 | `GG.Labels`（`build` / `update` / `invalidate` / `setGroup` / `setMatches`） |
| `picking.js` | Raycaster 拾取、悬停高亮、地面光圈 | `GG.Picker`（`pickAt` / `setHover`） |
| `lod.js` | 远景体量代理：按 620 m 网格分块，远机位换「墙盒 + 坡顶」；屋顶第二组实例画重檐副檐，`instanceColor` 逐建筑分黄 / 灰 / 蓝瓦，仍是每块 2 个 mesh | `GG.LOD`（`update` / `stats` / `_classify`） |
| `detail-lod.js` | 细节分档（v4.1）：按建筑到相机的三维距离收起屋顶下的栏杆 / 斗拱 / 脊兽 / 匾额（顶点 < 100 第一档），保留屋顶与墙身；地面 / 城墙 / 树木不受影响 | `GG.DetailLod`（`update` / `state` / `restore`） |
| `search.js` | 搜索命中纯函数：标题 / 正文 / 模糊音 / 错字容错，四级 score；`field` 与 `reason()` 解释「为什么命中」 | `GG.search`（`norm` / `near` / `fuzzyIncludes` / `match` / `reason`） |
| `a11y.js` | 屏幕阅读器播报与画布文本摘要，只碰两块 sr-only DOM | `GG.a11y`（`announce` / `sceneAlt`） |
| `ui.js` | 侧栏索引（搜索 / 分类 / 年代 / 已阅）、信息卡结构化（字段分组 + 程序化形制示意 SVG + 语义互链）、命中原因标签 | `GG.UI`（`build` / `show` / `hide` / `refresh` / `markVisited` / `hasVisited` / `applyFilter` / `semanticRel`） |
| `tour.js` | 导览播放器：多路线切换（同名站续播）、换站、暂停、字幕只取 `info.desc`、跨区域转场落地后计时、`?transit=` 预览 | `GG.Tour`（`start` / `setRoute` / `next` / `prev` / `stop` / `previewTransit` / `onTransitDone`） |
| `textures.js` | 生成并缓存全部贴图 | `GG.getTextures()`、`GG.getPlaque(text)`、`GG.getStele()` |
| `geo.js` | 几何生成原语，不碰材质 | `GG.geo.{ roofGeometry, gableGeometry, ridgeGeometry, terraceGeometry, terracePath, railingGeometry, stairsGeometry, columnRing, columnBases, dougongRing, dougongRingDetailed, eaveEdgeGeometry, fitUV, uvScale, merge, box, xform, wallSeg, wallLine, optimizeStatics, mergeWorldStatics }` |
| `buildings.js` | 几何 + 材质组装成建筑组 | `GG.build.{ createHall, createGateTower, createPavilion, createCorridor, createWall, createBronzeSet, treeGeometries, buildMaterials, groundMaterial, MAT }` |
| `tiantan.js` | 天坛（乾隆十九年格局）：坛墙、祈谷坛、圜丘、皇穹宇、斋宫、神乐署、柏林 | `GG.tiantan.{ build, footprintPath, stats }` |
| `city.js` | 宫城之外的京师：三层城墙与城门、先农坛、三海、胡同院落与夜灯；内 / 外城垛距与远景连排屋脊档位由 `CONFIG.city` 给 | `GG.city`（`build(scene, reg)` / `treeSpots` / `stats`） |
| `data/info.js`、`data/tour.js`、`data/quests.js`、`data/eras.js` | 词条 / 导览路线（只写站点与停留，字幕取词条正文）/ 探索清单 / 明清差异，均为纯数据 | `GG.INFO`、`GG.TOUR`、`GG.QUESTS`、`GG.ERAS` |
| `quests.js` | 清单面板：七组折叠、组内空间顺序、推荐卡主路径、进度计算、就地刷新勾选、完成提示的「接下来」（进度只复用 `ui.visited`） | `GG.Quests`（`open` / `close` / `toggle` / `build` / `ordered` / `expandGroup` / `activateStart` / `nextInStart` / `syncStartButton` / `refresh` / `progress`） |
| `eras.js` | 朝代面板：tab 切换、差异清单、信息卡注记供稿 | `GG.Eras`（`set` / `open` / `close` / `noteFor`） |
| `fps.js` | 第一人称：WASD、Pointer Lock / 拖拽转头、包围盒碰撞、抬头看匾 | `GG.FPS`（`enter` / `exit` / `update` / `anchor` / `blocked`） |
| `plan-palaces.js` | 宫内各区建筑布置：六宫、外东西路、宁寿宫、乾隆花园、御花园。v3.5 C8 从 `palace.js` 的 `palaces()` 整段搬出，纯代码位移；段内几何创建顺序即 `?seed=1` 的随机流顺序，改它必须跑 `tools/rng-check.js` | `GG.planPalaces(ctx)`（ctx 由 `palace.js` 组装，见文件头） |
| `palace.js` | 总平面布置，五段编排（`palaces` 段已外移到 `plan-palaces.js`），段间让出主线程 | `GG.layout(scene)`（返回建筑索引数组） |
| `flora.js` | 园林点缀：垂柳 / 竹 / 荷叶 / 菖蒲 / 水草，外加金水桥近景细节。首帧后由 `decorate()` 懒创建，走独立 LCG、零 `Math.random`，只 `add` 到 scene，不进 `REG`、不挂 `isBuilding`，因此拾取 / 标签 / 清单都看不见；远景 LOD 接管时由 `syncLOD()` 整组隐藏 | `GG.flora`（`decorate(scene)` / `syncLOD(dist)` / `applied` / `hidden`） |
| `app.js` | 编排初始化与主循环，自执行；推荐起点 `startPath()` / 分组键位 / 分享深链 / 画布摘要（朝向 + 距离带 + 画面方位）/ `window.__dbg` | 无导出 |

### 两套相机状态

第一人称与轨道控制器**互斥**：`FPS.enter()` 置 `orbit.enabled=false`、取消镜头飞行，主循环只让 `fps.update(dt)` 写相机；`Orbit` 的 `move` / `wheel` / `down` 都检查 `enabled`。退出时 `FPS.exit()` 把注视点放到当前相机正前方地面，再 `orbit.syncFromCamera()` 反算 `theta / phi / radius`，把 `phi` 夹进合法区间后立刻 `update(0)`，避免第一帧从旧球坐标插值回来。

清单与朝代面板共用左侧栏位置，`body.quests-on` / `body.eras-on` 下侧栏 `display:none`；`body.fps-on` 下所有轨道 UI 同样隐藏。用 `display:none` 而非 CSS 淡出——虚拟时间截图下过渡不会走完。

### 京师范围（`city.js`）

| 层 | 范围（x / z，米） | 内容 |
| --- | --- | --- |
| 宫城 | ±376 / ±480 | 午门—神武门、东西华门 |
| 皇城 | ±1120 / +800 … -1700 | 大清门、天安门、地安门、东安门、西安门；景山、三海 |
| 内城 | ±3300 / +1650 … -2400 | 九门；正阳门带箭楼与瓮城 |
| 外城 | ±3900 / +1650 … +4400 | 永定门、左安门、右安门、广渠门、广安门；天坛、先农坛 |

- **地标进城靠 `register` 回调**：`GG.city.build(scene, reg)` 的第二个参数由 `palace.js` 注入，城门（`key: 'zhengyangmen'`）与坛庙 / 三海（`mark(group, 'tiantan')`）经它挂进 `REG`，才可点击、有标签、能打开信息卡。四合院是实例化体块，不进索引。
- **四合院分两层**：近景（宫城周边 1150 m 与前门大街两侧）是完整院落，含院墙压顶、门楼、影壁、厢房、倒座；远景是 78 m 的「连排」（三间共墙、屋脊参差），各由两个 `InstancedMesh` 承载。26 m 与 78 m 的排布尺度不能混进一个循环，否则边界会出现「半间房」缺口。胡同地面按未遮挡的连续区间铺成条带，合并成一个 mesh。
- 城外地坪是一张带两个孔的大平面（宫城方孔、天坛外坛轮廓孔），孔里分别铺宫城与天坛地坪，三张平面互不重叠；天坛外坛 1703 × 1657 米，只差 17 cm 就会被城市地坪在 3 km 外抢掉，详见 [tiantan.md](tiantan.md)。
- `city.js` 与 `tiantan.js` **不消耗 `Math.random`**：胡同用独立 LCG、柏林用整数哈希，树位写进 `GG.city.treeSpots` 由 `scatterLayer` 并入。否则 `?seed=1` 下宫城内的树会整体漂移。天坛已拆到 `tiantan.js`，`city.js` 只在 `build` 里调一次并挖孔。
- **E13 的垛口数量是随机流的一部分**：`G.box()` 每建一个 `BufferGeometry` 就消耗一次 `Math.random`。把内 / 外城垛距从 15 m 直接收到 9 m 会多出上千个 geometry，把宫城 `scatterLayer` 的树位整体挪走（实测 garden 结构 RMSE 从 0.461% 涨到 5.051%）。v3.3 在 `buildings.js` 用 `doubleInPlace()` **于同一个 geometry 内**复制出第二排垛：视觉垛距 15 → 7.5 m、垛宽 5.5 → 3.3 m，而 `G.box()` 调用次数与 v3.2 逐位一致。远景连排屋脊四档只改屋顶实例矩阵的 y 缩放（整数哈希），零新增实例、零 draw call、零随机。参数全在 `CONFIG.city`，`merlonBasePitch` 必须锁在 15。

---

## 四、渲染管线

| 环节 | 做法 |
| --- | --- |
| 色彩 | `ColorManagement.enabled = true`（hex 按 sRGB 解释转线性）+ `outputColorSpace = SRGBColorSpace`；两者显式写死，不赌默认值 |
| 色调映射 | `ACESFilmicToneMapping`，曝光按机位 / 时刻预设插值 |
| 光照强度 | CONFIG 亮度仍按 r149 legacy 语义（强度乘 π）调出，r155 起移除，故 `renderer.js` 统一乘回 `LIGHT_SCALE = Math.PI` |
| 环境光 | `PMREMGenerator` 从程序化天空烘出六档环境贴图；r163 起 `scene.environment` 只读全局 `environmentIntensity`，所以每个 Standard 材质显式挂 `envMap`，换档由 `setSun()` 同步。v3.3 在六处档位边界附近用一张同尺寸 RT 混合相邻两张 CubeUV atlas（窗口 ±0.015 `dayT`），窗口外仍是原来的离散档；不注入材质 shader，正午权重 0 时基线逐像素不变 |
| 天空 | 单 pass 片元着色器：垂直渐变 + 日轮 / 月轮 / 星空 + FBM 云 + 地平线灰霾；画境追加地平线散射、日晕、银河与域扭曲卷云，穹顶每帧跟随相机 |
| 雾 | `FogExp2`，颜色与天空 haze 同步，天地无缝 |
| 阴影 | r187 已移除 `PCFSoftShadowMap`，统一 `PCFShadowMap`；高档 8192²、低配 1024²，正交视锥按视距在 ±150 … ±760 自适应，跨档才重设投影并重绘 |
| 电影画境 | 场景先写半浮点 HDR RT（附深度纹理）→ 软膝亮部提取 → 四分之一分辨率可分离高斯泛光 → 半分辨率 16 采样深度景深 → 24 采样屏幕空间光束 → 合成色差 / 幽灵 / 调色 / 暗角 / 颗粒 / ACES。大气尘埃与飞鸟用私有 LCG，不碰布局随机流 |
| 静态合批 | 两遍：`optimizeStatics` 在**每个 Group 内部**按材质合并（保留建筑层级供拾取）；`mergeWorldStatics` 把**不属于任何建筑**的静态块按材质烘进世界坐标跨组合并 |
| 夜景 | 星场与月轮在天空着色器内；平行光夜间切月光方向；晨初 / 晨 / 午 / 暮 / 暮末 / 夜六档 PMREM 按 `dayT` 切换，跨档处走 RT 混合（低配档退回硬切） |
| 分档质量 | `CONFIG.quality.presets` 两档；`?quality=high\|low` 强制，未指定时 `Stage` 读 `WEBGL_debug_renderer_info` 检测软渲染自动落 `low`。有效值只经 `GG.quality.get(k)` 读，覆盖像素比上限、阴影图、DRS 曲线、LOD `nearAll`、天气粒子与环境混合开关 |
| 自发光 | 窗纸（`MAT.lattice` 用自身贴图作 `emissiveMap`）与宫灯（`InstancedMesh`）由 `setSun` 按夜晚系数驱动，宫灯另叠加法混合的 `Points` 灯晕 |
| 天候 | `GG.weather` 改材质颜色与 `tint`，`setSun` 叠加到天空、雾、云与日照；粒子独立 LCG。画境档的积雪着色按世界法线只覆盖朝上的瓦面与墙帽，不把立面、檐口一并刷白 |
| 屋面体积 | 屋顶几何输出顶点色 AO（檐口压暗 36%，垄脊略亮） |
| 水面 | 自写 `ShaderMaterial`：三组余弦波 + 一层不随距离衰减的低频涌浪出法线，近景补 60 米内高频细纹，雨天加格点涟漪；反射色按反射向量仰角插值，菲涅耳封顶 0.6（不封顶时掠射角下整片湖像塑料板）；多尺度噪声调制日光碎金，夜间叠月光带 |
| 岸线 | 湖面之外两层：贴岸半透明浅滩带（两条缩放岸线夹出的环，不依赖法线方向）+ 沿曲线的条石驳岸与压面石 |
| r187 兼容 | `restoreLegacyBumpScale()` 改写 `ShaderChunk.bumpmap_pars_fragment` 补回 r149 的 `dFdx/dFdy` 旧公式；`LEGACY_RNG_LEAD = 128` 补齐 `generateUUID()` 随机流差额；`water.js` 的 `rawColor()` 保留自定义 shader uniform 的 sRGB 原值 |

> **为什么留三条兼容补丁**：目标是「引擎换新、画面不变」。r187 升级当时以 `tools/baseline/v3.0/`（拍在 r149 上）为基准，三条补丁分别抵消 r158 的 bump 语义、`generateUUID()` 的随机流差额与颜色管理默认值变化，十机位 Metal 同口径回归最大结构 RMSE **1.117%**（阈值 2.0%），故升级本身没有重拍基线。**v3.4 因宫城四门形制改动重拍；此后 v3.8 / v3.9 / v4.0 / v4.1 / v4.2 逐级接替，最新基准见 [dev-tooling.md](dev-tooling.md) 第四节，v3.0 只作历史对照。** 补丁集中在 `renderer.js` 顶部、`debug.js` 与 `water.js`，带失配告警，没有散进业务代码；vendor 是官方源码的纯打包产物。移除条件与逐项验收见 [dev-tooling.md](dev-tooling.md) 第八节、`CHANGELOG.md`「引擎升级 r187」。
>
> **画境的懒创建边界**：`app.js` 在首帧与 `first-frame-done` 随机流检查点之后才调 `GG.Cinematic.ready()`；所有 RT / quad / ShaderMaterial 与大气几何到那一刻才创建。`?cinema=0` 起步时，首次开启由 `GG.build.upgradeCinematic(scene)` 在已合批的场景树上原位替换共享琉璃 / 漆柱材质，Standard → Physical 与清漆、积雪着色一次到位。缺 `EXT_color_buffer_float` 时回退原生渲染。DRS 改变 drawing buffer 时同步重建后期目标；关闭画境时恢复 `renderer.info.autoReset`，避免原生路径的统计累积。
>
> **阴影模式**：r187 移除了 `PCFSoftShadowMap`，当前统一使用 `PCFShadowMap`；旧文档里的 `?shadow=hard|soft` 已不作为有效控制项。
>
> **时间轴**：`t = 0 / 1` 深夜，`0.25` 日出，`0.5` 正午，`0.75` 日落。v2.1 及以前 `0` / `1` 是日出 / 日落，v2.2 为夜景才改成现在这样，旧基线不可直接比。
>
> **环境贴图**：PMREM 烘六档、按 `dayT` 换 texture，不重编译材质。v3.3 起在档位边界做 RT 混合（见上表），窗口外仍走离散档；混合所需的 RT / quad / ShaderMaterial 是**首次进入窗口才懒创建**的——three 对象构造会 `generateUUID()` 消耗 `Math.random`，若提前到构造期创建会挪走布局期 `?seed=1` 的树位。天候偏移由 `GG.weather.tint` 叠加——v2.6 之前该对象没导出，四套天候的天空与雾其实一直没生效。
>
> **质量档的两条铁律**：① 各模块一律用 `GG.quality.get(k)` 取有效值，不要缓存 `CONFIG.quality.drs` 之类的常量（模块加载时 `Stage` 还没检测软渲染）；② `?quality=` 只是 URL 覆盖，`autoDetect()` 只在未指定时生效。档位影响的是性能参数，不是第二套内容，也不进分享链接。

---

## 五、形制、索引与南轴

坐标、三件套、拾取、单一数据源、相机互斥、随机流等**通用硬约束**统一写在 [AGENTS.md](../AGENTS.md) 第四 / 五节，这里只记与形制和南轴有关的细节。

**形制按等级分档**，不要一处一套写法：

| 项 | 高等级（三大殿 / 中轴门楼） | 次等级 | 实现位置 |
| --- | --- | --- | --- |
| 彩画 | 和玺（金龙枋心 + 圭线光）`MAT.caihuaHexi` | 旋子 `MAT.caihua` | `createHall` 的 `cfg.hexi`，名单在 `palace.js` 的 `HEXI` |
| 檐角走兽 | 仙人 + 7 只 | 重檐 5 / 单檐 3 | `ridgeGeometry` 的 `beasts` |
| 墙顶 | 黄琉璃 `MAT.tileCapYellow` | 坛庙绿 `MAT.tileCapGreen` | `createWall` 的 `capMat` |
| 门窗 | 三交六椀菱花（全楼统一） | 同左，夜间自发光压到 55% | `latticeCanvas` / `MAT.latticeDim` |

**三段墙是三套做法，别混**：

| 类别 | 调用 | 形制 |
| --- | --- | --- |
| 院墙 / 宫墙 | `createWall({ crenel: false })` | 两坡琉璃墙帽，不设垛口 |
| 紫禁城城墙 | `createWall({ rampart: true })` | 墙身 h 9.9 / t 8.0（真实底宽 8.62、顶宽 6.66）；外侧堞墙 1.34 m 高、0.37 m 厚，2.2 m 垛距立品字垛口；内侧宇墙 1.0 m；顶面海墁城砖 |
| 内城 / 外城防御墙 | `createWall({ crenel: true })` | 通长压顶 + 垛口，灰砖 |

v2.6 及以前把紫禁城城墙当成「平滑红墙 + 双道压顶、没有垛口」（`doubleCap`），墙厚只给 2.6 m，是把宫城当成了园墙。参数依据见故宫博物院《紫禁城的城垣》。

**宫城四门（v3.4）**：四门同源，城台与 9.9 m 城墙等高。神武门 / 东华门 / 西华门走 `createGateTower`（3 券门 + 须弥座 + 重檐庑殿 + `parapetStone` + 马道），午门手写凹字城台并补内侧马道；东 / 西华门 `w: 32` 旋转后正好填满 z 180…212 的 32 m 墙缺口。**城台顶是汉白玉栏板，不是品字垛**：故宫博物院《紫禁城的城》记「墩台上建城楼……基座周边嵌汉白玉石栏杆」，堞墙与品字垛只属于城垣顶，别把两者混成一套，也别给 `createGateTower` 补垛口。正阳门瓮城与内城主墙同用 `CITY.merlonBasePitch` / `merlonW` / `merlonSplit`，只保留 h / t 略低一档。

**v3.10 / v3.11 的三处细节口径**：城台门洞是贯穿进深的薄盒，正反两面都成券洞（券脸仍只在朝外一面，与匾额同侧），午门手写的五处同样处理；`cfg.ramps.side` 指明城内位于局部 ±Z 哪一侧，马道沿城墙方向从城内地面升至台侧、高端齐台顶（天安门长 24 m，对应「72 + 2×24 = 120 m」）；角楼下方是自地面起、与城墙等高的实心转角墩台，不再是悬在 8 m 厚墙顶外沿的薄台座。

**登城台阶按史料定形（v3.11）**：故宫博物院《马道》词条定其正制为「城台内侧的漫坡道……陡砖砌法形成涩脚（礓礤）」；《紫禁城东华门马道的分析研究》实测东华门两跑带缓台、上侧约 12° / 下侧约 13°、上口宽约 8.0 m / 下口约 6.1 m、宇墙高 925 mm 厚 480 mm，并记午门 / 神武门部分礓礤已改台阶。本模型取天安门「百级」梯道口径（`buildings.js` 顶部注释与 CHANGELOG v3.10 附出处）：踏面 0.24 m、天安门 100 级 × 0.146 m/级、神武门 92 级 × 0.118 m/级，两侧补 0.925 m 宇墙与垂带石。布局期仍造 34 级草稿，首帧封账后由 `GG.build.refineGateRamps()` 替换；不合批让布局期少 32 次随机数，`scatterLayer` 及之前的检查点逐位不变，随机流快照当时改对 `tools/baseline/rng-v3.11.json`；v4.0 第 1 期城门 / 中和殿 / 寿皇殿改动后重录为 `rng-v4.0.json`，第 3 期形制补全后重录为 `tools/baseline/rng-v4.2.json`。**不要把天安门的百级梯道误做成 12° 礓礤漫坡**——那是东华门保存的另一类形制。

**索引与引导的两条专属约束**：

- `Picker.pickAt` 从命中点向上爬到**最外层** `isBuilding` 祖先。城门楼正楼是 `createHall` 造的子 Group、自己带 `isBuilding`；若在第一个停下，点午门会选中里面的正楼，光圈跑到半空。
- 导览 `stops[].target` 必须等于 `info.name`，清单 `items` 必须是 info key；区域词条「御花园」没有场景实体，写进任何一条都会变成点开是空卡（`search-check.js` 会拦）。新增站点字幕只复述 `info.js` 已有正文，不另写一套史料。
- 远景 LOD 只隐藏、不摘场景：代理块用 `group.visible`，不要 `scene.remove`。六宫这类几何已在世界坐标、Group `position` 为 0，摘出后世界变换会丢，`pick` 曾因此掉 12 条；Raycaster 不检查 `visible`，隐藏后仍点得到。

### 南面中轴（v2.9 重排 / v3.0 收口）

`palace.js` 的 `environs()` 里有一组方位常量，改任何一个都要同步 `city.js` 的 `blocked()` 与皇城南墙缺口：

| 构件 | z | 说明 |
| --- | --- | --- |
| 端门 | 700 | 城台 60 × 30 × 11.5，五券门 |
| 天安门 | **800** | 城台 72 × 40 × 13，压在皇城南墙线上；两翼马道各 24 m，「长 120 m」是含马道的口径 |
| 外金水河 | 872 | 宽 16、**长 520（x = ±260）**；五桥中心 0 / ±12.17 / ±22.39，公生桥 ±170；两端收暗沟券口，`x = ±196` 处**三孔水关**（z 862…882）让河从皇城折返墙下穿过 |
| 长安街 | 908 | T 字横杠；广场内（\|x\| < 210）不种树 |
| 千步廊 | 946–1360 | 廊房内墙 ±26、进深 10；**南北两段 946–1152 / 1152–1360 各 55 间**，折廊在 942 向东 / 西 **34 间 × 3.76 = 127.84 m**，余 32 m 红墙接长安门；每侧 144 间、两侧 288 间 |
| 长安左右门 | ±196 / 908 | 门洞东西向；北接皇城南墙折返（800→862、水关、882→892，含方形转角墩），南接 T 字广场东西外墙（924→1372），大清门两翼南墙封口；墙全部是**皇城规格 h 7.5 / t 3.2** |
| 大清门 | 1372 | 37.34 × 14.37，通高 15.61；**横式石匾（青金石蓝字）**，门前下马碑正反竖刻「官员人等至此下马」 |
| 棋盘街 | 1406 | 132 × 56，绕以石阑 |

**三条口径**：

- **水关是实体墙留三孔**，不是墙上贴暗面板：券间红墙墩 + 券顶实墙 + 过梁与黄琉璃压顶 + 浅色石券脸。只贴板的话斜俯瞰会看成石板插在河里。
- **`createCorridor({ bays })` 只给千步廊用**：按间立檐柱、加每间竖框与下槛。其他连房不传 `bays`，免得所有廊庑观感一起变。
- **「大清门」石匾走 `plaqueCanvas` 的石匾分支，但保留 `plaque` 调用**：该函数里 1400 次 `Math.random` 噪点循环在布局阶段懒生成，删改会挪动 `?seed=1` 之后的树位与散布；新增的 `GG.getStele()` 必须零随机。

**两个容易写错的平面几何**：

- **护城河是 `Shape` + `rotation.x = -π/2`**：形状建在 XY 平面，转 −90° 后形状的 **y 变成世界的 −z**。南北对称时看不出来；一旦只把南岸外推，正负号写反就会把整条南河翻到北边。
- **工字形三台**：`terraceGeometry(w, d, h, tiers, waist, { waistCut })` 把每层拆成「南段 / 束腰段 / 北段」三块；栏杆与螭首必须用 `terracePath()` 的同一份折线（`railingGeometry` 第六参数 `poly`），走矩形那套会在束腰处悬空。

---

## 六、扩展指南

### 加一座殿

`js/palace.js` 的 `GG.layout` 内部有 `HALL()` 辅助函数，自动处理定位、注册与索引。宫内各区的殿宇写在 `js/plan-palaces.js`，它通过 ctx 拿到同一个 `HALL`，写法完全一致：

```js
HALL({
  x: 0, z: -520,              // 平面位置（米）
  w: 34, d: 20, h: 11,        // 面阔 / 进深 / 檐柱高
  roofH: 8, style: 'xieshan', // hip | xieshan | gable | pyramid | lu（盝顶）
  tiers: 1, tierH: 1.4,       // 台基层数与单层高
  double: false, eave: 2.2,   // 重檐 / 出檐；storeys: 3 为多层楼阁（与 double 互斥）
  plaque: '体元殿',            // 匾额文字，省略则无匾
  info: {
    name: '体元殿', en: 'Hall of Primordial Origin',
    py: 'tiyuandian', pyi: 'tyd',  // 拼音全拼 / 首字母，搜索用
    cat: '西路', year: '清', form: '单檐歇山顶',
    scale: '面阔五间（示意）', status: '原状陈列',  // 均可选
    desc: '……', note: '……', rel: ['shoukanggong']
  }
});
```

字段规范见 [content-guide.md](content-guide.md)：`form` / `desc` 必填，`scale` 不确定时标「示意」而不是省略。屋顶 `style` 支持 5 种：`hip` / `xieshan` / `gable` / `pyramid` / `lu`（盝顶，v4.0 第 3 期新增，四坡收到矩形平顶 + 围脊、无正脊）；角楼的十字歇山是两个 `roofGeometry` 正交拼合、不是 `style`，八角 / 圆攒尖走 `createPavilion` 的 `sides` 与 `radialRoofGeometry`。若用底层 `GG.build.createHall(cfg)`，需自己定位、`scene.add(group)` 并经 `palace.js` 内部的 `add()` 注册，否则不会被索引与拾取。

**新增后**：跑 `node tools/stats.js` 与 `node tools/stats.js --plaques` 核对计数并同步 README 状态表；`tools/check-docs.js` 会拦文档数字漂移。

### 加一个机位

只改 `js/config.js` 的 `GG.CONFIG.views`：

```js
{ id: 'myView', label: '东南望', labelEn: 'Southeast', name: '东南望', key: 'y',
  p: [180, 60, 240], t: [0, 20, 120] }     // p = 相机位置，t = 注视点
```

带 `key` 的条目自动绑定同名按键（数字键 `0`–`9` 已占用；`q` / `e` / `f` / `h` / `r` / `t` / `[` / `]` / 空格 / `Esc` 也被全局键占用，新机位用 `y` 这类空着的字母）；`hidden: true` 不生成按钮、只保留 `?view=` 直链（`detail` 如此）。按钮文案、悬停标题、键盘映射、URL 落位全部从这份表推导，不用改 `app.js` 或 `index.html`。

### 加一张贴图

在 `js/textures.js` 用内置画布工厂 `cv()` 绘制、`grain()` 加颗粒，再把 `myTex: tex(myCanvas(), 1, 1)` 加进 `GG.getTextures` 的 `cache`；`tex()` 会设好重复与各向异性。缓存是单例，取用时 `GG.getTextures().myTex`。**不要加纵向渐变**（沿坡面会重复成条带），瓦面质感优先 bumpMap + 顶点色 AO。

### 加一条导览线 / 一条词条关联

`js/data/tour.js` 是纯数据：`{ id, title: {zh,en}, short: {zh,en}, stops: [{ target, dwell }] }`。`target` 必须与 `info.name` 完全一致，区域词条会被静默跳过；机位复用 `Views.spotFor()`，不另写坐标；tab 由 `Tour._buildRoutes()` 从数据生成。`info.js` 的 `rel` 是 info key 数组，引用必须存在，`search-check.js` 会拦悬空 key；`py` / `pyi` 手写，漏了只是搜不到，不报错。

### 布局代码的分段

`GG.layout` 内部五段按 `frontCourt() → palaces() → defenses() → environs() → scatterLayer()` 顺序调用。跨段共享量只有 `GARDEN_Z` / `HILL` / `hillY`，在 layout 顶部 `let` 声明、由分段函数赋值。**不要调整调用顺序**：对象创建顺序一变，`?seed=1` 随机流就变，截图基线全部失效；新增建筑放进对应段，不要在 `return REG` 前临时追加。

---

## 七、代码约定

- 缩进 2 空格、语句结尾加分号；注释写「为什么」。
- 新界面文案必须双语（`data-zh` / `data-en` 或 `GG.i18n.t`），新增控件补 `aria-label` / `aria-pressed` 并同步 [accessibility.md](accessibility.md)。
- 屋顶参数 `curv 1.55` / `liftRatio 0.042` / 推山系数 `0.76` 是长期调参结果，改动必须附前后截图。
- 同类小构件优先 `GG.geo.merge()` 或 `InstancedMesh`；改渲染按 [dev-tooling.md](dev-tooling.md) 跑截图回归。
- 完整风格与单一数据源清单见 [AGENTS.md](../AGENTS.md) 第十节。
