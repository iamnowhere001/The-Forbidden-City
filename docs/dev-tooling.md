# 开发工具与截图回归

> 适用版本：v3.0（引擎 Three.js r187）。只讲“怎么验”，不讲架构与产品。
> 架构见 [architecture.md](architecture.md)。

---

## 一、截图回归是什么

这个项目没有单元测试，渲染改动的客观依据只有一条：**同一批机位、同一随机种子，改动前后逐像素比对**。

工具链两个脚本：

| 脚本 | 作用 |
| --- | --- |
| `tools/shot.sh` | 自起静态服务器，用无头 Chrome 逐机位出图 |
| `tools/diff.py` | 比对两个目录的同名 PNG，输出 RMSE 与差异图 |

---

## 二、基本流程

```bash
# 1. 给当前代码出图（务必带 seed，脚本默认已加）
#    当前基线口径是 Metal；SwiftShader 旧基线不能跨后端逐像素比
ANGLE=metal STILL=1 BUDGET=4000 NOSANDBOX=1 WATCHDOG=120 tools/shot.sh tools/after/head

# 2. 与当前对照基准比（tools/baseline/v3.0/，十张）
tools/diff.py tools/baseline/v3.0 tools/after/head --map /tmp/diffmap

# 3. 看差异图，确认只出现在预期位置
open /tmp/diffmap
```

**判据**：数值不是唯一标准。预期内的改动（例如只改了水面）应当表现为“差异集中在固定区域”；如果差异散布全图，先怀疑随机种子或加载未完成。

---

## 三、`shot.sh`

```bash
tools/shot.sh [输出目录] [名称:查询串] ...
```

不带参数时输出十机位到 `tools/shots/`：

```
capital overview axis taihe close inner garden shenwu top corner
```

自定机位与查询串：

```bash
tools/shot.sh tools/after/v2.2 "corner_dusk:view=corner&time=dusk"
tools/shot.sh out "corner:view=corner&still=1#1500"     # # 后为该张的虚拟时间预算（ms）
ROOT=/path/to/old-copy tools/shot.sh tools/baseline/v2.0  # 给旧代码目录截图
```

### 夜景与天候出图

`?time` 现在是 0/1 深夜、0.25 日出、0.5 正午、0.75 日落。夜景区间是 `t < 0.25` 与 `t > 0.75`，用 `time=night` 直接取 `t=0`。

```bash
# 夜景：星空、月轮、宫灯、窗纸
tools/shot.sh tools/after/night \
  "overview:view=overview&time=night" \
  "axis:view=axis&time=night" \
  "garden:view=garden&time=night"

# 三套天候（各出九机位，或只出三张代表机位）
tools/shot.sh tools/after/snow "axis:view=axis&weather=snow" "overview:view=overview&weather=snow"
tools/shot.sh tools/after/rain "axis:view=axis&weather=rain"
tools/shot.sh tools/after/autumn "axis:view=axis&weather=autumn"
```

天候粒子在 `still=1` 下位置固定，但不影响 `seed=1` 的确定性：粒子随机数走独立 LCG，不消耗 `Math.random`，所以同一 `seed` 下几何与贴图仍可复现。

### 阴影模式

`shot.sh` 不需要额外参数：页面检测到 SwiftShader 会自动用 `PCFShadowMap`（硬边），否则用 `PCFSoftShadowMap`。若要在真机上复现截图效果，加 `?shadow=hard`。

### 京师视野扩大后（v2.4）

场景从 1.5 km 扩到 8 km，SwiftShader 下一帧要几秒，九机位跑不完。本机切 Metal 后端：

```bash
ANGLE=metal NOSANDBOX=1 tools/shot.sh tools/after/head "overview:view=overview&still=1"
```

- `ANGLE=metal` 用 GPU 后端，出图快十倍以上；**不能和 SwiftShader 基线跨后端对比**。
- `NOSANDBOX=1` 只在 WorkBuddy 沙箱里需要；普通终端可以不加。
- `capital` 已加入默认机位；`overview` 现在取皇城 + 内城。
- 截图 URL 会自动带 `nofade=1`，加载层直接隐藏（0.9s CSS 淡出不跟虚拟时间）。

