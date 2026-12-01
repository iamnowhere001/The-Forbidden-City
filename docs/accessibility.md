# 无障碍自查报告

> 检查范围：键盘可达性、焦点可见性、ARIA 标注、减少动效、触控目标；覆盖 v2.0 以来的历次界面改造，最近一次界面复核在 v3.4。
> **结论**：主流程可仅用键盘完成；v3.1 把画布摘要改成「朝向 + 距离带 + 画面方位」、把搜索播报扩到命中项与字段，v3.2 给信息卡补了双语 `aria-label` 的结构化字段与形制示意图、把命中原因写进每条搜索结果，并给导览转场加了 `role="status"` 提示。**v3.3 没有新增控件、键位、面板或播报**：四项都是渲染侧改动（LOD 代理、环境贴图、城市肌理、质量预设），键盘与 ARIA 结论沿用 v3.2。**v3.4 只新增清单的「园中楼阁」组**（第 7 个组头，同一套 `<button>` + `aria-expanded` 模式），无新键位、无新面板，结论沿用。电影画境新增「画境」按钮与 `C` 快捷键，沿用双语标签与 `aria-pressed`，并在减少动态效果 / 低配下默认关闭；未新增面板或改变 Tab 结构。最大缺口仍是**未用真实读屏软件走查**，以及英文正文（含导览字幕正文）未译。v3.7 / v3.8 的树形、水面、桥券、草木与桥头机位均为渲染侧与导航项改动：桥头机位沿用同一套按钮模板（双语文案 + `aria-label`），无新键位、无新面板、Tab 结构不变，结论沿用。v3.9 / v4.0 / v4.1 分别为四门方位、形制细节与细节分档，均为渲染侧改动，无新增控件、键位、面板或播报，结论沿用。
> 数字口径：侧栏可交互词条数见 `node tools/stats.js` 的「已阅分母」；建筑标签按建筑索引（`GG.layout()` 返回的数组）实体生成，数量随内容增长。

---

## 一、键盘可达性

| 操作 | 键位 | 状态 |
| --- | --- | --- |
| 切换预设机位 / 复位 / 自动旋转 | `0`–`9` / `R` / `Space`；桥头机位无数字键，用导航栏按钮（按钮由 `CONFIG.views` 生成，带 `aria-label`，可 Tab + Enter 触发） | ✅ |
| 隐藏 / 恢复界面 / 关闭信息卡 | `H` / `Esc` | ✅ |
| 电影画境 | `C`，或 `Tab` 到「画境」按钮 | ✅（双语 `aria-label` / `title`，`aria-pressed` 同步；低配不可开启） |
| 导览：开始退出、上下站、暂停 | `T` / `←` `→` / `Space` / `Esc` | ✅ |
| 打开建筑信息 / 关闭信息卡 | `Tab` 聚焦标签或侧栏项，`Enter` / `Space` | ✅ |
| 搜索建筑 / 清空 | `Tab` 到搜索框直接输入 / `Esc` | ✅ |
| 视角回正北 | `Tab` 到指北针，`Enter` / `Space` | ✅ |
| 昼夜流转 | `Tab` 到日照条右侧 ▶，`Enter` | ✅（`aria-pressed` 反映状态） |
| 探索清单 / 明清对比 | `Q` / `E`，或 `Tab` 到对应按钮 | ✅（`aria-expanded` / `aria-pressed`） |
| 朝代 tab 切换 | `Tab` 到选中 tab，`←` / `→` | ✅（`role="tablist"`，`aria-selected`，焦点跟随） |
| 清单 / 差异条目跳转 | `Tab` 到条目，`Enter` | ✅（原生 `<button>`，`aria-pressed` 反映勾选） |
| 第一人称 | `F` / `Esc`，或 `Tab` 到「漫游」/「退出漫游」 | ✅（Pointer Lock 被拒时可按住左键拖拽转头） |
| 标注分组 | `[` `]`，或 `Tab` 到「标注 · 前朝」按钮 | ✅（v3.1 默认「前朝」而非「全部」；`aria-pressed` + 切换时 `aria-live` 播报当前组） |
| 搜索正文 / 模糊音 / 错字 | `Tab` 到搜索框直接输入 | ✅（`#search-status` 播报条数 + 最优三条命中项与命中字段；模糊结果有淡金色边线） |
| 清单七组折叠 / 展开 | `Tab` 到组头（原生 `<button>`），`Enter` / `Space` | ✅（`aria-expanded` / `aria-controls`；七组组头一屏可达，v3.4 新增的「园中楼阁」组沿用同一模式，不再藏在滚动线下） |
| 推荐主路径 | `Q` 开清单 → `Tab` 到「开始 · 中轴」→ `Enter` | ✅（同一按钮在「开始 / 下一处 · XX / 已走完」间换文案，`aria-label` 与 `aria-pressed` 同步；不新增工具条入口） |
| 导览切路线 | `Tab` 到路线 tab，`Enter` | ✅（`#tour-notice` 常驻写明「从同名站继续」或「从第 1 站重新开始」，`role="status"`） |
| 完成一组清单后继续 | `Tab` 到完成提示的「接下来 · XX」，`Enter` | ✅（v3.2 新增按钮，带 `aria-label`，点了直接展开下一组并打开该组第一处词条） |
| 信息卡互链 / 形制示意 | `Tab` 到「相关」里的条目，`Enter` | ✅（互链是原生 `<button>`，带语义标签与 `aria-label`；示意图是 `role="img"` + 双语 `aria-label`，纯装饰 SVG 设 `aria-hidden`） |

