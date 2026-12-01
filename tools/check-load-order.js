#!/usr/bin/env node
/* ============================================================
   加载顺序契约校验

   index.html 的 <script src> 数量与顺序是运行时硬约束：后加载模块依赖
   前面挂在 window.GG 上的对象，调换顺序会白屏。把 AGENTS.md 第三节
   的顺序变成可执行断言，并防止新增 js/ 文件忘记挂进 index.html。

   用法：node tools/check-load-order.js
   失败以非零码退出，可挂进提交前检查。
   ============================================================ */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const contract = JSON.parse(fs.readFileSync(path.join(__dirname, 'load-order.json'), 'utf8'));
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const actual = [...html.matchAll(/<script\s+src="([^"]+)"/g)].map((m) => m[1]);
const expected = contract.scripts;

let fails = 0;
const fail = (msg) => { console.error('  FAIL ' + msg); fails++; };

function group(label, fn) {
  const before = fails;
  fn();
  if (fails === before) console.log('  ok   ' + label);
}

/* 1. 逐项比对顺序与数量 */
group(`script 列表与契约逐项一致（${expected.length} 个）`, () => {
  if (actual.length !== expected.length)
    fail(`script 数量：index.html ${actual.length} 个，契约 ${expected.length} 个`);
  const n = Math.max(actual.length, expected.length);
  for (let i = 0; i < n; i++) {
    if (actual[i] !== expected[i])
      fail(`第 ${i + 1} 个 script：index.html = ${actual[i] || '(缺)'}，契约 = ${expected[i] || '(缺)'}`);
  }
});

/* 2. 引用的文件都在 */
group('引用的脚本文件全部存在', () => {
  const missing = actual.filter((f) => !fs.existsSync(path.join(ROOT, f)));
  if (missing.length) fail(`找不到文件：${missing.join(', ')}`);
});

/* 3. js/ 下没有游离文件（新增模块忘了挂 index.html） */
function walk(dir, out = []) {
  for (const name of fs.readdirSync(path.join(ROOT, dir))) {
    const rel = path.join(dir, name);
    if (fs.statSync(path.join(ROOT, rel)).isDirectory()) walk(rel, out);
    else if (name.endsWith('.js')) out.push(rel);
  }
  return out;
}
const onDisk = walk('js');
group(`js/ 下 ${onDisk.length} 个脚本全部登记`, () => {
  const forgotten = onDisk.filter((f) => !expected.includes(f));
  if (forgotten.length) fail(`js/ 下这些文件没进 index.html / 契约：${forgotten.join(', ')}`);
});

/* 4. 依赖的相对顺序 */
group(`${contract.rules.length} 条依赖顺序规则全部满足`, () => {
  for (const r of contract.rules) {
    const a = actual.indexOf(r.before), b = actual.indexOf(r.after);
    if (a < 0 || b < 0) fail(`规则引用的模块不在 index.html：${r.before} → ${r.after}`);
    else if (a >= b) fail(`${r.before} 必须排在 ${r.after} 之前（${r.why}）`);
  }
});

/* 5. app.js 收尾、vendor 不是占位空壳 */
group('入口与 vendor 完整性', () => {
  if (actual[actual.length - 1] !== contract.last)
    fail(`最后一个 script 必须是 ${contract.last}，现在是 ${actual[actual.length - 1]}`);
  const vp = path.join(ROOT, contract.vendor);
  if (!fs.existsSync(vp)) fail(`vendor 不存在：${contract.vendor}`);
  else if (fs.statSync(vp).size < 100000)
    fail(`vendor 只有 ${fs.statSync(vp).size} 字节，疑似占位或截断`);
});

if (fails) {
  console.error(`\n加载顺序契约：${fails} 项失败`);
  process.exit(1);
}
console.log('\n加载顺序契约：全部通过');
