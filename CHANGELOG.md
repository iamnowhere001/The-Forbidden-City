# 变更记录

> v2.4 – v3.0 各对应一个 git tag（v2.4 – v3.0 七段内容于 2026-11-07 一次发版为 `v3.0`）；**v3.1 – v4.0 于 2026-11-25 一次发版为 `v4.0`**，A1 / A5 / `file://` 直开三项人工记录栏仍空，由维护者在发版时以 `--confirm-manual` 声明按人工检查处理。记录“做了什么、放弃了什么、留下了什么”。
> 未完成计划见 [ROADMAP.md](./ROADMAP.md)，当前数字见 [README.md](./README.md) 的状态表。

---

## 清账：B40 / B41（工作区 · 2026-11-30 · 未打 tag）

- **B40**：删除 `buildings.js` 的 `createWall` 中无调用方的 `doubleCap` 分支（36 行，含注释），院墙压顶只保留现行两坡单道瓦顶路径；未改布局期对象创建数量与 `G.box()` 调用次数。
- **B41**：删除 `CONFIG.day.hemiGround`（从未被读取）；半球光地色仍由 `renderer.js` 的既有硬编码决定，夜景像素不变。
- **验证**：`tools/verify.sh --visual` **28 通过 / 0 失败 / 0 跳过**；十机位对 `tools/baseline/v4.2/` 结构 RMSE ≤ 2.0%；`?seed=1` 随机流 14 个检查点不变；JS 18170 → 18133 行，README / AGENTS 同步。

## 文档一致性复核（工作区 · 2026-11-30 · 未打 tag）

**主题**：只改文档与代码注释，不动运行时逻辑、几何与随机流；把「同一事实多个值」的残留对齐到当前工作区（v4.1 + 工程瘦身后）。

- **版本口径**：README 状态表「当前版本」由「最新 tag v4.0」改为「工作区 v4.1（未打 tag）+ 最新 tag v4.0」；AGENTS 头部与「未闭合口径 · 版本号」同步（原文仍写「已打 v3.0」）；CHANGELOG v3.10 由「进行中」改为「已并入 v4.0」。
- **数值口径**：README「规模」由 v3.3 的 1905 / 3205 改为 v4.1 的 884 / 1386（三角形 2 778 556 / 3 744 211、3 310 501 / 2 519 935）；v4.1 降幅由「54%–58%」修正为「约 49%–58%」（`top` 2257 → 1161 实为 48.6%）；README 的 v3.1 / v3.2 / v3.3 三条历史帧率行移出状态表（内容已在 dev-tooling 第七节），只留存档基线与 v4.1 当前读数。
- **文档与注释**：阴影视锥文档 ±95 / 注释 ±90 统一为代码值 ±150（`CONFIG.quality.shadowCamera.minExtent`）；`config.js` / `detail-lod.js` 的「水平距离」改为「三维距离」，并同步最终实测 3339 → 1386、36.8 → 60.1 fps、RMSE 0.956%；`city.js` 的外城城门注释由「七门」改为「五门（模型不含东便门 / 西便门）」，与 README「十七座城门」（皇城 3 + 内城 9 + 外城 5）对齐。
- **事实修正**：`docs/content-guide.md` 太和殿匾额由「建极绥猷」改为「太和殿」并注明殿内匾；`docs/release-checklist.md`「当前验证矩阵 27 项」改为 28；`docs/accessibility.md` 的缩放说明改为「画布 `touch-action:none`，viewport 未禁止缩放」，并补 v3.9 / v4.0 / v4.1 的界面结论沿用；ROADMAP 的 A5 归档文件改为 `fps-v4.1-a5.json`，避免覆盖 headless 的 `fps-v4.1.json`。
- **基线命名**：dev-tooling 与 README / AGENTS 均注明 `v4.0` / `v4.1` / `v4.2` 基线目录是 v4.0 三期阶段快照名，与工作区版本 v4.1（细节分档）不是同一套编号；历史基线只按 tag 检出；单版基线体积按实测改为约 16 MB。
- **探针清单**：AGENTS / dev-tooling / accessibility 补 `detail`（及 AGENTS 的 `cinema` / `rng-check`），与 `verify.sh --browser` 的 15 项逐项对齐；`__dbg` 清单补 `detailLod` / `quality` / `tour` / `startPath`。
- **防回归**：`check-docs.js` 新增两条断言——README「当前版本」行必须包含 CHANGELOG 最新已完成版本；文档里的「当前验证矩阵 N 项」必须等于 verify.sh 实际项数。台账新增 B40（`doubleCap` 死分支）与 B41（`hemiGround` 未被读取），随后在同一轮关闭，见上一条清账记录。
- **验证**：`tools/verify.sh --visual` **28 通过 / 0 失败 / 0 跳过**（静态 6 + 浏览器 15 + 视觉 7）；十机位对 v4.2 基线结构 RMSE ≤ 2.0%；`tools/probe.sh city` 复核 1878 / 7904 / 597 与 README 一致。本次不改布局期对象创建数量，`?seed=1` 随机流不受影响。

## 工程瘦身与文档收口（工作区 · 2026-11-30 · 未打 tag）

**主题**：不碰一行运行时逻辑，把工作区从 **798 MB 降到 262 MB**（剩余 243 MB 是 `.git` 历史，本次未动），入库文件 **227 → 91**，并修掉三处「文档说 A、代码做 B」的矛盾断言。随机流、几何、画面零变化。

- **体积账**：源码只有 2.4 MB（js 1.5 MB + css 40 KB + docs 824 KB + html 15 KB），而工作区是 798 MB —— 入库的 227 个文件里 157 个是截图基线 PNG（`tools/baseline/` 十六个版本各十张，234 MB），另有两个本地截图根目录（`tools/after` 256 MB、`tools/shots` 84 MB）与一份过期的 `dist/v4.0` 包。**注意**：`.git` 历史里仍保留这些 PNG 的对象（约 236 MB），要真正削掉必须重写历史并强推远程，本次按「不动历史」处理。
- **截图出口统一**：`tools/shot.sh` 的默认输出由 `tools/shots` 改为 `tools/.shots`（已 gitignore），按版本建子目录、可整体清空；`tools/after` 与 `tools/shots` 两个近似目录不再并存。
- **基线收敛**：工作区与仓库都只保留当前对照基准 `tools/baseline/v4.2/` 十张。`v0.9` – `v4.1` 十五组从索引移除（`git rm --cached`，**历史与 tag 未动**），`.gitignore` 加白名单只放行 `v4.2`；需要跨版本对照时 `git checkout <tag> -- tools/baseline/vX.Y` 取回，命令写进 [docs/dev-tooling.md](docs/dev-tooling.md) 第四节。
- **过期产物下线**：`dist/forbidden-city-v4.0.zip`（2026-11-25 生成，人工三项未补验）移出工作区，由 `tools/release.sh` 按需重生成；空目录 `.screenshots/`、临时分享包 `.trae-html-share-packages/`、早期工具留下的 `.workbuddy-ai/memory/`（与 `.workbuddy/memory/` 同日期但内容不同）一并移出到项目外归档目录，未删除。
- **契约漏洞（真 bug）**：`js/flora.js` 自 v3.7 起就挂在 `index.html` 与 `tools/load-order.json` 里，但 `AGENTS.md` 的加载顺序段与模块职责表**一直没有登记**——`check-load-order.js` 只比对前两者，不看 AGENTS 文本，所以漂移了三个版本没人发现。已补进 AGENTS 与 `docs/architecture.md`，并给 `tools/check-docs.js` 新增断言「AGENTS 加载顺序段必须覆盖 index.html 的全部模块」（按 basename 核对，缺一个即失败；已做反向验证：临时删掉 `flora` 会报 `FAIL … 缺 1 个模块：flora`）。
- **文档自相矛盾**：`docs/content-guide.md` 的术语表写「盝顶 **否**，词条不得声称」，同页「已知内容问题」却写「盝顶已实现（v4.0 第 3 期）」；`docs/architecture.md` 写「屋顶实际支持 4 种…盝顶尚未实现」，与代码里 `style: 'lu'` 冲突。两处均按实现改正为 5 种（`hip` / `xieshan` / `gable` / `pyramid` / `lu`，盝顶只钦安殿可用）。
- **ROADMAP 归位**：按它自己「只写未完成」的规矩，删掉已完成的 v3.0 历史判断、v3.6 收口、v3.9 实现过程与 v4.0 三期明细（内容都在 CHANGELOG），只留产品原则、C9、宫城墙 / 四门坐标口径表、人工验收三项、台账、Backlog 与变更控制；节号变化已同步 AGENTS / CHANGELOG / `geo.js` 注释 / release-checklist 四处引用。`docs/audit-v3.4.md` 移入 `docs/archive/` 并加归档说明。
- **验证**：`tools/verify.sh` 静态档 **6 通过 / 0 失败 / 0 跳过**；`check-docs.js` 9 处数字 + 7 类基线断言全绿（含新增的加载顺序覆盖断言）；JS 仍 18170 行、词条 104、匾额 85 —— 本次不改任何布局期对象创建数量，`?seed=1` 随机流不受影响，无需重拍基线。

---

## v4.1 · 细节分档（工作区版本 · 2026-11-30）

**主题**：把远景里「一个像素都不到、却各占一次 draw call」的建筑碎件按距离收起来，帧率交给它，画面不动。不新增词条 / 机位 / 玩法，不改任何建筑几何。

- **先量再改**：用 GPU 计时器与分项 A/B 定位瓶颈 —— 标签 DOM 更新 0.08 ms/帧、拾取 0.01 ms、其余 JS < 0.2 ms，**JS 侧不是瓶颈**；`renderer.render()` 的 CPU 提交在 overview 机位 26.8 ms，占满整帧；降到 0.5× 分辨率反而更慢，说明不是填充率。真正贵的是 3339 次绘制。
- **碎件从哪来**：全场景 3983 个 mesh、2412 个顶点数 < 100，其中大部分是屋顶下的栏杆、斗拱、脊兽、匾额、窗棂。两遍静态合批（`optimizeStatics` / `mergeWorldStatics`）合不掉它们 —— 一建筑一材质，跨建筑合批会毁掉拾取与高亮。
- **为什么不接着用整块 LOD**：试过把 `lod.nearAll` 从 3200 降到 2600 让 overview 进代理，calls 3339 → 1814、fps 38 → 51，但**画面结构 RMSE 15%**：三海变色块、景山成平面、宫城屋顶全灰。代理是给 6 km 外看的，不是给全景这个距离。
- **做法**：新增 `js/detail-lod.js`（`GG.DetailLod`），布局与合并完成后遍历一次场景，按「最外层 `isBuilding` 组」归类碎件（顶点 < 100 为第一档，100–500 为第二档）。每帧按建筑到相机的**三维距离**判定档位：< 1000 m 全细节，≥ 1000 m 收起第一档；低配档阈值压到 600 m。只读遍历 + `visible` 赋值，**不新建任何 three 对象**；整座都是碎件的小亭 / 值房整座跳过，避免远景凭空消失；悬停 / 选中目标强制展开。地面、城墙、水面、树木没有 `isBuilding` 祖先，一律不动 —— 早期按顶点数一刀切隐藏时，地面方砖连片消失露白底（RMSE 15.3%），就是靠这条边界救回来的。
- **收益（`tools/baseline/fps-v4.1.json`，1600×1000 Metal）**：capital 1906 → 884 次绘制、overview 3339 → 1386、top 2257 → 1161、inner → 645、garden 473、shenwu 524；`renderer.render()` 提交耗时 overview **26.8 ms → 5.5 ms**、capital 5.98 → 4.33。除近景特写（axis / taihe / close 仍在 1800–2200 次，视距 130–540 m，本来就不该剔）外全部 60 fps。
- **画质**：十机位对 `tools/baseline/v4.2/` 最大结构 RMSE **0.956%**（overview，阈值 2.0%），近景机位 taihe 0.084% / close 0.070% / inner 0.053%；差异图确认差异只沿屋檐下缘分布，没有整块缺失。
- **随机流**：`node tools/rng-check.js` 14 个检查点逐位一致（末位 `first-frame-done = 5101848`，与 v4.2 快照相同）。
- **新增开关**：`?detail=0` 关闭细节分档（截图 / 帧率对照用）；`CONFIG.detail` 是距离与顶点阈值的唯一来源，`CONFIG.quality.presets.low.detailNearAll` 覆盖低配档。

**验证**：`tools/verify.sh --visual` **28 通过 / 0 失败 / 0 跳过**（新增 `detail` 探针：全景收起碎件 > 1500、draw call ≤ 1700、近景主体全细节、悬停全展开、建筑仍在 REG）；`check-load-order.js` 36 个 script；`check-docs.js` 9 处数字 + 7 类基线断言全绿；JS 18170 行。未打 tag，未生成 `dist/`。

---

## v4.0 · 史实细节修正（第 1–3 期 · 工作区版本 · 2026-11-25）

**主题**：只修「一眼可见的形制错误」与「词条 / 模型自相矛盾」，不新增词条、清单、导览线或玩法。三期全部完成，逐期范围与口径见本节下方表格。

- **词条口径（第 0 期）**：中和殿改「面阔、进深各三间，建筑面积约 580 平方米」；寿皇殿改「重檐庑殿顶，面阔九间」，方位由「景山东麓」改为「景山正北中轴」；乐寿堂改「黄琉璃瓦单檐歇山顶，面阔七间」；寿安宫改「黄琉璃瓦歇山顶」，改建年代由乾隆二十五年改为乾隆十六年；午门改「城台明三暗五」；端门改「五券门（明初三券，清康熙后五券）」；正阳门与内城 / 外城城楼改为「城台正中辟券门，灰筒瓦绿琉璃剪边」；咸安宫补「与寿安宫同址、官学后迁宝蕴楼」的时代注记。
- **城门瓦色与门洞（第 1 期）**：`createHall` 新增 `grayTile` / `blackTile` 两个材质分支，内城九门、外城五门（模型建五门，不含东便门 / 西便门）城楼改用灰筒瓦 + 绿瓦当，文渊阁改用黑瓦 + 绿脊；`createGateTower` 新增 `activeDoors`，城台只显示正中一座券门，但多余门洞**照建并 `visible=false`**，布局期对象数量不变。正阳门城台视觉尺寸改 95×32、城楼改 41×21，城墙缺口仍保持 100 m。
- **宫城形制**：中和殿改三间、24.15 m 见方；寿皇殿改重檐庑殿并加宽到 40 m；寿安宫改单檐；太和殿外檐匾额由「建极绥猷」改为「太和殿」（「建极绥猷」是殿内宝座上方匾）；乐寿堂按七间放大到 36×23 m；东西六宫院墙压顶由绿琉璃改为黄琉璃。
- **方位与布局（第 2 期）**：外西路按「慈宁宫 → 寿安宫 → 英华殿」的南北次序归位，慈宁宫花园移到慈宁宫以南并按实测改成 52×132 m；宁寿宫后区东西归位 —— 乐寿堂回中路养性殿以北、畅音阁改东路、乾隆花园移到西路西北角（48×160 m），符望阁 / 古华轩 / 禊赏亭 / 倦勤斋随园重排；景山五亭由原南北两座改回东西山脊（东起周赏、观妙，西起富览、辑芳）；瀛台从中海移回南海，原南湖小洲移到中海。只改坐标与院落尺寸，布局期对象数量不变。
- **形制补全（第 3 期）**：`createHall` 新增 `lu`（盝顶）分支，四坡收到矩形平顶、平顶压四周围脊、不设正脊与鸱吻，钦安殿改重檐盝顶（紫禁城现存唯一盝顶殿）；新增 `createCrossPavilion`，御花园万春亭 / 千秋亭改「上圆下方 + 四面抱厦」；`createHall` 新增 `storeys` 分支，畅音阁改三层楼阁（逐层屋身 + 两圈腰檐，顶层歇山）；符望阁改重檐攒尖；`createPavilion` 新增 `sides` 与 `blue` 参数，景山五亭按「中峰万春亭三重檐四角攒尖压黄瓦、内侧观妙 / 辑芳重檐八角攒尖压绿瓦、外侧周赏 / 富览重檐圆攒尖压蓝瓦」区分形制与瓦色。畅音阁词条 form 由「重檐三层攒尖顶戏台」改为「三层歇山顶大戏台」，与模型一致。正阳门箭楼 / 瓮城为可选项，本期未做。
- **随机流**：新增 3 个材质、城门门洞隐藏、中和殿立面由 5 间改 3 间、寿皇殿去山花、寿安宫去重檐、匾额换字，都会改变布局期 `generateUUID` 次数。已按第 1 期口径重录 `tools/baseline/rng-v4.0.json`（14 个检查点，末位 `first-frame-done = 5097703`）；第 2 期只改坐标与尺寸，14 个检查点逐位不变；第 3 期新增盝顶 / 上圆下方 / 三层楼阁等几何，重录 `tools/baseline/rng-v4.2.json`（14 个检查点，末位 `first-frame-done = 5101848`），`rng-check.js` 默认快照同步改指 v4.2。
- **基线**：第 1 期重拍 `tools/baseline/v4.0/`，第 2 期方位归位后重拍 `tools/baseline/v4.1/`，第 3 期形制补全后重拍当前基线 `tools/baseline/v4.2/`（`STILL=1 BUDGET=4000`，与 `verify.sh --visual` 同参）；v4.1 / v4.0 / v3.9 保留作历史对照。

**验证**：`tools/verify.sh --visual` **27 通过 / 0 失败 / 0 跳过**（静态 6 + 运行时 14 + 视觉 7），含 `pick` 无未命中、`file://` 模拟、`?seed=1` 随机流对账、十机位对 v4.2 新基线结构 RMSE ≤ 2.0%、E12 跨档无阶跃、E14 低配十机位无白屏。**已打本地 tag `v4.0` 并生成 `dist/forbidden-city-v4.0.zip`（未 push）；A1 / A5 / `file://` 真人记录栏仍空，发版时由维护者以 `--confirm-manual` 声明按人工检查处理，不据此宣称 P0 全绿。**

---

## v3.10 · 城门细节修正（工作区版本 · 2026-11-25 · 已并入 v4.0）

**主题**：按目视反馈修三处城防细节 —— 城台内侧没有门洞、登城台阶走向不合理、角楼凌空；随后按史料把登城台阶细化到「百级」。十机位仍沿用 v3.9 基线，随机流快照在台阶细部后重录为 v3.11。

