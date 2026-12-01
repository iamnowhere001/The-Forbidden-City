# 开发工具与截图回归

> 适用版本：工作区 v4.1（最新 tag v4.0，引擎 Three.js r187）。只讲「怎么验」，不讲架构与产品。
> **分工**：架构见 [architecture.md](architecture.md)，硬约束速查见 [AGENTS.md](../AGENTS.md)，未完成事项见 [ROADMAP.md](../ROADMAP.md)。

---

## 一、截图回归

没有单元测试框架，渲染改动的客观依据只有一条：**同一批机位、同一随机种子，改动前后逐像素比对**。`tools/shot.sh` 自起静态服务器、用无头 Chrome 逐机位出图；`tools/diff.py` 比对两个目录的同名 PNG、输出 RMSE 与差异图。

```bash
# 1. 给当前代码出图（脚本默认带 seed=1 / nofade=1，默认写到 tools/.shots）
ANGLE=metal STILL=1 BUDGET=4000 NOSANDBOX=1 WATCHDOG=120 tools/shot.sh tools/.shots/head

# 2. 与当前对照基准比（tools/baseline/v4.2/，十张）
tools/diff.py tools/baseline/v4.2 tools/.shots/head --map /tmp/diffmap

# 3. 看差异图，确认只出现在预期位置
open /tmp/diffmap
```

**判据**：数值不是唯一标准。预期内改动（例如只改水面）应表现为「差异集中在固定区域」；差异散布全图时，先怀疑随机种子或加载未完成。

---

## 二、`shot.sh`

```bash
tools/shot.sh [输出目录] [名称:查询串] ...
# 不带参数：十机位 capital overview axis taihe close inner garden shenwu top corner → tools/.shots/
tools/shot.sh tools/.shots/dusk "corner_dusk:view=corner&time=dusk"
tools/shot.sh out "corner:view=corner&still=1#1500"     # # 后为该张的虚拟时间预算（ms）
ROOT=/path/to/old-copy tools/shot.sh tools/.shots/v2.0  # 给旧代码目录截图

# v3.2 转场中点出图：?transit=<路线>:<站号>:<进度>，面板与「正在前往」提示一同入画
ANGLE=metal STILL=1 BUDGET=4000 NOSANDBOX=1 tools/shot.sh tools/.shots/v3.2 \
  "transit_inner:transit=inner:5:0.5" "transit_outer:transit=outer:3:0.5"

# v3.3：整批追加同一参数（默认空，不改变 v3.4 基线口径）
EXTRA_Q=quality=low tools/shot.sh tools/.shots/v3.3/low      # 低配十机位
EXTRA_Q=noblend=1 tools/shot.sh tools/.shots/v3.3/env-hard \
  "e1:view=close&time=0.3332" "e2:view=close&time=0.3358"  # 硬切对照序列
```

`transit` 是截图 / 探针专用的预览态：把相机钉在两站转场弧线的指定进度处，显示导览面板但不自动推进；与 `start` / `tour` 互斥。弧线由 `Views.transitPose()` 计算，与真实飞行是同一份控制点。

`EXTRA_Q` 拼在 `QEXTRA` 末尾，对**每一张**生效；低配出图、跨档对照都靠它保持同一批规格，不要改 `shot.sh` 的默认十机位。`?noblend=1` 只关环境贴图跨档混合，其余质量参数一概不动——拿它当硬切对照，不会被阴影图 / 分辨率差异污染（用 `quality=low` 做对照就会）。`?quality=low` 也可单独写进某张的查询串，但整批用 `EXTRA_Q` 更不容易漏。

拍**信息卡**（`?view=close&select=太和殿`）时 `BUDGET` 要给到 12000：`#info` 的 `opacity` 过渡由真实时间驱动，虚拟时间预算太短会把半透明的卡片截进画面（6000 时卡片还淡着，12000 才完全不透明）。这是截图工具的限制，不是界面 bug。

`?time` 语义：`0/1` 深夜、`0.25` 日出、`0.5` 正午、`0.75` 日落；夜景区间是 `t < 0.25` 与 `t > 0.75`，`time=night` 直接取 `t=0`。天候出图把 `weather=snow|rain|autumn` 拼进查询串即可；`still=1` 下粒子位置固定，粒子走独立 LCG、不消耗 `Math.random`，不影响 `seed=1` 的几何与贴图复现。

阴影统一使用 `PCFShadowMap`（r187 已移除 `PCFSoftShadowMap`），不需要额外参数。场景覆盖 8 km，SwiftShader 下一帧要几秒，本机统一用 `ANGLE=metal`（出图快十倍以上，**不能和 SwiftShader 基线跨后端比**）；`NOSANDBOX=1` 只在沙箱环境需要。截图 URL 自动带 `nofade=1`（0.9s CSS 淡出不跟虚拟时间）。

