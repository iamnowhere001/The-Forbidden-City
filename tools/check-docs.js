#!/usr/bin/env node
/* ============================================================
   文档基线与数字一致性

   AGENTS.md 第十节要求「单一数据源」，ROADMAP 变更控制章节要求
   「数字唯一来源只认 stats.js」。但文档仍是手工同步的：v3.0 发版前
   出现过 AGENTS.md 写 15111 行、README 写 15197 行的漂移；v3.4 之后
   又累积了「AGENTS 自己两处写不同基准」「README 六组 / 状态表七组」
   这类自相矛盾。

   v3.5 起本脚本管两类事：
     一、数字表：stats.js 统计出来的值，逐项核对文档（原 8 条）。
     二、基线断言：把「同一事实只能有一个值」变成可执行检查——
         当前截图基准、版本头、verify 项数、脚本数、清单组数、
         导览数据结构（stops 只许 target / dwell）。

   用法：node tools/check-docs.js
   失败以非零码退出。新增文档数字时同步本脚本的 checks 表；
   新增一类「会漂移的事实」时在第二节加一条断言。
   ============================================================ */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const data = JSON.parse(
  execFileSync(process.execPath, [path.join(__dirname, 'stats.js'), '--json'],
    { cwd: ROOT, encoding: 'utf8' })
);

let fails = 0, hits = 0;
const ok = (m) => console.log(`  ok   ${m}`);
const bad = (m) => { console.error(`  FAIL ${m}`); fails++; };

/* ============================================================
   一、数字表：stats.js → 文档
   ============================================================ */
/* [文件, 正则（须带 g）, 期望值或期望数组, 说明] */
const checks = [
  ['AGENTS.md', /(\d+) 条词条/g, data.entries, '词条总数'],
  ['AGENTS.md', /(\d+) 行 JS/g, data.code.totalLines, '代码行数'],
  ['AGENTS.md', /tour（(\d+) 线 (\d+) 站）\/ quests（(\d+) 组 (\d+) 项）/g,
    [data.guided.routes, data.guided.stops, data.guided.groups, data.guided.items], '导览 / 清单计数'],
  ['README.md', /\| 代码规模 \| (\d+) 行/g, data.code.totalLines, '代码规模'],
  ['README.md', /\| 建筑词条 \| (\d+) 条/g, data.entries, '建筑词条'],
  ['README.md', /\| 匾额 \| (\d+) 块/g, data.plaques.total, '匾额'],
  ['README.md', /\| 导览 \| (\d+) 条线 \/ (\d+) 站/g, [data.guided.routes, data.guided.stops], '导览线 / 站'],
  ['README.md', /\| 探索清单 \| (\d+) 组 \/ (\d+) 项/g, [data.guided.groups, data.guided.items], '清单组 / 项'],
  ['README.md', /引导覆盖 \| (\d+) \/ (\d+)/g, [data.guided.named, data.guided.total], '引导覆盖']
];

for (const [file, re, expect, label] of checks) {
  if (!fs.existsSync(path.join(ROOT, file))) { bad(`${file} 不存在（检查项：${label}）`); continue; }
  const src = read(file);
  const want = (Array.isArray(expect) ? expect : [expect]).join(' / ');
  const before = fails;
  let found = 0;
  src.split('\n').forEach((line, i) => {
    for (const m of line.matchAll(re)) {
      found++; hits++;
      const got = m.slice(1).map(Number).join(' / ');
      if (got !== want) bad(`${file}:${i + 1} ${label} 写的是 ${got}，stats.js 实为 ${want}`);
    }
  });
  if (!found) bad(`${file} 没找到「${label}」的数字，正则可能失配，需同步 check-docs.js`);
  else if (fails === before) ok(`${file} · ${label} = ${want}`);
}

/* ============================================================
   二、基线断言：同一事实只能有一个值
   ============================================================ */

/* 2.1 中文数字形式的组数（「六组清单」「六个组头」这类正则抓不到的漂移）
   只匹配「总组数」的五种固定句式；「清单第三组」「走完一组」是合法引用，不在此列。 */
