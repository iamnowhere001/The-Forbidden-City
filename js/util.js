/* ============================================================
   通用小工具 —— HTML 转义、localStorage 集合读写

   v3.5 C1：这两件事原先散在各处——`esc()` 在 ui.js / quests.js /
   eras.js 各抄一份（三份逐字节相同），已阅与清单完成的读写是两份
   「只差键名」的实现。这类代码漏改一份不会报错，只会静默转义不全
   或漏存进度，所以收成单一实现。

   依赖：只依赖 window.GG，不依赖任何其它模块，排在 body 最前面。
   ============================================================ */
(function () {
  const GG = (window.GG = window.GG || {});

  /** HTML 转义：只处理会破坏 innerHTML 结构的四个字符 */
  function esc(s) {
    return String(s).replace(/[&<>"]/g, (c) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]
    ));
  }

  /** 把 localStorage 里的字符串数组读成 Set；file:// 或隐私模式下返回空集 */
  function loadSet(key) {
    try {
      const arr = JSON.parse(localStorage.getItem(key) || '[]');
      return new Set(Array.isArray(arr) ? arr : []);
    } catch (e) {
      return new Set();
    }
  }

  function saveSet(key, set) {
    try {
      localStorage.setItem(key, JSON.stringify([...set]));
    } catch (e) { /* file:// 或隐私模式下忽略 */ }
  }

  /* ---------- URL 取值解析（v3.5 C7） ----------
     readQuery() 里手写过两遍 split + Number + clamp。这两段是纯函数，
     抽出来才能被 tools/search-check.js 断言；readQuery 本身留在 app.js，
     它要在闭包里调 stage / views / tour / panels，搬文件只会把这些
     依赖变成新的全局契约。 */

  /** 'x,y,z' → [x, y, z]；格式不对返回 null（原实现会把 NaN 直接塞进相机） */
  function parseVec3(s) {
    if (!s) return null;
    const a = String(s).split(',').map(Number);
    return a.length === 3 && a.every((n) => Number.isFinite(n)) ? a : null;
  }

  /** '<route>:<stop>:<u>' → { route, index, u }；格式不对返回 null。
      ⚠️ u 沿用原语义 `parseFloat(x) || 0.5`，所以 u=0 会落成 0.5。
      这是既有缺陷（`?transit=` 表达不出进度 0），修正会改变截图口径，
      已记入 ROADMAP Backlog，别在此处悄悄改。 */
  function parseTransit(s) {
    if (!s) return null;
    const parts = String(s).split(':');
    if (!parts[0]) return null;
    return {
      route: parts[0],
      index: Math.max(0, parseInt(parts[1], 10) || 0),
      u: Math.max(0, Math.min(1, parseFloat(parts[2]) || 0.5))
    };
  }

  GG.util = { esc, loadSet, saveSet, parseVec3, parseTransit };
})();