### 可调环境变量

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `ROOT` / `CHROME` | 脚本上一级 / 自动探测 | 页面根目录；Chrome 路径（macOS + Chromium + Edge） |
| `SIZE` | `1600,1000` | 视口尺寸 |
| `BUDGET` / `WATCHDOG` | `6000` / `170` | 单张虚拟时间预算（ms）/ 墙钟超时（秒） |
| `MIN_BYTES` | `100000` | 小于此体积判为加载页（加载页约 22 KB，正常图 1.6–2.1 MB） |
| `STILL` / `SEED` | `0` / `1` | `STILL=1` 额外冻结相机与云层；`SEED=1` 追加 `?seed=1` |
| `CHECK` / `REUSE` | `1` / `0` | `--dump-dom` 预检 JS 错误 / 复用已运行的服务器 |
| `ANGLE` / `NOSANDBOX` | `swiftshader` / `0` | 渲染后端（`metal` 走本机 GPU）/ 给 Chrome 加 `--no-sandbox` |

脚本已处理：自起服务器并带 `--protocol HTTP/1.1`（否则 Chrome 复用连接被抢断，截出来是加载页而日志全是 200）、`--dump-dom` 预检、体积闸门、串行执行（共用 profile 会互相打架）、单张超时强杀。`?still=1` 冻结相机、导览推进、昼夜流转、云层与水面动画，是截图确定性工具，不是「暂停按钮」。v3.1 起 `QEXTRA` 固定带 `labelgroup=`（空值）：默认标注已是「前朝」，只有显式回到「全部」才能让十机位与当前基线（`tools/baseline/v4.2/`）同口径；删掉它会让整批 RMSE 因标签数量变化而失真。

### 必须知道的坑

| 坑 | 现象 | 对策 |
| --- | --- | --- |
| 不加 `?seed=1` | 同版本连拍 RMSE 也有 3%–4% | 贴图与树木散布用 `Math.random()`；固定后降到 0.01% |
| 加 `--disable-gpu` | 页面停在加载层 | WebGL 上下文创建失败；软渲染用 `--use-angle=swiftshader --enable-unsafe-swiftshader` |
| `corner` 出不来 / 一次排多张重机位 | 超时不出图 / 命令被系统终止 | 加 `still=1`、降到 `#1500`、看门狗 300 s；拆成单张、降 `BUDGET`，界面自查可 `CHECK=0` |
| 多个 Chrome 并行 | 产出 22 KB 假图 | profile 冲突，串行跑或每张换 `--user-data-dir` |
| 服务器用 HTTP/1.0 | 页面卡加载层 | 必须 `--protocol HTTP/1.1` |
| 新界面用 `opacity` / `visibility` 淡出隐藏 | 半透明旧界面被截进画面 | CSS 过渡不跟虚拟时钟走，这类切换一律 `display:none` |
| LOD 用 `scene.remove` 隐藏建筑 | `pick` 一次掉 12 条、位置全在原点 | 世界坐标几何丢变换；用 `visible=false`（Raycaster 不检查 visible） |
| 只核对天候的材质色 | 雨天的天还是蓝天 | `renderer.setSun` 读 `GG.weather.tint`；用 `probe.sh water` 看 `skyTop` 是否变化 |
| 连续跑多个 `probe.sh`（`verify.sh` 里必现，单跑永不复现） | `entry` 报「首屏可见标注 0 个」、摘要写「当前机位未显示标注」并带着上一轮选中项 | 两个原因叠加：① 旧版固定 `/tmp/palace-probe`，上一轮 Chrome 的 crashpad / gpu helper 还持有目录，`rm -rf` 删不干净就复用 → v3.5 起每次 `mktemp -d` 独立 profile；② 主循环每 2 帧才 `labels.update()`，连续跑时 rAF 未推进到那一步 → 探针断言前显式 `d.labels.update()` 一次 |

---

## 三、`diff.py`

```bash
python3 -m venv /tmp/venv-pillow && /tmp/venv-pillow/bin/pip install pillow
/tmp/venv-pillow/bin/python tools/diff.py tools/baseline/v4.2 tools/.shots/head --map /tmp/diffmap
```

pillow 不进项目依赖，临时虚拟环境即可。参数：两个位置参数分别是基线 / 待测目录；`--max-rmse 2.0`（结构 RMSE 上限，默认 **2.0**，超过判失败）、`--scale 8`（降采样倍数，默认 8）、`--map DIR`（输出放大 8 倍的差异图）。

每张图输出**两个数值**：全分辨率 RMSE（参考用）与降采样 1/8 后的**结构 RMSE（判定用）**。程序化贴图同版本连拍全分辨率也有 3%–4% 噪声，降到 1/8 后纹理颗粒被平均掉、结构与明暗关系仍保留，噪声约 0.8%，所以只卡结构值。经验判据：

| 改动类型 | 预期结构 RMSE |
| --- | --- |
| 纯重构、无视觉变化 | ≤ 0.01% |
| 只改局部（水面、某个界面元素） | 差异集中在固定区域，diff map 可解释 |
| 改了光照、雾、色调映射 | 全图变化，必须逐张人眼确认 |
| 引擎升级这类「画面不该变」的改动 | 全部 < 2.0%，且最大项能解释（r187 实测最大 1.117%） |

