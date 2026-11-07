# 无障碍自查报告

> 检查范围：键盘可达性、焦点可见性、ARIA 标注、减少动效、触控目标；覆盖 v2.0 以来的历次界面改造，最近一次复核在 v2.5。
> **结论**：主流程可仅用键盘完成；v2.5 给画布补了文字摘要与状态播报。最大缺口是**摘要只是名字列表，不描述方位与空间关系**，以及尚未用真实读屏软件走查。
> 数字口径：侧栏可交互词条数见 `node tools/stats.js` 的「已阅分母」；建筑标签按 `REGISTRY` 实体生成，数量随内容增长。

---

## 一、键盘可达性

| 操作 | 键位 | 状态 |
| --- | --- | --- |
| 切换预设机位 / 复位 / 自动旋转 | `0`–`9` / `R` / `Space` | ✅ |
| 隐藏 / 恢复界面 / 关闭信息卡 | `H` / `Esc` | ✅ |
| 导览：开始退出、上下站、暂停 | `T` / `←` `→` / `Space` / `Esc` | ✅ |
| 打开建筑信息 / 关闭信息卡 | `Tab` 聚焦标签或侧栏项，`Enter` / `Space` | ✅ |
| 搜索建筑 / 清空 | `Tab` 到搜索框直接输入 / `Esc` | ✅ |
| 视角回正北 | `Tab` 到指北针，`Enter` / `Space` | ✅ |
| 昼夜流转 | `Tab` 到日照条右侧 ▶，`Enter` | ✅（`aria-pressed` 反映状态） |
| 探索清单 / 明清对比 | `Q` / `E`，或 `Tab` 到对应按钮 | ✅（`aria-expanded` / `aria-pressed`） |
| 朝代 tab 切换 | `Tab` 到选中 tab，`←` / `→` | ✅（`role="tablist"`，`aria-selected`，焦点跟随） |
| 清单 / 差异条目跳转 | `Tab` 到条目，`Enter` | ✅（原生 `<button>`，`aria-pressed` 反映勾选） |
| 第一人称 | `F` / `Esc`，或 `Tab` 到「漫游」/「退出漫游」 | ✅（Pointer Lock 被拒时可按住左键拖拽转头） |
| 标注分组 | `[` `]`，或 `Tab` 到「标注 · 全部」按钮 | ✅（`aria-pressed` + 切换时 `aria-live` 播报当前组） |
| 搜索正文 / 模糊音 / 错字 | `Tab` 到搜索框直接输入 | ✅（结果条数写入 `#search-status`；模糊结果有淡金色边线） |

### 焦点顺序与可见性

`Tab` 顺序按 DOM 结构：左上角视角按钮 → 侧栏（搜索框 → 索引项）→ 工具条 → 日照条与播放键 → 清单 / 朝代面板（在 `#info` 之前入 DOM）→ 建筑标签 → 指北针 → 信息卡。两个面板与侧栏互斥，`body.quests-on` / `body.eras-on` 下侧栏 `display:none`；`body.fps-on` 下轨道 UI 全部隐藏，只留退出按钮，焦点不会停在看不见的控件上。

标签分组把逐个 Tab 的冗长收窄：按 `[` `]` 选中一个分类后，非本组标签设 `tabIndex = -1` 并隐藏，切回「全部」恢复。`#a11y-status` / `#scene-alt` / `#search-status` 是 `.sr-only`，不进 Tab 顺序；搜索结果重排只搬动 DOM 节点，不重建事件与焦点绑定。

所有按钮、侧栏项、指北针、建筑标签均有 `:focus-visible` 金色描边（标签描边加在 `.lbl-body` 上避免裁切）；搜索框用金色边框 + 背景加深，`outline` 已关闭避免双线。信息卡打开时不抢焦点。`H` 沉浸模式下界面元素设 `visibility: hidden`。

---

## 二、ARIA 与语义