- **双面门洞**：`createGateTower` 把贴在城台 +Z 面的黑色 `PlaneGeometry` 改成贯穿进深的薄 `BoxGeometry`，正反两面都成券洞；午门手写的五处门洞同样改为贯穿所在城台段。券脸仍只在朝外一面，与匾额同侧。从宫内看午门 / 天安门 / 神武门不再是一堵实墙。
- **登城台阶（走向）**：`ramps` 原沿进深（局部 Z）摆，会穿城墙、顶端离台侧 0.2 m；改为沿城墙方向从城内升至台侧，高端齐城台顶。新增 `cfg.ramps.side` 指定城内方位（天安门 -1、神武门 +1）。天安门马道长 38→24 m，与「72 + 2×24 = 120 m」口径一致。
- **登城台阶（形制，v3.11 追加）**：史料三处 —— ① 故宫博物院《马道》词条：「建于城台内侧的漫坡道，一般为左右对称」，表面陡砖涩脚（礓礤），便于车马上下；② 张雅平、范暄《紫禁城东华门马道的分析研究》（故宫博物院）实测东华门两侧两跑礓礤马道、中设缓台，上侧坡度约 12°、下侧约 13°，上口宽约 8.0 m / 下口约 6.1 m，两侧宇墙高 925 mm、厚 480 mm，并记午门 / 神武门部分礓礤已改成台阶；③ 天安门「东西两侧各有一条长达百级、供上下城楼用的梯道」。按③把 34 级粗台阶（天安门 0.43 m/级）细化为**百级**：踏面 0.24 m，天安门 100 级 × 0.146 m/级，神武门 92 级 × 0.118 m/级，补两侧 0.925 m 宇墙并保留垂带石。做法上，布局期仍造 34 级草稿（`G.stairsGeometry` 每级 3 次 new，直接改级数会让树位整批漂移），草稿标 `noMerge`；首帧 `__mark('first-frame-done')` 之后由 `GG.build.refineGateRamps()` 原位替换。不合批使布局期少 32 次随机数，已重录 `tools/baseline/rng-v3.11.json`。**取舍**：①的 12° 礓礤漫坡是另一类形制，没有把天安门的百级梯道误做成缓坡；随机流重录只影响合批计数，`scatterLayer` 及之前的检查点逐位不变，树位不漂。
- **角楼落地**：`defenses()` 把角楼 1.4 m 薄台座换成自地面起、与 9.9 m 城墙等高的 20 m 见方实心墩台，材质随城墙；Group 从 y=9.9 回到 y=0，楼身绝对标高不变。旧版台座比 8 m 厚的城墙宽一倍，外半圈悬在护城河上。

**验证**：`tools/verify.sh --visual` **27 通过 / 0 失败 / 0 跳过**（十机位对 v3.9 基线结构 RMSE ≤ 2.0%）；`rng-check` 末位 `first-frame-done = 5099343`（对 v3.11 新快照）。近景截图逐项目视确认门洞、百级台阶与宇墙、角楼墩台。**本版已并入 tag `v4.0`；A1 / A5 / `file://` 真人记录栏仍空，不据此宣称 P0 全绿。**

---

## v3.9 · 宫城城门与城墙接合（工作区版本 · 2026-11-25）

**主题**：堵住城门与城墙的实缝，把堞墙 / 门洞朝向统一到「朝城外」。只改坐标、尺寸与 `rotation.y`，不增删布局期几何；B38 在此关闭。

- **午门**：主体中心 z 493→480，面阔 100 m 正好填满南墙缺口 x∈[-50,50]；雁翅两翼伸到 z≈541。旧版中心与墙线错开 13 m，从太和门广场南望是两截。
- **神武门**：中心 z -462→-480 对准北墙线；城台 w 62→66 填满缺口 x±33，两侧不再各留 2 m 缝、纵向差 4.5 m。
- **B38 堞墙翻面**：`defenses()` 四面墙的 `ry` 由「南北 0 / 东西 +π/2」改为南 π / 北 0 / 东 -π/2 / 西 +π/2，`createWall({ rampart:true })` 的外侧（局部 -Z）从此一律朝城外。
- **门洞朝向**：西华门、长安右门由 +π/2 改为 -π/2，门洞朝城外；东华门、长安左门不变。
- **踩过的坑**：缩北墙缺口到 ±31 看似贴合 62 m 城台，实则两段墙各长 4 m → 多建垛口，`defenses` 检查点随机流 Δ48 后全线漂移。正解是缺口保持 ±33、把城台加宽到 66。四面墙的最终坐标与旋转口径记在 [ROADMAP.md](./ROADMAP.md) 第四节。

**基线切换**：午门 / 神武门位移让 `axis` 4.677% / `garden` 4.291% / `shenwu` 2.863% 超 2% 阈值（差异图确认只在两门本体），按 v3.4 / v3.8 先例重拍十机位 Metal 基线 `tools/baseline/v3.9/`，`verify.sh --visual` 与文档「当前基准」引用同步改指 v3.9；v3.8 保留作历史对照。

**验证**：`node tools/rng-check.js` 14 个检查点逐位一致（`first-frame-done = 5099375`）；`node tools/stats.js` 17590 行 JS；`check-docs.js` 9 处数字 + 7 类基线断言全绿；`tools/verify.sh --visual` **27 通过 / 0 失败 / 0 跳过**（十机位对 v3.9 新基线结构 RMSE ≤ 2.0%）。**A1 / A5 / `file://` 真人记录栏仍空，本版不宣称 P0 全绿、不生成 `dist/`、不打 tag。**

---

## v3.8 · 桥头机位与基线切换（工作区版本 · 2026-11-25）

**主题**：让默认浏览就能看到桥的近景细节，并为 v3.7 的视觉改动重拍回归基线。不改布局期随机流。

- `js/config.js` 的 `CONFIG.views` 新增 `bridge`（金水桥 / Bridges）：`p=[28,7,378]`、`t=[-4,1,340]`，桥头斜角把五座金水桥的栏杆、券洞、分水尖与太和门纵深放在同一画面。**不占数字键**（0–9 已满），从导航栏按钮或 `?view=bridge` 进入；按钮与键位映射仍从同一份 `CONFIG.views` 生成，views.js / app.js 零改动。README 机位表与键盘说明、无障碍文档的键盘说明同步。
- **基线切换**：v3.7 的树形 / 水面 / 桥券改动加 v3.8 的导航按钮布局变化，让十机位对 v3.4 的结构 RMSE 越过 2% 阈值（主因是右上角导航栏从 10 个按钮变 11 个，右对齐下整排左移）。按 v3.4 先例重拍十机位 Metal 基线 `tools/baseline/v3.8/`，`verify.sh --visual` 的 diff 目标与五份文档的「当前基准」引用同步改指 v3.8；v3.4 保留作历史对照。

**验证**：`tools/verify.sh --visual` **27 通过 / 0 失败 / 0 跳过**；十机位对 v3.8 新基线结构 RMSE ≤ 2.0%；`node tools/rng-check.js` 14 个检查点末位 `first-frame-done = 5099375` 逐位一致；`check-docs.js` 9 处数字 + 7 类基线断言全绿。**A1 / A5 / `file://` 真人记录栏仍空，本版不宣称 P0 全绿、不生成 `dist/`、不打 tag。**

---

## v3.7 · 园林与水面（工作区版本 · 2026-11-25）

**主题**：补「好看在哪」的感知层缺口。不改内容数据、不动机位与交互，只改草木形态、水面反射与桥券细节，全部守住 `?seed=1` 随机流与十机位基线。

**A · 树形与水岸点缀**

- `js/buildings.js` 的 `treeGeometries()`：松由等距四层锥改为层不等距、冠幅不等比、层心微偏，柏由等锥改为两段收分；冠缘用 `sin(角度)` 确定性扰动打破「圣诞树」轮廓。**geometry 创建次数仍是 9 个、零 `Math.random`**，14 个 `__mark` 逐位不变。
- 新增 `js/flora.js`：垂柳 69 / 竹 22 / 荷叶 58 / 菖蒲水草 50，共 **199 个实例**，落在内金水河两岸、御花园与慈宁宫花园水池、太液池岸、护城河内岸。独立 LCG、固定坐标；在 `first-frame-done` 之后由 `app.js` 调用 `decorate()`，**不进 REG、不挂 info/isBuilding**，拾取 / 标签 / LOD 一概看不见。
- 点缀随 `syncLOD()` 在视距 > `CONFIG.lod.nearAll` 时隐藏：`capital` 实测 draw call 1907（阈值 1910）、三角形 2 789 264（阈值 2 790 583），E11 性能闸门无回退。

**B · 水面与桥**

- `js/water.js`：反射段增加「方向性建筑反射带」——按反射向量水平方位混入暖色带，叠低频噪声打散，随菲涅耳增强、随雨夜衰减。**零额外 draw call、零贴图、零随机**；这是「全屏镜面倒影」被 v2.2 关闭后的折中，不产生二次渲染。
- `js/palace.js` 外金水桥：三孔券洞的半圆贴片换成 `RingGeometry` 券脸，中间透空可见桥身内侧与水面。保持每次调用 **12 次 geometry 创建**，随机流不变。

**B2 · 桥的近景细节（v3.7.1 追加，同版本）**

- `js/flora.js` 的 `bridgeDetails()`：在首帧后补内金水五桥与护城河四桥的近景细节——桥身侧墙（四个实墙墩 + 三道真透空孔，方石拼装）、孔顶暗色压条、桥头分水尖、桥面石缝；护城河桥的实心长条栏杆换成望柱 + 栏板。与草木同批，随 LOD 一起隐藏。
- 踩过的坑（都在代码注释里留档）：① `Shape.holes + ExtrudeGeometry` 挖孔在这版 three 里近景看不出，改用方石拼装；② 桥身若从 y=0 起会被 0.62 m 高的条石驳岸挡掉大半，改从驳岸顶 y=0.62 起；③ `RingGeometry` 券脸半径大于桥面净高会飘在栏杆上方穿帮，改为孔顶压条；④ 前两版点缀在内金水河折线岸用了固定 z 偏移，植物插进水里，已删——太和殿广场按史实施 cleared，不种树草。

**验证**：`node tools/rng-check.js` 14 个检查点末位 `first-frame-done = 5099375` 逐位一致。

**放弃**：真实镜面倒影（需整场景二次渲染，帧率降幅不可控）；桥身真开洞与逐叶几何（会改布局期 geometry 数量，必然挪 `?seed=1` 随机流，收益不足）；SSAO 接触暗部（r187 已移除 `PCFSoftShadowMap`，后处理级改动与画境管线耦合，本版不碰）。**A1 / A5 / `file://` 真人记录栏仍空，本版不宣称 P0 全绿、不生成 `dist/`、不打 tag。**

---

## v3.5 · 清账（**进行中** · 批次一 ～ 三已完成，批次四 C8 已完成，2026-11-13）

**主题**：清掉四版累积的工程债与文档债，让「改一处只需看一份文档、验一次只需跑一条命令」重新成立。
本版零行为变化、不新增内容、不重拍基线。任务表见 [ROADMAP.md](./ROADMAP.md) 第三节，
问题来源见 [docs/archive/audit-v3.4.md](docs/archive/audit-v3.4.md)。

### 批次一 · 零风险（已完成）

**D1 · 27 项文档漂移**

- **同一份文件自相矛盾**（最严重的一类）：`AGENTS.md:162` 把 `tools/baseline/v3.0/` 写成「当前对照基准」，
  而同文件 `:213` 写的是 v3.4；`README.md:9,13` 散文写「六组清单」，状态表 `:160` 写「7 组」。
  两处现在都以 `verify.sh` 与 `stats.js` 为准。
- 计数过时：`AGENTS.md:71` 的 `tour（5 线 59 站）/ quests（6 组 59 项）` → 61 站 / 7 组 65 项。
- 数据结构文档与代码不符：`docs/architecture.md:219` 的 `stops: [{ target, dwell, zh, en }]` 删掉 `zh`/`en`
  ——`data/tour.js` 只有前两个键，写了会被 `search-check.js` 拦。
- 版本头三份对齐：`architecture.md` v3.0 → v3.4，`dev-tooling.md` v3.3 → v3.4，`accessibility.md` 复核日期改 v3.4。
- `v3.0` 作「现行基准」的三处历史陈述（`architecture.md:103`、`dev-tooling.md:68,242`）加时间限定，
  改成「r187 升级当时以 v3.0 为基准，v3.4 已重拍并接替」。
- 「三版」→「四版」：README 两处、ROADMAP 三处、`release-checklist` 的合并声明、CHANGELOG 开头的元规则。
- 键位与 URL 语义按代码订正：`Enter` 不是全局键（拆出独立行）；`select` 必须配 `view`/`pos`
  （`app.js:924` 的 `if (qs && (qv || qp))`）；`start=1&era=ming` 会保留朝代态但**关闭朝代面板**
  （`startPath()` 无条件 `eras.close()`）。`architecture.md` 的加机位示例把 `key: 'q'` 换成 `'y'`
  （`q` 已被清单键占用），「数字键 1–9」改「0–9」。
- 低配档口径统一：README 已知限制补「极端软渲染仍走不完导览」，与 `AGENTS.md:216` 一致。
- `README` 的 `pick 101 条`自 v2.5 未更新，改为「断言 `miss=0`」；「对 v3.4 基线自比」改为不作回归证据
  （真证据是阶段 1 对 v3.0 的 1.552%）。
- 代码注释同步：`config.js` 日照语义改 v2.2 口径（`0/1` 深夜、`0.25` 日出、`0.75` 日落）；
  `index.html` / `quests.js` / `probe.html` 的「六组」改成不写死组数。
- 补 `release-checklist.md` 的 v3.4 验收段（25 项、v3.4 基线、无新增真人项）；
  v3.1 / v3.2 段落里的「17 项」保留并标注为当时口径。

**D2 · `check-docs.js` 从 8 条扩到 9 条数字 + 6 类基线断言**

原脚本只校验表格里的 8 处数字，`docs/*.md` 六份完全不在扫描范围，所以上述漂移能长期全绿通过。新增：

1. AGENTS 的导览 / 清单计数（`tour（N 线 M 站）/ quests（X 组 Y 项）`）。
2. 中文数字组数：`六组清单` / `清单六组` / `六个组头` 等五种句式，用中文数字转数值比对；
   `清单第三组`「完成一组清单」这类合法引用用 lookbehind 排除。
3. **基线路径唯一性**：从 `verify.sh` 提取 diff 目标，扫所有含「当前」且带 `tools/baseline/vX` 的行，
   要求版本一致；再校验目录存在且含 10 张 PNG。
4. 版本头：`适用版本：vX.Y` 必须等于 CHANGELOG 首条版本。
5. verify 项数：按 `静态档 / 浏览器档 / 视觉档` 三段数 `run` 与 `run_probe`，对齐 README 的「N 项（a + b + c）」。
6. 脚本数：`index.html` 的 `<script src="js/…">` 数 == `load-order.json` == 文档里的「31 个」。
7. 导览数据结构：`require` 一次 `data/tour.js`，断言每站键集合 ⊆ `{target, dwell}`，并检查
   `architecture.md` 的 schema 行不出现 `zh`/`en`。

这些断言在修复前能报出 15 处错，修复后全绿——「断言先于修复」是可复现的。

**D3 · 删 6 处死代码**

- `GG.REGISTRY = REG`：全仓 0 消费者，却被 `AGENTS.md:74,92` 与 `architecture.md:56` 当公开调试入口写进文档。
  三处文档同步改为「`GG.layout()` 返回建筑索引数组」（`window.__dbg.registry` 才是实际入口）。
- `GG.INFO = INFO` 自赋值：`const INFO = GG.INFO || {}` 意味着若 `data/info.js` 未先加载，
  这一行会把 `GG.INFO` 永久覆盖成空对象、104 条词条静默消失。删掉自赋值，改为加载期 `console.error` 告警。
- `tick()`（定义后从未调用，编排段内联了同样逻辑 6 遍）、`pathNS()`（0 调用）、
  `B`/`G` 两个 thunk（0 调用）、`GG.geo.mergeGroup`/`lerp` 两个导出（函数内部仍在用，只删导出键）。
- 顺带删掉 `GG.layout` 上方重复出现两遍的标题注释。

**顺带修掉一个验证基础设施缺陷（`tools/probe.sh`）**

连续跑探针时 `entry` 会稳定出现 2 项假失败：`首屏可见标注 visible=0`、摘要写「可见标注 0 个」
且带着上一轮的选中项。单跑永远复现不到，`verify.sh` 里必现。两个原因叠加：

- `probe.sh` 固定用 `/tmp/palace-probe`，上一轮 Chrome 的 crashpad / gpu helper 短暂持有该目录，
  `rm -rf` 删不干净就复用。改为每次 `mktemp -d` 独立 profile，`trap` 里连同进程一起清。
- `entry` 探针读 `labels.items[].visible` 时，主循环每 2 帧才 `labels.update()` 一次；
  连续跑时 GPU 初始化慢、rAF 还没推进到那一步，读到的是全 `false` 的初始值。
  改为断言前显式 `d.labels.update()` 一次——探针该测状态，不该测时序。

**批次一验证**：`tools/verify.sh --visual` **25 通过 / 0 失败 / 0 跳过**；十机位对 `tools/baseline/v3.4/`
结构 RMSE ≤2.0%（不重拍）；`search-check.js` 100 条；扩展后的 `check-docs.js` 全绿。
`file-check.js` 11/11。本批不动布局期几何，`?seed=1` 随机流不变。

### 批次二 · 抽重复（已完成，2026-11-13）

**C1 · 新增 `js/util.js`**

`esc()` 在 `ui.js` / `quests.js` / `eras.js` 各有一份**逐字节相同**的实现；已阅（`gg-visited`）与
清单完成态（`gg-quest-done`）的读取也是两份「只差键名」的 `try/catch` + `JSON.parse`。合并为
`GG.util.esc` / `loadSet` / `saveSet`，三个模块只留一行别名。

`quests.js` 用 `const esc = (s) => GG.util.esc(s)` 惰性取而不是直接赋值——`search-check.js`
会单独 `require` 本文件跑纯函数 `progress()`，那时 `util.js` 还没加载。加载顺序：`js/util.js`
排在 `i18n.js` 之后、`three.min.js` 之前，`load-order.json` 加 3 条依赖规则（现 32 个脚本 / 17 条规则）。

**C2 · `wallSeg` / `wallLine` 三份合一**

`city.js` 与 `tiantan.js` 的实现逐字节相同，`palace.js` 的 `defenses()` 又手写了第三份等价逻辑。
前两者收进 `GG.geo`（墙段布置原语），`palace.js` 保持原样——原因见下。

