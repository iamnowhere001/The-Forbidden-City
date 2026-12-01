#!/usr/bin/env node
/* ============================================================
   搜索与内容数据自测
   不依赖 DOM，直接对 js/*.js 的纯函数与 js/data/*.js 的纯数据跑断言。
   覆盖 v2.3 T6.2、v2.4 的探索清单 / 朝代对比，以及 v2.5 的
   搜索增强（正文 / 模糊音 / 错字容错）与引导覆盖率。

   搜索规则直接 require js/search.js —— 与 ui.js 用的是同一份代码，
   不在测试里另写一套匹配逻辑。

   用法：node tools/search-check.js
   ============================================================ */
const path = require('path');

global.window = {};
require(path.resolve(__dirname, '../js/search.js'));
require(path.resolve(__dirname, '../js/util.js'));
require(path.resolve(__dirname, '../js/data/info.js'));
const INFO = window.GG.INFO;
const SEARCH = window.GG.search;

function match(info, q, cat, era) {
  return !!SEARCH.match(info, q, cat, era);
}

function run(q, cat, era) {
  return Object.values(INFO).filter((x) => match(x, q, cat, era));
}

/* 没有场景实体的区域词条：点开会是空卡，不能写进导览或清单。
   与 node tools/stats.js 的 unmounted 列表对齐。 */
const NO_ENTITY = new Set(['御花园']);

let pass = 0;
let fail = 0;

function check(label, cond, detail) {
  if (cond) {
    pass++;
    console.log('  ✓ ' + label);
  } else {
    fail++;
    console.log('  ✗ ' + label + (detail ? '  → ' + detail : ''));
  }
}

console.log('\n拼音检索');
for (const [q, expect] of [['taihe', '太和殿'], ['thd', '太和殿'], ['太和', '太和殿'], ['qqg', '乾清宫'], ['yhy', '御花园']]) {
  const hit = run(q).some((x) => x.name === expect);
  check(`"${q}" 命中 ${expect}`, hit, '未命中');
}

/* 2026-12 审查回归：词条自身拼音必须能检索到自己；斋宫键碰撞修复后，
   宫内斋宫与天坛斋宫是两条独立词条，拼音检索互不吞并。 */
const pyMiss = Object.entries(INFO).filter(([, v]) => !v.py || !run(String(v.py)).includes(v));
check('全部词条用自身 py 可检索', pyMiss.length === 0, pyMiss.map(([k]) => k).join(','));
check('"yudetang" 命中 浴德堂', run('yudetang').some((x) => x.name === '浴德堂'), '未命中');
check('"tiantanzhaigong" 命中 天坛斋宫', run('tiantanzhaigong').some((x) => x.name === '天坛斋宫'), '未命中');
check('"zhaigong" 同时命中斋宫与天坛斋宫',
  ['斋宫', '天坛斋宫'].every((n) => run('zhaigong').some((x) => x.name === n)),
  run('zhaigong').map((x) => x.name).join(','));

/* 首字母撞车是拼音本身的同音问题（xhm / dam 等），不是数据错误：
   断言撞车时检索一次返回全部同首字母词条，由名字消歧。 */
for (const [q, names] of [
  ['xhm', ['西华门', '协和门', '熙和门']],
  ['dam', ['地安门', '东安门']],
  ['yxd', ['养心殿', '养性殿']],
  ['yhg', ['延晖阁', '永和宫']]
]) {
  check(`首字母 "${q}" 同时命中 ${names.join(' / ')}`,
    names.every((n) => run(q).some((x) => x.name === n)),
    run(q).map((x) => x.name).join(','));
}

/* 2026-12 审查：rel 不允许孤岛（区域词条也要链到院内建筑） */
const islands = Object.entries(INFO).filter(([, v]) => !(v.rel || []).length).map(([k]) => k);
check('全部词条都有 rel（无孤岛）', islands.length === 0, islands.join(','));