阈值会放过「看起来变了但数值很小」的回归，也会把「预期内的大改」误判为失败；`--map` 的差异图必须人眼确认，需要更大容差时临时调 `--max-rmse`，不要改默认值。

---

## 四、基线规范

- 目录命名沿用阶段版本名（`tools/baseline/<name>/`），文件命名与机位 id 一致（`overview.png`…）。目录名不保证是 git tag：当前 `v4.2` 是 v4.0 第 3 期的基线名，不是发布版本，不要按目录名推断产品版本。
- 每个基线必须与当时默认机位数一致、**一张不缺**才可用于回归（v2.4 起十张，v2.1 及以前多为九张，v2.2 只有一张自查图）；缺图只能做单机位对照。
- 截图必须带 `?seed=1`；给旧代码截图用 `ROOT=` 指向快照目录。单版基线约 16 MB，**工作区与仓库都只保留当前基准一份**，历史基线不入库（tag 里仍在，按需检出，见下）。

**当前对照基准：`tools/baseline/v4.2/` 十张**（2026-11-25 重拍，2026-12-01 M3 动态帧优化后重拍），Metal + `seed=1` + `nofade=1` + `labelgroup=` 空值 + `still=1` + `BUDGET=4000` + `CHECK=1`，与 `tools/verify.sh --visual` 的十机位调用参数逐项一致。v4.2 因第 3 期形制补全（钦安殿重檐盝顶、万春 / 千秋上圆下方、畅音阁三层、符望阁重檐、景山五亭三形制三瓦色）重拍，2026-12-01 又因 M3 动态帧优化（阴影锚点量化 / 中距细节档 / LOD 三维距离）重拍，对上一版最大结构 RMSE **1.048%**（阈值 2.0%）；v4.1 因外西路 / 宁寿宫后区方位归位与景山五亭回山脊重拍；v4.0 因城门灰瓦 / 单门洞、中和殿三间、寿皇殿庑殿、寿安宫单檐、太和殿外檐匾额与文渊阁黑瓦重拍；再往前，v3.9 因午门 / 神武门对准墙线与四墙堞墙翻面重拍，v3.8 因树形 / 水面 / 桥券与导航按钮布局变化重拍，v3.4 因宫城四门形制改动重拍。**命名提醒**：`v4.0` / `v4.1` / `v4.2` 三个基线目录是 v4.0 三期开发中的阶段快照名（第 1 / 2 / 3 期），与 2026-11-30 完成的**工作区版本 v4.1（细节分档）**不是同一套编号；不要按基线目录名推断产品版本。

**历史基线怎么取**：`v0.9` – `v4.1` 的十五组（多数十张；`v0.9` / `v1.2` / `v2.1` 是 SwiftShader 基线，`v2.2` 只有一张自查图，`v2.0` / `v2.3` / `v2.5` 从未归档）已于 2026-11-30 移出工作区与索引，`git` 历史里仍在，需要做跨版本对照时按 tag 检出：

```bash
git checkout v3.9 -- tools/baseline/v3.9     # 取回某版十张，用完 git checkout HEAD -- tools/baseline 或直接删掉
```

历史基线不要 commit 回仓库：`.gitignore` 只放行 `v4.2`。v2.5 给工具条新增分组按钮后，`v2.4` 十张的**界面区域**不再逐像素可比（B24），渲染区域仍是有效参考。

**引擎升级验收产物**：`r187-final` 十张（2026-11-07，r149 → r187），与 v3.0 同口径出图并比对，最大结构 RMSE **1.117%**、通过。它是过程快照、**不是新基线**：不新建 `tools/baseline/r187/`，当时 v3.0 继续有效（现已由 v4.2 接替为当前基准）。这组过程图未入库，需要复查时按第八节命令重出。命令与逐机位数值见第八节。

> **跨版本比较的两个陷阱**：v2.2 把 `t` 从「日出到日落」改成「深夜到深夜」，`?time=0.9` 语义已变，跨 v2.1 / v2.2 必须显式写 `time=noon`；v2.2 还新增了宫灯与窗纸自发光，即使 `time=noon` 也多了实例几何，与 v2.1 的差异不可能只落在预期位置。

```bash
# 从旧 tag 重建基线：用 worktree，避免把当前未提交的改动带走
git worktree add /tmp/palace-v2.0 v2.0
ROOT=/tmp/palace-v2.0 tools/shot.sh tools/.shots/v2.0
git worktree remove /tmp/palace-v2.0
```

---

## 五、事实统计与纯函数自测

文档里的词条数、挂载数、匾额数一律由脚本生成，**不手抄**：

```bash
node tools/stats.js            # markdown 表格，可直接贴进 README
node tools/stats.js --json     # 机器可读（含 guided 块）
node tools/stats.js --plaques  # 全部显式匾额，content-guide.md 不再维护手抄表
node tools/search-check.js     # 120 条断言
```

改了 `info.js` / `palace.js` 的挂载后跑 `stats.js`，再同步 README 状态表（`check-docs.js` 会核对）。`--json` 的 `guided` 块统计导览 / 清单 / 被点名词条，数据来自 `js/data/tour.js` / `quests.js` / `eras.js`。