### 可调环境变量

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `ROOT` | 脚本上一级目录 | 页面根目录，给旧快照截图时用 |
| `CHROME` | 自动探测 | macOS 常见路径 + Chromium + Edge |
| `SIZE` | `1600,1000` | 视口尺寸 |
| `BUDGET` | `6000` | 单张虚拟时间预算（ms） |
| `WATCHDOG` | `170` | 单张墙钟超时（秒） |
| `MIN_BYTES` | `100000` | 小于此体积判为加载页 |
| `STILL` | `0` | `1` 时额外冻结相机与云层 |
| `SEED` | `1` | `1` 时追加 `?seed=1` |
| `CHECK` | `1` | `1` 时先 `--dump-dom` 预检 JS 错误 |
| `REUSE` | `0` | `1` 时复用已运行的服务器 |
| `ANGLE` | `swiftshader` | 渲染后端；`metal` 走本机 GPU |
| `NOSANDBOX` | `0` | `1` 时给 Chrome 加 `--no-sandbox` |

### 脚本已经处理的事

1. **自起服务器并带 `--protocol HTTP/1.1`**。python 默认 HTTP/1.0，Chrome 复用连接会被抢断，一半脚本报 `ERR_CONNECTION_RESET`，截出来是加载页，而服务端日志全是 200。
2. **`--dump-dom` 预检**。页面有 JS 错误时提前退出，不浪费一轮出图。
3. **体积闸门**。加载页固定约 22 KB，正常场景图 1.6–2.1 MB，小于 100 KB 直接判失败。
4. **串行执行**。同一时刻只允许一个无头 Chrome，共用 profile 会互相打架。
5. **看门狗**。Chrome 偶尔不退出，单张超时后强杀并记为失败。

---

## 四、必须知道的坑

| 坑 | 现象 | 原因与对策 |
| --- | --- | --- |
| 不加 `--seed=1` | 同一版本连拍两次 RMSE 也有 3%–4% | 贴图与树木散布用 `Math.random()`；固定种子后降到 0.01% |
| 加 `--disable-gpu` | 页面停在“起 基” | WebGL 上下文创建失败。软渲染要的是 `--use-angle=swiftshader --enable-unsafe-swiftshader` |
| `corner` 机位出不来 | 100 s 超时也不出图 | 满屏几何，动画开着等不到稳定帧。加 `still=1` 并把预算降到 `#1500`，看门狗给到 300 s |
| 多个 Chrome 并行 | 产出 22 KB 假图 | profile 冲突。串行跑，或每张换 `--user-data-dir` |
| 服务器用 HTTP/1.0 | 页面卡在加载层 | 见上，必须 `--protocol HTTP/1.1` |
| 新界面用 `opacity` / `visibility` 淡出隐藏 | 虚拟时间截图里半透明旧界面被截进画面 | CSS 过渡不跟虚拟时钟走；这类切换一律用 `display:none`（v2.4 的面板与漫游 UI） |
| 一次排多张重机位 | 命令被系统终止，一张都没出 | 无头 Chrome 逐张串行仍会累积负载；拆成单张跑、降 `BUDGET`，界面自查可 `CHECK=0` |
| LOD 用 `scene.remove` 隐藏建筑 | `pick` 一次掉 12 条，位置全在原点 | 六宫这类几何已在世界坐标、Group `position` 为 0，摘出场景会丢世界变换。改用 `visible=false`（Raycaster 不检查 visible） |
| 只核对天候的材质色 | 雨天的天还是蓝天 | `renderer.setSun` 读 `GG.weather.tint`，v2.6 之前没导出；用 `probe.sh water` 看 `skyTop` 是否变化 |

`?still=1` 冻结的是：相机、导览推进、昼夜流转、云层与水面动画。它是截图确定性的基础，不是“暂停按钮”。

---

## 五、`diff.py`

```bash
python3 -m venv /tmp/venv-pillow
/tmp/venv-pillow/bin/pip install pillow
/tmp/venv-pillow/bin/python tools/diff.py tools/baseline/v3.0 tools/after/head --map /tmp/diffmap
```

pillow 不进项目依赖，用临时虚拟环境即可。