> **`palace.js` 不能合并**：`createWall` 的 `rampart` 墙外侧在**局部 -Z**，
> `GG.geo.wallLine` 对 z 向墙统一用 `-π/2`，而 `defenses()` 用 `+π/2`。两套朝向约定相反，
> 顺手「统一」会把堞墙翻到内侧——属视觉改动，不是零行为变化。
>
> 顺着这条线查出一个**既有缺陷**：`defenses()` 对南北墙不加旋转、对 z 向墙统一 `+π/2`，
> 于是**南墙（z=+480）与东墙（x=+376）的堞墙朝宫城内**，北墙与西墙正确。
> 记入 ROADMAP 的 B38：修复要重拍十机位基线，不塞进 v3.5。

**C3 · `pavePlane`**

`lawn` / `path` / `yardPave` 三份实现只差色号、UV 密度与 y 偏移（`/7` vs `/5` vs `/6`、
三个色值、`0.014` / `0.024` / `0.012`）。收成一个 `pavePlane`，三个薄封装保留原签名，调用点不动。
材质仍走 `groundMaterial` 的缓存、每次仍只建一个 `PlaneGeometry`，布局期对象数量与随机流不变。

**C4 · CONFIG 硬编码归位**

| 值 | 原硬编码处 | 改为 |
| --- | --- | --- |
| 窗纸暖光 `0xffb35c` | `buildings.js` 的 `MAT.lattice.emissive` | `CONFIG.day.windowGlow` |
| 雾色 `0xc3cdd8` | `water.js` 的 `uFogColor` 初值 | `CONFIG.fog.color` |
| 举折曲率 `1.55` | `geo.js` 的 `ridgeGeometry` 默认参数 | `CONFIG.roof.curv` |

`uSkyBottom` 仍是字面值并加了注释——它与雾色同值纯属巧合，运行时由 `Stage` 每帧经 `sync()`
用天空模块的 `skyBottom` 覆盖，语义不同，不该跟着雾色走。

**验证**：`tools/verify.sh --visual` **25 通过 / 0 失败 / 0 跳过**；十机位对 `tools/baseline/v3.4/`
结构 RMSE ≤2.0%（不重拍）；`search-check.js` 100 条；`check-docs.js` 9 处数字 + 6 类断言全绿；
`file-check.js` 11/11；`check-load-order.js` 32 脚本 / 17 规则。JS 16362 → **16355 行**

### 批次三 · 收敛边界（已完成，2026-11-13）

**C5 · DRS 从 app.js 搬进 `Stage`**

`updateDrs()` 是纯渲染策略（只调 `setResolutionScale`），却住在 app 的主循环旁边，
导致 quality 档只能整体测 app。改为 `Stage.prototype.autoResolution(dt)`，状态挂在
`stage._drs`，`STILL` 由 Stage 自己读 query；app 主循环只剩一行调用，`const drs` 与
那段 30 行函数一并删除。

性能 HUD（`?stats=1`）**没有**搬：它写 `#stats` 的 DOM，属 UI 层不属渲染策略，
搬进 `renderer.js` 只会让渲染模块依赖 DOM。

**C6 · 加载阶段改具名，删掉百分比双写**

`palace.js` 硬写 `step(30/52/66/74/82/94)`，`app.js` 另写一套 `pct <= 30 → '相 地'` 的阈值表。
两边任一方改数字，加载条文案就静默错位。改为 `step(pct, stageId)`（`ground` / `front` /
`palaces` / `defense` / `environs` / `trees`），文案表 `LOAD_LABEL` 在 app.js 只有一份，
`loadLabel(id)` 直接查表。

**C7 · URL 取值解析抽成纯函数（原计划的「搬文件」没有做，理由如下）**

`readQuery()` 是 64 行副作用脚本：每个参数直接调 `stage` / `views` / `tour` / `quests` /
`eras` / `fps`。整段搬到 `js/link.js` 需要把这 8 个闭包变量变成新的全局契约，比现状更差。
真正可测的只是**解析**部分，于是只抽两个纯函数到 `js/util.js`：

- `parseVec3('0,80,300') → [0,80,300] | null`：顺带补了校验，原实现遇到 `pos=abc`
  会把 `NaN` 直接塞进相机（页面崩），现在返回 `null` 走忽略分支。
- `parseTransit('outer:3:0.5') → { route, index, u } | null`：站号夹到 ≥0，`u` 夹到 0–1。

`js/shot.js` / `js/link.js` 两个新文件**取消**，`saveShot` / `viewLink` / `copyText` 留在 app.js
——它们是 DOM 与 canvas 编排，搬走只会制造跨模块闭包。

**顺带把「断言条数」也变成断言**

`search-check.js` 从 100 加到 111 条（新增 11 条 URL 解析断言），而「100 条」在六份文档里
各抄了一遍，全都没跟上。`check-docs.js` 加第 7 类断言：跑一次 `search-check.js` 取
「结果：N 通过」，再扫所有含 `search-check` 的行的「N 条…断言」与「（N 条）」，
不匹配即失败（`见第 13 / 17 条` 这类条款编号不算）。

> 其中一条断言是**故意固化既有缺陷**：`parseTransit` 沿用原语义 `parseFloat(x) || 0.5`，
> 所以 `?transit=x:1:0` 会落成 `u=0.5`，表达不出进度 0。修正会改变截图口径，记为
> ROADMAP Backlog 的 B39；断言写在这里，是为了有人顺手「修好」时立刻红。

**验证**：`tools/verify.sh --visual` **25 通过 / 0 失败 / 0 跳过**；十机位 RMSE ≤2.0%；
`search-check.js` 111 条；`check-docs.js` 9 处数字 + 7 类基线断言全绿；`file-check.js` 11/11。
JS 16355 → **16388 行**（C5 / C6 的注释与具名表占了增量，净删的是两份重复逻辑）。
（净减 7 行，但消掉 4 类重复）。

### 批次四 · 拆布局（已完成，2026-11-13）

**C8 · `palaces()` 段搬到 `js/plan-palaces.js`**

`GG.layout` 曾是一个约 2730 行的单函数（334–3063），改「御花园某座楼」只能在一个
2700 行的函数里靠搜索定位。这次把其中的 `palaces()` 段（324 行）整段搬出。
`palace.js` 现 2748 行，只剩五段编排；`plan-palaces.js` 361 行，段边界即文件边界。

做法是**纯代码位移**，不是重写：

- 段内 324 行原样搬走，只把 `GARDEN_Z` 换成 `ctx.gardenZ.z`。它在段首赋值、段内反复读，
  是这一段唯一的跨界写回量（`environs()` 与 `scatterLayer()` 之后要用）。
- 其余符号（`scene` / `REG` / `INFO` / `HALL` / `add` / `courtyard` / `wallBox` / `yardPave` /
  `lawn` / `bed` / `pool` / `path` / `rockery`）全部经 ctx 传入，`palaces()` 退化成 8 行组装壳。
- 没有新增、删除或提前任何一个 `new`，`buildMaterials()` / `getTextures()` 仍在调用期才触到。

**为什么先做基线存档再动手**

这一段是布局期几何创建序列，每 `new` 一个 `BufferGeometry` 消耗一次 `Math.random`，
`?seed=1` 的随机流就是这条序列。拆错了，症状只有「十机位 RMSE 超阈值」，看不出是哪一段。
所以动手前先落两份存档：

1. `tools/after/v3.5-pre-c8/` 十机位（Metal / still=1 / seed=1），拆分后对拍。
2. `tools/baseline/rng-v3.5-pre.json` 14 个 `__mark` 检查点的 `__rng` 累计值。

新增 `tools/rng-check.js` 读 `window.__marks` 做逐位比对（`--record` 重录），
已接入 `verify.sh` 的浏览器档——`verify.sh --visual` 因此从 25 项变 26 项。

**过程中撞到两个坑，都是「搬文件才会暴露」的那类**

- `tools/stats.js` 原来只读 `js/palace.js` 一个文件来数匾额与挂载，段一搬走，
  显式匾额从 73 静默掉到 53、`check-docs.js` 立刻报「README 写 85，实为 65」。
  改为 `LAYOUT_SRC = ['js/palace.js', 'js/plan-palaces.js']` 白名单，并写明「再拆布局段要同步这个数组」。
  这类依附文件名而非语义的统计，是拆文件时最容易漏的一环。
- `verify.sh` 里给新增检查写注释时误用了 `/* */`，bash 会把 `十机位只会告诉你「RMSE` 当命令执行，
  打三行 `command not found` 但不影响退出码。check-docs 也不管这个——shell 脚本的注释一律 `#`。

**验证**：拆分前后十机位逐机位对比，最大结构 RMSE **0.185%**（十个机位里六个逐像素 0.000%，
差异全在 shadow map 与 MSAA 的 Metal 抖动范围内）；对 `tools/baseline/v3.4/` 最大结构 RMSE **0.098%**；
14 个 `__mark` 检查点的 `__rng` **逐位相同**（`first-frame-done` = 5099375）。
`tools/verify.sh --visual` **26 通过 / 0 失败 / 0 跳过**；`check-docs.js` 9 处数字 + 7 类基线断言全绿；
`file-check.js` 11/11；`check-load-order.js` 33 脚本 / 18 规则。JS 16388 → **16438 行**
（净增 50 行：新文件头 37 行说明 + ctx 组装壳，换来 2748 行的单一职责文件）。

---

## v3.4 · 2026-11-11 · 核心宫殿群细节核查（工作区完成，**未打 tag**）

**主题**：城门与城墙的接缝、御花园的层次、宫内陈设的史实口径。依据故宫博物院
《东华门》《西华门》《御花园》《紫禁城的城》《紫禁城的城垣》《故宫的铜狮》与
北京市文物局《老北京城城池》逐项核对。维护者从四包方案里**全选**，并按建议
走路径 1 重拍十机位基线。

### A · 参数级收口（零新增几何，前序随机流不变）

- `palace.js` 的 `wallRun()` 增加可选 `t`；折廊接长安门的 32 m 墙从院墙
  5.5 / 1.2 改回皇城规格 7.5 / 3.2，墙顶才接得上长安门城台。
- `hcRun()` 补 `capRise: 0.95 / capOver: 0.85`，与 `city.js` 皇城墙帽同源；
  旧版漏传后走工厂默认 0.46 / 0.55，z=800 接线处坡度与出檐突变。
- `city.js` 的 `cornerTower()` 增加材质参数：皇城四座角楼改用红墙，内 / 外城
  仍是灰砖；旧版四座皇城角楼一律硬编码灰砖方墩。
- 正阳门瓮城抽成 `barbican` 一份参数，垛距 / 垛宽 / 双排加密回到 `ncWall`
  同源（h 11 / t 7 保留略低分档）。
- `bed()` 里定义未用的四色 `cols` 改为**顶点色**分流：不拆 `merge`、
  不新增 `BufferGeometry`，花色不再一片单红。

### B · 宫城四门形制

- 神武门 1 洞 → **3 券洞**，城台 12 m → **与城墙同高 9.9 m**、进深 19 m，
  补须弥座、内侧马道、重檐庑殿顶与汉白玉栏板。
- 东华门 / 西华门从 `createHall`（一座殿）改为 `createGateTower`：红色城台
  32 × 19 × 9.9、汉白玉须弥座、3 券门、重檐庑殿城楼，正好填满 z 180…212
  的 32 m 墙缺口。午门补内侧左右登城马道，城台顶宇墙改汉白玉栏板。
- **修正上一轮核查结论**：故宫博物院《紫禁城的城》记城台顶「周边嵌汉白玉
  石栏杆」，城垣顶才是堞墙 + 品字垛；**两者不同制是史实，不给城台补垛口**。
  `createGateTower` 因此只加 `parapetStone` 材质开关，不新增垛口几何。
- `AGENTS.md` 里「天安门用全套 `rampMat`」与代码不符，据实改成「缺省
  `M.brick` 灰砖是刻意做法」。

### C · 御花园

- 堆秀山 + 御景亭从 x = −52（西北）移到 **x = +52（东北）**，与西路延晖阁
  左右均衡；四座井亭让到东西两侧偏南，腾出北端；两处与假山冲突的花坛改到园南。
- 补 6 座依墙楼阁（绛雪轩、养性斋、摛藻堂、位育斋、延晖阁、四神祠），各配
  词条并挂到场景实体；清单新增「园中楼阁」组、六宫导览加延晖阁 / 绛雪轩两站。
  形制按「示意」写，不虚构尺寸、不另挂匾额（匾额口径保持 85）。
- 园内补 30 株固定坐标古树、56 盆四色盆花、8 处奇石、天一门前铜香炉；
  六宫 12 院补铺装 + 盆花 + 太平缸。全部放 `scatterLayer()` 之后的 layout
  尾部，固定坐标 + `InstancedMesh`、零 `Math.random`，不进 REG。
- 史实口径：园内现存古树 160 余株、建筑近 20 座、彩石路面 900 余幅。本版只做
  示意层次，**钦安殿重檐盝顶、万春 / 千秋亭十字抱厦、彩石路面仍未实现**
  （屋顶工厂只有 hip / xieshan / gable / pyramid）。

### D · 陈设的史实订正

- 故宫铜狮共 **6 对**：太和门、乾清门、养心门、长春宫、宁寿门、养性门；
  东西六宫门前**没有石狮**，普遍加石狮会失真。
- 旧版体仁阁 / 弘义阁前那一对属虚构，改坐标迁到长春宫（不增删 `lion()`
  调用，随机流次数逐位不变）；补养心门、宁寿门、养性门 3 对。
- 紫禁城因防火、防刺客，除园苑外树木稀少（嘉庆十八年后更下旨砍树），
  六宫院内**不成片种树**，只做铺装 + 盆花 + 铜缸。

### 随机流与基线

- A / 花色 / D 的装饰一律零新增布局期几何或后置，`?seed=1` 树位不变。
  阶段 1 对 `tools/baseline/v3.0/` 十机位最大结构 RMSE **1.552%**（阈值 2.0%）。
- B 与依墙楼阁改了 `doors` / `plinthH` / `ramps` / 工厂分支，布局期
  `BufferGeometry` 数量必变、树位整体漂移，与 v3.0 不可逐像素比。按维护者
  拍板**新建 `tools/baseline/v3.4/` 十机位 Metal 基线**，`verify.sh --visual`
  的 diff 目标同步改指 v3.4；v3.0 保留作历史对照，跨 v3.4 的回归一律比新基线。

### 数字与验收

- `node tools/stats.js`：104 词条 / 103 挂载 / 85 匾额 / 5 线 61 站 /
  7 组 65 项 / 引导覆盖 103 / 104。
- `tools/verify.sh --visual` 全量结果与帧率口径见 README 状态表；
  `tools/check-docs.js` 校验 README / AGENTS 的数字。

---

## v3.3 · 2026-11-09 · 耐看且稳（工作区完成，**未打 tag**）

**主题**：拉远不塌、晨昏不跳、配置一般也不卡。四项都是渲染侧改动，不新增建筑、机位、词条、
天候、玩法系统与 UI 控件；`?seed=1` 随机流、十机位基线口径（`v3.0` / Metal / `labelgroup=` 空值）不变。

### E11 · LOD 保留等级差异

- `js/lod.js` 每块仍是 **2 个 InstancedMesh**（draw call 不增）：屋顶 mesh 的实例数翻倍，
  `[0, n)` 画主檐、`[n, 2n)` 画重檐建筑的副檐，单檐用零尺寸退化实例；退化实例落在**主檐中心**
  而不是地面，否则实例包围球变大、阴影视锥会多一次绘制。
- 屋顶代理改用中性材质 + `instanceColor` 逐建筑上黄 / 灰 / 蓝瓦色，不再按块内多数一刀切；
  判别依据 `info.form` 关键词、包围盒尺度、`cat` 与天坛坐标，参数只在 `CONFIG.lod.tiers`。
  三色取各材质自身 albedo 的近似值——调亮 / 调橙会让 `capital` 整片远景宫城偏离 v3.0 基线，
  结构 RMSE 顶到 2% 阈值；等级差异靠色相而不是亮度拉开。
- 实测分类 101 栋：重檐 81、黄瓦 67 / 灰瓦 27 / 蓝瓦 7。`capital` 仍 29 / 29 块全代理，
  `overview` / `close` 保持全精度；`pick` 与 REG 不受影响（仍用 `visible=false`）。

### E12 · 环境贴图跨档混合

- 按维护者拍板走**相邻档 GPU 混合**：六张 PMREM 保留，在六处档位边界附近（`dayT` 窗口 ±0.015）
  用一张与 PMREM 同尺寸、同 `CubeUVReflectionMapping` 的 RT 把相邻两张 CubeUV atlas 线性混合，
  再当 `scene.environment`；不注入任何材质 shader，不改 `LIGHT_SCALE` / bump 兼容补丁。
- 窗口外与 v3.2 的离散档逐位一致；正午 `dayT=0.5` 落在档 2、权重 0，十机位基线逐像素不变。
  混合对象**首次进入窗口才懒创建**——three 对象构造会 `generateUUID()` 消耗 `Math.random`，
  提前到构造期会挪走布局期 `?seed=1` 的树位。低配 / 软渲染档退回硬切。
- `?noblend=1` 只关混合、其余质量参数一概不动，用来出「同一渲染配置下的硬切对照序列」，
  避免拿 `quality=low` 做对照被阴影图 / 分辨率差异污染。`Stage.envState()` 供探针断言。

### E13 · 城市肌理去重复（关闭 B20 / B21）

- **B20 垛口**：内 / 外城视觉垛距 15 → 7.5 m、垛宽 5.5 → 3.3 m。做法不是把 `pitch` 调小——
  `G.box()` 每建一个 `BufferGeometry` 消耗一次 `Math.random`，垛口数量增加会挪走宫城
  `scatterLayer` 的树位（实测 `garden` 结构 RMSE **0.461% → 5.051%**）。改为 `buildings.js`
  的 `doubleInPlace()` 在**同一个 geometry 内**复制第二排垛：`G.box()` 调用次数与 v3.2 逐位一致，
  等效垛距减半而随机流不动。`CONFIG.city.merlonBasePitch` 必须锁在 15。
- **B21 连排屋脊**：远景连排层四选一、只让 1/4 的段抬高 16%，打断「一条等高直线」；
  只改屋顶实例矩阵的 `y` 缩放，整数哈希取值，零新增实例、零新增 draw call、零随机。
  四档全变会把像素级差异铺满 `capital` 机位，故取少数派方案。

### E14 · 分档性能预设

- `CONFIG.quality.presets` 两档；`?quality=high|low` 强制，未指定时 `Stage` 读
  `WEBGL_debug_renderer_info` 检测软渲染自动落 `low`。**有效值只有 `GG.quality.get(k)` 一个入口**，
  `app.js` 不再在模块加载时缓存 `CONFIG.quality.drs`（那时 Stage 还没检测 GPU）。