console.log('\n分类过滤');
const CATS = ['前朝', '后寝', '东路', '西路', '城防', '宫外'];
for (const c of CATS) {
  const all = Object.values(INFO).filter((x) => x.cat === c);
  const got = run('', c, '');
  check(`${c}：${got.length} 条全部命中`, got.length === all.length && got.every((x) => x.cat === c),
    `期望 ${all.length}，实际 ${got.length}`);
}
const hou = run('', '后寝', '');
check('后寝过滤不混入其他分类', hou.every((x) => x.cat === '后寝'), '混入 ' + hou.filter((x) => x.cat !== '后寝').map((x) => x.name).join(','));

console.log('\n年代过滤');
const mingAll = Object.values(INFO).filter((x) => (x.year || '').includes('明'));
const mingGot = run('', '', '明');
check(`明：${mingGot.length} 条`, mingGot.length === mingAll.length && mingGot.every((x) => (x.year || '').includes('明')), `期望 ${mingAll.length}，实际 ${mingGot.length}`);
const qingAll = Object.values(INFO).filter((x) => (x.year || '').includes('清'));
const qingGot = run('', '', '清');
check(`清：${qingGot.length} 条`, qingGot.length === qingAll.length && qingGot.every((x) => (x.year || '').includes('清')), `期望 ${qingAll.length}，实际 ${qingGot.length}`);

console.log('\n组合条件');
/* taihe 同时命中太和门与太和殿，这是正确行为；精确到单条用缩写 thd */
const mix = run('thd', '前朝', '明');
check('"thd" + 前朝 + 明 只返回太和殿', mix.length === 1 && mix[0].name === '太和殿',
  mix.map((x) => x.name).join(',') || '空');
const taihe = run('taihe', '前朝', '明');
check('"taihe" + 前朝 + 明 命中太和门与太和殿',
  taihe.length === 2 && taihe.some((x) => x.name === '太和门') && taihe.some((x) => x.name === '太和殿'),
  taihe.map((x) => x.name).join(','));
const none = run('taihe', '后寝', '');
check('"taihe" + 后寝 为空', none.length === 0, none.map((x) => x.name).join(','));

console.log('\n搜索增强（v2.5）');
/* 模糊音归一：两边过同一个函数，等价类必须一致 */
for (const [a, b] of [['zhong', 'zong'], ['nan', 'lan'], ['lin', 'ling'], ['qing', 'qin']]) {
  check(`模糊音归一 ${a} ≡ ${b}`, SEARCH.norm(a) === SEARCH.norm(b),
    SEARCH.norm(a) + ' vs ' + SEARCH.norm(b));
}
/* 正文检索：desc / note 这些以前完全搜不到的字段 */
const siku = run('四库全书');
check('"四库全书" 从正文命中藏书与修书词条',
  ['文渊阁', '文华殿', '武英殿'].every((n) => siku.some((x) => x.name === n)),
  siku.map((x) => x.name).join(','));
check('"殿本" 命中武英殿', run('殿本').some((x) => x.name === '武英殿'));
check('"回音壁" 命中皇穹宇', run('回音壁').some((x) => x.name === '皇穹宇'));
check('正文命中不会串到无关词条', !SEARCH.match(INFO.taihedian, '四库全书', '', ''));
/* 模糊音：把 zh / n / ng 写错也能命中，且排在精确结果之后 */
const zonghe = SEARCH.match(INFO.zhonghedian, 'zonghedian', '', '');
check('"zonghedian" 模糊音命中中和殿', !!zonghe && zonghe.kind === 'sound');
check('"zaigong" 模糊音命中天坛斋宫',
  run('zaigong').some((x) => x.name === '天坛斋宫'));