| 参数 | 作用 |
| --- | --- |
| 位置参数 1 | 基线目录 |
| 位置参数 2 | 待测目录 |
| `--max-rmse 2.0` | 结构 RMSE 上限（%，默认 **2.0**），超过即判失败 |
| `--scale 8` | 结构 RMSE 的降采样倍数（默认 8，即 1/8） |
| `--map DIR` | 输出差异放大 8 倍的图，用于定位 |

每张图输出**两个数值**：全分辨率 RMSE（参考用）与降采样 1/8 后的**结构 RMSE（判定用）**。
场景贴图是运行时程序化生成的，同版本连拍全分辨率也有 3%–4% 噪声；降到 1/8 后纹理颗粒被平均掉、
结构与明暗关系仍保留，噪声约 0.8%，所以判定只卡结构值。任一机位超过 `--max-rmse` 即打印「未通过」
并以退出码 1 结束，可直接挂进提交前检查。经验判据：

| 改动类型 | 预期结构 RMSE |
| --- | --- |
| 纯重构、无视觉变化 | ≤ 0.01% |
| 只改局部（水面、某个界面元素） | 差异集中在固定区域，diff map 可解释 |
| 改了光照、雾、色调映射 | 全图变化，必须逐张人眼确认 |
| 引擎升级这类「画面不该变」的改动 | 全部 < 2.0%，且最大项能解释（r187 实测最大 1.117%） |

**数值不是唯一标准**：阈值会放过“看起来变了但数值很小”的回归，也会把“预期内的大改”误判为失败。
`--map` 的差异图必须人眼确认差异只落在预期位置；需要更大容差时临时调 `--max-rmse`，不要改默认值。

---

## 六、基线规范

- 目录命名与 tag 一致：`tools/baseline/<tag>/`。
- 文件命名与机位 id 一致：`overview.png`、`corner.png`……
- 每个基线必须与当时默认机位数一致、**一张不缺**才可用于回归（v2.4 起是十张；v2.1 及以前是九张）。缺图的基线只能做单机位对照。
- 截图必须带 `?seed=1`；给旧代码截图时通过 `ROOT=` 指向对应快照目录。

### 当前基线状态

| 基线 | 张数 | 状态 |
| --- | --- | --- |
| `v0.9` | 9 | 完整 |
| `v1.2` | 9 | 完整 |
| `v2.0` | — | 未归档。当时只出了 2 张（`axis` / `taihe`），不足以做回归，已移出仓库；需要时按下面的 `worktree` 方式从 tag 重建 |
| `v2.1` | 7 | 缺 `overview` / `close`；作为 v2.2 的对比基准时缺两张 |
| `v2.2` | 1 | 只有 `taihe.png`（2026-11-03 单张自查），**不构成完整基线**。v2.2 改了时间轴与阴影模式，v2.1 的图与新代码不再可比 |
| `v2.3` | 0 | 未生成 |
| `v2.4` | **10** | **完整**。Metal 后端，统一 `seed=1`、`nofade=1`、`still=1`、`time=noon`、`BUDGET=4000`；`CHECK=1` 预检通过，十张全部 >1.2 MB。与 SwiftShader 旧基线不可逐像素比 |
| `v2.5` | 0 | 未归档。v2.5 只改界面与数据，工具条新增「标注 · 全部」按钮让 `v2.4` 十张的**界面区域**不再逐像素可比（B24）；渲染区域仍是有效参考 |
| `v3.0` | **10** | **完整，当前对照基准**。Metal，`seed=1` / `nofade=1` / `still=1` / `time=noon` / `BUDGET=4000` / `CHECK=1`，十张 1.2–2.1 MB。与 v2.9 的差异包含外金水河延到 520 m 与三孔水关、千步廊 288 间柱列、皇城 T 字外郛、下马碑刻字，以及 `blocked()` 改动后河带附近的胡同重排；不能逐像素比。南轴近景另见 `tools/after/b31-b34/` 八张 |
| `v2.9` | 10 | 完整，历史对照。Metal，`seed=1` / `nofade=1` / `still=1` / `time=noon` / `BUDGET=4000`。与 v2.8 的差异包含天安门城台加厚到 72 × 40、外金水河与七桥、千步廊拉长到 410 m、大清门南移到 1372、衙署院落，不能逐像素比 |
| `v2.8` | 10 | 完整，历史对照。Metal，`seed=1` / `nofade=1` / `still=1` / `time=noon` / `BUDGET=4000`。与 v2.7 的差异包含工字形三台、午门南移后的南轴、雁翅楼长庑、四角与坛庙院落，不能逐像素比 |
| `v2.7` | 10 | 完整，历史对照。Metal，`seed=1` / `nofade=1` / `still=1` / `time=noon` / `BUDGET=4000`。与 v2.6 的差异包含城墙厚度与垛口、端门南移后的南轴、内金水河石渠、朝房与文华/武英院墙，不能逐像素比 |
| `v2.6` | 10 | 完整，历史对照。Metal，口径同 v2.4（`seed=1`、`nofade=1`、`still=1`、`time=noon`、`BUDGET=4000`、`CHECK=1`）。与 v2.4 的差异包含远景 LOD、天候色调与近景斗拱，不能逐像素比 |