const CN = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
const cn2num = (s) => {
  if (s === '十') return 10;
  if (!s.includes('十')) return CN[s];
  const [a, b] = s.split('十');
  return (a ? CN[a] : 1) * 10 + (b ? CN[b] : 0);
};
{
  const want = data.guided.groups;
  const docs = ['README.md', 'AGENTS.md', 'ROADMAP.md',
    'docs/architecture.md', 'docs/accessibility.md', 'docs/dev-tooling.md'];
  const C = '[一二三四五六七八九十]+';
  const patterns = [
    new RegExp(`(${C})组探索清单`, 'g'),
    new RegExp(`(?<!完成)(${C})组清单`, 'g'),
    new RegExp(`清单(?!第)(${C})组`, 'g'),
    new RegExp(`(${C})组组头`, 'g'),
    new RegExp(`清单(?!第)(${C})个组头`, 'g')
  ];
  const before = fails;
  let n = 0;
  for (const f of docs) {
    read(f).split('\n').forEach((line, i) => {
      for (const re of patterns) {
        for (const m of line.matchAll(re)) {
          n++;
          const got = cn2num(m[1]);
          if (got !== want) bad(`${f}:${i + 1} 写「${m[0]}」，stats.js 实为 ${want} 组`);
        }
      }
    });
  }
  if (fails === before) ok(`中文数字组数：${n} 处均为 ${want} 组`);
}

/* 2.2 当前截图基准：verify.sh 是唯一来源，文档不得写别的版本 */
const verifySrc = read('tools/verify.sh');
{
  const m = verifySrc.match(/tools\/diff\.py\s+tools\/baseline\/(v[\d.]+)/);
  if (!m) bad('tools/verify.sh 里找不到 tools/diff.py 的基线目录，断言无法执行');
  else {
    const cur = m[1];
    const before = fails;
    let n = 0;
    for (const f of ['README.md', 'AGENTS.md', 'ROADMAP.md', 'docs/dev-tooling.md']) {
      read(f).split('\n').forEach((line, i) => {
        if (!/当前/.test(line)) return;
        for (const mm of line.matchAll(/tools\/baseline\/(v[\d.]+)/g)) {
          n++;
          if (mm[1] !== cur) bad(`${f}:${i + 1} 把 ${mm[1]} 写成「当前基准」，verify.sh 实为 ${cur}`);
        }
      });
    }
    const dir = path.join(ROOT, 'tools/baseline', cur);
    const png = fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => x.endsWith('.png')) : [];
    if (png.length !== 10) bad(`当前基准 ${cur} 应有 10 张 PNG，实有 ${png.length} 张`);
    if (fails === before) ok(`当前基准：${cur}（${n} 处文档引用，${png.length} 张基线图）`);
  }
}

