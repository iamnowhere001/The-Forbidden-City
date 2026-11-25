#!/usr/bin/env node
/* ============================================================
   随机流对账（?seed=1 的 __rng 检查点）
   布局期每 new 一个 BufferGeometry / 贴图就消耗若干次 Math.random。
   顺序或数量一变，树位与程序化贴图整体错位，十机位 RMSE 会突然
   跳几个百分点，而错误信息只有一句「RMSE 超阈值」，定不到是哪一段。

   这个工具把 window.__marks 的 [名称, __rng] 序列抓出来存档并逐位比对，
   于是「哪一段开始漂」能直接定位到检查点名字。

   用法：
     node tools/rng-check.js --record            # 存档当前工作区
     node tools/rng-check.js                     # 对存档比对
     node tools/rng-check.js --against <file>    # 对指定存档比对
   默认存档：tools/baseline/rng-v4.2.json（v4.0 第 3 期钦安殿盝顶 / 万春千秋上圆下方 /
   畅音阁三层 / 符望阁重檐 / 景山五亭形制后）
   旧快照 rng-v3.5-pre.json / rng-v4.0.json 保留作历史对照，可用 --against 指定。

   注意：只有 ?seed=1 时 debug.js 才会装 __mark，其它情况 __marks 为空，
   这里会直接报错而不是给出「0 个检查点、通过」的假绿。
   ============================================================ */
const http = require('http');
const fs = require('fs');
const path = require('path');
const net = require('net');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const CHROME = process.env.CHROME || '/Applications/Chrome.app/Contents/MacOS/Google Chrome';
const PROFILE = '/tmp/palace-rng-check-profile';
const RECORD = process.argv.includes('--record');
const ai = process.argv.indexOf('--against');
const OUT = ai > 0 && process.argv[ai + 1]
  ? path.resolve(ROOT, process.argv[ai + 1])
  : path.join(ROOT, 'tools/baseline/rng-v4.2.json');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.json': 'application/json', '.svg': 'image/svg+xml'
};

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

function serve(port) {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
    const file = path.resolve(ROOT, rel || 'index.html');
    if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404).end(); return; }
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
        'Cache-Control': 'no-store'
      });
      res.end(buf);
    });
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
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

async function evaluate(client, expression, awaitPromise) {
  const r = await client.send('Runtime.evaluate', {
    expression, awaitPromise: !!awaitPromise, returnByValue: true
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

(async () => {
  const httpPort = await freePort();
  const dbgPort = await freePort();
  const server = await serve(httpPort);
  fs.rmSync(PROFILE, { recursive: true, force: true });

  const chrome = spawn(CHROME, [
    '--headless=new', '--hide-scrollbars', '--use-angle=metal', '--no-sandbox',
    '--force-device-scale-factor=1', '--window-size=1600,1000',
    '--remote-allow-origins=*',
    '--user-data-dir=' + PROFILE,
    '--remote-debugging-port=' + dbgPort,
    /* 与十机位截图同口径：seed=1 固定随机流，labelgroup 空值回「全部标注」 */
    'http://127.0.0.1:' + httpPort + '/index.html?seed=1&nofade=1&labelgroup='
  ], { stdio: 'ignore' });

  let client = null;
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
    await client.send('Emulation.setDeviceMetricsOverride', {
      width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false
    });

    /* 等布局与首帧都走完：first-frame-done 之后不应再消耗随机数 */
    await waitFor(client,
      "!!(window.__marks && window.__marks.some((m) => m[0] === 'first-frame-done'))",
      180000);

    const marks = await evaluate(client, 'JSON.stringify(window.__marks)');
    const errs = await evaluate(client, 'JSON.stringify(window.GG.errors || [])');
    const list = JSON.parse(marks);
    const errors = JSON.parse(errs);

    if (!list.length) {
      throw new Error('__marks 为空：页面没有以 ?seed=1 启动，或 debug.js 没装 __mark');
    }
    if (errors.length) {
      console.error('页面有 JS 错误，随机流数据不可信：');
      errors.forEach((e) => console.error('  ' + e));
      process.exitCode = 1;
      return;
    }

    const payload = {
      version: RECORD ? (process.env.VERSION || 'v3.5-pre') : undefined,
      capturedAt: new Date().toISOString(),
      method: 'CDP Runtime.evaluate 读 window.__marks（seed=1 的 LCG 消耗计数）',
      query: 'seed=1&nofade=1&labelgroup=',
      caveat: '只对同一种子 20261018 有效。改 LEGACY_RNG_LEAD 或 vendor 版本后需整体重录。',
      marks: list
    };

    if (RECORD) {
      fs.mkdirSync(path.dirname(OUT), { recursive: true });
      fs.writeFileSync(OUT, JSON.stringify(payload, null, 2) + '\n');
      console.log(`已存档 ${path.relative(ROOT, OUT)}（${list.length} 个检查点）`);
      list.forEach(([l, n]) => console.log('  ' + String(l).padEnd(18) + n));
      return;
    }

    if (!fs.existsSync(OUT)) {
      throw new Error('找不到存档 ' + path.relative(ROOT, OUT) + '，先跑 --record');
    }
    const base = JSON.parse(fs.readFileSync(OUT, 'utf8')).marks || [];
    const baseMap = new Map(base);
    const nowMap = new Map(list);

    /* 三件事都要查：同名检查点数值变了、检查点少了、检查点多了。
       只看共有的名字会漏掉「整段没执行」这种最严重的漂移。 */
    const fails = [];
    for (const [label, want] of baseMap) {
      if (!nowMap.has(label)) { fails.push(`${label}: 检查点消失（存档 ${want}）`); continue; }
      const got = nowMap.get(label);
      if (got !== want) fails.push(`${label}: ${want} → ${got}（Δ ${got - want}）`);
    }
    for (const [label] of nowMap) {
      if (!baseMap.has(label)) fails.push(`${label}: 新增检查点（存档里没有）`);
    }

    const head = `${list.length} 个检查点，存档 ${base.length} 个`;
    if (fails.length) {
      console.error(`随机流漂移：${head}`);
      fails.forEach((f) => console.error('  FAIL ' + f));
      process.exitCode = 1;
    } else {
      const last = list[list.length - 1];
      console.log(`随机流一致：${head}，末位 ${last[0]} = ${last[1]}`);
    }
  } finally {
    if (client) client.close();
    chrome.kill('SIGTERM');
    server.close();
    try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) { /* 下次启动会覆盖 */ }
  }
})().catch((e) => {
  console.error('rng-check 失败：' + e.message);
  process.exit(1);
});