`search-check.js` 的 120 条断言覆盖：拼音 / 分类 / 年代 / 组合过滤；正文检索、模糊音等价类、中文错字 / 拼音漏字 / 相邻换位、四级 score；全部词条用自身 py 可检索（2026-12 重复键事故回归）；**命中原因 `field` / `reason` 五类文案**（v3.2 E10）；导览站点不另写字幕、每站词条有正文可复述（v3.2 E8）；`py` / `pyi` 补齐与 `rel` 悬空；清单组 id、info key 不重复且有实体、`Quests.progress` 边界；朝代差异的年代 / 依据 / 双语；引导覆盖。断言直接 `require('../js/search.js')`，与 `ui.js` 共用 `GG.search.match` 和 `GG.search.reason`，**不要在测试里另写一套匹配逻辑**。改拼音、站点、清单、朝代或 `search.js` 后必跑，失败非零退出。

---

## 六、运行时探针

截图只能证明「画面变了」，证明不了「点得到」。`tools/probe.html` 把主页面装进同源 iframe，等 `window.__dbg` 就绪后在**页面内部**跑断言，结果写进 DOM 由 `--dump-dom` 读回：

```bash
tools/probe.sh pick     # 逐个建筑近距离投影 + 真实拾取路径，报告未命中
tools/probe.sh layers   # 实例化图层：数量、三角形、包围盒、可见性
tools/probe.sh stats    # mesh / 实例 / 三角形 / draw call / geo / tex
tools/probe.sh water    # 水面 ShaderMaterial 与 uniform 自检
tools/probe.sh city     # GG.city.stats：四合院、连排、胡同数量
tools/probe.sh fps      # 无头 rAF 帧率；虚拟时钟下不可信，只取 calls/tris
tools/probe.sh v24      # 清单 / 朝代 / 第一人称 / 完成提示的「接下来」
tools/probe.sh v25      # 搜索 / 标签分组 / 深链 / 命中原因 / 播报与画布摘要
tools/probe.sh entry 'q=start=1'   # 首次路径、折叠组头、清单空间顺序、模拟新人走完一组
tools/probe.sh cards    # 6 类信息卡：形制示意图 / 字段分组 / 语义互链 / 双语 aria
tools/probe.sh tour     # 字幕口径、六宫线 / 京师线逐站、抬升转场、续播、切线进度、预览出图
tools/probe.sh lod      # LOD：块数、等级代理（重檐副檐 / 三色瓦）、各机位 farBlocks、draw call、REG 完整性
tools/probe.sh detail   # 细节分档：远景碎件收起量、近景主体保留、悬停展开、建筑仍在 REG
tools/probe.sh env      # E12：跨档边界权重单调、混合贴图对象不抖动、正午基线不混合
tools/probe.sh quality  # E14：高档 / 低配两档的有效值、阴影、粒子、LOD 阈值、envBlend
tools/probe.sh quality 'q=quality=low%26weather=snow'   # 同上，走低配分支
tools/probe.sh cinema  'q=cinema=0'   # 迟开画境 / HDR 后期 / 材质升级 / 原生回退 / 积雪着色 / 低配门控
tools/probe.sh cinemaFallback 'q=cinema=0'   # 模拟浮点 RT 不可用：画境静默回退、材质不升级、界面复位
tools/probe.sh deepLink 'q=start%3D1%26weather%3Dsnow%26era%3Dming%26quest%3D1%26labelgroup%3D%E4%B8%9C%E8%B7%AF'
                        # URL 状态回读（含 ?start=1）；q= 里的 & 必须编码成 %26
node tools/file-check.js # file:// 直开模拟（非真人双击）
```

`v24` 走真实 DOM：点清单条目验证「已阅 → 勾选 → 一次性完成提示 → 可关闭」，切朝代验证文案与差异注记，进漫游验证碰撞 / 位移 / 抬头看匾 / 退出后 orbit 反算，最后检查 `GG.errors` 为空。`v25` 用 `input` 事件驱动真实搜索框，验证正文 / 模糊音 / 错字命中、四级排序、零结果播报、命中项与字段的 `aria-live` 文本、标签高亮与 `tabIndex` 分组，再调 `__dbg.viewLink()` 查深链；它在开头显式 `setLabelGroup('')` 回到「全部」，保持 v2.5 的断言口径。`entry` 反过来测 **v3.1 的真实默认状态**：`?start=1` 落位、默认分组、首屏可见标签量级、七组组头一屏可达、折叠与键盘展开、切路线提示、深链分享，最后只按推荐卡那一个按钮把「中轴十殿」走完并验证完成提示——这是 E1 的脚本模拟，不替代真人测试。`cards` 抽查 6 类形制（殿 / 城台门楼 / 攒尖亭 / 圆坛 / 院落 / 假山）的信息卡，断言示意图类型、字段分组、互链顺序等于 `ui.semanticRel()`、双语 `aria-label`；没有 `status` 的词条只渲染一组，不虚构字段。`tour` 逐站走完六宫线与京师线，核对字幕严格等于 `info.desc`、跨区域段的抬升姿态高于两端机位、转场期间不计时 / 落地后续播、切线从同名站继续，并验证 `?transit=` 预览落在弧线上。`pick` 用页面自己的 `picker.pickAt`，相机搬到每个建筑斜上方 3.2 倍半径处，避免远景射线被前景挡住造成假阴性。