- 低配覆盖：像素比上限 2 → 1、阴影图 8192² → 1024²、硬边阴影、DRS 倍率 `[1, .92, .84]` →
  `[.8, .7, .6]`、LOD `nearAll` 3200 → 1200、关天气粒子与环境贴图混合。不新增按钮、不减内容，
  档位只显示在 `?stats=1` 的调试行，不写进分享链接。
- `tools/shot.sh` 新增 `EXTRA_Q=` 给整批截图追加同一参数（默认空，不改变 v3.0 基线口径）。

### 验收

- `DIFF_PY=… tools/verify.sh --visual` **25 通过 / 0 失败 / 0 跳过**（静态 6 + 运行时 12 + 视觉 7）；
  十机位对 v3.0 基线最大结构 RMSE **1.555%**（`capital`，阈值 2.0%），其余九张 0.348%–1.072%；
  差异集中在远景代理与城市肌理，可解释。
- `tools/baseline/fps-v3.3.json`（Metal / high）：draw call 1904 / 3205、三角形 2 764 490 / 3 669 895，
  比 v3.2 约 +1%（E11 副檐实例 + E13 垛口），**无数量级回退**。帧率 60.1 / 46.3 fps，
  其中 `capital` 的 p90 16.7 ms 触发脚本自带的「疑似 headless rAF 空转」告警，**不作帧率基线**；
  另一次采样 49.8 / 42.2，波动属 headless 常态。
  `fps-v3.3-low-swiftshader.json` 的 `environment.quality=low` 自证软渲染自动落档，`capital` 仍 **0.6 fps**——
  `still=1` 冻结 DRS 且脚本钉住 `res=1`，低配的动态降倍率收益在这个口径下测不到；
  E14 按 ROADMAP 验收标准（低配十机位不白屏 + `lod` / `stats` 对照）成立，
  但「极端软渲染也能完整走完导览」**未达成**，需真实核显 / 前台交互复核。
- 代码规模 15752 → **16082 行**原生 JS；词条 98 / 挂载 97 / 匾额 85 / 导览 5 线 59 站 / 清单 6 组 59 项均不变。
- E12 定点序列（`dayT=0.18` 边界，5 个 `t`）：混合档最大相邻帧差 **1.411**，
  `?noblend=1` 硬切对照 **5.848**（中位数 1.321），单步阶跃被消除；产物
  `tools/after/v3.3/env-mixed/` 与 `env-hard/`。
- E14 低配十机位 10/10 无白屏 / 黑屏 / 纯色（`tools/visual-check.py white`），
  产物 `tools/after/v3.3/low/`；中景三图 `tools/after/v3.3/mid/`。
- 新增 `env`（17 项）/ `quality`（高档 9、低配 12 项）探针并扩 `lod`（9 项），
  新增 `tools/visual-check.py` 的 `blend` / `white` 两个量化子命令。
- 三版（v3.1 / v3.2 / v3.3）均**未打 tag**、未生成 `dist/`；v3.1 遗留的 A1 / A5 /
  `file://` 真人验收记录栏仍全部空白，本版没有新增真人项，也没有补做。

---

## v3.2 · 2026-11-08 · 读得下去（工作区完成，**未打 tag**）

**主题**：从「看到一座殿」到「读懂、并顺着走下去」。不新增建筑、机位、词条、天候与玩法系统，
不动场景几何、不动 `?seed=1` 随机流；所有新增入口都合并进已有面板，工具条一个按钮没加。

### E7 · 信息卡结构化

- 字段拆成「形制与尺度」「保存现状」两组 `<section>`（双语 `aria-label`）；没有 `status` 的词条只渲染一组，不虚构字段。
- 「形制」槽位由 `ui.js` 的 `formDiagram()` 按 `info.form` 关键词（檐数 / 屋顶类型 / 圆形 / 瓦色）**程序化生成 inline SVG**：殿、城台门楼、攒尖亭、圆坛、院落、假山六类可辨，`role="img"` + 双语 `aria-label`，零外部素材、零 `Math.random`。
- 相关词条按语义排序：`同导览线 > 空间相邻 > 同分类 > 参见`，同档再按场景世界坐标的距离；每条带可见语义标签与 `aria-label`。`info.rel` 数据本身不改。
- `cards` 探针抽查 6 类词条，断言示意图类型、字段分组、互链顺序等于 `ui.semanticRel()`、双语切换与 `aria`。示例图 `tools/after/v3.2/card_taihe2.png`（本地产物，不入库）。

### E8 · 导览转场与续播（关闭 B17）

- **字幕只复述 `info.js` 已有正文**：按维护者拍板，删掉 `data/tour.js` 里 59 站自撰的中英文字幕（351 → 232 行），站点只留 `target` / `dwell`；`tour.js` 的 `_render()` 直接取 `info.desc`。代价是失去原有英文导览词，英文界面按项目既有约定保留中文正文，不做机器翻译。`search-check.js` 换成「站点不另写字幕 + 每站词条有正文」的断言。
- **跨区域不再贴地直飞**：`CONFIG.tour` 是转场参数唯一来源；两站相机距离 > 900 m 时由 `Views.transitPose()` 算出「先抬升到区域鸟瞰、再落下」的三次贝塞尔（抬升上限 1200 m），飞行与 `?transit=<路线>:<站号>:<进度>` 截图共用同一份控制点。转场期间 `#tour-transit` 写明航距与抬升高度，**落地回调里才开始本站计时**（续播）；短程段沿用原来的二次曲线。
- **切线保留进度**：先在新路线找同名站续播（六宫线 ↔ 中轴线共享「乾清门」），找不到才回第 1 站，`#tour-notice` 分别写明「从同名站继续」或「从第 1 站重新开始」。
- `tour` 探针逐站走完六宫线（12 站）与京师线（12 站）：京师线 4 段跨区域抬升，六宫线全为短程；核对字幕、弧线高度、转场不计时 / 落地续播、切线进度与预览出图。转场中点截图 `tools/after/v3.2/transit_inner.png` / `transit_outer.png`（本地产物，`tools/` 下的 PNG 不入库）。

### E9 · 清单从打勾变成一条线

- 组内顺序由 `app.js` 的 `spatialOrder()` 按场景坐标算（南→北，再西→东），`data/quests.js` 只当条目集合；`GG.Quests.ordered()` 是渲染 / 下一处 / 完成判断的共同入口，静态 `progress()` 仍按集合算。
- 完成提示加「接下来 · XX」按钮：点了直接展开下一组并打开该组第一处未到之处，不查侧栏；判定仍只认 `ui.hasVisited()`，无积分、排行、连续打卡。

### E10 · 搜索命中可解释

- `GG.search.match()` 只补 `field`（命中的字段名），**四级 `score` / `kind` 一个字未改**；新增 `GG.search.reason(kind, field)` 作为「名称 / 拼音 / 正文 / 模糊音 / 错字」的唯一文案口径。
- 侧栏每条结果显示 `.li-why` 小标签，原因同时写进 `aria-label`；`#search-status` 播报改用同一口径，空查询由 `:empty` 收起。`search-check.js` 从 83 扩到 **100 条**断言。

### 验收

- `DIFF_PY=/tmp/venv-pillow/bin/python tools/verify.sh --visual`：**17 通过 / 0 失败 / 0 跳过**（静态 6 + 浏览器 9 + 视觉 2）。新增 `cards` / `tour` 探针；`pick` 101 条、`deepLink` 9 项、`lod`、`file-check.js` 11 项均全绿。单个探针看门狗 90 → 150 s（新增两个探针后 90 s 偶发超时）。
- 十机位对 `v3.0` 基线最大结构 RMSE **1.179%**（`corner`，阈值 2.0%）；差异集中在侧栏条目文字（`.li-name` 包装 + 空命中原因标签）与水面掠射角，非几何变化。
- `tools/baseline/fps-v3.2.json`：Metal `capital` 46.5 / `overview` 37.8 fps，draw call 1904 / 3205、三角形 2 735 866 / 3 642 031，与 v3.1-sim 和 r187 A/B **逐位一致**——E8 门槛「无新增场景几何回退」成立。仍是 headless 口径，不是前台读数。
- 代码规模 15464 → **15752 行**原生 JS；词条 98 / 挂载 97 / 匾额 85 / 导览 5 线 59 站 / 清单 6 组 59 项均不变。

### 三轴自问（v3.2）

- **好看在哪**：形制示意图用与场景同一套色彩（黄 / 蓝 / 黑 / 灰瓦）画简笔立面，信息卡从纯文字变成有图解的一页；跨区域换站先抬到鸟瞰再落下，看得见城市的尺度。
- **好用在哪**：相关词条按「同线 / 相邻 / 同类」排好，完成一组给「接下来」，搜索结果直接说明为什么命中——「看到 → 读懂 → 继续走」不用回侧栏。
- **有趣在哪**：仍是「看见即完成」，没有积分与排行；转场把两站之间的空间关系演出来，而不是黑场切换。

### 明确不做 / 仍欠

新建筑、新词条、新导览线、英文正文机器翻译、外部图片素材、账号与云同步，一律未做。
**v3.1 遗留的 A1 真人测试、A5 前台帧率复核、`file://` 真人双击抽查仍未关闭**，人工记录栏保持空白；
v3.2 本身没有真人验收项，但按维护者指令同样**不打 tag、不生成 `dist/`**。补真人验收前不宣称发版。

---

## v3.1 · 2026-11-08 · 进门（工作区完成，**未打 tag**）

**主题**：不新增建筑、机位、导览线、天候与玩法系统，只收束「第一次打开的前 5 分钟」。
默认状态就是产品，新增入口必须合并进已有路径——所以这一版没有往工具条加一个按钮。

### E2 · 首次视图减负

- `CONFIG.start` 成为推荐起点的唯一来源（`axis` 机位 / 「前朝」分组 / 「中轴十殿」清单 / 「中轴」导览）；
  `CONFIG.label.defaultGroup` 让「全部」不再是默认值，无参数打开落在午门内侧北望的中轴机位。
- 清单六组改**手风琴折叠**：组头是原生 `<button>`（`aria-expanded` / `aria-controls`），
  默认只展开推荐组，六个组头一屏可达（探针实测第六组 bottom 613 / 面板 bottom 674，1280×800）。
  首屏可见标注 4 个，降到单个分类量级；`[` `]` 与 Tab 顺序不变。
- **回归口径保卫**：`?labelgroup=`（空值）显式回到「全部」。`tools/shot.sh` 的 `QEXTRA` 与
  `tools/fps-bench.js` 的 URL 都带空值，v3.0 十机位基线与 v2.6 帧率基线的标签密度不变。

### E3 · 前 5 分钟有一条主路径

- 清单面板顶部加推荐卡，一个按钮在「开始 · 中轴 → 下一处 · XX → 这一组已走完」之间换文案；
  进度只复用 `ui.visited`，不另存状态。点「下一处」会聚焦下一座殿并打开词条，10 次点击走完一组、弹出完成提示。
- 切导览路线时，`#tour-notice` 常驻写明「已切换到「六宫导览」，从第 1 站重新开始」，不再让人猜进度。
- `?start=1` 是可分享的推荐起点深链（不带 `pos` / `tgt` / `select`）；清单里的「复制路线链接」生成它，
  `viewLink({ start: true })` 是唯一出口。与 `era` / `labelgroup` 同现时保留 URL 显式值。

### E5 · 反馈可读

- `#search-status` 从「找到 N 条」扩成「找到 6 条：太和殿（名称）、中和殿（正文）… 等」，
  取 score 最优三条并标命中字段，零结果仍保留旧前缀。
- `#scene-alt` 补镜头朝向、距离带（250 / 800 m）与画面方位（左 / 中 / 右）；
  远景零标注时改说「最近的三座建筑 + 距离 + 方位」。仍无 `aria-live`，不打断读屏。

### E1 / E4 / E6 · 真人项按指令以模拟代替（**不代打勾**）

| 项 | 模拟方式 | 结果 |
| --- | --- | --- |
| E1 首体验 | `tools/probe.sh entry "q=start=1"`：不查侧栏、只按推荐卡按钮走完一组 | 17 项全绿；10 次点击完成「中轴十殿」，完成提示出现。**无墙钟计时，「≥2/3 人 5 分钟内」未验** |
| E4 性能 | `fps-bench.js` CDP 真实墙钟采样（Metal 两机位 + SwiftShader 一档） | Metal `capital` 43.5 / `overview` 37.3 fps（复测 44.4 / 37.4）；对 r187 同场次 A/B 44.1 / 36.7 为 −1.4% / +1.6%，在 5% 内；draw call 1904 / 3205、三角形 2.74 M / 3.64 M **零回退**。软渲染 `capital` 0.6 fps，无法走完导览，作为 E14 的输入。**前台可见窗口读数未取** |
| E6 直开 | 新增 `tools/file-check.js`：headless Chrome 打开 `file://`（不加 `--allow-file-access-from-files`），CDP 走加载 / 点词条 / 漫游 / 退出 | 11 项全绿，无错误浮层、`GG.errors` 为空，Chrome 156.0.8078.80。**非真人双击** |

存档基线 `fps-v2.6.json` 的 49.7 / 41.2 fps 与本次差 9.5%–12.5%，但那是另一场次 / 引擎口径，
`AGENTS.md` 第十一节明确不作为性能结论；本次对照取同场次 r187 A/B。模拟读数写入
`tools/baseline/fps-v3.1-sim.json` 与 `fps-v3.1-sim-swiftshader.json`，文件名带 `-sim` 以免被当成正式基线。

### 验收

- `tools/verify.sh --browser`：静态 6 项（含文档数字对 `stats.js` 校验）+ 浏览器 7 项全绿：
  `pick` 101/101、`v24` 27、`v25` 31、`entry` 17、`deepLink` 9、`lod`（`close farBlocks=0`）、`file-check` 11。
- `tools/verify.sh --visual` 口径：十机位出图 10/10，对 `v3.0` 基线最大结构 RMSE **1.066%**（`corner`，阈值 2.0%）。
  随机流未动——没有改布局阶段任何 `Math.random` 调用，`?seed=1` 继续复现。
- 代码规模 15197 → **15464 行**原生 JS（词条 98 / 挂载 97 / 匾额 85 均不变）。

### 三轴自问（v3.1）

- **好看在哪**：默认机位从高空俯瞰换成午门内侧北望，首屏只有一组标注，中轴的纵深不被标签糊住。
- **好用在哪**：`entry` 探针证明「一个按钮走完一组清单」这条路径不依赖侧栏教学；搜索与画布摘要对读屏用户给出可读的空间信息。
- **有趣在哪**：完成一组给一次金色提示，不给积分、不给排行；清单仍是「看过什么」，不是打卡。

### 明确不做 / 仍欠

新建筑、新机位、新导览线、新天候、新玩法系统、外部素材、账号与云同步，一律未做。
**A1 真人测试、A5 前台帧率复核、`file://` 真人双击抽查仍未关闭**，人工记录栏保持空白；
按维护者指令本版不打 tag、不生成 `dist/`。发版前补三项真人验收，见 `docs/release-checklist.md`。

---

## v3.0 发版 · 2026-11-07 · 流程收口（tag v3.0）

**主题**：v2.4 – v3.0 七段内容与 r187 引擎升级完成后的**一次发版**，同时把工程化评估里指出的
四笔流程债还掉。只动 `tools/` 与文档，**没有改任何运行时代码**（`js/` 一行未动），
画面、交互与随机流都不受影响，因此 v3.0 十机位基线继续有效、不需重拍。

### 新增工具（全部只在维护者侧执行，运行时零依赖）

| 脚本 | 解决什么 |
| --- | --- |
| `tools/verify.sh` | 把变更控制第 3 条的发版清单变成一条命令，分静态 / 浏览器 / 视觉三档 |
| `tools/check-load-order.js` + `load-order.json` | 把 `index.html` 31 个 `<script>` 的硬顺序变成可执行契约，防「调换顺序白屏」与新增模块漏挂 |
| `tools/check-docs.js` | 文档数字对 `stats.js --json` 校验；本次实测抓出 `AGENTS.md` 仍写 15111 行（实为 15197）并已修正 |
| `tools/vendor-build.sh` + `vendor.json` + `three-banner.txt` | Three.js 版本、esbuild 版本、MIT banner、sha256 单一来源；`--check` 离线校验，`--build` 默认 dry-run |
| `tools/dist.sh` | 产出离线 zip + MANIFEST + sha256，自检不带 `tools/` 基线 PNG |
| `tools/release.sh` | 验证 → 人工检查关卡 → 分发包 → 本地 annotated tag |

### 人工验收的处理

A1（真人可用性测试）、A5（前台帧率复核）与 `file://` 直开抽查**按维护者指令以人工检查处理**，
清单与记录栏见 `docs/release-checklist.md`。脚本不会替这三项打勾，tag message 与本条目
都不自称它们已通过；自动化部分由 `tools/verify.sh` 闭环。

### 验收

- `tools/verify.sh` 自动验收：静态档 6/6、浏览器探针 5/5（`pick` 101/101 命中、`v24` 27 项、
  `v25` 27 项、`deepLink` 5 项、`lod` 29 块代理且 `close farBlocks=0`）、视觉档 2/2
  （十机位出图 + 对 `v3.0` 基线结构 RMSE 最大 **1.066%**，阈值 2.0%，十张全部 >1.2 MB）。
- `tools/vendor-build.sh --check`：LICENSE 头逐字一致、REVISION=187、全局 THREE（IIFE）、
  sha256 与字节数均与 `vendor.json` 一致。
- `tools/dist.sh v3.0`：包内不含 `tools/` 与基线 PNG，`index.html` 在包根，附 MANIFEST 与 sha256。

---

## 引擎升级 r187 · 2026-11-07 · Three.js r149 → r187（不改内容，v3.0 基线继续有效）

**主题**：npm `three` 当前稳定版 `0.187.0`（r187，2026-10-30），本项目停在 r149。
只换渲染引擎，不动几何、词条、机位与界面。硬约束是「双击 `index.html` 就能跑」：
three.js 自 r160 起不再发布 UMD / 全局单文件，只剩 ESM，因此把官方 ESM **离线**打成一份
IIFE 挂到全局 `THREE`，产物入库；运行时仍然没有 Node、打包器、`fetch` 或 `<script type="module">`。
**状态**：十机位回归通过（最大结构 RMSE **1.117%**，阈值 2.0%），`file://` 直开无错误浮层。
`tools/baseline/v3.0/` 仍是有效对照基准，**不需要重拍基线**。这是引擎维护条目，不占内容版本号、不打 tag。

### vendor：UMD → 离线 IIFE

- `js/vendor/three.min.js` 由 r149 UMD（608 081 B）换成 r187 IIFE（751 353 B，含 MIT 许可证头）。
  r187 的 `build/` 只有 `three.module.js` / `three.core.js` / 一个转出口的 `three.cjs`，没有可用全局文件。