### 焦点顺序与可见性

`Tab` 顺序按 DOM 结构：左上角视角按钮 → 侧栏（搜索框 → 索引项）→ 工具条 → 日照条与播放键 → 清单 / 朝代面板（在 `#info` 之前入 DOM）→ 建筑标签 → 指北针 → 信息卡。两个面板与侧栏互斥，`body.quests-on` / `body.eras-on` 下侧栏 `display:none`；`body.fps-on` 下轨道 UI 全部隐藏，只留退出按钮，焦点不会停在看不见的控件上。

标签分组把逐个 Tab 的冗长收窄：v3.1 起默认就是「前朝」，按 `[` `]` 选中别的分类后，非本组标签设 `tabIndex = -1` 并隐藏，切回「全部」恢复。清单七个组头与推荐卡的两个按钮都在面板内的正常 Tab 顺序里；折叠只改 `hidden` 与 `aria-expanded`，不重建 DOM，键盘焦点不丢。`#a11y-status` / `#scene-alt` / `#search-status` 是 `.sr-only`，不进 Tab 顺序；搜索结果重排只搬动 DOM 节点，不重建事件与焦点绑定。

所有按钮、侧栏项、指北针、建筑标签均有 `:focus-visible` 金色描边（标签描边加在 `.lbl-body` 上避免裁切）；搜索框用金色边框 + 背景加深，`outline` 已关闭避免双线。信息卡打开时不抢焦点。`H` 沉浸模式下界面元素设 `visibility: hidden`。

---

## 二、ARIA 与语义