**引擎升级的验收产物**：`tools/after/r187-final/` 十张（2026-11-07，Three.js r149 → r187），
用与 v3.0 完全相同的口径出图、再对 v3.0 比对，最大结构 RMSE **1.117%**、**通过**。
它是 `after` 验收快照，**不是新基线**：不新建 `tools/baseline/r187/`，v3.0 继续是当前对照基准。
命令、逐机位数值与兼容补丁见第十节。

> **重要**：v2.2 把 `t` 的语义从“日出到日落”改成“深夜到深夜”，同一 `?time=0.5` 仍是正午，但 `time=0.9` 从“接近日落”变成“入夜”。跨 v2.1 / v2.2 对比截图时必须显式写 `time=noon`，不要用默认值碰运气。
>
> 另外 v2.2 新增宫灯与窗纸自发光，即使 `time=noon`（强度为 0）也新增了 16 组实例几何，与 v2.1 的差异不可能只落在“预期位置”。v2.2 的基线应重新生成，不与 v2.1 逐像素对比。

v2.1 的七张来自 2026-10-19 的回归出图（`tools/shots/post/`），单独截 `overview` 与 `close` 时无头 Chrome 在软件渲染阶段被系统终止，未完成。**如果只为 v2.2 建立回归基准，不必补这两张**：v2.2 的时间轴、阴影与几何都变了，应当直接生成 `tools/baseline/v2.2` 九张。

```bash
tools/shot.sh tools/baseline/v2.2
```

单版基线约 15 MB。仓库只保留“最近一个完整基线 + 两个历史基线”，更早的按需从 tag 重新生成，不长期堆积。

### 从旧 tag 重建基线

```bash
git worktree add /tmp/palace-v2.0 v2.0
ROOT=/tmp/palace-v2.0 tools/shot.sh tools/baseline/v2.0
git worktree remove /tmp/palace-v2.0
```

用 `worktree` 而不是 `checkout`，避免把当前未提交的改动带走。

---

## 七、事实统计与纯函数自测

文档里的词条数、挂载数、匾额数一律由脚本生成：

```bash
node tools/stats.js            # markdown 表格，可直接贴进 README
node tools/stats.js --json     # 机器可读
node tools/stats.js --plaques  # 列出全部显式匾额
```

改了 `info.js` 或 `palace.js` 的建筑挂载后跑一次，再同步 README 的“当前状态”表。这是防止文档数字再次漂移的唯一手段。
`--json` 里的 `guided` 块（v2.5 起）统计导览路线 / 站点、清单组 / 条目、被点名词条数与未点名列表，
数据来自 `js/data/tour.js` / `quests.js` / `eras.js`，README 的「引导覆盖」一行只从这里取。

搜索与导览的数据规则用另一个脚本兜底：

```bash
node tools/search-check.js
```

**83 条断言**，覆盖：

- 拼音命中（`taihe` / `thd` / 中文）、分类与年代过滤、组合条件
- **搜索增强**（v2.5）：正文检索、模糊音归一等价类（`zh`≡`z`、`n`≡`l`、`in`≡`ing`）、
  中文错字 / 拼音漏字 / 相邻字母换位、命中四级 score、无意义串不误命中