- 校验：`THREE.REVISION === 187`、导出 443 个符号，`WebGLRenderer` / `PMREMGenerator` /
  `SRGBColorSpace` / `ColorManagement` / `Timer` / `InstancedMesh` 等关键类与常量齐全。
- 重建命令与三项硬约束（`--global-name=THREE`、`--format=iife`、许可证头）见 `AGENTS.md` 第二节。
  ⚠️ 第一次打包用了 `--legal-comments=none`，把官方版权头弄丢了；后来用 `--banner:js` 注入
  LICENSE 全文，并校验「去掉 banner 后的正文与旧产物逐字节一致」才替换入库。

### 破坏性 API 与语义迁移

| r149 | r187 | 落点 |
| --- | --- | --- |
| `ColorManagement.legacyMode = false` | `ColorManagement.enabled = true` | `renderer.js` |
| `renderer.outputEncoding = sRGBEncoding` | `renderer.outputColorSpace = SRGBColorSpace` | `renderer.js` |
| `Texture.encoding = sRGBEncoding` | `Texture.colorSpace = SRGBColorSpace` | `textures.js` |
| `new THREE.Clock()`（已弃用） | `THREE.Timer` | `app.js` |
| legacy lights：强度隐式乘 π | 物理光照单位 | `LIGHT_SCALE = Math.PI` 统一乘回 |
| `scene.environment` 读材质自己的 `envMapIntensity`（r163 起改） | 只读全局 `scene.environmentIntensity` | 每个 Standard 材质显式挂 `envMap`，`setSun()` 换档同步 |
| `bumpScale` 随纹理坐标尺度变化（r158 修正） | 与 UV 尺度无关 | 运行时改写 `ShaderChunk.bumpmap_pars_fragment` 补回旧公式 |
| `generateUUID()` 消耗随机数数量 | 初始化阶段少 128 次 | `debug.js` 的 `LEGACY_RNG_LEAD = 128` |
| `ColorManagement.legacyMode` 默认 `true` | `enabled` 默认 `true` | `water.js` 用 `rawColor()` 保留 shader uniform 原值 |

### 四个把画面拉回来的坑

- **整体变暗、金瓦几乎消失**：r155 移除 legacy 光照的 π 缩放，CONFIG 里每个亮度都是旧语义调的。
  `LIGHT_SCALE = Math.PI` 乘回所有光源与 `setSun()` 的每帧强度。
- **环境反射把逐材质差异抹平**：r163 起 `scene.environment` 用全局 `environmentIntensity` 覆盖
  shader uniform，金瓦 0.75 / 青铜 0.8 / 铺装 0.15 全部失效。给 Standard 材质显式挂 `envMap`
  才回到逐材质语义；换昼夜六档时必须同步，否则材质还举着旧贴图。
- **`?seed=1` 随机流整体错位**：`generateUUID()` 每次消耗 4 次 `Math.random`，r187 在进入
  `GG.getTextures()` 前比 r149 少 128 次，树位与散布全挪，garden 结构 RMSE 一度 **5.490%**。
  用 `window.__mark('textures-start')` 量得 r149=564 / r187=436，补 128 次后 layout 到
  post-merge 的所有检查点 Δ=0。
- **屋面成片竖条纹 / 护城河整体变暗**：
  - r158 给 bump 着色器的屏幕空间导数加了 `normalize()`，瓦垄法线扰动强度变了。关掉两版的 bump
    后差异从 2.335% 降到 0.775%，确认根因；把 `vSigmaX/vSigmaY` 的旧公式补回 ShaderChunk 后
    回到 0.779%（即底噪）。
  - `index.html` 里 `water.js` 排在 `renderer.js` **之前**：r149 此时 `legacyMode` 仍为 true，
    水面 uniform 的 `new THREE.Color(hex)` 拿的是未转换的 sRGB 原值；r187 一创建就线性化，
    而自定义 ShaderMaterial 直接写 `gl_FragColor`、没有 colorspace 编码那一步，深水色被压暗约
    10/255。`rawColor()` 显式按 `LinearSRGBColorSpace` 解释 hex（= 不做转换），`top` 从
    **2.370% → 0.487%**、`corner` 从 **2.027% → 1.117%**。天空的 Color 在 `renderer.js`
    之后才创建，两版本来就一致，不要顺手改。

### 验收

- 十机位 Metal 同口径（`ANGLE=metal STILL=1 BUDGET=4000 NOSANDBOX=1 WATCHDOG=120`，
  `seed=1` / `nofade=1` / `time=noon`）→ `tools/after/r187-final/`；
  `tools/diff.py tools/baseline/v3.0 tools/after/r187-final` **通过**，最大结构 RMSE **1.117%**：
  九张 0.254%–0.487%，`corner` 1.117%（残留集中在水面掠射角与标注文字边缘）。
- 同口径 r149 重拍与 v3.0 基线最大差 0.849%（多数机位 0.000%），说明差异确实来自引擎而非基线噪声。
- `file://` 直开：无错误浮层，canvas 正常，加载层已退出。`node --check` 全量 JS 通过；
  `tools/search-check.js` **83/83**；`tools/stats.js` 词条 98 / 挂载 97 / 匾额 85 **不变**，
  JS 15111 → **15197** 行。
- 规模对照（headless `fps-bench.js`，1600×1000 / Metal / `still=1`）：`capital`
  r149 1918 call / 2.92 M 三角形 → r187 **1904 / 2.74 M**，`overview` 3207 / 3.83 M →
  **3205 / 3.64 M**；帧率 42.4→44.1、35.7→36.7 fps，差在采样噪声内，**不作为性能结论**。
  三角形计数少约 6% 是 `renderer.info` 统计口径差异，十机位画面与拾取都一致，未发现几何丢失。

### 取舍与遗留

- **主动保留 r149 的 bump 旧语义**（r158 的改动在引擎侧是修正）。这样 v3.0 基线不用作废；
  若将来按新语义重调 `bumpScale`，应删掉 `restoreLegacyBumpScale()` 并重拍十机位基线。
- `LEGACY_RNG_LEAD = 128` 是相对 r149 的**差额**，不是普适常数。再升级 vendor 时重测一次
  `textures-start` 检查点即可；不要改种子 `20261018`，否则全部历史基线作废。
- 兼容性补丁都集中在 `renderer.js` 顶部、`debug.js` 与 `water.js`，带失配告警与注释，
  没有散进业务代码；vendor 仍是官方源码的纯打包产物，没有手改。
- 没有顺带做 WebGPU / 后处理 / 新光照模型的重构：这一版的目标是「引擎换新、画面不变」。
- 可见窗口的帧率复核（A5）与真人可用性测试（A1）转人工检查，见 `docs/release-checklist.md`，与引擎升级无关。

---

## v3.0 · 2026-11-07 · 南轴收口：外金水河 520 m、千步廊 288 间、T 字外郛、下马碑刻字

**主题**：v2.9 把天安门一带按实测重排之后，验收列出四条没做完的地方（B31–B34）。
这一版逐条关闭，四条的共性是「体量到位、关系与可读性没到位」，不新增词条、不改机位、不动随机流。
**状态**：已实现并跑完回归，**2026-11-07 已随 `v3.0` tag 发版**（v2.4 – v3.0 一次发版）。

### B31 外金水河延到实测 520 m

- 半长 `YH_HL` 186 → **260**，河身全长 372 → **520 m**，宽仍 16 m。依据：《北京市东城区志》记「宽 16 米、长 520 米，向东注入玉河」，西通西苑太液池。v2.9 只做了天安门前一段，两端在长安左右门内侧齐刷刷截断，太庙 / 社稷坛门外的公生桥成了「短河上的桥」。
- 广场铺装原本只到 `x=±210`，补两片 50 × 76 的地坪接到河端；两端收一个**石券暗沟口**（史料「今东西侧为暗沟」），不把河做成两头砌死的水槽。
- 河现在穿过 `x=±196` 的皇城折返墙，墙在 `z 862…882` 改为**三孔水关**：券间红墙墩 + 券顶实墙 + 过梁与黄琉璃压顶 + 浅色石券脸。只在墙两面贴暗色板的话，斜俯瞰会看成几块石板插在河里 —— 第一版就是这样，加了实体墩才读出「河从墙下穿过」。
- `city.js` 的 `blocked()` 补 `|x|<285 && 856<z<900`，否则四合院会贴着新河岸长出来。皇城外的胡同用独立 LCG，这一改只影响那一带的院落排布，不碰 `Math.random` 流。

### B32 千步廊按 110 + 34 间重排

- `createCorridor()` 新增 `bays`：传了就按间数立檐柱、加每间竖框与下槛、檐下一道通长额枋；不传的调用点保持旧柱距，其它连房的观感不变。
- 南北两段各 **55 间**（合计 110），折廊 **34 间**，每侧 144 间、两侧 **288 间** —— 《日下旧闻考》「各百有十间，又折而北向各三十四间，皆联檐通脊」。柱距 410 m / 110 间 ≈ **3.73 m**，与史料约 3.8 m 吻合；v2.9 的长度本来就是按间数排的，错在柱列按 12 m 一段自动生成，5.8 m 一根柱，走过去只数得出七十来间。
- 折廊长 `34 × 3.76 = 127.84 m`，余下 32 m 用同高红墙接到长安左右门；两段南北廊改为**首尾相接**，去掉原来 4 m 的断口（「联檐通脊」不该断）。

### B33 长安左右门嵌进皇城 T 字外郛

- v2.9 只给门配了一道 1.2 m 厚的院墙，门孤零零立在 T 字四角。北京市文物局记皇城南垣「前复筑 T 形宫廷广场」，两门「南各与千步廊东西两端相接，封闭 T 字广场」——广场本身就是皇城向南凸出的外郛。
- 折返墙改用**皇城规格**（h 7.5 / t 3.2 / 黄琉璃压顶，与 `city.js` 的 `HC` 同一组数）：北接 `z=800` 皇城南墙并加方形转角墩，向南到水关、到门北端；门南端接 T 字广场东西外墙直到大清门，大清门两翼补南墙封口。门仍是三阙、门洞东西向，长安街从券洞穿过。

### B34 下马碑刻字、大清门改石匾

- `textures.js` 新增 `GG.getStele()`：青白石底 + 竖排阴刻「**官员人等至此下马**」八字（故宫博物院《下马碑》）。下马碑从一块 1.4 × 3.2 的光面石板补成三层石条基座 + 抱鼓石 + 碑身 + 碑额，正反两面各贴一张字。
- 「大清门」匾改**横式石匾、青金石蓝字**（史料：青金石镶琢成字嵌在石板中，民国换匾才发现背面刻着「大明门」）。只换 `plaqueCanvas` 的外观分支，**保留 `plaque` 调用**：`plaqueCanvas` 的 1400 次噪点循环消耗 `Math.random`，删掉会把 `?seed=1` 之后树位与散布的随机流整体挪走。
- 中门券脸外圈 0.62 w → **0.54 w**，否则券顶 10.25 m 正好压住檐下 9.9 m 的石匾，蓝字只剩上半截。

### 取舍

- 河只做到 520 m，两端收在暗沟券口，不铺织女河与御河的全段；真实水系出皇城后的走向不是这一版的题目。
- 折廊 34 间按统一 3.76 m 柱距排，占 128 m，与长安门之间 32 m 用红墙接，不为了凑长度把柱距拉到 4.7 m。
- 水关三孔、碑额云纹都是**示意**，没有按实物考订券洞尺度与纹样；下马碑只刻汉文，不编造满文 / 蒙文。
- 长安左右门之外的乾隆「东、西三座门」未做（后增筑，位置更远）。

### 验收

- `search-check` **83/83**；`probe v24` **27/27**、`v25` **27/27**、`deepLink` **5/5**、`pick` **101/101**、`lod` **29/29** 块。
- 规模（`probe lod`，1600 × 1000 / Metal）：`capital` 1915 → **1918** draw call、2.90 → **2.92 M** 三角形；`overview` 3204 → **3207** / 3.82 → **3.83 M**。柱列虽密，但按段合并成少数 Mesh，涨幅只有 3 个 call。
- 词条 98 / 挂载 97 / 匾额 85 **不变**（没有新增可点建筑）。JS 14856 → **15111** 行。
- 新基线 `tools/baseline/v3.0/` 十张（Metal + `seed=1` + `nofade=1` + `still=1` + `time=noon` + `BUDGET=4000`）；`tools/after/b31-b34/` 另存八张南轴近景。与 v2.9 不能逐像素比：南轴几何与河带胡同排布都变了。

---

## v2.9 · 2026-11-07 · 天安门一带：外金水河七桥、千步廊重做、大清门按实测重排

**主题**：南面中轴的最后一进。v2.8 之前这一段是压缩的（天安门 820 → 大清门 920，
只有 100 m），外金水河和七座金水桥根本放不进去，大清门是一座 36 × 13 的小门楼。
这一版按实测 1:1 重排：天安门城台压在皇城南墙线上，外金水河 872，长安街 908，
千步廊 946–1360，大清门 1372 —— 天安门到大清门 545 m。
**状态**：已实现并跑完回归，**tag 仍待打**（v2.4 – v2.9 一次发版）。

### 天安门按实测重做

- 城台 66 × 25 × 12.5 → **72 × 40 × 13**。公开数据"城台长 120 m"是把两侧**马道**算进去的：
  城台本体 72 m，加两侧各 24 m 才是 120 m。这一版把马道真的做出来（`ramps` 参数，
  34 级台阶，落在城台东西两侧），所以两个数字同时成立。
- 下加 **1.59 m 汉白玉须弥座**（`plinthH`）。旧版城台直接落地，红墙像一块砖。
- 五券门按实测：中门 **8.82 × 5.25**，其余四门 4.6 × 7.4，门心与桥心对齐（0 / ±12.17 / ±22.39）。
  旧版按城台宽度推，中门宽到 9.36 m，五门间距 15.8 m，跟桥对不上。
- 城楼面阔九间进深五间：主楼 46 × 16 → **63 × 27**（57.14 柱网 + 周围廊）。
- **女墙改成环形**：旧版是 baseW × baseD 的一整块实心红盒子，城台顶上多出一条通红的厚板，
  把城楼"抬"在一个墩上。五凤楼、端门、神武门、东西华门全都带着这个毛病，这一版一起修。
- 端门同步按同形制加大（60 × 30 × 11.5，五门）。

### 外金水河与七座金水桥（B30 关闭）

- 河：宽 **16 m**、长 372 m（实测总长 520 m 含中山公园西段，这里只做天安门前一段），
  水面 0.2 m、双帮汉白玉河岸 0.8 m。
- 桥：御路桥 42 × 8.55、王公桥 37.6 × 5.78、品级桥 34.97 × 4.66，桥距 5 m；
  太庙 / 社稷坛门外两座公生桥 26.43。桥面按正弦弧起拱，**三孔拱券**用发暗面板贴在桥身两侧。
- 桥身必须跟着桥面走：只做桥面的话，从长安街看是一块浮在半空的白板。
- ⚠️ **坑**：`GG.geo.box(w,h,d,{z,y,rx})` 忘了 `x: cx`，七座桥会全部叠在中轴上，
  症状是"只有中间那座有桥面"。排查靠打印合并后几何的 boundingBox（`x -4.3..4.3` 露的馅）。
- **华表四根**（《大明会典》"石桥前立华表二，门之内立华表二"）：八角须弥座 + 收分柱身
  + 云板 + 承露盘 + 蹲兽，高 9.5 m。
- **石狮两对**：新增 `shishi()`（汉白玉，连座 2.4 m）。旧版用的是 `lion()` 铜狮，
  大小和材质都不对 —— 铜狮只在太和门、太和殿前。

### 千步廊重做

- 御路 **545 m**（《清会典》记 T 字广场南北 540 m）：廊房南北向各 110 间、北端折 34 间，
  这一版按"每侧两段 202 m + 一段 150 m 折廊"排，硬山**灰筒瓦**、红墙、联檐通脊。
  旧版每侧只有一段 74 m，两头断开，读不出"一条街"。
- 补**长安左门 / 长安右门**（各三阙 31.34 × 13.14，门洞东西向，长安街由此穿过），
  以及它们到皇城南墙的两道短墙，把 T 字广场的东西两边封住。
- 补**千步廊两侧的衙署**：每侧三进院落（院墙 + 正房 + 两厢，硬山灰筒瓦），
  "千步廊两侧分置中央衙署，文东武西"。不题名、不进索引，只做体量。

### 大清门按实测重做

- 面阔五间 **37.34 m**、进深三间 **14.37 m**、通高 **15.61 m**，汉白玉须弥座 1.3 m，
  红色抹灰墙身，中央三间辟券门，单檐歇山五样黄琉璃，砖石仿木、**没有柱廊**。
  依据：故宫博物院《明代北京皇城诸内门考》实测数据。
- 门前补**棋盘街**（132 × 56，绕以石阑）、石狮一对、下马石牌一对。

### 顺带修的四处

| 问题 | 症状 |
| --- | --- |
| 皇城南墙在天安门两侧留 ±118 的豁口 | 红墙断在半空；改成 ±36，从城台侧壁接出去 |
| 前门大街宽 46 m、从 z=830 起 | 大街横穿千步廊与大清门；改成 30 m、从大清门以南 1390 起 |
| 行道树 `treeLine(-26, 900, …)` 种进 T 字广场 | 千步廊里长出一排松树；两处 `treeLine` 起点改到 1400 / 广场两侧 |
| 端门—天安门之间两块大草地 | 皇城内御道院子没铺装；铺装从 420 × 620 扩到 420 × 700（700…1400） |
| 城内留空区只到 z=900 | 胡同长进千步廊；`blocked()` 扩到 1400，棋盘街另加一段到 1690 |

### 验收

- `search-check` 83/83、`probe v24` 27/27、`v25` 27/27、`pick` 101/101、`lod` 29/29 块。
- 规模：`capital` 1861 → **1915** draw call、2.85 → **2.90 M** 三角形；
  `overview` 3152 → **3204** / 3.76 → **3.82 M**。涨的是七桥、千步廊六段、六组衙署、长安左右门。
- 匾额 83 → **85**（长安左门 / 长安右门）。JS 14438 → **14856** 行。
- 新基线 `tools/baseline/v2.9/` 十张（Metal + `still=1` + `seed=1`），与 v2.8 不能逐像素比。

---

## v2.8 · 2026-11-07 · 形制收口：工字形三台、午门对齐宫墙、雁翅楼与四角院落

**主题**：v2.7 明确列了四条"这一版没做"的硬伤。这一版逐条关闭：
三台从矩形改成工字形、午门城台与宫城南墙对齐、两翼补上长庑、四角与两组坛庙补院落。
**状态**：已实现并跑完回归，**tag 仍待打**（v2.4 – v2.8 一次发版）。