/* 错字容错：中文替换、拼音漏字、相邻字母换位 */
const typoZh = SEARCH.match(INFO.taihedian, '太和店', '', '');
check('"太和店" 错字命中太和殿', !!typoZh && typoZh.kind === 'typo');
check('"乾青宫" 错字命中乾清宫', run('乾青宫').some((x) => x.name === '乾清宫'));
const typoEn = SEARCH.match(INFO.taihedian, 'taihedain', '', '');
check('"taihedain" 相邻换位命中太和殿', !!typoEn && typoEn.kind === 'typo');
check('"taihedai" 漏字命中太和殿', run('taihedai').some((x) => x.name === '太和殿'));
/* 命中分级：标题 0 < 正文 1 < 模糊音 2 < 错字 3 */
check('标题命中 score 0', SEARCH.match(INFO.taihedian, 'taihe', '', '').score === 0);
check('正文命中 score 1', SEARCH.match(INFO.wenyuange, '四库全书', '', '').score === 1);
check('模糊音 score 2', !!zonghe && zonghe.score === 2);
check('错字容错 score 3', !!typoZh && typoZh.score === 3);
check('无意义串不误命中', run('xyzxyz').length === 0, run('xyzxyz').map((x) => x.name).join(','));

console.log('\n命中原因（v3.2 E10）');
/* field 只服务展示，score / kind 的四级语义必须一个字都没动 */
check('中文名称命中 field=name', SEARCH.match(INFO.taihedian, '太和殿', '', '').field === 'name');
check('拼音命中 field=py', SEARCH.match(INFO.taihedian, 'taihe', '', '').field === 'py',
  SEARCH.match(INFO.taihedian, 'taihe', '', '').field);
check('正文命中 field=desc', SEARCH.match(INFO.wenyuange, '四库全书', '', '').field === 'desc',
  SEARCH.match(INFO.wenyuange, '四库全书', '', '').field);
check('模糊音命中带拼音字段',
  ['py', 'pyi', 'en'].includes(SEARCH.match(INFO.zhonghedian, 'zonghedian', '', '').field));
check('中文错字命中 field=name', SEARCH.match(INFO.taihedian, '太和店', '', '').field === 'name');
check('四级 score 仍是 0/1/2/3',
  [
    SEARCH.match(INFO.taihedian, 'taihe', '', '').score,
    SEARCH.match(INFO.wenyuange, '四库全书', '', '').score,
    SEARCH.match(INFO.zhonghedian, 'zonghedian', '', '').score,
    SEARCH.match(INFO.taihedian, '太和店', '', '').score
  ].join(',') === '0,1,2,3');
const reasons = [['title', 'name'], ['title', 'py'], ['body', 'desc'], ['sound', 'py'], ['typo', 'name']]
  .map(([k, f]) => SEARCH.reason(k, f));
check('reason 覆盖名称 / 拼音 / 正文 / 模糊音 / 错字且双语齐全',
  reasons.every((r) => r.zh && r.en) && new Set(reasons.map((r) => r.zh)).size === 5,
  reasons.map((r) => r.zh).join('/'));

console.log('\n导览路线');
require(path.resolve(__dirname, '../js/data/tour.js'));
const TOUR = window.GG.TOUR;
const names = new Set(Object.values(INFO).map((v) => v.name));
const byName = new Map(Object.values(INFO).map((v) => [v.name, v]));
const routeIds = TOUR.routes.map((r) => r.id);
check('路线 id 不重复', new Set(routeIds).size === routeIds.length, routeIds.join(','));
for (const r of TOUR.routes) {
  const miss = r.stops.filter((s) => !names.has(s.target)).map((s) => s.target);
  check(`${r.id}：${r.stops.length} 站全部有词条`, miss.length === 0, '缺：' + miss.join(','));
  /* v3.2 E8：字幕只复述 info.js 已有正文，路线数据里不再另写一套史料 */
  check(`${r.id}：站点不另写自撰字幕`, r.stops.every((s) => !s.zh && !s.en), '仍有自撰字幕');
  check(`${r.id}：每站词条都有正文可复述`,
    r.stops.every((s) => byName.has(s.target) && !!byName.get(s.target).desc), '缺正文');
  check(`${r.id}：站点只写 target 与 dwell`,
    r.stops.every((s) => s.target && s.dwell > 0), 'dwell 异常');
  check(`${r.id}：站数在 8–16 之间`, r.stops.length >= 8 && r.stops.length <= 16,
    String(r.stops.length));
  check(`${r.id}：只走有实体的词条`,
    r.stops.every((s) => !NO_ENTITY.has(s.target)),
    r.stops.filter((s) => NO_ENTITY.has(s.target)).map((s) => s.target).join(','));
  check(`${r.id}：标题与简称双语齐全`,
    !!(r.title.zh && r.title.en && r.short.zh && r.short.en));
}