/* 2.3 版本头：CHANGELOG 里最新**已完成**的版本是唯一来源
   （「进行中」的版本不能被文档头引用，否则一个还没做完的版本会被当现状） */
{
  const lines = read('CHANGELOG.md').match(/^## (v[\d.]+)[^\n]*/gm) || [];
  const done = lines.find((l) => !/进行中/.test(l));
  const m = done && done.match(/^## (v[\d.]+)/);
  if (!m) bad('CHANGELOG.md 找不到已完成的 ## vX.Y 版本标题');
  else {
    const cur = m[1];
    const before = fails;
    let n = 0;
    for (const f of ['README.md', 'AGENTS.md', 'ROADMAP.md',
      'docs/architecture.md', 'docs/dev-tooling.md', 'docs/accessibility.md']) {
      read(f).split('\n').forEach((line, i) => {
        for (const mm of line.matchAll(/适用版本[：:][^\n]*?(v[\d.]+)/g)) {
          n++;
          if (mm[1] !== cur) bad(`${f}:${i + 1} 版本头写 ${mm[1]}，CHANGELOG 最新条目是 ${cur}`);
        }
      });
    }
    /* README 的「当前版本」行必须包含最新已完成版本：
       v4.0 发 tag 后行内一直写 v4.0，v4.1 完成却漏更，属于「版本行落后一版」。 */
    const readmeCur = read('README.md').match(/^\| 当前版本 \|.*$/m);
    if (!readmeCur) bad('README.md 找不到「| 当前版本 |」行，断言需同步');
    else if (!readmeCur[0].includes(cur)) bad(`README.md 的「当前版本」行没写最新已完成版本 ${cur}`);
    else n++;
    if (fails === before) ok(`版本头：${n} 处均为 ${cur}（含 README 当前版本）`);
  }
}

/* 2.4 verify.sh 的项数：README 的"N 项（静态 a + 运行时 b + 视觉 c）" */
{
  const mark = (s) => verifySrc.indexOf(s);
  const seg = (from, to) => {
    const a = mark(from);
    if (a < 0) return -1;
    const b = to ? verifySrc.indexOf(to, a + 1) : verifySrc.length;
    return (verifySrc.slice(a, b).match(/^\s*(?:run|run_probe) /gm) || []).length;
  };
  const st = seg("printf '静态档", "printf '\\n浏览器档");
  const rt = seg("printf '\\n浏览器档", "printf '\\n视觉档");
  const vi = seg("printf '\\n视觉档");
  if (st < 0 || rt < 0 || vi < 0) bad('verify.sh 的分段标记变了（静态档 / 浏览器档 / 视觉档），断言需同步');
  else {
    const total = st + rt + vi;
    const hit = read('README.md').match(/\*\*(\d+) 项(?:全绿)?\*\*（静态 (\d+) \+ 运行时 (\d+) \+ 视觉 (\d+)）/);
    if (!hit) bad('README.md 找不到「N 项（静态 a + 运行时 b + 视觉 c）」，正则需同步');
    else {
      const [all, a, b, c] = hit.slice(1).map(Number);
      if (a !== st || b !== rt || c !== vi) bad(`README 验证矩阵写 ${a}+${b}+${c}=${all}，verify.sh 实为 ${st}+${rt}+${vi}=${total}`);
      else ok(`verify 项数：${all} 项（静态 ${st} + 运行时 ${rt} + 视觉 ${vi}）`);
      /* 其他文档里的「当前验证矩阵为 N 项」「当前 N 项矩阵」也必须同值：
         v4.1 新增 detail 探针后，release-checklist 的「当前 27 项」落后了一版。 */
      const before2 = fails;
      let seen = 0;
      for (const f of ['README.md', 'AGENTS.md', 'ROADMAP.md',
        'docs/dev-tooling.md', 'docs/release-checklist.md']) {
        read(f).split('\n').forEach((line, i) => {
          for (const re of [/当前验证矩阵为\s*(\d+)\s*项/g, /当前\s*(\d+)\s*项矩阵/g]) {
            for (const mm of line.matchAll(re)) {
              seen++;
              if (Number(mm[1]) !== total) bad(`${f}:${i + 1} 写「${mm[0]}」，verify.sh 实为 ${total} 项`);
            }
          }
        });
      }
      if (fails === before2) ok(`当前验证矩阵：${seen} 处均为 ${total} 项`);
    }
  }
}

/* 2.5 脚本数：index.html 的 <script src="js/…"> 是唯一来源 */
{
  const html = read('index.html');
  const n = (html.match(/<script src="js\//g) || []).length;
  const order = JSON.parse(read('tools/load-order.json')).scripts.length;
  const before = fails;
  if (n !== order) bad(`index.html 有 ${n} 个 <script src="js/…">，load-order.json 登记 ${order} 个`);
  for (const [f, re] of [
    ['docs/dev-tooling.md', /的 (\d+) 个 `<script>`/g],
    ['tools/verify.sh', /加载顺序契约：(\d+) 个 script/g]
  ]) {
    for (const m of read(f).matchAll(re)) {
      if (Number(m[1]) !== n) bad(`${f} 写 ${m[1]} 个 script，index.html 实为 ${n} 个`);
    }
  }
  if (fails === before) ok(`脚本数：${n} 个（index.html / load-order.json / 文档一致）`);
}

/* 2.5b AGENTS.md 的加载顺序段必须覆盖 index.html 的全部模块
   check-load-order.js 只比对 index.html ↔ load-order.json，不看 AGENTS 文本，
   于是 v3.7 新增 js/flora.js 后 AGENTS 的顺序段与职责表一直没登记（2026-11-30 补）。
   这里按 basename 核对，缺一个就失败。 */
{
  const mods = JSON.parse(read('tools/load-order.json')).scripts
    .map((s) => path.basename(s, '.js'))
    .filter((b) => b !== 'three.min');
  const m = read('AGENTS.md').match(/```text\nhead:[\s\S]*?```/);
  const before = fails;
  if (!m) bad('AGENTS.md 找不到 ```text 的加载顺序段（head: …），断言无法执行');
  else {
    const missing = mods.filter((b) => !m[0].includes(b));
    if (missing.length) bad(`AGENTS.md 加载顺序段缺 ${missing.length} 个模块：${missing.join(' / ')}`);
  }
  if (fails === before) ok(`AGENTS.md 加载顺序段覆盖全部 ${mods.length} 个模块`);
}

/* 2.6 导览数据结构：stops 只许 target 与 dwell（字幕取 info.desc，不另写史料） */
{
  global.window = {};
  const tourPath = path.join(ROOT, 'js/data/tour.js');
  delete require.cache[tourPath];
  require(tourPath);
  const TOUR = (global.window.GG || {}).TOUR;
  if (!TOUR) bad('js/data/tour.js 没挂出 GG.TOUR');
  else {
    const allowed = new Set(['target', 'dwell']);
    const before = fails;
    let stops = 0;
    for (const r of TOUR.routes) {
      for (const s of r.stops) {
        stops++;
        for (const k of Object.keys(s)) {
          if (!allowed.has(k)) bad(`导览线 ${r.id} 的 ${s.target || '?'} 站多写了「${k}」，只许 target / dwell`);
        }
      }
    }
    /* 文档里的 schema 示例也得跟着收 */
    read('docs/architecture.md').split('\n').forEach((line, i) => {
      for (const m of line.matchAll(/stops:\s*\[([^\]]+)\]/g)) {
        if (/\bzh\b|\ben\b/.test(m[1])) bad(`docs/architecture.md:${i + 1} 的 stops schema 仍含 zh / en，代码只有 target / dwell`);
      }
    });
    if (fails === before) ok(`导览数据结构：${stops} 站均为 { target, dwell }`);
  }
}

/* 2.7 纯函数断言条数：文档里的「N 条」必须等于 search-check.js 实跑数
   （这类数字曾在六份文档里各抄一遍，涨到 111 条时全都没跟上） */
{
  const out = execFileSync(process.execPath, [path.join(__dirname, 'search-check.js')],
    { cwd: ROOT, encoding: 'utf8' });
  const m = out.match(/结果：(\d+) 通过/);
  if (!m) bad('search-check.js 的输出里找不到「结果：N 通过」，断言需同步');
  else {
    const n = Number(m[1]);
    const before = fails;
    let seen = 0;
    for (const f of ['README.md', 'AGENTS.md', 'docs/accessibility.md',
      'docs/dev-tooling.md', 'docs/release-checklist.md']) {
      read(f).split('\n').forEach((line, i) => {
        if (!/search-check/.test(line)) return;
        /* 只认「N 条…断言」与「（N 条）」两种写法；
           「见第 13 / 17 条」是条款编号，不能算进来 */
        const hits = [
          ...line.matchAll(/(\d+) 条[^\s，。；]{0,6}断言/g),
          ...line.matchAll(/（(\d+) 条）/g)
        ];
        for (const mm of hits) {
          seen++;
          if (Number(mm[1]) !== n) bad(`${f}:${i + 1} 写 ${mm[1]} 条，search-check.js 实为 ${n} 条`);
        }
      });
    }
    if (fails === before) ok(`search-check 条数：${seen} 处均为 ${n} 条`);
  }
}

/* ============================================================ */
if (fails) {
  console.error(`\n文档一致性：${fails} 处不一致（${hits} 处数字已核对）。改完跑 node tools/stats.js 再同步文档。`);
  process.exit(1);
}
console.log(`\n文档一致性：${hits} 处数字 + 7 类基线断言全部通过`);