### 三台改工字形（B26 关闭）

- `terraceGeometry` 新增 `opts.waistCut = { z0, z1, inset }`：每层台基拆成"南段 / 束腰段 / 北段"
  三块各做须弥座，收进量按本层宽度等比缩放。122 × 236 的整矩形是 28 792 m²，
  束腰两侧各收进 22 m、跨 70 m 之后约 **2.5 万 m²**，与实测一致。
- 新增 `GG.geo.terracePath()`：工字形闭合折线，栏杆与螭首共用一份轮廓。
  `railingGeometry` 增加 `poly` 参数按折线铺；螭首改成沿折线按外法向生成。
  不这么改，束腰那一段的望柱和龙头会整齐地悬在半空。
- 补**束腰东西踏跺**：中和殿一段收进 22 m 之后，束腰侧面是一堵 8.1 m 高的死墙。
- **十八座铜鼎改排位**：原来一路排到 z=58，收进束腰以后最后两只悬在台面之外，
  改成 172 → 120 在太和殿那一段宽出台面上排。

### 午门与宫墙对齐（B28 关闭）

- 午门整体**南移 63 m**（z 430 → 493）：城台北面对上宫城南墙（z=476，墙 476…484），
  两翼伸到 z≈555。旧版停在 430，城台与墙之间隔着 30 m，从任何角度看都是两截。
- 护城河**南段单独南推**：内沿 494 → 574、外沿 542 → 626（河宽仍是 52 m）。
- ⚠️ **坑**：护城河是 `Shape` 建在 XY 平面再绕 X 轴转 −90°，`rotation.x = -π/2` 会把
  形状的 y 翻成世界 −z。旧版南北对称，翻不翻看不出来；一旦只推南岸，
  正负号写反会把整条南河翻到北边去。这一版因此把形状坐标显式写成 `-Y_S / Y_N`。
- 端门 700、天安门 820、大清门 920、千步廊 873、太庙与社稷坛北移到 762；
  端门内广场 626…689（63 m），朝房两段各 18 m，阙左门 / 阙右门在 640。
- 城根到河边原先露出近百米裸地（草绿底色），补 100 m 宽的砖地河岸；
  护城河外林带从 z 560…720 挪到 646…780，不再有树长在水里。

### 雁翅楼（B27 部分关闭）

- 两翼城台上各补一道长庑，把同侧两座阙亭连起来。《国朝宫史》记"折向南建廊庑 13 间
  连至四隅，亭间连以长庑"。城台进深 44 m，两亭之间只剩 17 m，**做不满 13 间**，
  取 18 m 通长连房 —— 比例上是"亭—庑—亭"，不做逐间考订。这条如实记在 ROADMAP B27。

### 四角与坛庙（B29 关闭）

- **太庙**改三进院：戟门—享殿—中殿—后殿，东西配殿各 42 m，东西廊庑各 150 m，
  二进院加分隔墙与中门。
- **社稷坛**补东西配殿与东西廊庑，方坛与拜殿保持原位。
- **东南 / 西南角**补四组值房院落（院墙 + 正房 + 东西厢房），不题名、不进索引 ——
  只做体量，避免造出"点开是空卡"的幽灵条目。
- **文华殿 / 武英殿 院墙收窄**（w 92→86、d 116→106）：原来的院墙与南三所重叠 15 m，
  南三所东移 14 m（232 → 246），南薰殿南移到 302 让出南墙。

### 其它

- 修掉一处 **华表错位**：天安门前那对华表的柱身改到 z=852 之后，顶盖还留在 824，
  柱与盖错开 28 m —— 一次只替换了同一行里第一处 z 值造成的。
- 第一人称出生点 [0,0,430] → [0,0,400]：午门南移后原出生点正对 138 m 空场，
  `lookAtPlaque` 的 120 m 半径扫不到任何匾额，v24 探针会挂。

### 回归

- `search-check` 83 / 83；`probe.sh v24` 27 / 27、`v25` 27 / 27、`pick` 101 / 101、
  `lod` 正常（`capital` farBlocks 29/29）。
- 规模：`capital` 1535 → **1861** draw call、2.71 → **2.85 M** 三角形；
  `overview` 2813 → **3152** / 3.62 → **3.76 M**。涨的是四角院落与两组坛庙。
- 新基线 `tools/baseline/v2.8/` 十张；匾额 81 → 83（太庙中殿、后殿）；
  JS 14230 → 14438 行。

### 这一版没做

- 雁翅楼只有一道 18 m 连房，不是 13 间（城台进深不够，见 B27）。
- 午门仍是"正楼 + 四阙亭 + 连廊"，没有做正楼两侧的朵楼与明廊三间。
- 三台的工字形是两个直角缺口，真实三台的束腰有斜抹角。

---

## v2.7 · 2026-11-07 · 南半部补厚度：城墙改回真形制、端门内广场朝房、内金水河石渠

**主题**：斜俯瞰时宫城前半部分（午门—端门—天安门一线与太和门广场）密度不够，
画面下半截是一整片空地。这一版不动中轴建筑，只补"围合"与"厚度"：
把城墙从一条红线改成有垛口、有宇墙、能站人的城垣；把端门内广场补上百余间朝房；
把内金水河从一条蓝带子改成有石帮岸的水渠。同时修掉两处明确的史实错误。
**状态**：已实现并跑完回归，**tag 仍待打**（v2.4 / v2.5 / v2.6 / v2.7 一次发版）。

### 城墙形制（改错，不是加戏）

- **墙身**：高 9.6 → 9.9 m，厚 2.6 → 8.0 m（真实底宽 8.62、顶宽 6.66、两侧收分 0.96，
  见故宫博物院《紫禁城的城垣》）。旧值让宫城看起来像围着园子的院墙。
- **垛口回来了**：v1.2 曾把宫城城墙的垛口去掉，理由写在当时的 CHANGELOG 里
  （"紫禁城城墙是平滑红墙 + 双道压顶，没有垛口"）。这条是错的：城垣顶部外侧
  砌堞墙、上置品字形垛口，通高 1.34 m、厚 0.37 m；内侧砌宇墙（女儿墙），略低于堞墙。
  `createWall` 新增 `rampart` 分支：堞墙下段通长、上段按 2.2 m 垛距立垛，
  垛口自然成"品"字；宇墙顶压黄琉璃；两墙之间海墁城砖。
- **角楼抬到墙顶**：本体从 y=9.9 起算。旧版从地面起算，墙一加厚整座楼就被埋进墙身。
- **漫游边界**同步到墙内壁（`CONFIG.fps.bounds` ±371.4 / ±475.4，墙体 AABB 厚 8 m）。

### 端门内广场：把南轴拉开，补朝房与阙门

- **轴距修正**：端门 590 → 656，天安门 700 → 792，大清门 818 → 890。
  护城河南沿在 542，旧版端门放 590 只剩 37 m 深的院子，而《国朝宫史》记
  端门至午门之间的院落是 30680 m² —— 平面比例差了一倍多，那一段只能是空场。
- **朝房**：御道两侧各两段通脊连房（进深 10 m，檐高 4.4 m）。
  依据《国朝宫史》端门内东朝房五楹为礼科公署、西朝房五楹为工科公署，
  再北左右朝房各四十二楹为六部九卿朝房，合计百余间。不做逐间考订。
- **阙左门 / 阙右门**：午门左右稍南，坐西朝东 / 坐东朝西，面阔三间单檐歇山；
  出门东为太庙、西为社稷坛。
- **千步廊**：两道 6.2 m 高墙改成两条带柱列的敞廊（长 76 m、进深 11 m）。
  依据《古今图书集成》"大清门在天安门正南，中为驰道，东西长廊，名千步廊"。

### 太和门广场与太和殿广场

- **内金水河改石渠**：平滑的 `TubeGeometry`（压扁的扁管子铺在地面）改成
  "直段 + 折角 + 双帮条石河岸"：河身 12.8 m 宽，水面 y 0.22，河帮 0.62 m，
  折角处压角石。桥面同步压薄（1.5 → 0.55 m），桥位按河心线求。
- **中左门 / 中右门**：补在三台东西两侧的墙上，把太和殿广场的东北、西北两个角封住。
- **昭德门 / 贞度门换回正确左右**：史载"太和门之左曰昭德门，右曰贞度门"，
  左为东。旧版东侧挂的是贞度门。
- **文华殿 / 武英殿 补院墙与配殿**：两区原本是三座正殿浮在空地上，
  现在各有一圈 5.6 m 院墙、东西配殿与院内铺装。

### 回归

- `node tools/search-check.js` 83 条全通过；`tools/probe.sh v24` 27/27、
  `pick` 101/101、`lod` 正常（`capital` farBlocks 29/29）。
- 规模：`capital` 1465 → 1535 draw call、2.64 M → 2.71 M 三角形；
  `overview` 2743 → 2813 / 3.55 M → 3.62 M。
- 新截图基线 `tools/baseline/v2.7/` 十张（Metal + `still=1` + `seed=1`）。
- 匾额 77 → 81（新增阙左门、阙右门、中左门、中右门四块匾）；JS 14034 → 14230 行。

### 这一版没做

- 三台仍是矩形，没有做成工字形（真实三台是工字形，面积约 2.5 万 m²）。
- 午门两翼的雁翅楼仍是"实心城台 + 四座阙亭"，没有做 13 间廊庑连到隅亭。
- 午门城台与宫城城墙之间还留着 33 m 的错位（真实是连成一体）。
- 东南、西南角（銮驾库、内阁、南上驷院一带）与太庙 / 社稷坛的配殿、廊庑仍是空的。

---

## v2.6 · 2026-11-05 · 精美优先：远景 LOD、天候世界域与近景细节

**主题**：用远景的体量代理把 draw call 省下来，换近景的瓦垄、斗拱与中景的雪雨；
顺手修掉四套天候的天空从来没生效的老 bug。
**状态**：四项已实现并跑完回归，**tag 仍待打**（v2.4 / v2.5 / v2.6 一次发版）。

### 远景 LOD（B18）

- 新增 `js/lod.js`：按 620 米网格把 101 个建筑分成 **29 块**，整块换成一个
  「墙盒 + 坡顶」的 `InstancedMesh` 对（**58 个代理 mesh** 替代上千个 draw call）。
- 原 Group 只设 `visible=false`、**不移出场景，也不移出 REG**。Raycaster 不检查 `visible`，
  所以远景照样点得到、标签与聚焦机位也不受影响（`probe.sh pick` 101/101 仍全中）。
- 只在相机到注视点 **> 3200 m** 时启用：`capital`（6.4 km）走代理，`overview`（2.9 km）及
  所有近景机位保持全精度。切换有 90 米滞回，飞行与漫游中不切。
- 代理开 `castShadow / receiveShadow`，否则整块宫城比周围亮一截；材质亮度压到 72%。
- 实测：`capital` draw call **3146 → 1465**、三角形 **3.53 M → 2.64 M**、
  帧率 **38.3 → 49.7 fps**；`overview` 2743 call / 41.2 fps，与基线持平。
- `?lod=0` 可关闭，供截图与帧率对照。

### 天候粒子覆盖世界域（B15）

- 粒子从单层 520 米改成**双层**：近层 520 米保持原密度与尺寸，远层 2200 米、粒子更大更淡，
  补上中景的雪 / 雨。总粒子数约 2.1 倍，2 个 draw call。
- 相机高于粒子层时整层上抬到脚下（`camY - height * 1.2`），全景俯视才看得到雪。
- 两层都改成**固定像素大小**：`sizeAttenuation` 在俯视时会把一朵雪花放大成白纸片。

### 天候 tint 从未生效（bug）

- `renderer.setSun` 一直读 `GG.weather.tint`，但 `weather.js` 只改了模块内的 `tint`、
  **没有导出**，所以四套天候的天空、雾色、日照倍率全部没生效——雨天的天还是晴天的蓝。
- 补上 `tint` 导出后，雨天是灰蓝阴沉、雪天是灰白冷调加厚雾，才第一次真正成立。

### 环境贴图六档

- 四档在 v2.4 已实现；这轮补 **晨初 / 暮末** 两档，共六档，切档点按 `dayT` 细分。
  每次跳变幅度减半，时间轴拖过晨昏时反射不再整片一跳。
- 仍在档位硬切（`scene.environment` 只支持一张），不做双贴图混合。

### 近景几何

- `roofDetail` / `dougongDetail` 原先只给太和殿开，这轮扩到**中和殿、保和殿、乾清宫、坤宁宫**：
  屋面有立体瓦垄、檐下有密排斗拱。
- 祈年殿三层檐下各补一圈**圆环密排斗拱**（48 / 48 / 40 攒），替掉原来的一圈光板暗带；
  三重檐第一次在近景立得住。
- 三角形增加约 22 万（overview 3.33 M → 3.55 M），被 LOD 省下的预算覆盖。

### 验证

- `tools/probe.sh lod`（新增）：29 块 / 101 代理、capital 29/29 切换、overview 0、close 0、
  REG 仍含太和殿；`v24` 27 / `v25` 27 / `deepLink` 5 / `pick` 101 全绿。
- `tools/search-check.js` 83 条全过；`tools/stats.js` 见 README 状态块。
- 新增基线：`tools/baseline/fps-v2.6.json`、`tools/baseline/v2.6/` 十机位；
  `fps-bench.js` 支持 `OUT=`，不再覆盖 v2.4 基线。

### 取舍与遗留

- **`capital` 的宫城变成体量块**：6.4 km 外看不到檐口与院落，换来 30% 帧率。
  近看请切 `overview` 或更低机位；`?lod=0` 可对照。
- 代理不区分殿宇等级，只用块内多数材质（黄 / 蓝 / 灰瓦）。
- 环境贴图仍是六档硬切，没有真正的双贴图混合。
- 六宫这类"几何在世界坐标、Group 位置为 0"的建筑，LOD 只能靠 `visible` 隐藏——
  曾试过 `scene.remove`，`pick` 立刻掉了 12 条（世界变换丢失）。
- A1 真人测试、A5 前台复核、A4 打 tag 仍未做。

---

## v2.5 · 2026-11-04 · 实用优先：让内容被找到、被走到、被读到

**主题**：v2.4 的玩法做完了，但 98 条词条里只有 31 条被导览、清单或朝代对比点名，67 条没有任何引导入口。
这一版不动几何、不改渲染管线，只补「找得到 / 走得到 / 读得到」。
**状态**：五项功能已实现并跑完自动化回归，**tag 未打**；v2.4 的人工验收（A1 / A5）仍未做，清单见 `docs/release-checklist.md`。

### 新增

- **搜索增强**：新增 `js/search.js`，把命中规则抽成唯一一份纯函数，`ui.js` 与 `tools/search-check.js` 共用，
  不再各写一套。检索范围从名称 / 英文 / 拼音扩到 `desc` / `note` / `form` / `scale` / `status` 正文；
  加模糊音归一（`zh`↔`z`、`ch`↔`c`、`sh`↔`s`、`n`↔`l`、前后鼻音）与编辑距离 1 的错字容错
  （含一次相邻字母换位）。命中分四级：标题精确 / 正文精确 / 模糊音 / 错字，同组内按等级重排，
  模糊结果加淡金色边线。**中文错字容错只比建筑名**，正文不开放容错，否则会满屏误命中。
- **引导覆盖**：`js/data/tour.js` 从 2 线 24 站扩到 **5 线 59 站**（新增东路、西路、京师），
  `js/data/quests.js` 从 3 组 27 项扩到 **6 组 59 项**（两翼与内廷门殿 / 宫门与内城九门 / 散点拾遗）。
  去重后 **97 / 98** 条词条被点名，唯一没进的是无实体的区域词条「御花园」——写进去会变成点开是空卡。
  新增站点的字幕只复述 `info.js` 已有正文，不引入新史实与尺寸；路线 tab 由数据自动生成，未改 `index.html`。
- **标注分组与命中高亮**：`js/labels.js` 支持按分类只看一组，非本组标签 `tabIndex = -1`，
  键盘不再逐个 Tab 走完全部 101 个标签。分组顺序在 `CONFIG.label.groups`，按钮 / `[` `]` 键 / `?labelgroup=` 都从它推导。
  搜索命中通过 `gg:filter` 事件传到标签层，命中项优先占位、加 `is-match` 高亮，不被矩形避让挤掉。
- **深链补全**：`viewLink()` 除机位 / 注视点 / 选中建筑 / 日照 / 语言外，补 `weather` / `era` / `quest` / `labelgroup`。
  清单进度按原约定不进链接。启动解析把朝代放在清单之前，两个参数同现时保留朝代状态、只让清单占左侧栏。
- **无障碍补缺**：新增 `js/a11y.js` 与三块 sr-only 文本。`#scene-alt` 每约 2 秒刷新机位尺度、可见标注名与选中建筑
  （远景看不到标签时改提示用侧栏索引），`#a11y-status` 播报标注分组、漫游准星选中，
  `#search-status` 播报搜索结果条数；canvas 用 `aria-describedby` 关联摘要。

### 新增 / 扩大的回归

- `tools/stats.js` 新增 `guided` 统计块（路线 / 站点 / 清单组 / 条目 / 被点名词条 / 未点名列表），
  文档里的引导覆盖数字只从这里取。
- `tools/search-check.js` 从 **37 条扩到 83 条**：新增正文检索、模糊音等价类、错字与换位、命中分级、
  零结果不误报，以及导览站数 / 实体、清单实体、引导覆盖完整性断言。搜索断言直接 require `js/search.js`。
- `tools/probe.sh v25` **27 项**（搜索 / 标签分组 / 深链 / 无障碍），`tools/probe.sh deepLink` **5 项**（URL 回读）；
  `v24` 的清单组数 / 项数断言改成从数据推导，不再写死 3 组 27 项。`pick` 仍 101 / 101 无未命中。
- 自查图：Metal 后端四张（默认工具条 / 六组清单 / 五个路线 tab / 前朝分组），预检通过；`file://` 直开无错误浮层。

### 取舍与遗留

- **不动几何、不动渲染**：精美轴（LOD、粒子世界域、近景深化）单独立项，避免和界面改动混在一版里说不清帧率归因。
- **v2.4 截图基线已过期**：工具条新增「标注 · 全部」按钮，界面截图与 `tools/baseline/v2.4/` 不再逐像素可比；
  旧基线保留作历史，需要新基线时按 `docs/dev-tooling.md` 重跑十机位。
- **新增导览跨区域转场仍是直飞**（B17 同类）：京师线从宫城切到外城坛庙没有插值。
- **清单六组需要滚动**：面板最高 `calc(100vh - 200px)`，第六组在折叠处以下。
- **画布摘要只是文字列表**，不描述方位与遮挡；搜索容错不做分词与语义。
- A1 真人 5 分钟测试、A5 前台窗口帧率复核、A4 打 tag 仍未完成。