| 元素 | 处理 |
| --- | --- |
| 工具按钮 | `aria-label` + `title`，双语同步 |
| 开关类（自动旋转 / 标注 / 昼夜流转） | `aria-pressed` 反映状态；标注按钮动态双语 `aria-label` / `title` |
| 建筑标签 / 侧栏条目 | `role="button"`、`tabindex="0"`；标签 `aria-label="太和殿，查看详情"`，已阅项 `✓` 不计入无障碍名 |
| 搜索框 / 已阅计数 | `type="search"` + 双语 `aria-label`；计数用 `title` 说明，纯展示不设 `aria-live` |
| 指北针 | `role="button"`、`tabindex="0"`、`aria-label` 说明「点击使视角朝向正北」 |
| 信息卡 / 导览字幕 / 提示条 | `role="region"` 或 `role="status"`，`aria-live="polite"`，信息卡 `aria-labelledby` 指向标题 |
| 清单 / 朝代面板 | `role="region"` + `aria-label`；触发按钮 `aria-expanded` / `aria-pressed` |
| 朝代 tab | `role="tablist"` / `role="tab"`，`aria-selected` 与 `tabindex` 联动，支持 `←` / `→` |
| 清单条目 / 完成提示 | 原生 `<button>` + `aria-pressed`（就地改属性、不重建 DOM）；提示 `role="status"` + 可聚焦关闭按钮 |
| 第一人称准星 / 匾额 | 准星 `aria-hidden="true"`；匾额浮层 `aria-live="polite"`；漫游中信息卡隐藏，准星点中时把名称播报进 `#a11y-status` |
| 画布文本替代 | `<canvas aria-describedby="scene-alt">` + `#scene-alt`（`role="region"`，约 2 秒刷新尺度、可见标注名、选中建筑；`aria-live` 关闭避免持续播报） |
| 状态 / 搜索结果播报 | `#a11y-status`（分组切换、漫游准星）、`#search-status`（「找到 N 条」，含 0 条） |
| 页面语言 | `<html lang>` 随中英切换更新；canvas 与画布摘要的 `aria-label` 一并切换 |

---

## 三、减少动效

`js/views.js` 的 `Views.reducedMotion()` 读取 `prefers-reduced-motion: reduce`：机位切换与导览换站改为直接落位；CSS 关闭过渡与动画；自动旋转默认关闭；昼夜流转只由用户点按或 `?play=1` 触发，不自动开始。水面波纹属环境动效、跟随日照联动，无法单独关闭，需要完全静止用 `?still=1`。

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
| 缩放 | 页面禁止双指缩放（`user-scalable=no`），对低视力用户不友好，建议后续放开 |

---

## 五、已知缺口

1. **画布摘要只是文字列表**：`#scene-alt` 给出尺度、可见标注名与选中建筑，但不描述方位、遮挡、距离与构图；远景无可见标注时只能提示「用侧栏索引浏览」，读屏用户无法形成空间印象。
2. **标签默认仍是全部**：分组跳转已把 Tab 范围缩到当前分类，但初次进入默认「全部」；按钮「标注 · 全部」的可发现性待真人验证。
3. **信息卡正文仅中文**：英文界面下标题与字段标签为英文，正文仍是中文原文。
4. **搜索播报只报条数**：不朗读命中了哪些，模糊命中的淡金色边线也没有文字说明。
5. **未做真实读屏测试**：基于 DOM 结构与键盘操作自查，未在 VoiceOver / NVDA 下完整走查。
6. **对比度未用工具实测**：数值为按色值估算，建议用 axe 或 Lighthouse 复核。
7. **漫游仍主要依赖视觉**：准星点中会播报名称，但没有连续的「当前朝向哪座殿」反馈。

缺口 1 / 2 / 4 已分别列入 [ROADMAP.md](../ROADMAP.md) 的 E2 / E5。

---

## 六、复核方式

```bash
# 键盘：只用 Tab / Enter / 方向键，从加载完成走到打开一条词条
open index.html
# Q 开清单、E 开朝代对比、F 进漫游、Esc 退出；[ / ] 切标注分组
# 搜索框输入「四库全书」看正文命中；Tab 到指北针按 Enter；H 隐藏再恢复
# 减少动效：macOS 系统设置 → 辅助功能 → 显示 → 减弱动态效果
#          或 Chrome 启动参数 --force-prefers-reduced-motion

tools/probe.sh v24            # 27 项：面板、勾选、tab、漫游复位
tools/probe.sh v25            # 27 项：搜索、分组、深链、无障碍
tools/probe.sh deepLink "q=weather%3Dsnow%26era%3Dming%26quest%3D1%26labelgroup%3D%E4%B8%9C%E8%B7%AF"
node tools/search-check.js    # 83 条纯函数与数据断言
```

自动化检查建议后续接入 Lighthouse（可访问性 ≥ 90）与 axe-core；新增控件须同步本报告与 `AGENTS.md` 第十节的双语 / ARIA 约定。
