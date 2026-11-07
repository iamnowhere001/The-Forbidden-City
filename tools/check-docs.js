#!/usr/bin/env node
/* ============================================================
   文档数字一致性

   AGENTS.md 第十二节要求「单一数据源」，ROADMAP 变更控制第 6 条要求
   「数字唯一来源只认 stats.js」。但文档数字仍是手工同步的，v3.0 发版前
   就出现过 AGENTS.md 写 15111 行、README 写 15197 行的漂移。
   本脚本把关键数字变成断言：数字取自 stats.js --json，逐项核对文档。

   用法：node tools/check-docs.js
   失败以非零码退出。新增文档数字时同步本脚本的 checks 表。
   ============================================================ */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const data = JSON.parse(
  execFileSync(process.execPath, [path.join(__dirname, 'stats.js'), '--json'],
    { cwd: ROOT, encoding: 'utf8' })
);

/* [文件, 正则（须带 g）, 期望值或期望数组, 说明] */
const checks = [
  ['AGENTS.md', /(\d+) 条词条/g, data.entries, '词条总数'],
  ['AGENTS.md', /(\d+) 行 JS/g, data.code.totalLines, '代码行数'],
  ['README.md', /\| 代码规模 \| (\d+) 行/g, data.code.totalLines, '代码规模'],
  ['README.md', /\| 建筑词条 \| (\d+) 条/g, data.entries, '建筑词条'],
  ['README.md', /\| 匾额 \| (\d+) 块/g, data.plaques.total, '匾额'],
  ['README.md', /\| 导览 \| (\d+) 条线 \/ (\d+) 站/g, [data.guided.routes, data.guided.stops], '导览线 / 站'],
  ['README.md', /\| 探索清单 \| (\d+) 组 \/ (\d+) 项/g, [data.guided.groups, data.guided.items], '清单组 / 项'],
  ['README.md', /引导覆盖 \| (\d+) \/ (\d+)/g, [data.guided.named, data.guided.total], '引导覆盖']
];

let fails = 0, hits = 0;
for (const [file, re, expect, label] of checks) {
  const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const want = (Array.isArray(expect) ? expect : [expect]).join(' / ');
  const before = fails;
  let found = 0;
  src.split('\n').forEach((line, i) => {
    for (const m of line.matchAll(re)) {
      found++; hits++;
      const got = m.slice(1).map(Number).join(' / ');
      if (got !== want) {
        console.error(`  FAIL ${file}:${i + 1} ${label} 写的是 ${got}，stats.js 实为 ${want}`);
        fails++;
      }
    }
  });
  if (!found) {
    console.error(`  FAIL ${file} 没找到「${label}」的数字，正则可能失配，需同步 check-docs.js`);
    fails++;
  } else if (fails === before) {
    console.log(`  ok   ${file} · ${label} = ${want}`);
  }
}

if (fails) {
  console.error(`\n文档数字：${fails} 处不一致（${hits} 处已核对）。改完跑 node tools/stats.js 再同步文档。`);
  process.exit(1);
}
console.log(`\n文档数字：${hits} 处全部与 stats.js 一致`);