---

## v2.4 · 2026-11-04 · 有意思：探索玩法与穿越（M7）

**主题**：给「逛一圈就走」的人一个再逛一圈的理由，并把 v2.3 之后累积的五轮未发布场景内容收进同一个版本。
**状态**：功能已实现并跑完回归，帧率与截图基线已补齐，**git tag 尚未创建**；真人可用性测试与前台窗口复核仍未做，见文末遗留。

### 新增（M7）

- **探索清单**（T7.1）：`js/data/quests.js` + `js/quests.js`。三组共 27 项——中轴十殿 / 六宫十二院 / 五处点景。
  判定完全复用 `ui.js` 的「已阅」集合：打开词条即算到过，不另存进度、不计时、不排名。
  每组完成时弹一次金色提示，`localStorage` 记住弹过，关闭后不再出现。按 `Q` 或点「探索」打开，
  面板盖住侧栏，点条目直接聚焦到建筑。
- **朝代对比**（T7.2，只做说明）：`js/data/eras.js` + `js/eras.js`。明 / 清两个 tab，8 处有据可查的差异
  （奉天门→太和门、谨身殿→保和殿、坤宁宫改建、玄武门→神武门、大明门→大清门、大祀殿→祈年殿、
  万岁山→景山、军机处为清代新增）。每处带年代标注与依据说明，界面固定显示
  「示意对比，非史实复原动画」；按 `E` 或点「明清」打开，切换后信息卡里对应词条追加一段差异注记。
- **第一人称漫游**（T7.3）：`js/fps.js`。`WASD` / 方向键移动、鼠标转头（`Shift` 快走）、
  `Esc` 或 `F` 退出；抬头时对准檐下匾额会浮出殿名。碰撞是注册建筑包围盒 + 四面宫墙 AABB +
  宫城内边界的 XZ 分轴滑动，退出时把 `orbit.target / theta / phi / radius` 从当前相机反算回来。
- **运行时探针**：`tools/probe.sh v24` 新增 27 项端到端断言（清单判定与完成提示、朝代切换与信息卡注记、
  漫游进入 / 碰撞 / 匾额 / 退出复位、脚本异常）。
- **纯函数断言**：`tools/search-check.js` 从 23 条扩到 37 条，覆盖清单条目与双语完整性、进度计算、
  朝代差异的词条引用 / 年代 / 依据说明 / 按名去重。

### 改动

- `ui.js` 的 `markVisited()` 派发 `gg:visited` 事件，清单据此就地刷新勾选（不重建 DOM、不丢键盘焦点）；
  信息卡新增 `#info-era` 注记块，由 `app.js` 传入的 `eraNote` 回调供稿。
- `orbit.js` 的 `move` 与 `wheel` 补 `enabled` 检查；`views.js` 新增 `cancel()`。
  第一人称激活时 `orbit.enabled=false`、镜头飞行取消，主循环只让 `fps` 写相机。
- 主循环在漫游时改用 `fps.anchor()` 作阴影锚点、跳过悬停拾取与标签投影；
  canvas 点击改走准星拾取（Pointer Lock 下 `clientX/Y` 已失效）。
- `config.js` 新增 `fps` 段（眼高、速度、边界、宫墙 AABB、出生点、匾额节流），不散落业务常量。
- `index.html` 加载顺序在 `data/tour.js` 之后插入五个新模块；新界面节点全部双语并带 `aria-*`。

### 收口（v2.3 之后的五轮内容一并归入本版）

京师三层城垣与 17 座城门、太液池与 1.1 万院胡同、三大殿立面与殿内进深、
宫城形制细节（午门五凤楼 / 角楼 / 和玺彩画 / 三交六椀菱花窗）、
清乾隆十九年天坛坛域——此前五条「未发布」记录均为本版的场景内容，不再单独发版。

### 取舍

- **「五处陈设」改成「五处点景」**：日晷、嘉量、铜鼎、品级山没有独立词条，
  硬做清单会变成「点得到、打开是空卡」的幽灵条目。改用堆秀山、万春亭、千秋亭、钦安殿、角楼五处有词条的实体。
- **朝代切换不动几何**：不做建筑增删与复原动画，避免伪史料与范围膨胀（R3 / R4）；
  依据只写「本场景词条 + 通行沿革」，不标未经核对的卷次。
- **漫游范围限宫城以内**：城外胡同是实例化体块，没有逐院碰撞体；四面宫墙按整墙阻挡，城门洞不做通行判定。
  不做台阶、斜坡与逐构件碰撞。
- **「抬头看匾」用几何判定而非射线**：平视时射线会从台基侧面穿过去，反而打不到高处匾额；
  改为「前方最近建筑 + 方位角 + 仰角」判定，匾额高度按 `labelY` 折半近似，属示意。
- **Pointer Lock 是可选增强**：被浏览器拒绝或 `?fps=1` 时退回按住左键拖拽转视角。
- **沉浸模式与漫游共用 `display:none` 隐藏**：虚拟时间截图里 CSS 淡出过渡不会走完，
  用 `opacity` 会把半透明旧界面截进画面。

### 收尾补记（2026-11-04 同日）

- **A2 帧率基线已建立**：新增 `tools/fps-bench.js`，用 CDP 真实墙钟采样 rAF（不用 `--virtual-time-budget`），
  固定 viewport 1600×1000 / dpr 1 / res 1.0 / `still=1` / ANGLE Metal。
  `tools/baseline/fps-v2.4.json`：`capital` 38.3 fps、`overview` 41.1 fps（M4 / Chrome 156）。
  **原判据无法追溯**——T7.3 开工前没测，这份基线用于后续版本前后对照，不用于判定 T7.3 降幅。
  一次成功的前台窗口采样（38.3 / 41.3 fps）与之吻合，但可见窗口在本环境会被系统回收，复核留作 A5。
- **A3 十机位截图基线已归档**：`tools/baseline/v2.4/` 十张，统一 Metal / `seed=1` / `nofade=1` /
  `still=1` / `time=noon`，预检通过，`corner` 抽查为完整画面。口径与踩坑见 `docs/dev-tooling.md`。

### 遗留

- **5 分钟可用性测试未做**：需要一个没用过的人、不做说明地自己完成一组清单；AI 无法代劳，M7 因此尚未最终验收。
- **前台窗口帧率复核未做**（A5）：脚本已备好，需在普通终端单视图执行。
- tag 未打；`ROADMAP.md` 保留 Backlog 与上述两项人工动作。

---

## 未发布（并入 v2.4）· 2026-10-21 · 天坛复原（第五轮）

**主题**：把天坛从「一块草地加三个蓝顶」做成清乾隆十九年（1754）定型的坛域——
两重坛墙、五组建筑、一条丹陛桥，尺寸按实测，材料按坛庙制度。
**另**：修掉一处会让整个南区变胡同的地坪深度冲突，并让错误浮层接住 `unhandledrejection`
（否则布局管线一挂，页面安静地停在加载层，预检也查不出来）。

### 新增

- **`js/tiantan.js`（1387 行）**：天坛独立成模块。坛墙、祈谷坛、圜丘坛、皇穹宇、斋宫、
  神乐署、牺牲所、七十二长廊、七星石、燔柴炉、望灯台、柏林，一次建完。
- **祈谷坛**：三层圆台 91 / 80 / 68 米、高 5.6；祈年殿 38.2 米、三重檐、二十八柱；
  祈年门五间、东西配殿九间、皇乾殿五间、内壝 157.5 × 187.5、北墙三座琉璃门。
- **圜丘坛**：三层 23.65 / 39.3 / 54.92 米、高 5.17；九环石、360 块栏板（72 / 108 / 180）、
  四面九级踏跺；内圆外方两重壝墙、八组二十四座棂星门；燔柴炉、八燎炉、三望灯台、具服台。
- **皇穹宇**：19.5 米单檐圆殿、16 柱、回音壁 61.5 米 / 3.72 米、南面三座琉璃门、东西配殿。
- **斋宫**：两重宫墙、两道御沟、无梁殿、寝殿、钟楼、铜人亭；全用绿琉璃。
- **丹陛桥**：长 360、宽 30，北高南低，三路分色，中部走牲道券洞。
- **蓝琉璃**：新增 `tileBlue` 贴图与 `tileBlue / tileCapBlue / tileEndBlue / ridgeBlue` 材质。
- **天坛柏林**：4583 棵，21 米抖动网格 + 整数哈希，不消耗 `Math.random`。
- **词条**：新增祈年殿、圜丘、皇穹宇、斋宫四条；天坛词条改写为乾隆朝口径。
- **`docs/tiantan.md`**：复原依据、时期与范围、尺度表、材料与纹饰、取舍清单。

### 改动

- **天坛从 `city.js` 拆出**：`city.js` 只留一次 `GG.tiantan.build(scene, mark, treeSpots)`；
  旧版的 `roundHall / altar / templeOfHeaven` 删除。
- **地坪挖洞**：城市地坪挖掉外坛 1703 × 1657 的轮廓，内坛再从外坛地坪里挖出来。
  三张地坪不重叠，3 km 外不再出现「南区变胡同」的深度冲突。
- **`createHall` 支持蓝瓦**：`cfg.blue` 同时切换屋面、屋脊、瓦当与不发光隔扇；
  坛庙夜里不点窗纸。
- **`createCorridor` 支持材质覆盖**：长廊用灰筒瓦，不跟宫城的黄瓦。
- **`stats.js` 扫描 `tiantan.js`**：`marks.push(group, 'key', …)` 也计入挂载，否则四条新词条会误报未挂载。
- **错误浮层接住 Promise 异常**：`unhandledrejection` 写进 `#__err`。

### 取舍

- **不做室内**：祈年殿的九龙藻井、龙凤石，皇穹宇的金龙藻井都不建。
- **斗拱是一圈暗带 + 贴图**：逐攒斗拱在 300 米外不可辨，几何量不划算。
- **瓦垄是贴图 + 顶点明暗**：没有逐张筒瓦的断面。
- **回音壁三门是贴墙门洞**：圆墙开洞要重做 Extrude 轮廓，先用门洞贴墙。
- **祈年殿取光绪重建形制**：乾隆原物已毁，现存殿身与乾隆原制同构。
- **圜丘中层直径插值**：资料只给上下层，中层 39.3 米是示意。
- **位置仍按京师棋盘压缩**：中轴 x=2350、南墙 z=3960，不对应现代北京坐标。

### 遗留

- 祈年殿、皇穹宇近看仍是「体量 + 贴图」，没有真正的斗拱层与瓦件。
- 圜丘栏板的龙 / 凤 / 云纹只保留在文档里，几何是素面。
- 神乐署、牺牲所只有院墙与几座体量，没有内部廊房。
- 坛内的神库、神厨、宰牲亭未按院落细分。

---

## 未发布（并入 v2.4）· 2026-10-20 · 三大殿与殿前细节（第四轮）

**主题**：把三大殿从「远看正确」推到「近看站得住」——屋面瓦垄、殿内纵深、隔扇门钉、广场石活。
**另**：修掉一处会让整个场景黑屏的崩溃。`taiheFacade` 里 `xform` 未定义，抛在 `GG.layout` 里被 Promise 吞掉，`window.onerror` 抓不到，预检放行；结果是 canvas 全黑、只有 UI。

### 新增

- **屋面筒瓦立体起伏**：`roofGeometry` 新增 `tileRelief`，沿横向按 0.525 m 一垄压出余弦波纹（与瓦垄贴图同周期，避免摩尔纹），靠近正脊衰减。只对 `roofDetail` 的殿宇生效。
- **殿内可见**：太和殿前檐正中三间挖空成一间 6 m 进深的暗室——后段墙身后退、前脸只留左右两垛与走马板，内立两根蟠龙金柱、屏风与宝座。此前明间是一幅贴在墙上的透视贴图。
- **隔扇门钉**：隔扇裙板上加两排小圆钉。
- **中和殿 / 保和殿接入隔扇立面**：`taiheFacade` 按 `bays` 泛化（太和殿 11 间、保和殿 9 间、中和殿 5 间）。两殿此前只有一片菱花贴图加一个门洞。
- **金水桥栏杆**：五座桥的两道实心方块换成望柱 + 栏板。
- **品级山石座**：下枋、束腰、上枋三步 + 三峰山形 + 题名石。

### 改动

- **明间开洞的判定**：只有 `interior` 且用隔扇立面的殿宇才把明间空出来。此前无条件空中间三间，中和殿这类通铺隔扇的殿会莫名多出一个黑洞。

### 取舍

- **筒瓦起伏只给太和殿**：按 0.525 m 一垄加密到横向 200+ 段，三角形增量集中在太和殿；其余殿宇仍是平面贴图，基线不动。
- **殿内是暗室不是完整内檐**：只做到「站广场望进去有纵深」，不做逐间隔断与藻井。
- **门钉是术数而非史料**：裙板上两排小钉，取「板门」的读感，不逐扇考据。

### 遗留

- 屋面仍没有逐张筒瓦的立体断面——起伏是统一波纹，不是真瓦件。
- 殿内只有剪影：金柱无蟠龙雕饰，宝座无靠背雕花。
- 中和殿 / 保和殿的侧立面（东西山面）仍是整片菱花贴图。

---

## 未发布（并入 v2.4）· 2026-10-19 · 故宫本体细节（第三轮）

**主题**：把宫城从"体块正确"往"形制正确"推一步——城墙、午门、角楼、彩画、门窗、台基陈设。

### 新增

- **午门改成凹字形五凤楼**：城台是朝南开口的凹（主体 100×34 + 两翼 26×44），正楼压主体，四座重檐攒尖阙亭立在两翼根部与南端，城台加须弥座、黄琉璃瓦走边与宇墙。此前是普通矩形门楼，正面看不到那个"凹"，五凤楼就没了。
- **角楼改成三重檐十字脊**：下两层是截顶庑殿环（腰檐）环抱屋身，顶层才是两片悬山十字相交，加宝顶。此前是三层方盒各叠两片悬山，读起来像塔。
- **三台螭首**：每层须弥座外沿一圈汉白玉排水龙头（约 1050 只，合并成一个 mesh）。
- **三台十八铜鼎**：太和殿三台上东西各九座，`createBronzeSet` 新增 `ding` 形制（三足、鼓腹、双耳、盖钮）。
- **对照图归档**：`tools/shots/round3-20261019/`（axis / wumen / qianqinggong / eave / corner / santai）。
- **和玺彩画**：新增 `caihuaHexi` 贴图（金龙枋心 + Σ 形圭线光 + 通体贴金），三大殿与中轴门楼专用；其余仍用旋子彩画。
- **三交六椀菱花窗**：`latticeCanvas` 重画。三组棂条互成 60° 交叉，交点结六瓣菱花——此前是菱形网格，远看像纱窗。
- **黄琉璃压顶**：新增 `tileCapYellow` / `tileCapGreen` 两个不带顶点色的压顶材质。宫墙、皇城、院墙一律压黄琉璃；坛庙用绿。

### 改动

- **宫城城墙去掉垛口**：紫禁城城墙是平滑红墙 + 黄琉璃瓦双道压顶，垛口是内城 / 外城那种防御性城墙的做法。`createWall` 新增 `doubleCap` 分支。
- **重檐的腰檐压低**：腰檐高度改为 `min(roofH*0.42, H2*0.78)`。原来腰檐高过上层屋身，围脊顶进上层屋面，两重檐并成一层——乾清宫这类中等体量尤其明显。
- **屋面瓦垄加密**：屋顶 UV 从 `x/9.6` 改成 `x/4.2`，太和殿屋面的瓦垄从 26 道增到约 60 道，不再是瓦楞铁。
- **檐角走兽**：从两个小方块改成"仙人骑凤 + 3~7 只蹲兽"，数量按等级（和玺 7 / 重檐 5 / 单檐 3），越靠里越小。
- **护城河水面去棋盘格**：正交余弦列会结成编织纹，加一层低频噪声做相位扰动，并把远处波纹衰减加快。

### 取舍

- **午门两翼深度受护城河限制**：城台南端到 z=491，筒子河内沿在 494，只剩 3 m。再深就要动河，暂不动。
- **螭首是方块 + 龙头块**：1142 只真品要逐只雕龙头，这里只做剪影；3.4 m 间距，近看能认出是"一圈石雕"，凑近看不是龙头。
- **和玺彩画是贴图不是几何**：金龙画在 Canvas 上，贴着檐枋。真品的沥粉贴金有厚度，这里没有。
- **瓦垄仍是贴图**：加密到 0.5 m 一道，近看是平面，没有筒瓦的立体断面。

### 遗留

- 屋顶没有真正的筒瓦几何，近景仰视屋檐仍是一块板。
- 门窗是贴图平面，没有可开合的门扇与门钉的立体感。
- 太和殿广场的品级山只有轮廓，没有石座上的山形。

---

## 未发布（并入 v2.4）· 2026-10-19 · 京师可点、太液池与四合院（第二轮）

**主题**：把上一轮"看得到、点不到"的京师补成可交互内容，重做太液池与胡同肌理，并把渲染基准换成 M4。

### 新增

- **城门与地标可点击**：十七座城门、天坛、先农坛、北海、中南海、景山全部挂进 `REG`，有标签、有信息卡。新增 `景山` 词条（五峰、万春亭、崇祯自缢处），词条 95 条 / 挂载 94 条。
- **太液池重做**：北海改成不规则湖岸，琼华岛抬高到 30 m，白塔补相轮与塔刹，南麓永安寺三殿、北岸五龙亭；中南海补瀛台殿宇、拱桥栏杆与沿岸树带。
- **岸线**：条石驳岸 + 压面石 + 贴岸浅滩带三层。此前是一块蓝色多边形直接压在地上，边是硬的。
- **胡同按街巷排布**：东西向胡同每 50 m 一条，院落坐北朝南排在胡同北侧，577 段街巷铺装把路网"画"出来。
- **近景四合院 1928 座**：院墙压顶（连续灰瓦线）、门楼、门墩、影壁、正房、东西厢房、倒座房；大宅变体另有垂花门、耳房、两进院。
- **远景连排 8364 段**：一个实例 = 三间共墙、屋脊高度参差的连排，覆盖约 2.5 万间院落，只占 2 个 draw call。贴着湖岸与坛墙的街区按有效格数横向缩窄，不会被整段丢掉。
- **灰砖 / 灰瓦贴图**：512 灰筒瓦（12 垄 + 瓦口横缝 + 苔痕）、512 灰砖（错缝 + 斑驳）。
- **博风板与悬鱼**：歇山 / 悬山屋顶的两条斜边各加一道木板，山花不再与屋面生硬相接。
- **宫灯灯晕**：16 个加法混合的点精灵，夜里在灯笼外浮出一圈柔光。
- **对照图归档**：`tools/shots/round2-20261019/`（capital / overview / lake / lake-dusk / hut / detail，Metal 后端 1600×1000）。该目录在 `.gitignore` 内，只留本地对照。
- **`tools/probe.html` / `tools/probe.sh`**：把主页面装进同源 iframe，等 `__dbg` 就绪后跑断言（逐建筑拾取、实例化图层规模、`GG.city.stats`）。拾取用页面自己的 `picker`，与真实点击同一条路径。

