/* ============================================================
   探索清单
   判定完全复用「已阅」：打开词条即算到过，不另存一份进度。
   完成时给一次金色提示，提示是否弹过记在 localStorage，
   关闭后不再出现，也不做连续打卡。

   v3.1：六组默认折叠成组头（一屏可达），面板顶部的推荐卡是第一次
   打开的主路径——「开始」进入推荐组，「下一处」逐条走到完成提示，
   全程不需要侧栏教学。推荐组的 id 只认 CONFIG.start.quest。
   ============================================================ */
(function () {
  const GG = (window.GG = window.GG || {});
  const DONE_KEY = 'gg-quest-done';

  function loadDone() {
    try {
      const arr = JSON.parse(localStorage.getItem(DONE_KEY) || '[]');
      return new Set(Array.isArray(arr) ? arr : []);
    } catch (e) {
      return new Set();
    }
  }

  function saveDone(set) {
    try {
      localStorage.setItem(DONE_KEY, JSON.stringify([...set]));
    } catch (e) { /* file:// 或隐私模式下忽略 */ }
  }

  /** 纯函数：清单进度。断言脚本直接调它，不依赖 DOM。 */
  function progress(group, hasVisited) {
    const names = group.items.map((k) => (GG.INFO[k] || {}).name).filter(Boolean);
    const done = names.filter((n) => hasVisited(n)).length;
    return { total: names.length, done, complete: names.length > 0 && done === names.length };
  }

  function Quests(opts) {
    this.hasVisited = opts.hasVisited || function () { return false; };
    this.findEntry = opts.findEntry || function () {};
    this.onFocus = opts.onFocus || function () {};
    this.onStart = opts.onStart || function () {};
    this.onShare = opts.onShare || function () {};
    /* v3.2 E9：组内顺序由 app.js 按场景坐标算出，数据文件只当集合用 */
    this.orderItems = opts.orderItems || null;
    this.groups = (GG.QUESTS && GG.QUESTS.groups) || [];
    this.doneShown = loadDone();
    this.startId = (GG.CONFIG.start && GG.CONFIG.start.quest) || '';
    this.startActive = false;
    this.expandedId = this.startId;

    this.root = document.getElementById('quests');
    this.btn = document.getElementById('btn-quests');
    this.introEl = document.getElementById('quests-intro');
    this.groupsEl = document.getElementById('quests-groups');
    this.footEl = document.getElementById('quests-foot');
    this.toastEl = document.getElementById('quest-toast');
    this.toastText = document.getElementById('quest-toast-text');
    this.startGoEl = document.getElementById('quest-start-go');
    this.startLinkEl = document.getElementById('quest-start-link');
    this.startHintEl = document.getElementById('quest-start-hint');
    this.nextBtn = document.getElementById('quest-toast-next');

    document.getElementById('quest-close').addEventListener('click', () => this.close());
    document.getElementById('quest-toast-close').addEventListener('click', () => {
      if (this.toastEl) this.toastEl.hidden = true;
    });
    if (this.btn) {
      this.btn.addEventListener('click', () => this.toggle());
      this.btn.setAttribute('aria-expanded', 'false');
    }
    if (this.startGoEl) {
      this.startGoEl.addEventListener('click', () => {
        if (!this.startActive) this.onStart();
        else this.nextInStart();
      });
    }
    if (this.startLinkEl) {
      this.startLinkEl.addEventListener('click', () => this.onShare());
    }

    document.addEventListener('gg:visited', () => this.refresh());
    document.addEventListener('gg:lang', () => this.build());

    this.build();
  }

  Quests.progress = progress;

  /** 组内的一条线：有 orderItems 回调就用它（空间 / 叙事顺序），
      否则退回数据顺序。静态 progress() 仍按集合算，与顺序无关。 */
  Quests.prototype.ordered = function (g) {
    return this.orderItems ? this.orderItems(g) : g.items;
  };

  Quests.prototype.isOpen = function () {
    return !!this.root && !this.root.hidden;
  };

  Quests.prototype.toggle = function () {
    if (this.isOpen()) this.close();
    else this.open();
  };

  Quests.prototype.open = function () {
    if (!this.root) return;
    this.root.hidden = false;
    document.body.classList.add('quests-on');
    if (this.btn) {
      this.btn.classList.add('active');
      this.btn.setAttribute('aria-expanded', 'true');
      this.btn.setAttribute('aria-pressed', 'true');
    }
    this.build();
  };

  Quests.prototype.close = function () {
    if (!this.root) return;
    this.root.hidden = true;
    document.body.classList.remove('quests-on');
    if (this.btn) {
      this.btn.classList.remove('active');
      this.btn.setAttribute('aria-expanded', 'false');
      this.btn.setAttribute('aria-pressed', 'false');
    }
  };

  /** 从数据生成分组，不写死条目。组头是原生按钮：折叠后可键盘展开，
      六个组头叠起来一屏可达，第六组不再藏在滚动线以下。 */
  Quests.prototype.build = function () {
    if (!this.groupsEl || !this.introEl) return;
    const lang = GG.i18n.lang;
    const t = (o) => (o && (lang === 'en' ? o.en : o.zh)) || '';
    this.introEl.textContent = t(GG.QUESTS.intro);
    this.footEl.textContent = t(GG.QUESTS.footnote);

    let html = '';
    for (const g of this.groups) {
      const p = progress(g, this.hasVisited);
      const open = g.id === this.expandedId;
      const badge = p.complete
        ? `<span class="q-done">✓ ${GG.i18n.t('已完成', 'Complete')}</span>`
        : `<span class="q-count">${p.done} / ${p.total}</span>`;
      html += `<div class="q-group${p.complete ? ' complete' : ''}" data-group="${g.id}">` +
        `<button type="button" class="q-head" data-expand="${g.id}"` +
        ` aria-expanded="${open}" aria-controls="q-body-${g.id}">` +
        `<span class="q-caret" aria-hidden="true">${open ? '▾' : '▸'}</span>` +
        `<span class="q-title">${esc(t(g.title))}</span>${badge}</button>` +
        `<div class="q-body" id="q-body-${g.id}"${open ? '' : ' hidden'}>` +
        `<p class="q-hint">${esc(t(g.hint))}</p><div class="q-items">`;
      for (const key of this.ordered(g)) {
        const info = GG.INFO[key];
        if (!info) continue;
        const visited = this.hasVisited(info.name);
        const label = lang === 'en' ? (info.en || info.name) : info.name;
        html += `<button type="button" class="q-item${visited ? ' visited' : ''}"` +
          ` data-key="${key}" aria-pressed="${visited}"` +
          ` title="${esc(info.name)}">` +
          `<span class="q-tick">${visited ? '✓' : '○'}</span>${esc(label)}</button>`;
      }
      html += '</div></div></div>';
    }
    this.groupsEl.innerHTML = html;

    this.groupsEl.querySelectorAll('.q-head').forEach((b) => {
      b.addEventListener('click', () => {
        this.expandGroup(b.dataset.expand === this.expandedId ? '' : b.dataset.expand);
      });
    });
    this.groupsEl.querySelectorAll('.q-item').forEach((b) => {
      b.addEventListener('click', () => {
        const info = GG.INFO[b.dataset.key];
        const entry = info && this.findEntry(info.name);
        if (entry) this.onFocus(entry);
      });
    });
    this.syncStartButton();
  };

  /** 手风琴：只展开一组，折叠状态不重建 DOM，键盘焦点不丢 */
  Quests.prototype.expandGroup = function (id) {
    this.expandedId = id || '';
    if (!this.groupsEl) return;
    for (const box of this.groupsEl.querySelectorAll('.q-group')) {
      const open = box.dataset.group === this.expandedId;
      const head = box.querySelector('.q-head');
      const body = box.querySelector('.q-body');
      if (head) {
        head.setAttribute('aria-expanded', String(open));
        const caret = head.querySelector('.q-caret');
        if (caret) caret.textContent = open ? '▾' : '▸';
      }
      if (body) body.hidden = !open;
    }
  };

  /** 进入推荐主路径：由 app.js 的 startPath() 统一落位后调用 */
  Quests.prototype.activateStart = function () {
    this.startActive = true;
    this.expandGroup(this.startId);
    this.syncStartButton();
  };

  /** 推荐组的下一个未到之处。onFocus 会打开信息卡并派发 gg:visited，
      进度自然回流到 refresh()，这里不另记一份状态。 */
  Quests.prototype.nextInStart = function () {
    const g = this.groups.find((x) => x.id === this.startId);
    if (!g) return 0;
    const left = this.ordered(g).filter((k) => {
      const info = GG.INFO[k];
      return info && !this.hasVisited(info.name);
    });
    if (!left.length) return 0;
    const info = GG.INFO[left[0]];
    const entry = this.findEntry(info.name);
    if (entry) this.onFocus(entry);
    return left.length - 1;
  };

  /** 同一个按钮在「开始 → 下一处 · XX → 已走完」之间换文案，不新增工具条入口 */
  Quests.prototype.syncStartButton = function () {
    if (!this.startGoEl) return;
    const g = this.groups.find((x) => x.id === this.startId);
    const lang = GG.i18n.lang;
    const t = (o) => (o && (lang === 'en' ? o.en : o.zh)) || '';
    const title = g ? (t(g.short) || g.id) : '';
    const p = g ? progress(g, this.hasVisited) : { done: 0, total: 0, complete: false };
    let text, aria, hint;

    if (!this.startActive) {
      text = GG.i18n.t('开始 · ' + title, 'Start · ' + title);
      aria = GG.i18n.t('从' + title + '开始，按提示逐处走完一组清单',
        'Start the ' + title + ' route, then follow the prompts to complete it');
      hint = t(g && g.hint) + ' · ' + GG.i18n.t(p.total + ' 处', p.total + ' stops');
    } else if (p.complete) {
      text = GG.i18n.t('这一组已走完', 'Route complete');
      aria = GG.i18n.t('推荐的一组清单已全部到过', 'The recommended checklist is complete');
      hint = GG.i18n.t(title + ' · ' + p.done + ' / ' + p.total + ' · 可以换一组继续',
        title + ' · ' + p.done + ' / ' + p.total + ' · pick another group');
    } else {
      const nextKey = this.ordered(g).find((k) => GG.INFO[k] && !this.hasVisited(GG.INFO[k].name));
      const nextInfo = nextKey && GG.INFO[nextKey];
      const nextName = nextInfo ? (lang === 'en' ? (nextInfo.en || nextInfo.name) : nextInfo.name) : '';
      text = GG.i18n.t('下一处 · ' + nextName, 'Next · ' + nextName);
      aria = GG.i18n.t('前往' + nextName, 'Go to ' + nextName);
      hint = GG.i18n.t(title + ' · ' + p.done + ' / ' + p.total,
        title + ' · ' + p.done + ' / ' + p.total);
    }
    this.startGoEl.textContent = text;
    this.startGoEl.setAttribute('aria-label', aria);
    this.startGoEl.setAttribute('aria-pressed', String(this.startActive));
    this.startGoEl.classList.toggle('active', this.startActive);
    if (this.startHintEl) this.startHintEl.textContent = hint;
  };

  /** v3.2 E9：完成提示里给「接下来」——不查侧栏就能继续下一组。
      下一个取第一组未完成的其它组，点按钮直接展开并跳到该组第一处未到之处。 */
  Quests.prototype._setupNext = function (from) {
    const btn = this.nextBtn;
    if (!btn) return;
    const next = this.groups.find((x) =>
      x.id !== from.id && !progress(x, this.hasVisited).complete);
    if (!next) {
      btn.hidden = true;
      btn.textContent = '';
      btn.onclick = null;
      return;
    }
    const lang = GG.i18n.lang;
    const label = (lang === 'en' ? next.short.en : next.short.zh) || next.id;
    btn.textContent = GG.i18n.t('接下来 · ' + label, 'Next · ' + label);
    btn.setAttribute('aria-label', GG.i18n.t('继续走' + label, 'Continue with ' + label));
    btn.hidden = false;
    btn.onclick = () => {
      this.expandGroup(next.id);
      const key = this.ordered(next).find((k) => {
        const info = GG.INFO[k];
        return info && !this.hasVisited(info.name);
      });
      const info = key && GG.INFO[key];
      const entry = info && this.findEntry(info.name);
      if (entry) this.onFocus(entry);
      if (this.toastEl) this.toastEl.hidden = true;
    };
  };

  /** 词条打开后就地刷新勾选，不重建 DOM（否则键盘焦点会丢） */
  Quests.prototype.refresh = function () {
    const lang = GG.i18n.lang;
    for (const g of this.groups) {
      const p = progress(g, this.hasVisited);
      const box = this.groupsEl && this.groupsEl.querySelector(`.q-group[data-group="${g.id}"]`);
      if (box) {
        box.classList.toggle('complete', p.complete);
        const badge = box.querySelector('.q-count, .q-done');
        if (badge) {
          if (p.complete) {
            badge.className = 'q-done';
            badge.textContent = '✓ ' + GG.i18n.t('已完成', 'Complete');
          } else {
            badge.className = 'q-count';
            badge.textContent = p.done + ' / ' + p.total;
          }
        }
        for (const b of box.querySelectorAll('.q-item')) {
          const info = GG.INFO[b.dataset.key];
          if (!info) continue;
          const v = this.hasVisited(info.name);
          b.classList.toggle('visited', v);
          b.setAttribute('aria-pressed', String(v));
          const tick = b.querySelector('.q-tick');
          if (tick) tick.textContent = v ? '✓' : '○';
        }
      }
      if (!p.complete || this.doneShown.has(g.id) || !this.toastEl) continue;
      /* 一组只弹一次：写进 localStorage，关闭按钮也只隐藏当前这一条 */
      this.doneShown.add(g.id);
      saveDone(this.doneShown);
      this.toastText.textContent = (lang === 'en' ? g.done.en : g.done.zh) || '';
      this.toastEl.hidden = false;
      this._setupNext(g);
      break;
    }
    this.syncStartButton();
  };

  function esc(s) {
    return String(s).replace(/[&<>"]/g, (c) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]
    ));
  }

  GG.Quests = Quests;
})();