console.log('\n数据完整性');
const noPy = Object.entries(INFO).filter(([, v]) => !v.py || !v.pyi);
check('所有词条都有 py / pyi', noPy.length === 0, noPy.map(([k]) => k).join(','));
const keys = new Set(Object.keys(INFO));
const dangling = [];
Object.entries(INFO).forEach(([k, v]) => (v.rel || []).forEach((r) => {
  if (!keys.has(r)) dangling.push(k + '→' + r);
}));
check('rel 引用全部存在', dangling.length === 0, dangling.join(','));

console.log('\n探索清单（v2.4 T7.1）');
require(path.resolve(__dirname, '../js/data/quests.js'));
require(path.resolve(__dirname, '../js/quests.js'));
const QUESTS = window.GG.QUESTS;
const progress = window.GG.Quests.progress;
const groupIds = QUESTS.groups.map((g) => g.id);
check('组 id 不重复', new Set(groupIds).size === groupIds.length, groupIds.join(','));
check('第一组仍是中轴十殿', QUESTS.groups[0].items.length === 10,
  String(QUESTS.groups[0].items.length));
check('每组 5–15 项（太长会变成打卡任务）',
  QUESTS.groups.every((g) => g.items.length >= 5 && g.items.length <= 15),
  QUESTS.groups.map((g) => g.items.length).join('/'));
const missingItems = [];
const entityLess = [];
const seenItems = new Set();
const dupItems = [];
for (const g of QUESTS.groups) {
  for (const k of g.items) {
    if (!keys.has(k)) { missingItems.push(g.id + '→' + k); continue; }
    if (NO_ENTITY.has(INFO[k].name)) entityLess.push(g.id + '→' + k);
    if (seenItems.has(k)) dupItems.push(k);
    seenItems.add(k);
  }
}
check('清单条目全部有词条', missingItems.length === 0, missingItems.join(','));
check('清单条目都有场景实体', entityLess.length === 0, entityLess.join(','));
check('清单条目跨组不重复', dupItems.length === 0, dupItems.join(','));
const noGroupText = QUESTS.groups.filter((g) =>
  ['title', 'short', 'hint', 'done'].some((f) => !g[f] || !g[f].zh || !g[f].en));
check('每组标题 / 简称 / 引导语 / 完成语双语齐全', noGroupText.length === 0,
  noGroupText.map((g) => g.id).join(','));
const g0 = QUESTS.groups[0];
check('清单进度：空集合未完成', !progress(g0, () => false).complete && progress(g0, () => false).done === 0);
check('清单进度：全集合完成且计数正确',
  progress(g0, () => true).complete && progress(g0, () => true).done === g0.items.length);
const one = new Set([INFO[g0.items[0]].name]);
check('清单进度：部分完成不误报',
  progress(g0, (n) => one.has(n)).done === 1 && !progress(g0, (n) => one.has(n)).complete);

console.log('\n朝代对比（v2.4 T7.2）');
require(path.resolve(__dirname, '../js/data/eras.js'));
const ERAS = window.GG.ERAS;
const eraIds = ERAS.eras.map((e) => e.id);
check('initial 指向存在的朝代', eraIds.includes(ERAS.initial), ERAS.initial);
check('朝代 id 不重复且为 ming / qing',
  new Set(eraIds).size === 2 && eraIds.includes('ming') && eraIds.includes('qing'), eraIds.join(','));