- 五条导览线：站名都有词条、双语字幕、站数 8–16、只走有实体的词条（区域词条会被拦）
- `py` / `pyi` 是否补齐、`rel` 引用是否悬空
- **探索清单**：组 id 唯一、第一组 10 项、每组 5–15 项、info key 不悬空不重复且有实体、双语齐全、`Quests.progress` 边界
- **朝代对比**：`initial` 合法、差异条目都有词条 / 年代 / 双语说明 / 依据、按词条名不重复、明清两种说明不同
- **引导覆盖**：除无实体的区域词条外，全部词条被导览 / 清单 / 朝代点名

搜索断言直接 `require('../js/search.js')`，与 `ui.js` 用的是同一份 `GG.search.match`，**不要在测试里另写一套匹配逻辑**。
改 `info.js` 的拼音、`data/tour.js` 的站点、`data/quests.js` / `data/eras.js` 或 `js/search.js` 后必跑。
失败会以非零码退出，可以挂进提交前检查。

---

## 八、运行时探针

截图只能证明“画面变了”，证明不了“点得到”。`tools/probe.html` 把主页面装进同源 iframe，
等 `window.__dbg` 就绪后在**页面内部**跑断言，结果写进 DOM，由 `--dump-dom` 读回：

```bash
tools/probe.sh pick     # 逐个建筑近距离投影 + 拾取，报告未命中项
tools/probe.sh layers   # 实例化图层：谁在渲染、数量、包围盒
tools/probe.sh stats    # mesh / 实例 / 三角形 / draw call 总量
tools/probe.sh water    # 水面材质自检：新版着色器是否加载、uniform 是否被写入
tools/probe.sh city     # GG.city.stats：四合院与街巷规模
tools/probe.sh v24      # 探索清单 / 朝代对比 / 第一人称的 27 项端到端断言
tools/probe.sh v25      # 搜索 / 标签分组 / 深链 / 无障碍的 27 项断言
tools/probe.sh lod      # 远景 LOD：块数、各机位切换数、draw call、REG 是否仍在
tools/probe.sh deepLink "q=weather%3Dsnow%26era%3Dming%26quest%3D1%26labelgroup%3D%E4%B8%9C%E8%B7%AF"
                        # 第二个参数透传给 iframe，验证 URL 状态回读（5 项）
```

`v24` 走真实 DOM：点清单条目验证「已阅 → 勾选 → 一次性完成提示 → 可关闭」、
切朝代验证面板文案与信息卡差异注记、进漫游验证碰撞盒 / 位移 / 抬头看匾 / 退出后的 orbit 反算，
最后检查 `GG.errors` 为空。改这三块交互后先跑它，比截图更能证明「点得到」。

`v25` 用 `input` 事件驱动真实搜索框，验证正文 / 模糊音 / 错字命中、四级排序、零结果播报、
命中标签高亮与 `tabIndex` 分组；再调 `__dbg.viewLink()` 检查深链参数，最后验证 sr-only 摘要。
`deepLink` 的 `q=` 值必须把 `&` 编码成 `%26`、`=` 编码成 `%3D`，否则会被 `probe.sh` 拆成外层查询参数。

`pick` 用的是页面自己的 `picker.pickAt`，与真实点击同一条路径；相机被搬到每个建筑
斜上方 3.2 倍半径处，避免远景射线被前景挡住造成的假阴性。

**为什么探针里不测帧率**：探针依赖 `--virtual-time-budget`，虚拟时钟下 `requestAnimationFrame`
与 `performance.now()` 一起被加速，读数没有意义。帧率请用第九节的 `tools/fps-bench.js`
（CDP 连真实运行的 Chrome，按墙钟采样），不要用 `tools/probe.sh fps` 的 fps 数字。

**探针必须在结束时掐掉 iframe 的 rAF**。`--virtual-time-budget` 只在页面空闲时才推进
虚拟时钟，而主循环每帧吃掉 16 ms 虚拟时间；场景变重之后一帧要几十毫秒，预算迟迟用不完，
`--dump-dom` 就一直不返回（表现为探针"卡死"、看门狗报警）。`probe.html` 的 `finally`
里把 `requestAnimationFrame` 换成立即返回的空函数，时钟立刻走完，一次探针从 100 s 降到 3 s。

