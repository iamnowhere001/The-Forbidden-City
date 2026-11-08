/* ============================================================
   界面层
   建筑索引侧栏（搜索 / 已阅标记）+ 信息卡。只碰 DOM，不碰相机与场景。
   「已阅」记在 localStorage，隐私模式下静默失效。
   ============================================================ */
(function () {
  const GG = (window.GG = window.GG || {});

  const ORDER = ['前朝', '后寝', '东路', '西路', '城防', '宫外'];
  const VISIT_KEY = 'gg-visited';

  function loadVisited() {
    try {
      const arr = JSON.parse(localStorage.getItem(VISIT_KEY) || '[]');
      return new Set(Array.isArray(arr) ? arr : []);
    } catch (e) {
      return new Set();
    }
  }

  function saveVisited(set) {
    try {
      localStorage.setItem(VISIT_KEY, JSON.stringify([...set]));
    } catch (e) { /* file:// 或隐私模式下忽略 */ }
  }

  function UI(opts) {
    this.listEl = opts.listEl;
    this.els = opts.els;               // { info, name, en, cat, year, desc }
    this.onPick = opts.onPick || function () {};
    this.onRel = opts.onRel || function () {};
    /* 朝代对比说明由 eras.js 提供，ui 不反向依赖那个实例 */
    this.eraNoteFn = opts.eraNote || null;
    this.items = [];                   // 与侧栏顺序一致的建筑组
    this.byName = new Map();
    this.byNameInfo = new Map();       // name → 完整词条（正文检索用）
    this.registry = [];
    this.current = null;
    this.query = '';
    this.filterCat = '';
    this.filterEra = '';
    this.visited = loadVisited();

    this.searchEl = document.getElementById('search');
    this.catEl = document.getElementById('filter-cat');
    this.eraEl = document.getElementById('filter-era');
    this.noResultEl = document.getElementById('no-result');
    this.countEl = document.getElementById('read-count');
    this.statusEl = document.getElementById('search-status');

    if (this.searchEl) {
      this.searchEl.addEventListener('input', () => {
        this.query = this.searchEl.value.trim().toLowerCase();
        this.applyFilter();
      });
      // Esc 清空搜索，不冒泡给全局键位（避免顺手关掉信息卡）
      this.searchEl.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          this.searchEl.value = '';
          this.query = '';
          this.applyFilter();
        }
      });
    }

    if (this.catEl) {
      this.catEl.addEventListener('change', () => {
        this.filterCat = this.catEl.value;
        this.applyFilter();
      });
    }
    if (this.eraEl) {
      this.eraEl.addEventListener('change', () => {
        this.filterEra = this.eraEl.value;
        this.applyFilter();
      });
    }

    /* 相关词条：事件委托，避免每次 show 重新绑定 */
    if (this.els.rel) {
      this.els.rel.addEventListener('click', (e) => {
        const b = e.target.closest('.rel-item');
        if (b) this.onRel(b.dataset.name);
      });
    }
  }

  /** 按类别分组生成侧栏，并把每个条目映射回场景里的建筑组 */
  UI.prototype.build = function (registry) {
    this.registry = registry;
    const groups = {};
    for (const g of registry) {
      const info = g.userData.info;
      if (!info || !info.name) continue;
      const c = info.cat || '其他';
      (groups[c] = groups[c] || []).push(info);
    }

    let html = '';
    for (const c of ORDER) {
      if (!groups[c]) continue;
      html += `<div class="li-group">${GG.i18n.cat(c)}</div>`;
      const seen = new Set();
      for (const info of groups[c]) {
        if (seen.has(info.name)) continue;
        seen.add(info.name);
        const visited = this.visited.has(info.name) ? ' visited' : '';
        html += `<div class="li${visited}" data-name="${info.name}" data-en="${info.en || ''}"` +
          ` data-py="${info.py || ''}" data-pyi="${info.pyi || ''}"` +
          ` data-cat="${info.cat || ''}" data-year="${(info.year || '').replace(/"/g, '')}"` +
          ` role="button" tabindex="0" aria-label="${info.name}"><span class="dot"></span>` +
          `<span class="li-name">${info.name}</span><span class="li-why" aria-hidden="true"></span></div>`;
      }
    }
    this.listEl.innerHTML = html;

    this.byName.clear();
    this.byNameInfo.clear();
    for (const g of registry) {
      const info = g.userData.info;
      if (!info || !info.name || this.byName.has(info.name)) continue;
      this.byName.set(info.name, g);
      this.byNameInfo.set(info.name, info);
    }
    /* 正文检索需要完整词条，不能只靠 dataset 那几个字段。
       挂在元素上而不是写进 HTML，语言切换重建时会一并换掉。 */
    [...this.listEl.querySelectorAll('.li')].forEach((li) => {
      li.__info = this.byNameInfo.get(li.dataset.name);
    });
    this.items = [...this.listEl.querySelectorAll('.li')]
      .map((li) => this.byName.get(li.dataset.name))
      .filter(Boolean);

    this.listEl.querySelectorAll('.li').forEach((li) => {
      const pick = () => {
        const g = this.byName.get(li.dataset.name);
        if (g) this.onPick(g);
      };
      li.addEventListener('click', pick);
      li.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          pick();
        }
      });
    });

    if (this.searchEl) {
      const ph = GG.i18n.t('搜索名称 / 拼音 / 正文', 'Search name, pinyin or text');
      this.searchEl.placeholder = ph;
      this.searchEl.setAttribute('aria-label', ph);
      this.searchEl.value = this.query;
    }
    this.applyFilter();
    this.updateCount();
  };

  /**
   * 过滤规则只有一份：GG.search.match（js/search.js）。
   * 命中分四级，同组内按 score 重排，模糊结果加 .fuzzy 标记。
   */
  UI.prototype.applyFilter = function () {
    const q = this.query;
    const all = [...this.listEl.querySelectorAll('.li')];
    const hits = new Map();
    let shown = 0;
    const en = GG.i18n.lang === 'en';
    const labelOf = (r) => {
      const x = GG.search.reason(r.kind, r.field);
      return en ? x.en : x.zh;
    };
    for (const li of all) {
      const r = GG.search.match(li.__info, q, this.filterCat, this.filterEra);
      hits.set(li, r);
      li.classList.toggle('hidden', !r);
      li.classList.toggle('fuzzy', !!r && r.score >= 2);
      /* v3.2 E10：把「为什么搜到」写在结果里，不只写在 aria-live 播报里。
         原因的唯一口径是 GG.search.reason()，四级 score 不变。 */
      const label = r && q ? labelOf(r) : '';
      const why = li.querySelector('.li-why');
      if (why) why.textContent = label;
      li.setAttribute('aria-label', label
        ? li.dataset.name + GG.i18n.t('，', ', ') + label
        : li.dataset.name);
      if (r) shown++;
    }
    if (q) this._sortGroups(hits);

    for (const g of this.listEl.querySelectorAll('.li-group')) {
      let el = g.nextElementSibling;
      let any = false;
      while (el && !el.classList.contains('li-group')) {
        if (el.classList.contains('li') && !el.classList.contains('hidden')) {
          any = true;
          break;
        }
        el = el.nextElementSibling;
      }
      g.classList.toggle('hidden', !any);
    }
    /* 重排后「上一座 / 下一座」要跟着新的可见顺序走 */
    this.items = [...this.listEl.querySelectorAll('.li')]
      .map((li) => this.byName.get(li.dataset.name))
      .filter(Boolean);

    if (this.noResultEl) this.noResultEl.hidden = shown > 0;
    if (this.statusEl) {
      if (!q) {
        this.statusEl.textContent = '';
      } else {
        /* v3.1：播报不再只报条数。取最优的三条并附命中原因；
           v3.2 起原因文案与侧栏标签共用 GG.search.reason()。零结果仍保留旧前缀。 */
        const top = all.filter((li) => hits.get(li))
          .sort((a, b) => hits.get(a).score - hits.get(b).score)
          .slice(0, 3)
          .map((li) => {
            const k = labelOf(hits.get(li)) || '—';
            return en ? li.dataset.name + ' (' + k + ')' : li.dataset.name + '（' + k + '）';
          });
        const more = shown > top.length ? GG.i18n.t(' 等', ' …') : '';
        const detail = top.length
          ? top.join(en ? ', ' : '、') + more
          : GG.i18n.t('无', 'none');
        this.statusEl.textContent = GG.i18n.t(
          '找到 ' + shown + ' 条：' + detail,
          shown + ' found: ' + detail
        );
      }
    }
    /* 标签层据此高亮搜索命中的建筑；空查询时全部清除 */
    document.dispatchEvent(new CustomEvent('gg:filter', {
      detail: {
        active: !!q,
        names: new Set(all.filter((li) => hits.get(li)).map((li) => li.dataset.name))
      }
    }));
  };

  /** 组内按命中等级重排；组标题不动，跨组顺序不动 */
  UI.prototype._sortGroups = function (hits) {
    const groups = [...this.listEl.querySelectorAll('.li-group')];
    groups.forEach((g, gi) => {
      const nextGroup = groups[gi + 1] || null;
      const lis = [];
      let el = g.nextElementSibling;
      while (el && el !== nextGroup) {
        if (el.classList && el.classList.contains('li')) lis.push(el);
        el = el.nextElementSibling;
      }
      lis.sort((a, b) => {
        const ra = hits.get(a), rb = hits.get(b);
        return (ra ? ra.score : 9) - (rb ? rb.score : 9);
      });
      for (const li of lis) {
        if (nextGroup) this.listEl.insertBefore(li, nextGroup);
        else this.listEl.appendChild(li);
      }
    });
  };

  /** 已阅计数：只统计当前场景里有实体的词条 */
  UI.prototype.updateCount = function () {
    if (!this.countEl) return;
    const names = new Set();
    for (const g of this.registry) {
      const info = g.userData.info;
      if (info && info.name) names.add(info.name);
    }
    const done = [...names].filter((n) => this.visited.has(n)).length;
    this.countEl.textContent = names.size ? `${done} / ${names.size}` : '';
  };

  UI.prototype.hasVisited = function (name) {
    return this.visited.has(name);
  };

  UI.prototype.markVisited = function (name) {
    if (!name || this.visited.has(name)) return;
    this.visited.add(name);
    saveVisited(this.visited);
    const li = [...this.listEl.querySelectorAll('.li')]
      .find((el) => el.dataset.name === name);
    if (li) li.classList.add('visited');
    this.updateCount();
    /* 探索清单复用「已阅」，不另存一份进度 */
    document.dispatchEvent(new CustomEvent('gg:visited', { detail: { name } }));
  };

  /** 语言切换后重建侧栏，并保持信息卡内容 */
  UI.prototype.refresh = function () {
    if (!this.registry.length) return;
    const cur = this.current;
    this.build(this.registry);
    if (cur) this.show(cur);
  };

  function esc(s) {
    return String(s).replace(/[&<>"]/g, (c) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]
    ));
  }

  /** 形制示意图（v3.2 E7）：只从 info.form 的关键词读层数 / 屋顶 / 瓦色，
      画一张 inline SVG 立面。零随机、零外部素材，改动不影响 ?seed=1 的随机流。
      读不出来的形制退化成通用殿宇轮廓，绝不留空槽位。 */
  function formDiagram(form) {
    const s = String(form || '');
    const tiers = /三重檐|三层攒尖|三重/.test(s) ? 3 : /重檐|两层|三层/.test(s) ? 2 : 1;
    const kind = /石坛|壝|祭坛|出陛/.test(s) ? 'altar'
      : /假山|太湖石|叠石/.test(s) ? 'rock'
      : /院落|衙署|四合|连房/.test(s) ? 'court'
      : /城台|门楼|阙|随墙门|宫门|券门/.test(s) ? 'gate'
      : /亭|攒尖|宝顶/.test(s) ? 'pavilion'
      : 'hall';
    const spire = /攒尖|宝顶/.test(s);
    const gable = /悬山|卷棚|硬山|勾连搭/.test(s);
    const round = /圆/.test(s);
    const tile = /蓝琉璃|青琉璃/.test(s) ? '#5b8fc0'
      : /黑琉璃/.test(s) ? '#3b4048'
      : /灰瓦|灰筒瓦/.test(s) ? '#787b80'
      : '#c9a24a';
    const line = 'rgba(242,234,217,0.6)';
    const gold = '#d9b661';
    const P = [];
    P.push(`<path d="M10 74 H230" stroke="${line}" stroke-width="1" fill="none"/>`);

    function roof(cx, y, half, h) {
      if (spire) {
        return `<path d="M${cx - half} ${y} Q${cx} ${y - h * 1.5} ${cx + half} ${y} Z" ` +
          `fill="${tile}" stroke="${gold}" stroke-width="1"/>` +
          `<circle cx="${cx}" cy="${y - h - 4}" r="2.5" fill="${gold}"/>`;
      }
      if (gable) {
        return `<path d="M${cx - half} ${y} L${cx} ${y - h} L${cx + half} ${y} Z" ` +
          `fill="${tile}" stroke="${gold}" stroke-width="1"/>`;
      }
      const inset = half * 0.28;
      return `<path d="M${cx - half} ${y} L${cx - inset} ${y - h} ` +
        `L${cx + inset} ${y - h} L${cx + half} ${y} Z" ` +
        `fill="${tile}" stroke="${gold}" stroke-width="1"/>` +
        `<path d="M${cx - half - 5} ${y} H${cx + half + 5}" stroke="${gold}" stroke-width="1.6"/>`;
    }

    if (kind === 'altar') {
      for (let i = 0; i < 3; i++) {
        const w = 96 - i * 26, y = 66 - i * 16;
        P.push(`<ellipse cx="120" cy="${y}" rx="${w}" ry="${round ? 15 : 10}" ` +
          `fill="rgba(217,182,97,0.10)" stroke="${gold}" stroke-width="1"/>`);
      }
      P.push(`<path d="M120 74 V18" stroke="${line}" stroke-width="1" stroke-dasharray="2 3"/>`);
    } else if (kind === 'rock') {
      P.push(`<path d="M52 72 L72 44 L88 56 L104 30 L120 52 L140 38 L164 72 Z" ` +
        `fill="rgba(217,182,97,0.12)" stroke="${line}" stroke-width="1.2"/>`);
      P.push(roof(120, 28, 18, 10));
      P.push(`<path d="M112 28 V38 M128 28 V38" stroke="${gold}" stroke-width="1"/>`);
    } else if (kind === 'court') {
      P.push(`<rect x="34" y="20" width="172" height="52" fill="none" stroke="${line}" stroke-width="1.2"/>`);
      P.push(roof(120, 44, 48, 12));
      P.push(`<path d="M78 44 V66 M162 44 V66 M96 44 V66 M144 44 V66" stroke="${line}" stroke-width="1"/>`);
      P.push(`<path d="M108 72 H132" stroke="${gold}" stroke-width="2"/>`);
    } else {
      /* 殿 / 门 / 亭：台基 + 柱身 + 按檐数叠屋顶 */
      P.push(`<rect x="46" y="66" width="148" height="8" fill="rgba(217,182,97,0.14)" stroke="${line}" stroke-width="1"/>`);
      const top = 66 - tiers * 12;
      for (let i = 0; i < tiers; i++) {
        const y = 66 - i * 12;
        const half = 82 - i * 9;
        if (kind === 'gate' && i === 0) {
          P.push(`<rect x="60" y="46" width="120" height="20" fill="rgba(217,182,97,0.08)" stroke="${line}" stroke-width="1"/>`);
          for (const dx of [-30, 0, 30]) {
            P.push(`<rect x="${120 + dx - 7}" y="54" width="14" height="12" rx="6" fill="rgba(10,8,6,0.7)"/>`);
          }
        } else {
          for (let c = -2; c <= 2; c++) {
            const x = 120 + c * 26;
            P.push(`<path d="M${x} ${y} V${y - 10}" stroke="${line}" stroke-width="1"/>`);
          }
        }
        P.push(roof(120, y - 10, half, kind === 'pavilion' ? 16 : 12));
      }
      if (kind === 'pavilion') {
        P.push(`<path d="M74 66 V50 M166 66 V50" stroke="${line}" stroke-width="1"/>`);
      }
      if (round) {
        P.push(`<ellipse cx="120" cy="${top - 4}" rx="26" ry="4" fill="none" stroke="${line}" stroke-width="1"/>`);
      }
    }

    const label = s || GG.i18n.t('未标注形制', 'Form not recorded');
    const aria = GG.i18n.t('形制示意：' + label, 'Form diagram: ' + label);
    return {
      kind,
      aria,
      html: `<svg viewBox="0 0 240 84" xmlns="http://www.w3.org/2000/svg" ` +
        `preserveAspectRatio="xMidYMid meet" aria-hidden="true"><title>${esc(label)}</title>` +
        P.join('') + '</svg>'
    };
  }

  /** 相关词条的语义顺序（v3.2 E7）：同导览线 > 空间相邻 > 同分类 > 参见，
      同档再按场景中的水平距离。rel 数据本身不改，顺序在运行时算出来。 */
  UI.prototype.semanticRel = function (info) {
    const cur = this.byName.get(info.name);
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    if (cur) cur.getWorldPosition(a);
    const mates = new Set();
    const routes = (GG.TOUR && GG.TOUR.routes) || [];
    for (const r of routes) {
      const i = r.stops.findIndex((s) => s.target === info.name);
      if (i < 0) continue;
      [i - 1, i + 1].forEach((j) => {
        if (r.stops[j]) mates.add(r.stops[j].target);
      });
    }
    const RANK = { route: 0, near: 1, cat: 2, ref: 3 };
    return (info.rel || []).map((k) => GG.INFO[k]).filter(Boolean).map((x) => {
      const g = this.byName.get(x.name);
      let d = Infinity;
      if (g && cur) { g.getWorldPosition(b); d = Math.hypot(b.x - a.x, b.z - a.z); }
      const tag = mates.has(x.name) ? 'route'
        : d < 160 ? 'near'
          : x.cat === info.cat ? 'cat' : 'ref';
      return { info: x, d, tag, rank: RANK[tag] };
    }).sort((p, q) => p.rank - q.rank || p.d - q.d);
  };

  const REL_TAG = {
    route: { zh: '同线', en: 'on route' },
    near: { zh: '相邻', en: 'nearby' },
    cat: { zh: '同类', en: 'same area' },
    ref: { zh: '参见', en: 'see also' }
  };

  UI.prototype.show = function (info) {
    this.current = info;
    this.markVisited(info.name);
    const en = GG.i18n.lang === 'en';
    this.els.name.textContent = en ? (info.en || info.name || '') : (info.name || '');
    this.els.en.textContent = en ? (info.name || '') : (info.en || '');
    this.els.cat.textContent = GG.i18n.cat(info.cat || '');
    this.els.year.textContent = info.year || '';
    this.els.desc.textContent = info.desc || '';

    /* 朝代对比：只在当前词条有明清差异时出现，文案带年代与依据 */
    const era = this.eraNoteFn ? this.eraNoteFn(info) : null;
    if (this.els.era) {
      if (era) {
        this.els.eraCap.textContent = era.label || '';
        this.els.eraText.textContent = era.text || '';
        this.els.era.hidden = false;
      } else {
        this.els.era.hidden = true;
      }
    }

    /* 结构化字段（v3.2 E7）：分成「形制与尺度」「保存现状」两组，
       前者带程序化示意图；空组不渲染，避免半截卡片。 */
    const meta = this.els.meta;
    if (meta) {
      const diagram = formDiagram(info.form);
      const capForm = GG.i18n.t('形制与尺度', 'Form & scale');
      const capState = GG.i18n.t('保存现状', 'Condition');
      const row = (k, v) => `<dt>${GG.i18n.meta(k)}</dt><dd>${esc(v)}</dd>`;
      const formRows = [['形制', info.form], ['尺度', info.scale]].filter(([, v]) => v);
      const stateRows = [['现状', info.status]].filter(([, v]) => v);
      const groups = [];
      if (formRows.length) {
        groups.push(`<section class="fact-group" data-group="form" aria-label="${esc(capForm)}">` +
          `<div class="fact-cap">${esc(capForm)}</div>` +
          `<div class="info-diagram" role="img" data-kind="${diagram.kind}"` +
          ` aria-label="${esc(diagram.aria)}">${diagram.html}</div>` +
          `<dl>${formRows.map(([k, v]) => row(k, v)).join('')}</dl></section>`);
      }
      if (stateRows.length) {
        groups.push(`<section class="fact-group" data-group="state" aria-label="${esc(capState)}">` +
          `<div class="fact-cap">${esc(capState)}</div>` +
          `<dl>${stateRows.map(([k, v]) => row(k, v)).join('')}</dl></section>`);
      }
      meta.innerHTML = groups.join('');
      meta.hidden = groups.length === 0;
    }

    /* 史料卡：只有标注了 note 的词条才出现 */
    if (info.note) {
      this.els.noteText.textContent = info.note;
      this.els.note.hidden = false;
      this.els.note.open = false;
    } else {
      this.els.note.hidden = true;
    }

    /* 相关词条（v3.2 E7）：按语义排序并给出「同线 / 相邻 / 同类 / 参见」，
       不再照 info.rel 的书写顺序排列，rel 数据本身不改。 */
    const relBox = this.els.rel;
    if (relBox) {
      const list = this.semanticRel(info);
      if (list.length) {
        relBox.hidden = false;
        relBox.innerHTML = '<span class="rel-cap">' + esc(GG.i18n.t('相关', 'Related')) + '</span>' +
          list.map(({ info: x, tag }) => {
            const t = REL_TAG[tag] || REL_TAG.ref;
            const label = GG.i18n.t(t.zh, t.en);
            const name = en ? (x.en || x.name) : x.name;
            return `<button type="button" class="rel-item" data-tag="${tag}"` +
              ` data-name="${esc(x.name)}" aria-label="${esc(x.name + ' · ' + label)}">` +
              `<span class="rel-tag">${esc(label)}</span>${esc(name)}</button>`;
          }).join('');
      } else {
        relBox.hidden = true;
        relBox.innerHTML = '';
      }
    }

    this.els.info.classList.add('open');
    this.setActive(info.name);
  };

  UI.prototype.hide = function () {
    this.current = null;
    this.els.info.classList.remove('open');
    this.setActive(null);
  };

  UI.prototype.setActive = function (name) {
    [...this.listEl.querySelectorAll('.li')].forEach((li) => {
      li.classList.toggle('active', name != null && li.dataset.name === name);
    });
  };

  GG.UI = UI;
})();