check('免责声明含「示意对比，非史实复原动画」',
  ERAS.disclaimer.zh.includes('示意对比，非史实复原动画') && !!ERAS.disclaimer.en);
const badChanges = [];
const changeNames = new Set();
const dupChangeNames = [];
for (const c of ERAS.changes) {
  const info = INFO[c.key];
  if (!info) { badChanges.push(c.key + '→无词条'); continue; }
  if (changeNames.has(info.name)) dupChangeNames.push(info.name);
  changeNames.add(info.name);
  for (const f of ['era', 'ming', 'qing', 'source']) {
    if (!c[f] || !c[f].zh || !c[f].en) badChanges.push(c.key + '→' + f + ' 缺双语');
  }
  if (!/依据/.test(c.source.zh || '') || !/Basis/.test(c.source.en || '')) {
    badChanges.push(c.key + '→依据说明缺失');
  }
}
check('差异条目全部有词条、年代、双语说明与依据', badChanges.length === 0, badChanges.join(','));
check('差异条目按词条名不重复（信息卡注记才不会串）', dupChangeNames.length === 0, dupChangeNames.join(','));
check('每条差异都有明代与清代两种说明',
  ERAS.changes.every((c) => c.ming.zh !== c.qing.zh));

console.log('\n引导覆盖（v2.5）');
const guidedNames = new Set();
TOUR.routes.forEach((r) => r.stops.forEach((s) => guidedNames.add(s.target)));
QUESTS.groups.forEach((g) => g.items.forEach((k) => guidedNames.add(INFO[k].name)));
ERAS.changes.forEach((c) => guidedNames.add(INFO[c.key].name));
check('点名集合没有悬空词条',
  [...guidedNames].every((n) => names.has(n)),
  [...guidedNames].filter((n) => !names.has(n)).join(','));
const unguided = Object.values(INFO).filter((v) => !guidedNames.has(v.name));
check('除区域词条外全部被点名', unguided.every((v) => NO_ENTITY.has(v.name)),
  unguided.map((v) => v.name).join(','));
check('被点名数 = 词条数 − 无实体词条数',
  guidedNames.size === Object.keys(INFO).length - NO_ENTITY.size,
  `${guidedNames.size} / ${Object.keys(INFO).length}`);

console.log('\nURL 取值解析（v3.5 C7）');
const U = window.GG.util;
check('parseVec3 三段正常值', String(U.parseVec3('0,80,300')) === '0,80,300');
check('parseVec3 负值与小数', String(U.parseVec3('-12.5,0,3')) === '-12.5,0,3');
check('parseVec3 不足三段返回 null', U.parseVec3('1,2') === null);
check('parseVec3 非数字返回 null', U.parseVec3('a,b,c') === null);
check('parseVec3 空值返回 null', U.parseVec3('') === null);
const _t1 = U.parseTransit('outer:3:0.5');
check('parseTransit 正常解析', _t1.route === 'outer' && _t1.index === 3 && _t1.u === 0.5);
const _t2 = U.parseTransit('inner:0');
check('parseTransit 缺省 u 落 0.5', _t2.index === 0 && _t2.u === 0.5);
check('parseTransit u 越界夹到 1', U.parseTransit('axis:2:9').u === 1);
check('parseTransit 负数站号夹到 0', U.parseTransit('axis:-5:0.5').index === 0);
check('parseTransit 空值返回 null', U.parseTransit('') === null);
/* 既有缺陷固化：`|| 0.5` 让 u=0 落成 0.5，`?transit=` 因此表达不出进度 0。
   这是当前截图口径的一部分，修正会改变出图，见 ROADMAP Backlog（B39）。
   断言写在这里是为了：有人顺手"修好"时，这条会红，提醒同步基线口径。 */
check('parseTransit 保留 u=0 落成 0.5 的既有语义', U.parseTransit('x:1:0').u === 0.5);

console.log(`\n结果：${pass} 通过，${fail} 失败\n`);
process.exitCode = fail ? 1 : 0;
