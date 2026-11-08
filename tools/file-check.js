#!/usr/bin/env node
/* ============================================================
   file:// 直开模拟（v3.1 · E6）

   真人验收要求「解压 dist/ 双击 index.html」，脚本不能代替人按那一下，
   所以这里只做等价的**模拟**：用 headless Chrome 直接打开 file:// 地址，
   不加 --allow-file-access-from-files（真实双击也没有这个开关），再用 CDP
   走一遍 A1 同款操作：加载层退出 → 点开词条 → 进漫游 → 退出。

   结果明确标为模拟，不写进 docs/release-checklist.md 的人工记录栏。
   用法：node tools/file-check.js
   ============================================================ */
const fs = require('fs');
const path = require('path');
const net = require('net');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const CANDIDATES = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium'
];
const CHROME = process.env.CHROME || CANDIDATES.find((p) => fs.existsSync(p));
const PROFILE = '/tmp/palace-file-check-' + process.pid;
const PAGE = 'file://' + path.join(ROOT, 'index.html') +
  '?nofade=1&seed=1&still=1&view=axis';

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.on('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => resolve(p));
    });
  });
}

/* 最小 CDP 客户端：只用到 Runtime.evaluate */
function cdp(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const pending = new Map();
    let nextId = 1;
    ws.onopen = () => {
      resolve({
        send(method, params) {
          const id = nextId++;
          return new Promise((ok, fail) => {
            pending.set(id, { ok, fail });
            ws.send(JSON.stringify({ id, method, params: params || {} }));
          });
        },
        close() { ws.close(); }
      });
    };
    ws.onerror = (e) => reject(new Error('CDP WebSocket: ' + (e.message || 'error')));
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (!msg.id || !pending.has(msg.id)) return;
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) p.fail(new Error(msg.error.message));
      else p.ok(msg.result);
    };
  });
}

async function evaluate(client, expression) {
  const r = await client.send('Runtime.evaluate', {
    expression, returnByValue: true
  });
  if (r.exceptionDetails) {
    throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception || {}).description);
  }
  return r.result.value;
}

async function waitFor(client, expression, timeoutMs) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (await evaluate(client, expression)) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('等待超时: ' + expression);
}

const CHECKS = [
  ['加载层已退出',
    `getComputedStyle(document.getElementById('loader')).display === 'none' ||
     document.getElementById('loader').classList.contains('done')`],
  ['canvas 有实际尺寸', `window.__dbg.stage.renderer.domElement.width > 0`],
  ['无红色错误浮层', `!document.getElementById('__err')`],
  ['GG.errors 为空', `(window.GG.errors || []).length === 0`],
  ['词条索引已生成', `document.querySelectorAll('#list .li').length > 90`],
  ['建筑标签已生成', `document.querySelectorAll('#labels .lbl').length > 90`],
  ['点开一座殿能出信息卡',
    `(() => { document.querySelector('#list .li').click();
       const box = document.getElementById('info');
       return box.classList.contains('open') &&
              document.getElementById('info-name').textContent.length > 0; })()`],
  ['信息卡可关闭',
    `(() => { document.getElementById('info-close').click();
       return !document.getElementById('info').classList.contains('open'); })()`],
  ['F 能进第一人称',
    `(() => { window.__dbg.fps.enter({ noLock: true });
       return window.__dbg.fps.active && document.body.classList.contains('fps-on'); })()`],
  ['Esc 能退回轨道视角',
    `(() => { window.__dbg.fps.exit();
       return !window.__dbg.fps.active && window.__dbg.orbit.enabled === true; })()`],
  ['推荐主路径入口可用',
    `(() => { const b = document.getElementById('quest-start-go');
       return !!b && b.textContent.length > 0; })()`]
];

(async () => {
  if (!CHROME) throw new Error('找不到 Chrome，可用 CHROME=/path/to/chrome 指定');
  const dbgPort = await freePort();
  fs.rmSync(PROFILE, { recursive: true, force: true });
  const chrome = spawn(CHROME, [
    '--headless=new', '--hide-scrollbars', '--use-angle=metal', '--no-sandbox',
    '--remote-allow-origins=*', '--force-device-scale-factor=1',
    '--window-size=1280,800', '--user-data-dir=' + PROFILE,
    '--remote-debugging-port=' + dbgPort, PAGE
  ], { stdio: 'ignore' });
  let client = null;
  let pass = 0, fail = 0;

  try {
    let target = null;
    const t0 = Date.now();
    while (Date.now() - t0 < 30000) {
      try {
        const list = await (await fetch('http://127.0.0.1:' + dbgPort + '/json/list')).json();
        target = list.find((x) => x.type === 'page' && x.url.includes('index.html'));
        if (target) break;
      } catch (e) { /* Chrome 还没监听 */ }
      await new Promise((r) => setTimeout(r, 200));
    }
    if (!target) throw new Error('找不到页面 target，CDP 未就绪');
    client = await cdp(target.webSocketDebuggerUrl);
    await client.send('Runtime.enable');
    await waitFor(client,
      '!!(window.__dbg && window.__dbg.registry && window.__dbg.registry.length > 90)', 90000);

    for (const [name, expr] of CHECKS) {
      let ok = false, extra = '';
      try {
        ok = !!(await evaluate(client, expr));
      } catch (e) {
        extra = e.message;
      }
      ok ? pass++ : fail++;
      console.log((ok ? '  ok   ' : '  FAIL ') + name + (extra ? '  ' + extra : ''));
    }
    const ver = await (await fetch('http://127.0.0.1:' + dbgPort + '/json/version')).json();
    console.log('浏览器（模拟）：' + ver.Browser);
    console.log('URL（模拟）：' + PAGE);
    console.log('FILE 结果：' + pass + ' 通过 / ' + fail + ' 失败');
    if (fail) process.exitCode = 1;
  } finally {
    if (client) client.close();
    chrome.kill('SIGTERM');
    try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) { /* 下次覆盖 */ }
  }
})().catch((e) => {
  console.error('file-check 失败：' + e.message);
  process.exitCode = 1;
});