**为什么不测帧率**：探针依赖 `--virtual-time-budget`，虚拟时钟下 rAF 与 `performance.now()` 一起被加速，读数没有意义。用第七节的 `fps-bench.js`（CDP 连真实 Chrome、按墙钟采样）。**探针必须在结束时掐掉 iframe 的 rAF**：虚拟时钟只在页面空闲时推进，主循环每帧吃掉 16 ms 虚拟时间，场景变重后预算迟迟用不完，`--dump-dom` 就一直不返回（表现为「卡死」）；`probe.html` 的 `finally` 把 rAF 换成空函数后，一次探针从 100 s 降到 3 s。

`window.__dbg` 由 `app.js` 在布局完成后挂出（`stage` / `orbit` / `registry` / `picker` / `labels` / `views` / `ui` / **`tour`** / `quests` / `eras` / `fps` / `lod` / **`detailLod`** / **`quality`** / `viewLink` / `setLabelGroup` / `updateSceneAlt` / **`startPath`** / `GG` / `THREE`），只用于调试。`tour` 与 `startPath` 是 v3.1 为 `entry` 探针补的入口；`detailLod` 与 `quality` 供 `detail` / `quality` 探针做状态断言。

---

## 七、帧率基线

```bash
node tools/fps-bench.js                              # 可复现的工程基线（headless + Metal）
WINDOWED=1 VIEWS=capital node tools/fps-bench.js    # 可见窗口前台复核，单视图更稳
```

脚本用 CDP `Runtime.evaluate` 在页面内按**真实墙钟**采样 6 秒 rAF，不用虚拟时钟。固定口径：ANGLE Metal、viewport 1600×1000 / dpr 1（CDP 强制）、`seed=1&nofade=1&time=noon&still=1&labelgroup=`（v3.1 起默认标注是「前朝」，空值显式回到「全部」才与旧基线同口径；`still=1` 同时冻结动态分辨率）、`resolutionScale=1.0`，每机位预热 1.8 s；>200 ms 的间隔视为窗口挂起并剔除（软渲染档放宽到 2000 ms）。

新增环境变量：`ANGLE=swiftshader`（低配 / 软渲染观察档）、`VERSION=vX`（写进 JSON 的 `version`）、`SAMPLE_MS` / `WARMUP_MS`（软渲染一帧上秒时缩短采样窗）、`VIEWS`（逗号分隔，默认 `capital,overview`）。

**帧率存档基线**（`tools/baseline/fps-v2.6.json`，Apple M4 / Chrome 156 / 2026-11-05）：

| 机位 | fps | 平均帧时 | p90 | 最差 10% | draw call | 三角形 |
| --- | --- | --- | --- | --- | --- | --- |
| `capital` | 49.7 | 20.14 ms | 33.3 ms | 30.0 fps | 1465 | 2,641,857 |
| `overview` | 41.2 | 24.24 ms | 33.4 ms | 29.4 fps | 2743 | 3,549,586 |

`fps-v2.4.json` 保留作对照（capital 38.3 / 3146 call / 3.55 M tris，overview 41.1 / 2731 / 3.33 M）；两版差别来自远景 LOD、天候 tint 修复与近景斗拱。建新基线不要覆盖旧文件：`OUT=tools/baseline/fps-vX.json node tools/fps-bench.js`。

- 这是 **headless Chrome + ANGLE Metal** 读数，用于同环境前后对照，**不是前台窗口里用户看到的帧率**。前台复核用 `WINDOWED=1`，可见窗口在本环境会被系统回收，一次只跑一个机位；A5 记录栏见 [release-checklist.md](release-checklist.md)。
- **r187 升级 A/B**（2026-11-07）：同场次 `capital` 42.4→44.1 fps / 1918→1904 call，`overview` 35.7→36.7 / 3207→3205。三角形少约 6% 是 `renderer.info` 统计口径差异；headless 差在采样噪声内，**不覆盖 v2.6 存档基线、不作为性能结论**。
- **v3.1 模拟读数**（2026-11-08，headless，**非 A5 前台复核**）：

  ```bash
  OUT=tools/baseline/fps-v3.1-sim.json VERSION=v3.1 node tools/fps-bench.js
  OUT=tools/baseline/fps-v3.1-sim-swiftshader.json VERSION=v3.1 ANGLE=swiftshader \
    SAMPLE_MS=3000 WARMUP_MS=1000 VIEWS=capital node tools/fps-bench.js
  ```

  | 机位 / 后端 | fps | 平均帧时 | draw / tri | 对照 |
  | --- | --- | --- | --- | --- |
  | `capital` / Metal | 43.5（复测 44.4） | 22.99 ms | 1904 / 2.74 M | r187 同场次 44.1：−1.4% |
  | `overview` / Metal | 37.3（复测 37.4） | 26.80 ms | 3205 / 3.64 M | r187 同场次 36.7：+1.6% |
  | `capital` / SwiftShader | **0.6** | 1598.8 ms | 1904 / 2.74 M | 观察值，不与 Metal 逐帧比 |

  draw call 与三角形和 r187 A/B **完全一致**，没有渲染回归；与 `fps-v2.6.json` 的 49.7 / 41.2 差 9.5%–12.5%，那是另一场次 / 引擎口径，不作性能结论。软渲染一帧 1.6 s，走不完导览，作为 v3.3 E14 分档预设的输入。文件名带 `-sim` 表示模拟读数，不是正式基线；明细见 [release-checklist.md](release-checklist.md)。

