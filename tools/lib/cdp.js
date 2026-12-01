'use strict';
/* ============================================================
   最小 CDP 客户端与静态服务器 —— rng-check / fps-bench / file-check 共用
   三个脚本原先各抄一份（静态服务器、freePort、WebSocket 客户端），
   行为已经出现分叉（file-check 的 evaluate 没有 awaitPromise 参数）。
   这里合并成一份，只保留实际用到的 Runtime.evaluate 通路。
   ============================================================ */
const http = require('http');
const fs = require('fs');
const path = require('path');
const net = require('net');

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

/** 以 root 为文档根起一个静态服务，返回 Promise<http.Server> */
function serve(root, port) {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
    const file = path.resolve(root, rel || 'index.html');
    if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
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

module.exports = { MIME, freePort, serve, cdp, evaluate, waitFor };