### 改动

- **拾取取最外层建筑**：原来停在第一个 `isBuilding`，点午门会选中城台里的正楼，光圈跑到半空。现在向上爬到最外层注册实体。
- **只有带名字的实体进 `REG`**：亭、廊、值房这类没有词条的组不再进索引，消除"点得到、打开是空卡"的幽灵条目（`REG` 从 127 条降到 97 条）。
- **水面着色器重写**：反射色按反射向量仰角在天顶 / 地平之间插值；菲涅耳反射率封顶 0.6（不封顶时 10° 掠射角下水 100% 反射天空，整片湖是浅蓝塑料板）；低频涌浪不随距离衰减，1 km 外仍有起伏；多尺度噪声调制的日光碎金；夜间叠月光带。
- **阴影视锥自适应**：8192 的阴影图铺满 ±760 m 时一个像素 0.19 m，屋脊投影是糊的。现在按视距在 ±95…±760 之间收放，近景精度提高八倍，跨档才重设投影。
- **跨组静态合并** `mergeWorldStatics`：城墙、地坪、坛墙这些不属于任何建筑的静态块按材质烘进世界坐标合并，draw call 3693 → 2837，三角形 2.08 M → 2.48 M（新增内容吃掉了合并省下的余量）。
- **贴图分辨率**：琉璃瓦 / 抹灰墙 / 铺地砖 256 → 512；瓦垄明暗对比加强（512 下相对面积只剩 1/4，斑驳按面积补回）。
- **天坛改成柏树林**：1400 棵、放大到 12~17 m，坛内草地压深。此前是一块亮绿色草坪，5 km 外像足球场。
- **雾密度** 0.00010 → 0.000085，6 km 外的宫城不再糊成一团。
- **动态分辨率阈值** 45/57 → 40/58，倍率档 1 / 0.92 / 0.84。基准机换成 M4，原来的阈值轻微抖动就掉档。
- **`tools/stats.js`**：现在也扫 `city.js` 的字符串键（`key: 'xxx'` 与 `mark(g, 'xxx')`），22 条城门 / 坛庙不再被误报成未挂载。

### 取舍

- **远景不做逐院实例**：一个实例承载三间连排，实例数只有逐院的 1/3，覆盖的院落反而更多。代价是远景没有院门与门窗，近看是体块。
- **近景只覆盖宫城 1150 m 与前门大街两侧**：完整院落一座约 200 个三角，铺满全城要 40 万座，不现实。两层精度在 1.5 km 外看不出接缝，1 km 内才分得清。
- **水面仍无真实倒影**：镜面 pass 要把整个场景再渲染一遍，按当前 8192 阴影 + 2.48 M 三角形的负载，帧率降幅压不到 15% 以内。
- **拾取不穿透遮挡**：被前景挡住的地标点不到，只能靠标签或侧栏索引。射线检测只取第一个命中的建筑。
- **胡同留白用整段跳过**，不是逐户随机：随机撒点会让街巷断开，整段留白才像大院、庙宇与空地。

### 遗留

- 截图基线未生成：Metal 后端不能与 SwiftShader 基线逐像素对比，需要另起一套真机基线。
- 帧率未在真机窗口内实测（无头 Chrome 的 rAF 与虚拟时钟对不上，采样不出有效数字）。
- 远景连排的屋脊高度只有三档，中景仍能看出重复。

---

## 未发布（并入 v2.4）· 2026-10-19

**主题**：修渲染回归，补建筑与场景细节，并把视野扩到京师全城（未打 tag）。

### 新增

- **京师三层城垣**：新增 `js/city.js`。皇城（x ±1120 / z +800…-1700，红墙黄瓦）、内城（±3300 / +1650…-2400，灰砖）、外城（±3900 / +1650…+4400，灰砖）三层城墙，13 座城门与 8 座角楼；城台按等级分灰砖 / 红墙。
- **正阳门**：城楼 + 箭楼 + 瓮城，前门大街直抵皇城；永定门为外城收口。
- **天坛 / 先农坛**：祈年殿三重蓝琉璃圆顶、皇穹宇、圜丘、丹陛桥、东西配殿与坛墙；坛内草地与柏树。先农坛一座绿琉璃大殿。
- **北海 / 中南海**：琼华岛 + 白塔；皇城西侧长条水面与东岸殿堂。
- **胡同屋面**：约 1.1 万院灰瓦院落，由 2 个 `InstancedMesh`（墙身 + 坡顶）承载；每四户一棵院树；入夜约 2271 盏窗火。
- **`capital`（京师）机位**：东南斜望，外城—内城—皇城三层同框；`overview` 改成皇城 + 内城的高空视角。
- **`?nofade=1`**：加载层直接隐藏，供虚拟时间截图使用。
- **`shot.sh` 支持 `ANGLE=metal` / `NOSANDBOX=1`**：8 km 场景在 SwiftShader 下一帧要数秒，Metal 后端快十倍以上。

### 修复

- **静态合并丢几何（严重）**：`GG.geo.mergeGroup()` 对"单块材质桶"直接跳过，却仍把该组所有候选 mesh 从 `Group` 里移除。每个殿只出现一次的材质——屋顶瓦面、墙身、匾额、石台基——因此整片消失，表现为"中和殿等宫殿没有屋顶""城墙只剩压顶"。改为按零件归属判断：只有全部零件都进入 ≥2 块的桶，才用合并结果替换原 mesh；落单的整块原样保留。
- 合并后的 `Group` 不再误删保留块，拾取用的 `isBuilding` / `pickRadius` / `labelY` 未受影响。

### 改动

- **翼角起翘**：`corner(u)` 从 `|u|^11` 放宽到 `|u|^5.5`，`liftExp` 7 → 4.6，`liftRatio` 0.024 → 0.042；垂脊末端跟着抬到 `lift`，不再与翘起的屋角裂开。
- **瓦面**：`tileCanvas()` 每 16 像素加一道瓦口横缝（2px，带压边高光），斜视时不再拉成瓦楞铁。
- **攒尖顶**：补露盘 + 宝珠 + 宝顶，中和殿、交泰殿这类方殿收口完整。
- **宫墙**：墙脚加一道条石（比墙身略宽）；院墙压顶从两个方盒子改成两坡瓦顶 + 脊，城墙仍保留垛口 + 走道。
- **檐口**：`rafterCanvas()` 提亮，双檐之间不再是一条纯黑带。
- **远山**：底半径加大、峰高压低，半球感改成连绵山脊；随机调用次数不变，`?seed=1` 的树与散布位置不漂移。
- **夜景**：月光 / 半球光 / 曝光略提（0.22→0.28、0.10→0.13、0.68→0.74），星点密度与亮度上调。

### 取舍

- 合并粒度仍是"每个 Group 内部"，不做全场景按材质合批：建筑要保持独立 `Group` 供拾取与高亮，跨组合并会把层级抹掉。
- 翼角抬高后，檐下椽望板（`raf`）仍是平直的一块；极端低角度仰视屋角会有缝，常规机位看不到，暂不为它单独建曲面。
- 远景山脊只调形状不调数量，避免 `?seed=1` 随机流改变导致旧基线全部作废。
- 京师内容不进 `REG`：城门、坛庙、胡同都没有词条，不可点击。要做成可点击，需要先补 15 条左右的词条与史料，属于内容工作。
- 胡同是实例化体块，只有坡顶、墙身与院树；近看没有门窗、院门与瓦垄。远景（1.5 km 外）才是它的正确观看距离。
- 城外地坪挖掉宫城方块，与 `innerPave` 不重叠；两张平面相距 5 cm 时，2 km 外会因深度精度不足互相闪烁。
- 内城 / 外城城墙的垛口按 15 m 间距生成，只保证中远景剪影；近看比例偏大。
- 当前约 3067 draw call / 1.34 M 三角形（含宫城），没有 LOD；低端核显可能掉到 30 fps 以下，DSR 只能救分辨率，救不了 draw call。

---

## v2.3 · 2026-10-19

**主题**：好用——第二条线、搜索增强、拆布局（M6）。

### 新增

- **第二条导览线「六宫」**：12 站，从乾清门进，走东六宫（景仁、承乾、延禧、永和、景阳），转西六宫（永寿、翊坤、储秀、长春、咸福），最后收在御花园万春亭。导览器支持多路线切换，面板顶部两个 tab，切换后从该线第 1 站重来。
- **搜索增强**：73 条词条全部补了 `py`（拼音全拼）与 `pyi`（首字母），`taihe` / `thd` / `太和` 都能命中太和殿；新增分类与年代两个下拉筛选，可与关键词叠加。
- **词条互链**：62 条词条配了 `rel` 关联（如三大殿互指、东西六宫成对、神武门 ↔ 寿皇殿），信息卡底部出现「相关」按钮，点击直接跳转。
- **`tools/search-check.js`**：纯函数自测，23 条断言覆盖拼音命中、分类 / 年代过滤、组合条件、导览站点与 `rel` 引用完整性。

### 改动

- **`palace.js` 拆成五段函数**：`frontCourt` / `palaces` / `defenses` / `environs` / `scatterLayer`，按原顺序调用。跨段的 `GARDEN_Z`、`HILL`、`hillY` 提升为 layout 内的共享变量，由分段函数赋值。
- 导览数据结构从 `GG.TOUR.stops` 改为 `GG.TOUR.routes`，每条路线带 `id` / `title` / `short` / `stops`。

### 取舍

- 拆分布局只做了“函数分段”，没有拆成独立文件。`palace.js` 仍是一个模块，因为分段函数共享 `M`、`t`、`HALL`、`REG` 等闭包变量；拆文件要么传一长串参数，要么引入新的共享对象，都会把“行为不变”的重构变成行为调整。
- 六宫导览的最后一站从“御花园”换成“万春亭”：御花园词条是区域词条，没有挂到场景实体，导览找不到就会静默跳过。
- 拼音用 `info.js` 内嵌字段，不引第三方词典。73 条手工维护，新增词条时要同时补 `py` / `pyi`，已写进内容规范。
- 互链只配了 62 条，值房、库房这类边缘词条没有关联对象，硬凑只会制造噪音。

### 遗留

- 截图基线 v2.3 未生成。
- 六宫导览的镜头从东六宫直飞西六宫，跨度约 300 米，飞行观感未实测。
- 搜索的拼音是全拼前缀匹配，不支持模糊音（`zh` / `z` 互通）。
- 布局拆分后 `palace.js` 仍有 1600+ 行，函数分段只解决了“读一段不用翻全文”。

---

## v2.2 · 2026-10-19

**主题**：观感——夜景、天候与水面（M5）。

### 新增

- **夜景**：`sky.js` 加三维哈希星场与月轮；日落后平行光切到月光方向，环境光照与曝光同步压低；昼 / 夜两套程序化环境贴图在入夜与天亮各切一次。
- **宫灯**：16 座自发光灯笼（灯体与灯杆各一个 `InstancedMesh`，合计 2 个 draw call），夜间点亮、白天全灭。
- **窗纸透光**：`MAT.lattice` 用自身贴图作 `emissiveMap`，入夜后暖光从菱花格心透出，白天强度为 0。
- **天候预设** `js/weather.js`：`?weather=clear|snow|rain|autumn`。只改材质颜色、雾密度、云量与日照强度，不动几何；雪 / 雨 / 落叶用粒子补足，粒子随机数走独立 LCG，不消耗 `Math.random`，`?seed=1` 仍可复现。
- **性能面板** `?stats=1`：帧率、帧时间、draw call、三角形数、几何与贴图数量，每 0.5 秒刷新一次。

### 改动

- **时间轴扩展到真正的夜**：`t` 现在是 0/1 深夜、0.25 日出、0.5 正午、0.75 日落。原来 0 与 1 都是日出 / 日落，无法表达夜间。`dawn` / `dusk` 预设随之调到 0.27 / 0.73，新增 `night`。
- **阴影分环境**：真机用 `PCFSoftShadowMap`，检测到 SwiftShader / llvmpipe 时自动退回 `PCFShadowMap`，保证截图回归仍有影；`?shadow=hard|soft` 可强制覆盖。
- **水面近景**：加一层 60 米内可见的高频细纹与雨滴涟漪；**放弃镜面 pass**——它要把整个场景再渲染一遍，按当前 4096 阴影 + 无 LOD 的负载，帧率降幅不可能控制在 15% 以内，按 T5.3 的预设条件直接关闭。
- **寿皇殿归位**：院落从景山东侧 `x=270, z=-900` 移到景山正北中轴 `x=0, z=-1080`，与神武门—景山—寿皇殿串成一条轴线。

### 取舍

- 雪景不做积雪几何，只提亮瓦面颜色并调高粗糙度；真做积雪需要重做屋顶几何或加覆盖层，成本远超 1.5 人日。
- 秋色只改树叶与瓦面色调，场景植被以松柏为主，不新增落叶乔木。
- 天候粒子固定在相机周围 520 米，远景看不到；换来的是 1500 个点也能覆盖当前视野。
- 环境贴图只有昼 / 夜两档，黄昏过渡时反射会略滞后于天空。重烘一张 PMREM 要几十毫秒，每帧做不现实，加档位又会拖长加载。

### 遗留

- 夜景的窗纸亮度是全局统一值，没有按殿宇等级区分；远看整片宫城窗户同样亮。
- 雪 / 雨 / 秋色的截图对照尚未归档，等有 GPU 的机器跑一次全量基线。
- 帧率基线尚未记录：`?stats=1` 已就位，但本机无头 Chrome 在软件渲染截图阶段会被系统终止，需要普通终端跑。

---

## v2.1 · 2026-10-19

**主题**：体验精修。

### 新增

- **昼夜流转**：日照条右侧播放键，45 秒单程、往返约 90 秒，拖滑块即停，`?play=1` 直启，`?still=1` 下不推进。
- **水面着色器** `js/water.js`：三组余弦波法线 + 菲涅耳 + 窄高光碎金 + 手算 `FogExp2`，随太阳方向、日色、天空色、雾色联动；替换原来的 Canvas 水面贴图。
- **指北针**：罗盘随视线旋转，角度变化 0.1° 才写 DOM；点击或 `Enter` 回正北。
- **侧栏搜索**：中文名 / 英文名即时过滤，分类标题随整组隐藏，无结果有提示，`Esc` 清空且不冒泡关信息卡。
- **已阅打卡**：打开词条即打勾，标题栏显示 `已阅 / 总数`，进度写入 `localStorage`。
- **沉浸模式**：`H` 隐藏全部界面，`visibility` 同步移出 Tab 焦点顺序，提示条播报状态。

### 改动

- **内容扩张**：词条从 41 条扩到 73 条，新增宫外中轴（端门、天安门、大清门）与坛庙（太庙、社稷坛）、寿皇殿院、南三所、上驷院、内务府、英华殿、咸安宫等；`palace.js` 相应扩到 1583 行。
- **布局重排**：前朝两翼、东西六宫院落、城墙缺口与护城河几何都有调整。
- **回归工具加固**：`shot.sh` 支持 `名称:查询串` 规格列表、`--dump-dom` 预检、体积闸门、自起 HTTP/1.1 服务器；修掉三类假失败。

### 取舍

- 昼夜流转做成“往返”而不是循环跳变：从暮色跳回晨光会让人以为画面出错。
- 水面不做真实倒影（镜面 pass 要多渲染一遍场景），先用菲涅耳 + 高光换观感，倒影留到 v2.2 评估。
- 已阅进度不写进分享链接：分享的是“看哪里”，不是“看过什么”。

### 遗留

- v2.1 的计划写的是“不动建筑与词条”，实际扩了 32 条词条与大量布局，**范围明显超出计划**。后续阶段若继续按“体验精修”估时，需要先把内容扩张单独立项。
- `?stats=1` 帧率面板仍未做，导致 v2.2 的“帧率下降不超过 15%”没有测量手段。
- 寿皇殿摆在景山东侧，史实应在景山正北中轴线上，未修。
- v2.0 基线截图只有 2 张，不完整。

---

## v2.0 · 2026-10-18

**主题**：导览、分享与双语。

### 新增

- **12 站中轴导览**：从午门沿中轴走到神武门，最后回望角楼。机位复用 `spotFor()` 的取景算法，不存在第二套坐标。
- **深链分享**：把相机位置、注视点、选中建筑与日照编码进 URL，一键复制。
- **PNG 导出**：WebGL 画布合成到 2D Canvas，左下角加标题与日期水印。
- **中英界面**：覆盖按钮、侧栏分类、机位名、信息卡字段与导览字幕。
- **无障碍基础**：标签与侧栏可 Tab 聚焦、`Enter` 打开；`prefers-reduced-motion` 下取消镜头飞行。

### 取舍

- 分享链接不写 `view`，否则加载时会覆盖 `pos`。
- 英文模式只翻译 UI 与标题，词条正文保留中文，避免机器翻译替代史料表述。
- 导览只做中轴一条线，东西六宫留到 v2.3。

---

## v1.2 · 2026-10-18

**主题**：内容与史实深化。

### 新增

- 词条从 25 条扩到 41 条，六宫 12 院从一段模板文案改为逐座独立。
- 信息卡加「形制 / 尺度 / 现状」三个结构化字段与可折叠「史料与考据」。
- 匾额补齐并校核，东华门、西华门、协和门、熙和门原先缺匾。
- 术语表与写作规范落进 `docs/content-guide.md`。

### 取舍

- 六宫正殿面阔统一标“（示意）”，不虚构尺寸。
- 值房、井亭等没有独立模型的建筑不硬加词条。

---

## v1.0 · 2026-10-18

**主题**：工程化与可维护性。

### 改动

- `app.js` 903 行拆成 9 个模块（`config` / `debug` / `renderer` / `sky` / `orbit` / `views` / `labels` / `picking` / `ui`），主程序降到 280 行。
- 机位表收敛为 `GG.CONFIG.views` 一份数据。
- 引入 Git 与九机位截图回归。

### 踩坑

- 漏 `ColorManagement.legacyMode = false` 导致整体发白。
- 不固定随机种子时重拍差异 3%–4%。
- 对象创建顺序变化会改变随机数消耗顺序。

---

## v0.9 · 2026-10-18

原型基线：可运行的三维场景、README 与迭代计划。没有模块拆分、没有截图回归、没有导览。