`window.__dbg` 由 `app.js` 在布局完成后挂出（`stage` / `orbit` / `registry` / `picker` /
`labels` / `views` / `ui` / `quests` / `eras` / `fps` / `lod` / `viewLink` / `setLabelGroup` /
`updateSceneAlt` / `GG` / `THREE`），只在调试时使用，不参与渲染。

---

## 九、帧率基线（B16 / A2）

```bash
node tools/fps-bench.js                              # 可复现的工程基线（headless + Metal）
WINDOWED=1 VIEWS=capital node tools/fps-bench.js    # 可见窗口前台复核，单视图更稳
```

脚本用 CDP `Runtime.evaluate` 在页面内按**真实墙钟**采样 6 秒 rAF，不使用 `--virtual-time-budget`。
固定口径：ANGLE Metal、viewport 1600×1000 / dpr 1（CDP 强制，避免可见窗口被系统栏挤小）、
`seed=1&nofade=1&time=noon&still=1`、`resolutionScale=1.0`（`still=1` 同时冻结动态分辨率），
每个机位预热 1.8 s 后采样。>200 ms 的间隔视为窗口挂起并剔除，避免把系统调度误记成渲染变慢。

**当前基线**（`tools/baseline/fps-v2.6.json`，Apple M4 / Chrome 156 / 2026-11-05）：

| 机位 | fps | 平均帧时 | p90 | 最差 10% | draw call | 三角形 |
| --- | --- | --- | --- | --- | --- | --- |
| `capital` | 49.7 | 20.14 ms | 33.3 ms | 30.0 fps | 1465 | 2,641,857 |
| `overview` | 41.2 | 24.24 ms | 33.4 ms | 29.4 fps | 2743 | 3,549,586 |

v2.4 旧基线保留在 `tools/baseline/fps-v2.4.json`（capital 38.3 / 3146 call / 3.55 M tris，
overview 41.1 / 2731 / 3.33 M）。两版的差别来自远景 LOD（capital 走代理）、
天候 tint 修复与近景斗拱：`capital` +30% fps，`overview` 基本持平（近景几何 +22 万三角形）。

- 这是 **headless Chrome + ANGLE Metal** 的读数，用于同环境、同参数的前后对照，
  不是前台窗口里用户看到的帧率。前台复核用 `WINDOWED=1`；一次成功的前台采样
  （capital 38.3 / overview 41.3 fps）与 v2.4 表吻合，但可见窗口在本环境会被系统回收，
  连续运行经常失败，单视图分别跑更稳。
- 建新基线不要覆盖旧文件：`OUT=tools/baseline/fps-v2.7.json node tools/fps-bench.js`。
- **引擎升级 r187 的 A/B（2026-11-07）**：同场次对照 `capital` r149 42.4 → r187 44.1 fps、
  1918 → 1904 draw call；`overview` 35.7 → 36.7 fps、3207 → 3205。三角形计数少约 6% 是
  `renderer.info` 统计口径差异，十机位画面与拾取一致，未发现几何丢失。**headless 帧率差在采样噪声内，
  不覆盖 v2.6 存档基线、不作为性能结论**；详见 `CHANGELOG.md`「引擎升级 r187」。
- rAF 被 vsync 量化到约 16.7 / 33.3 ms，`p50` 常在 33.3、`p90` 33.4，属正常现象。
- **B16 原判据无法追溯**：ROADMAP 原写「T7.3 开工前记录、完成后同机位复测，降幅 ≤15%」，
  开工前那次没测。这份是 v2.4 完成后的基线，用于后续版本对照；不要拿 `v2.3` tag 的帧率跟它比
  ——两者相差五轮场景内容，差异无法归因给 T7.3。
- 改渲染 / 布局后重跑脚本，比较 `fps` 与 `calls` / `tris`；出现数百 draw call 或数十万三角形回退，
  按 AGENTS 第九节的性能预算处理。

---

## 十、引擎 vendor 重建与升级回归（r187）