- **v3.2 工程读数**（2026-11-08，`tools/baseline/fps-v3.2.json`，`OUT=... VERSION=v3.2 node tools/fps-bench.js`）：
  Metal `capital` 46.5 / `overview` 37.8 fps，draw call 1904 / 3205、三角形 2 735 866 / 3 642 031，
  与 v3.1-sim、r187 A/B **逐位一致**。v3.2 只改 UI DOM 与相机飞行曲线，`still=1` 采样下没有新增场景几何，
  这是 E8「无新增场景几何回退」的量化依据。十机位结构 RMSE 对 v3.0 基线最大 **1.179%**（`corner`，阈值 2.0%），
  差异集中在侧栏条目文字（`.li-name` 包装 + 空的命中原因标签）与水面掠射角，不是几何变化。

- **v3.3 工程读数**（2026-11-09，`fps-v3.3.json`）：Metal `capital` 60.1 / `overview` 46.3 fps，
  但 `capital` 的 p90 16.7 ms 触发脚本自带的「疑似 headless rAF 空转」告警，**这一档只核对 calls / tris，不做帧率基线**；
  另一次采样为 49.8 / 42.2，波动属 headless 常态。硬指标 draw call 1904 / 3205、三角形 2 764 490 / 3 669 895，
  比 v3.2 多约 1% 三角形，来自 E11 的副檐实例与 E13 的垛口 / 屋脊，**无数量级回退**。
  十机位对 v3.0 基线最大结构 RMSE **1.555%**（`capital`）。
  注意 `probe.sh lod` 在 `capital` 读到 1905 call，与 `fps-bench.js` 的 1904 差 1，是两次渲染时刻的可见块不同，不是矛盾。
- **软渲染档位自证**：`fps-bench.js` 的 BENCH 现在把 `GG.quality.name` 写进每个机位与 `environment.quality`，
  产物能自证落在哪一档（SwiftShader 不传 `?quality=` 也会由 `Stage.autoDetect()` 自动落 `low`），别靠文件名猜。
  `fps-v3.3-low-swiftshader.json` 的 `capital` 仍 **0.6 fps**：`still=1` 冻结 DRS、脚本又显式钉住 `res=1`，
  低配的动态降倍率收益在此口径下测不到；这个数字只说明极端软渲染的绝对成本，**不能用来判断低配预设是否有效**。
  E14 的有效性由低配十机位不白屏与 `quality` 探针断言，见 [release-checklist.md](release-checklist.md)。

- **v4.0 / v4.1 工程读数**（2026-11-25 / 11-30，`fps-v4.0.json` / `fps-v4.1.json`）：
  v4.0 Metal `capital` 46.9 fps / 1906 call、`overview` 36.8 / 3339；
  v4.1 细节分档后 `capital` 60.1 / 884、`overview` 60.1 / 1386、`top` 54.4 / 1161、`inner` 60.1 / 645、
  `garden` 60.1 / 473、`shenwu` 60.1 / 524；近景 `axis` 51.9 / 2030、`taihe` 44.8 / 2047、`close` 48.2 / 1860。
  draw call 降幅约 49%–58%；仍是 headless 读数，A5 前台复核未做。

- rAF 被 vsync 量化到约 16.7 / 33.3 ms，`p50` 常在 33.3、`p90` 33.4，属正常。
- **B16 原判据无法追溯**：原写「T7.3 开工前记录、完成后同机位复测，降幅 ≤15%」，开工前那次没测。这份是 v2.4 完成后的基线，用于后续对照，不要拿 `v2.3` tag 跟它比——中间相差五轮场景内容。
- 改渲染 / 布局后比较 `fps` 与 `calls` / `tris`；出现数百 draw call 或数十万三角形回退，按 `AGENTS.md` 第七节处理。

---

## 八、引擎 vendor 重建与升级回归（r187）