| 元素 | 处理 |
| --- | --- |
| 工具按钮 | `aria-label` + `title`，双语同步 |
| 开关类（自动旋转 / 标注 / 昼夜流转 / 电影画境） | `aria-pressed` 反映状态；标注按钮动态双语 `aria-label` / `title` |
| 建筑标签 / 侧栏条目 | `role="button"`、`tabindex="0"`；标签 `aria-label="太和殿，查看详情"`，已阅项 `✓` 不计入无障碍名 |
| 搜索框 / 已阅计数 | `type="search"` + 双语 `aria-label`；计数用 `title` 说明，纯展示不设 `aria-live` |
| 指北针 | `role="button"`、`tabindex="0"`、`aria-label` 说明「点击使视角朝向正北」 |
| 信息卡 / 导览字幕 / 提示条 | `role="region"` 或 `role="status"`，`aria-live="polite"`，信息卡 `aria-labelledby` 指向标题 |
| 清单 / 朝代面板 | `role="region"` + `aria-label`；触发按钮 `aria-expanded` / `aria-pressed` |
| 朝代 tab | `role="tablist"` / `role="tab"`，`aria-selected` 与 `tabindex` 联动，支持 `←` / `→` |
| 清单组头 / 推荐卡 | 组头是原生 `<button>` + `aria-expanded` / `aria-controls`；「开始 / 下一处」按钮动态写 `aria-label` 与 `aria-pressed`，完成态也可读 |
| 清单条目 / 完成提示 | 原生 `<button>` + `aria-pressed`（就地改属性、不重建 DOM）；提示 `role="status"` + 可聚焦关闭按钮 |
| 导览切路线提示 | `#tour-notice` 用 `role="status"`，写入「从同名站继续」或「从第 1 站重新开始」，退出导览时 `hidden` |
| 跨区域转场提示 | `#tour-transit` 用 `role="status"`，写「正在前往 XX · 航距 / 抬升」，落地后 `hidden` |
| 信息卡字段分组 | 两组 `<section class="fact-group">` 各带双语 `aria-label`；组名随语言切换重绘 |
| 形制示意图 | `.info-diagram` 为 `role="img"` + 双语 `aria-label`（「形制示意：…」）；内联 `<svg aria-hidden="true">` 不重复播报，`<title>` 给工具提示 |
| 相关词条语义 | 每个 `.rel-item` 有 `data-tag` 与 `aria-label="名称 · 同线/相邻/同类/参见"`，标签文本也可见 |
| 搜索命中原因 | `.li-why` 是 `aria-hidden="true"` 的可见标签，原因同时写进 `.li` 的 `aria-label`；空查询时由 `:empty` 收起 |
| 第一人称准星 / 匾额 | 准星 `aria-hidden="true"`；匾额浮层 `aria-live="polite"`；漫游中信息卡隐藏，准星点中时把名称播报进 `#a11y-status` |
| 画布文本替代 | `<canvas aria-describedby="scene-alt">` + `#scene-alt`（`role="region"`，约 2 秒刷新尺度、**镜头朝向**、可见标注的**距离带与画面方位**、选中建筑；零标注时给最近三座建筑的距离与方位；无 `aria-live`，不持续播报） |
| 状态 / 搜索结果播报 | `#a11y-status`（分组切换、漫游准星）、`#search-status`（「找到 N 条：名称（命中字段）…」，含 0 条；仍是 `.sr-only`） |
| 页面语言 | `<html lang>` 随中英切换更新；canvas 与画布摘要的 `aria-label` 一并切换 |

---

## 三、减少动效

`js/views.js` 的 `Views.reducedMotion()` 读取 `prefers-reduced-motion: reduce`：机位切换与导览换站改为直接落位；CSS 关闭过渡与动画；自动旋转默认关闭；昼夜流转只由用户点按或 `?play=1` 触发，不自动开始。水面波纹属环境动效、跟随日照联动，无法单独关闭，需要完全静止用 `?still=1`。电影画境在减少动态效果下也默认关闭（`?cinema=1` 仍可在高档显式开启）。

清单 / 朝代面板与漫游 UI 用 `display` 切换、没有淡入淡出，第一人称只由按键驱动，搜索重排是 DOM 即时移动、分组切换不播镜头动画——这些功能在减少动效下行为一致。

---

## 四、视觉与触控

