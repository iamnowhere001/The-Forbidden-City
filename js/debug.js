/* ============================================================
   调试与诊断
   1) 运行时错误浮层：尽早安装，抓脚本加载阶段的异常
   2) URL 参数解析：?exposure= ?sunmul= 等
   ============================================================ */
(function () {
  const GG = (window.GG = window.GG || {});

  /* ---------- 错误浮层 ---------- */
  GG.errors = GG.errors || [];

  GG.installErrorOverlay = function () {
    if (GG._overlayInstalled) return;
    GG._overlayInstalled = true;

    function show(msg) {
      GG.errors.push(msg);
      let d = document.getElementById('__err');
      if (!d) {
        d = document.createElement('div');
        d.id = '__err';
        d.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99999;background:#8b1a10;color:#fff;font:12px/1.6 monospace;padding:10px;white-space:pre-wrap';
        (document.body || document.documentElement).appendChild(d);
      }
      d.textContent = GG.errors.join('\n');
    }

    window.addEventListener('error', function (e) {
      show((e.message || '') + '  @ ' + String(e.filename || '').split('/').pop() + ':' + e.lineno);
    }, true);

    /* 布局是 async 管线，抛在 await 里的异常不会触发 window.onerror，
       只会变成 unhandledrejection —— 不接这一层，页面会安静地停在加载层。 */
    window.addEventListener('unhandledrejection', function (e) {
      const r = e.reason;
      show('unhandledrejection: ' + ((r && (r.stack || r.message)) || r));
    });
  };

  GG.installErrorOverlay();

  /* ---------- URL 参数 ---------- */
  GG.query = new URLSearchParams(location.search);

  /* ?seed=1：把 Math.random 换成固定种子的 LCG。
     程序化贴图与树木散布都用了随机数，不固定种子截图无法复现。
     只在调试参数下生效，正常运行不受影响。 */
  if (GG.query.get('seed') === '1') {
    let s = 20261018;
    window.__rng = 0;
    window.__marks = [];
    window.__mark = function (l) { window.__marks.push([l, window.__rng]); };
    window.__cap = false; window.__stacks = [];
    Math.random = function () {
      window.__rng++;
      if (window.__cap && window.__stacks.length < 3) {
        window.__stacks.push(new Error().stack.split('\n').slice(1, 5).join(' | '));
      }
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };

    /* 随机流对齐（r149 → r187）。Three.js 的 generateUUID() 每次消耗
       4 次 Math.random，引擎在初始化与构造对象时发出的 uuid 数量随版本变。
       r187 在进入 GG.getTextures() 之前比 r149 少消耗 128 次，于是 ?seed=1
       下的程序化贴图、树位与散布整体错位，v3.0 基线不再可复现（garden
       结构 RMSE 一度到 5.49%）。这里把差额补回去：用 __mark('textures-start')
       量得 r149=564 / r187=436，Δ=128；补齐后 layout-start 到 post-merge
       的所有检查点 Δ=0。
       再升级 vendor 时重测一次：在 getTextures() 入口打 __mark，把新差值
       填进这个常量即可 —— 不要改种子 20261018，否则全部历史基线作废。 */
    const LEGACY_RNG_LEAD = 128;
    for (let i = 0; i < LEGACY_RNG_LEAD; i++) Math.random();
  }

  GG.debug = {
    exposure: parseFloat(GG.query.get('exposure')) || 1,
    sunMul: parseFloat(GG.query.get('sunmul')) || 1
  };
})();