只讲「换 Three.js 版本时怎么验」。目标是**画面不变**：r187 升级当时以 `tools/baseline/v3.0/`（拍在 r149 上）为基准，升级后仍拿它比，不重拍、不新建 r187 基线；v3.4 之后历次重拍已逐级接替，最新基准见第四节。本节结论只对「引擎升级本身没有改变画面」有效。重建 vendor 的命令与三个硬约束（`--global-name=THREE`、`--format=iife`、MIT 许可证头）见 [AGENTS.md](../AGENTS.md) 第二节；升级前先读官方 Migration Guide，逐条对照 `js/renderer.js` 顶部注释。校验：`THREE.REVISION === 187`、导出 443 个符号，关键类与常量齐全。⚠️ 曾用 `--legal-comments=none` 把官方版权头弄丢，现在用 `--banner:js` 注入 LICENSE 全文并校验「去掉 banner 后正文与旧产物逐字节一致」才替换入库。

### `?seed=1` 的随机流对齐

`js/debug.js` 用 LCG（种子 `20261018`）替换 `Math.random`，截图靠它复现贴图、树位与散布。Three.js 的 `generateUUID()` 每次消耗 4 次 `Math.random`，引擎初始化发出的 UUID 数量随版本变化，同种子下随机流会整体错位（r187 的 `garden` 结构 RMSE 一度到 5.490%）。

- 在 `GG.getTextures()` 入口打 `window.__mark('textures-start')`，分别量 r149 与新版的 `window.__rng`：564 / 436，Δ = **128**。
- 把差额填进 `debug.js` 的 `LEGACY_RNG_LEAD`；用 `window.__marks` 复核 `layout-start` 到 `post-merge` 的所有检查点 Δ = 0。
- **不要改种子 `20261018`**，否则全部历史基线作废。`LEGACY_RNG_LEAD` 是相对旧版的差额、不是普适常数，再升级 vendor 时重测一次。

### 布局期改动的随机流闸门（v3.5 C8）

只要碰布局期代码（`palace.js` / `plan-palaces.js` / `buildings.js` / `geo.js`），先跑这一条：

```bash
node tools/rng-check.js                    # 对 tools/baseline/rng-v4.2.json
node tools/rng-check.js --record           # 确实要改布局时重录
```

它读 `?seed=1` 下的 `window.__marks`，得到 14 个检查点的 `__rng` 累计值，逐位比对。检查点就是布局的段边界（`layout-start` / `ground` / `hillRing` / `pre-frontCourt` / `frontCourt` / `palaces` / `defenses` / `environs` / `scatterLayer` / `pre-merge` / `pre-worldmerge` / `post-worldmerge` / `post-merge` / `first-frame-done`），所以报错会直接写成「`frontCourt: 3648128 → 3648130`」，一眼看出是哪一段多消耗了两次随机数。

三种失败都要拦：同名检查点数值变了、检查点少了（整段没执行）、检查点多了（多插了一段）。只比共有名字会漏掉第二种——那恰好是最严重的一种。

**`--record` 只在「故意改布局」时用**（新增建筑、改垛距、换贴图）。重录等于宣布「此后以新版随机流为准」，十机位基线通常要一起重拍。v3.5 C8 的拆分是纯代码位移，`--record` 前后 14 个值完全一致，这是拆分正确的判据。

### r187 升级验收（2026-11-07）

```bash
ANGLE=metal STILL=1 BUDGET=4000 NOSANDBOX=1 WATCHDOG=120 tools/shot.sh tools/.shots/r187-final
git checkout v3.0 -- tools/baseline/v3.0   # 基准不在工作区时先取回（v3.0 tag 里仍在）
python3 tools/diff.py tools/baseline/v3.0 tools/.shots/r187-final --map /tmp/diffmap-r187
```

口径与 v3.0 完全一致（`seed=1` / `nofade=1` / `still=1` / `time=noon`，十机位）：

| 机位 | 全分辨率 | 结构 RMSE |
| --- | --- | --- |
| `axis` | 0.437% | 0.350% |
| `capital` | 0.328% | 0.254% |
| `close` | 0.570% | 0.430% |
| `corner` | 1.305% | **1.117%** |
| `garden` | 0.503% | 0.441% |
| `inner` | 0.587% | 0.462% |
| `overview` | 0.342% | 0.295% |
| `shenwu` | 0.453% | 0.375% |
| `taihe` | 0.512% | 0.406% |
| `top` | 0.667% | 0.487% |

最大结构 RMSE **1.117%** < 2.0%，`diff.py` 退出码 0、**通过**；九张在 0.254%–0.487%，`corner` 残留集中在水面掠射角与标注文字边缘。同口径 r149 重拍与 v3.0 最大差 0.849%（多数机位 0.000%），说明差异来自引擎而非基线噪声。配套检查：`file://` 直开无错误浮层、`node --check js/*.js` 全过、`search-check.js` 83/83、`stats.js` 词条与匾额数不变（JS 15111 → 15197 行）。

### 三条「保留 r149 语义」的补丁，删之前先读这里