| 项 | 结论 |
| --- | --- |
| 正文对比度 | 信息卡正文 `rgba(242,234,217,.78)` 对深底，实测约 9:1，达标 |
| 次要文字 | 英文名、年代约 4.5:1，处于 AA 临界，建议后续提亮 |
| 已阅计数 | `rgba(217,182,97,.55)` 对侧栏底，估算约 3.5:1；辅助信息，可接受 |
| 触控目标 | 工具按钮高约 32px、指北针 60px；桌面优先，未按 44px 移动端建议处理 |
| 横屏 | 720px 断点下信息卡改为底部抽屉，最大高度 52vh，可滚动 |
| 缩放 | 画布 `#scene` 设 `touch-action: none`（触控用于轨道操作），画布区域不能双指缩放；`viewport` 本身没有 `user-scalable=no`，面板区域仍可缩放。桌面优先，低视力缩放路径未单独验证 |

---

## 五、已知缺口

**v3.1 已关闭**（原缺口 1 / 2 / 4）：画布摘要补了朝向、距离带与画面方位，远景零标注改说最近建筑；
默认标注从「全部」改成「前朝」；搜索播报补了命中项与命中字段。三项都由 `v25` / `entry` 探针断言核对。

仍开放：

1. **未做真实读屏测试**：以上全部基于 DOM 结构与键盘操作自查，未在 VoiceOver / NVDA 下完整走查；
   `entry` 探针只能证明文本写进了 `.sr-only` 节点，不能证明播报时机与语气合适。
2. **正文与导览字幕仅中文**：英文界面下标题、字段标签与按钮是英文，词条正文、导览字幕与形制示意图的形制文字仍是中文原文；英文正文待人工校译，不做机器翻译。
3. **对比度未用工具实测**：数值为按色值估算，建议用 axe 或 Lighthouse 复核。
4. **漫游仍主要依赖视觉**：准星点中会播报名称，但没有连续的「当前朝向哪座殿」反馈。

这些缺口不排期；`A1` 真人可用性测试（含读屏用户）仍未做，见 [release-checklist.md](release-checklist.md)。

---

## 六、复核方式

```bash
# 键盘：只用 Tab / Enter / 方向键，从加载完成走到打开一条词条
open index.html
# Q 开清单、E 开朝代对比、F 进漫游、Esc 退出；[ / ] 切标注分组；C 开关画境并核对 aria-pressed
# 搜索框输入「四库全书」看正文命中；Tab 到指北针按 Enter；H 隐藏再恢复
# 减少动效：macOS 系统设置 → 辅助功能 → 显示 → 减弱动态效果
#          或 Chrome 启动参数 --force-prefers-reduced-motion

tools/probe.sh v24            # 面板、勾选、tab、漫游复位、完成提示的「接下来」
tools/probe.sh v25            # 搜索、分组、深链、命中原因标签、播报与画布摘要
tools/probe.sh entry "q=start=1"   # 首次路径、折叠组头、清单空间顺序
tools/probe.sh cards          # 6 类信息卡：示意图 / 字段分组 / 语义互链 / 双语 aria
tools/probe.sh tour           # 导览字幕口径、两条线逐站、转场与续播
tools/probe.sh lod            # 远景代理的等级差异（每块仍 2 个 mesh）
tools/probe.sh detail         # 细节分档的远景收起与近景保留
tools/probe.sh env            # 环境贴图跨档混合的连续性（§E12，纯状态断言）
tools/probe.sh quality        # 分档预设高 / 低两档（低配传 q=quality=low%26weather=snow）
tools/probe.sh deepLink "q=start%3D1%26weather%3Dsnow%26era%3Dming%26quest%3D1%26labelgroup%3D%E4%B8%9C%E8%B7%AF"
node tools/file-check.js      # file:// 直开模拟（非真人）
node tools/search-check.js    # 120 条纯函数与数据断言（含命中原因 field / reason）
```

自动化检查建议后续接入 Lighthouse（可访问性 ≥ 90）与 axe-core；新增控件须同步本报告与 `AGENTS.md` 第十节的双语 / ARIA 约定。