这一节只讲「换 Three.js 版本时怎么验」，是 r149 → r187 那次升级留下的口径。
引擎升级的目标是**画面不变**：`tools/baseline/v3.0/` 拍在 r149 上，升级后仍拿它当基准，
不重拍、不新建 r187 基线。

### 重建 vendor（维护者离线执行，产物入库）

three.js 自 r160 起不再发布 UMD / 全局单文件，`build/` 只剩 `three.module.js` + `three.core.js`
（以及一个转出口的 `three.cjs`）。项目又必须 `file://` 双击 `index.html` 直开，不能用
`<script type="module">`（CORS），所以把官方 ESM **离线**打成一份 IIFE 挂到全局 `THREE`：

```bash
npm pack three@0.187.0 && tar xzf three-0.187.0.tgz          # 得到 package/
npx esbuild package/build/three.module.js --bundle --format=iife \
  --global-name=THREE --minify --target=es2019 \
  --banner:js='/** three.js r187 (0.187.0) | MIT | Copyright 2010-2026 three.js authors */' \
  --outfile=js/vendor/three.min.js
node --check js/vendor/three.min.js
```

三个硬约束：`--global-name=THREE`、`--format=iife`、**MIT 许可证头必须保留**（官方 LICENSE 全文嵌在文件头）。
⚠️ 曾用 `--legal-comments=none` 打包，把官方版权头弄丢了；改用 `--banner:js` 注入 LICENSE 全文，
并校验「去掉 banner 后的正文与旧产物逐字节一致」才替换入库。运行时不需要 esbuild / Node，
这是维护者离线重建 vendor 的动作，不是运行时构建链。

校验：`THREE.REVISION === 187`、导出 443 个符号；`WebGLRenderer` / `PMREMGenerator` /
`SRGBColorSpace` / `ColorManagement` / `Timer` / `InstancedMesh` / `ShaderChunk` 齐全。
升级版本前先读官方 Migration Guide，逐条对照 `js/renderer.js` 顶部注释。

### `?seed=1` 的随机流对齐

`js/debug.js` 用 LCG（种子 `20261018`）替换 `Math.random`，截图靠它复现贴图、树位与散布。
Three.js 的 `generateUUID()` 每次消耗 4 次 `Math.random`，引擎在初始化与构造对象时发出的 UUID
数量随版本变化，于是同种子下随机流会整体错位（r187 的 `garden` 结构 RMSE 一度到 5.490%）。

- 在 `GG.getTextures()` 入口打 `window.__mark('textures-start')`，分别量 r149 与新版
  的 `window.__rng`（`textures-start` 检查点）：r149 = 564、r187 = 436，Δ = **128**。
- 把差额填进 `debug.js` 的 `LEGACY_RNG_LEAD`，在 LCG 生效后先消耗这么多次
  `Math.random()`；用 `window.__marks` 复核 `layout-start` 到 `post-merge` 的所有检查点 Δ = 0。
- **不要改种子 `20261018`**，否则全部历史基线作废。`LEGACY_RNG_LEAD` 是相对旧版的差额，
  不是普适常数；再升级 vendor 时重测一次即可。

### r187 升级验收（2026-11-07）

```bash
ANGLE=metal STILL=1 BUDGET=4000 NOSANDBOX=1 WATCHDOG=120 tools/shot.sh tools/after/r187-final
python3 tools/diff.py tools/baseline/v3.0 tools/after/r187-final --map /tmp/diffmap-r187
```

口径：`seed=1` / `nofade=1` / `still=1` / `time=noon`，十机位，与 v3.0 完全一致。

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

最大结构 RMSE **1.117%** < 2.0%，`diff.py` 退出码 0、**通过**；九张在 0.254%–0.487%，
`corner` 的残留集中在水面掠射角与标注文字边缘。同口径 r149 重拍与 v3.0 最大差 0.849%
（多数机位 0.000%），说明差异确实来自引擎而非基线噪声。

配套检查：`file://` 直开无错误浮层、`node --check js/*.js` 全过、`tools/search-check.js` 83/83、
`tools/stats.js` 词条 98 / 挂载 97 / 匾额 85 不变（JS 15111 → 15197 行）。

### 三条「保留 r149 语义」的补丁，删之前先读这里