| 补丁 | 抵消的变化 | 移除条件 |
| --- | --- | --- |
| `renderer.js` `restoreLegacyBumpScale()` | r158 给 bump 导数加 `normalize()`，瓦垄出现成片竖条纹 | 按新语义重调 `bumpScale` 后删除，并重拍十机位基线 |
| `debug.js` `LEGACY_RNG_LEAD = 128` | `generateUUID()` 随机数消耗差额 | 换 vendor 时重测 `textures-start` 填新差值（不是删掉） |
| `water.js` `rawColor()` | 颜色管理默认值变化 + 自定义 shader 不做输出编码，护城河压暗约 10/255 | 给水面 shader 补 `colorspace_fragment` 编码并按线性值重调 uniform 后删除 |

另外 `renderer.js` 的 `LIGHT_SCALE = Math.PI`、逐材质显式 `envMap` 是 r155 / r163 的语义迁移，同属「画面不变」的一部分。迁移清单与取舍见 `CHANGELOG.md`「引擎升级 r187」、`AGENTS.md` 第六节。

---

## 九、一键验证与发版

前面讲单个脚本怎么调；发版时按什么顺序调，入口是 `tools/verify.sh`。它把 [ROADMAP.md](../ROADMAP.md) 变更控制章节的发版清单变成一条命令，分层执行：

```bash
tools/verify.sh                # 静态档：node --check / 加载顺序 / stats / search-check / 文档数字 / vendor
tools/verify.sh --browser      # 追加 pick / v24 / v25 / entry / cards / tour / deepLink / lod / detail / env / quality×2 / cinema / cinemaFallback + file:// 直开模拟 + rng-check
tools/verify.sh --visual       # 再追加十机位 RMSE、E12 定点序列（混合 + 硬切对照）、E14 低配十机位白屏检查
tools/verify.sh --verbose      # 打印每项完整输出
DIFF_PY=/tmp/venv-pillow/bin/python tools/verify.sh --visual   # pillow 只在临时 venv 里
```

静态档不需要浏览器与 GPU；浏览器档依赖本机 Chrome；视觉档还依赖 ANGLE Metal 与 pillow（缺了标 `[SKIP]` 并写明原因，不静默放过；用 `DIFF_PY=` 指向临时 venv 的 python）。单个探针的看门狗默认 150 s（v3.2 新增两个探针后 90 s 偶发超时，可用 `PROBE_WATCHDOG=` 覆盖）。任一项失败即以非零码退出。

**v3.3 新增的两个量化检查**都在 `tools/visual-check.py`（同样用 `DIFF_PY` 的 python 跑）：

- `blend <mixed_dir> <hard_dir>`：E12 在 `dayT=0.18` 档边界两侧各取 5 个定点（`t = 0.3332 … 0.3468`），混合档与 `?noblend=1` 硬切档同一渲染配置。判据不是「差越小越好」（时间轴在动，天空本来就在变），而是**硬切序列出现单步阶跃、混合序列不出现**：要求硬切最大相邻差 ≥ 中位数 ×1.8，且混合最大相邻差 < 硬切最大值 ×0.75。
- `white <dir>`：E14 低配十机位，逐张查均值 / 标准差 / 体积，排除白屏、黑屏、纯色与加载页。

`verify.sh --visual` 现在会出 30 张图（十机位 + 5 混合 + 5 硬切 + 10 低配），比 v3.2 慢约三倍；只想快验静态与探针时用 `--browser`。

| 脚本 | 作用 | 失败时 |
| --- | --- | --- |
| `check-load-order.js` + `load-order.json` | 比对 `index.html` 的 36 个 `<script>`、19 条依赖规则、`js/` 下不得有未登记模块 | 调换顺序或漏挂模块直接失败，不用等白屏 |
| `check-docs.js` | 用 `stats.js --json` 校验 AGENTS.md / README.md 的关键数字 | 指出漂移的文件与行号 |
| `rng-check.js` | 读 `?seed=1` 下的 `window.__marks`（14 个检查点 × `__rng` 计数），对存档逐位比对；`--record` 重录 | 指出**哪一段**开始漂，而不是只说 RMSE 超阈值 |
| `vendor-build.sh --check` | 离线校验 MIT banner / REVISION / IIFE / sha256 / 字节数 | vendor 被手改或版权头丢失 |
| `vendor-build.sh --build [版本] [--apply]` | 重建 vendor，默认 dry-run 不动仓库 | 同版本重建正文不一致时提示检查 esbuild 版本 |
| `dist.sh <tag>` | 白名单打离线 zip，附 MANIFEST 与 sha256 | 混入 `tools/` 或基线 PNG |
| `release.sh <tag>` | 验证 → 人工检查关卡 → 打包 → 本地 annotated tag | 工作区不干净、tag 已存在或验证失败 |

**人工验收不会被自动通过**：`release.sh` 在验证之后停下，列出 A1 / A5 / `file://` 直开三项要求交互确认（或显式 `--confirm-manual`），并在 tag message 如实记录「按人工检查处理，未由自动化闭环」。清单与记录栏见 [release-checklist.md](release-checklist.md)。脚本只打本地 tag，不 push、不发布。

发版顺序：改完代码 → `tools/verify.sh --visual` → 提交 → `tools/release.sh <tag>` → 由维护者决定是否 `git push origin main --tags`。`dist/` 已在 `.gitignore`，打包不污染工作区。