| 补丁 | 抵消的变化 | 移除条件 |
| --- | --- | --- |
| `renderer.js` `restoreLegacyBumpScale()` | r158 给 bump 着色器导数加 `normalize()`，`bumpScale` 不再随 UV 尺度变化，瓦垄出现成片竖条纹 | 按新语义重调 `bumpScale` 后删除，并重拍十机位基线 |
| `debug.js` `LEGACY_RNG_LEAD = 128` | `generateUUID()` 随机数消耗差额 | 换 vendor 时重测 `textures-start`，填新差值（不是删掉） |
| `water.js` `rawColor()` | 颜色管理默认值变化 + 自定义 shader 不做输出编码，护城河压暗约 10/255 | 给水面 shader 补 `colorspace_fragment` 编码并按线性值重调 uniform 后删除 |

另外 `renderer.js` 的 `LIGHT_SCALE = Math.PI`、逐材质显式 `envMap` 是 r155 / r163 的语义迁移，
同样属于「画面不变」的一部分。所有补丁集中在 `renderer.js` 顶部、`debug.js`、`water.js`，
带失配告警，没有散进业务代码；vendor 本身是官方源码的纯打包产物，没有手改。
迁移清单与取舍见 `CHANGELOG.md`「引擎升级 r187」、`AGENTS.md` 第二 / 八节。

---

## 十一、一键验证与发版（v3.0 起）

前面的章节讲单个脚本怎么调；本节讲**发版时按什么顺序调**。入口是 `tools/verify.sh`，
它把 `ROADMAP.md` 变更控制第 3 条的清单变成一条命令，分层执行：

```bash
tools/verify.sh                # 静态档：node --check / 加载顺序 / stats / search-check / 文档 / vendor
tools/verify.sh --browser      # 追加探针 pick / v24 / v25 / deepLink / lod
tools/verify.sh --visual       # 再追加十机位出图 + 对 v3.0 基线做结构 RMSE 回归
tools/verify.sh --verbose      # 打印每项完整输出
```

静态档不需要浏览器与 GPU，任何环境都能秒级跑通；浏览器档依赖本机 Chrome；
视觉档还依赖 ANGLE Metal 与 pillow（缺了会标 `[SKIP]` 并写明原因，不静默放过）。
任一项失败即以非零码退出，可直接挂进提交前检查。

| 脚本 | 作用 | 失败时 |
| --- | --- | --- |
| `check-load-order.js` + `load-order.json` | 逐项比对 `index.html` 的 31 个 `<script>`；检查 14 条依赖顺序规则；`js/` 下不得有没登记的模块 | 调换顺序或漏挂模块时直接失败，不用等白屏 |
| `check-docs.js` | 用 `stats.js --json` 校验 AGENTS.md / README.md 里的关键数字 | 文档数字漂移时指出文件与行号 |
| `vendor-build.sh --check` | 离线校验 MIT banner / REVISION / IIFE / sha256 / 字节数 | vendor 被手改或版权头丢失时失败 |
| `vendor-build.sh --build [版本] [--apply]` | 重建 vendor，默认 dry-run 不动仓库；`--apply` 才替换并更新 `vendor.json` | 同版本重建正文不一致时提示检查 esbuild 版本 |
| `dist.sh <tag>` | 白名单打离线 zip，附 MANIFEST 与 sha256 | 混入 `tools/` 或基线 PNG 时失败 |
| `release.sh <tag>` | 验证 → 人工检查关卡 → 打包 → 本地 annotated tag | 工作区不干净、tag 已存在或验证失败时中止 |

**人工验收不会被自动通过**：`release.sh` 在验证之后停下，列出 A1 / A5 / `file://` 直开三项，
要求交互确认（或显式 `--confirm-manual`），并在 tag message 里如实记录「按人工检查处理，
未由自动化闭环」。清单与记录栏见 [release-checklist.md](release-checklist.md)。
脚本只打本地 tag，不 push、不发布。

发版顺序：改完代码 → `tools/verify.sh --visual` → 提交 → `tools/release.sh v3.0` →
由维护者决定是否 `git push origin main --tags`。`dist/` 已在 `.gitignore` 中，
打包不会污染工作区。
