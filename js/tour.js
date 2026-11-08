/* ============================================================
   导览播放器
   路线来自 GG.TOUR.routes，机位来自 views.spotFor()，
   所以导览与“聚焦”按钮的构图始终一致。
   支持多路线切换：切换后从该线第 1 站重新开始。
   ============================================================ */
(function () {
  const GG = (window.GG = window.GG || {});

  function Tour(opts) {
    this.views = opts.views;
    this.findEntry = opts.findEntry;
    this.onStop = opts.onStop || function () {};
    this.onExit = opts.onExit || function () {};
    this.onFinish = opts.onFinish || function () {};

    this.routes = (GG.TOUR && GG.TOUR.routes) || [];
    this.routeIndex = 0;
    this.route = this.routes[0] || { stops: [], title: { zh: '', en: '' } };
    this.stops = this.route.stops || [];
    this.i = -1;
    this.active = false;
    this.playing = false;
    this.timer = null;
    this.transitPending = false;    // 跨区域转场落地前不开始计时
    this.noticeKept = false;        // 切线时是否找到了同名站
    this.transitName = '';

    this.root = document.getElementById('tour');
    this.els = {
      idx: document.getElementById('tour-idx'),
      title: document.getElementById('tour-title'),
      text: document.getElementById('tour-text'),
      bar: document.getElementById('tour-progress'),
      prev: document.getElementById('tour-prev'),
      play: document.getElementById('tour-play'),
      next: document.getElementById('tour-next'),
      exit: document.getElementById('tour-exit'),
      routes: document.getElementById('tour-routes'),
      notice: document.getElementById('tour-notice'),
      transit: document.getElementById('tour-transit')
    };

    this.els.prev.addEventListener('click', () => this.prev());
    this.els.play.addEventListener('click', () => this.toggle());
    this.els.next.addEventListener('click', () => this.next());
    this.els.exit.addEventListener('click', () => this.stop());

    this._buildRoutes();
  }

  /* 路线 tab：从 routes 数据生成，不写死按钮 */
  Tour.prototype._buildRoutes = function () {
    const box = this.els.routes;
    if (!box) return;
    box.innerHTML = '';
    this.routes.forEach((r) => {
      const b = document.createElement('button');
      b.className = 'tour-route';
      b.type = 'button';
      b.dataset.route = r.id;
      b.setAttribute('role', 'tab');
      b.addEventListener('click', () => this.setRoute(r.id));
      box.appendChild(b);
    });
    this._syncRoutes();
  };

  Tour.prototype._syncRoutes = function () {
    const box = this.els.routes;
    if (!box) return;
    const lang = GG.i18n.lang;
    for (const b of box.querySelectorAll('.tour-route')) {
      const r = this.routes.find((x) => x.id === b.dataset.route);
      if (!r) continue;
      b.textContent = (r.short && (lang === 'en' ? r.short.en : r.short.zh)) || r.id;
      b.setAttribute('aria-selected', String(r.id === this.route.id));
      b.classList.toggle('active', r.id === this.route.id);
      b.setAttribute('aria-label', lang === 'en' ? r.title.en : r.title.zh);
    }
    if (this.root) {
      this.root.setAttribute('aria-label', lang === 'en' ? this.route.title.en : this.route.title.zh);
    }
  };

  /* v3.2 E8：切线优先在新路线里找同名站继续，找不到才回第 1 站，
     两种情况都写一条常驻文字，不让人猜进度去哪了。 */
  Tour.prototype.setRoute = function (id) {
    const idx = this.routes.findIndex((r) => r.id === id);
    if (idx < 0 || id === this.route.id) return;
    const wasActive = this.active;
    const curName = this.i >= 0 && this.stops[this.i] ? this.stops[this.i].target : null;
    this.routeIndex = idx;
    this.route = this.routes[idx];
    this.stops = this.route.stops || [];
    this._syncRoutes();
    if (this.active) {
      const same = curName ? this.stops.findIndex((s) => s.target === curName) : -1;
      this.noticeKept = same >= 0;
      this._go(this.noticeKept ? same : 0);
    }
    if (wasActive) this._notice();
  };

  Tour.prototype._notice = function () {
    const el = this.els.notice;
    if (!el) return;
    const name = GG.i18n.lang === 'en' ? this.route.title.en : this.route.title.zh;
    el.textContent = this.noticeKept
      ? GG.i18n.t('已切换到「' + name + '」，从同名站继续',
        'Switched to ' + name + ' — resuming at the same stop')
      : GG.i18n.t('已切换到「' + name + '」，从第 1 站重新开始',
        'Switched to ' + name + ' — restarting from stop 1');
    el.hidden = false;
  };

  Tour.prototype.start = function () {
    if (!this.stops.length) return;
    this.active = true;
    this.noticeKept = false;
    this.root.hidden = false;
    document.body.classList.add('tour-on');
    this._syncRoutes();
    this._go(0);
  };

  Tour.prototype._go = function (i) {
    this._clear();
    this.hideTransit();
    if (!this.active) return;
    if (i >= this.stops.length) return this.finish();
    if (i < 0) i = 0;

    const stop = this.stops[i];
    const entry = this.findEntry(stop.target);
    if (!entry) {
      // 词条缺失时跳过，不让导览卡死
      return this._go(i + 1);
    }

    const prevStop = this.i >= 0 && this.i < this.stops.length ? this.stops[this.i] : null;
    const prevEntry = prevStop && this.findEntry(prevStop.target);
    this.i = i;
    const spot = this.views.spotFor(entry);
    const prevSpot = prevEntry ? this.views.spotFor(prevEntry) : null;
    /* 跨区域判定与 flyTo 共用同一份 transitPose，转场曲线不会出现两套 */
    const pose = prevSpot ? GG.Views.transitPose(prevSpot, spot, 0.5) : null;
    const long = !!(pose && pose.long);

    this.playing = true;
    this._render(stop, entry);
    this.onStop(entry, stop);
    if (long) {
      /* 抬升转场期间不计时，落地回调里再续播 */
      this.transitPending = true;
      this.showTransit(stop.target, pose);
      this.views.moveTo(spot.p, spot.t, 1.5, { onDone: () => this.onTransitDone() });
    } else {
      this.transitPending = false;
      this.views.moveTo(spot.p, spot.t, 1.5);
      this._schedule();
    }
  };

  Tour.prototype._render = function (stop, entry) {
    const lang = GG.i18n.lang;
    const info = entry.userData.info || {};
    const total = this.stops.length;
    const n = String(this.i + 1).padStart(2, '0');

    this.els.idx.textContent = n + ' / ' + String(total).padStart(2, '0');
    this.els.title.textContent = lang === 'en' ? (info.en || stop.target) : stop.target;
    /* v3.2 E8：字幕只复述 info.js 已有正文，不再另写一套史料。
       英文正文仍待人工校译，按项目约定英文界面也保留中文正文。 */
    this.els.text.textContent = info.desc || '';
    this.els.text.dataset.source = 'info.desc';
    this.els.bar.style.width = ((this.i + 1) / total) * 100 + '%';
    this._labelPlay();
    this._syncRoutes();
  };

  Tour.prototype._labelPlay = function () {
    this.els.play.textContent = this.playing
      ? GG.i18n.t('暂停', 'Pause')
      : GG.i18n.t('继续', 'Resume');
  };

  /** 转场提示：写清航距与抬升高度，截图里能直接看出不是贴地直飞 */
  Tour.prototype.showTransit = function (name, pose) {
    this.transitName = name;
    this.transitPose = pose || null;
    const el = this.els.transit;
    if (!el) return;
    const d = pose ? Math.round(pose.dist) : 0;
    const lift = pose ? Math.round(pose.lift) : 0;
    el.textContent = GG.i18n.t(
      '正在前往 ' + name + ' · 跨区域抬升转场（航距约 ' + d + ' 米，抬升 ' + lift + ' 米）',
      'Travelling to ' + name + ' · elevated transition (' + d + ' m, lift ' + lift + ' m)'
    );
    el.hidden = false;
  };

  Tour.prototype.hideTransit = function () {
    if (this.els.transit) this.els.transit.hidden = true;
  };

  /** 落地才由 Views 回调：收起提示并开始本站计时，暂停状态仍然有效 */
  Tour.prototype.onTransitDone = function () {
    if (!this.active) return;
    this.transitPending = false;
    this.hideTransit();
    if (this.playing) this._schedule();
  };

  /** ?transit=<route>:<stop>:<u> 用：把相机钉在两站弧线的 u 处出图。
      面板可见但不自动推进，探针也能据此核对转场姿态。 */
  Tour.prototype.previewTransit = function (routeId, i, u) {
    const idx = this.routes.findIndex((r) => r.id === routeId);
    if (idx < 0) return false;
    this.routeIndex = idx;
    this.route = this.routes[idx];
    this.stops = this.route.stops || [];
    const k = Math.max(0, Math.min(i, this.stops.length - 2));
    const a = this.findEntry(this.stops[k].target);
    const b = this.findEntry(this.stops[k + 1].target);
    if (!a || !b) return false;
    const pose = GG.Views.transitPose(this.views.spotFor(a), this.views.spotFor(b), u);
    this._clear();
    this.active = true;
    this.playing = false;
    this.i = k;
    this.root.hidden = false;
    document.body.classList.add('tour-on');
    this._render(this.stops[k], a);
    this._syncRoutes();
    this.transitPending = true;
    this.showTransit(this.stops[k + 1].target, pose);
    this.views.jumpTo(pose.p, pose.t);
    return true;
  };

  Tour.prototype._schedule = function () {
    this._clear();
    if (!this.playing || !this.active) return;
    const dwell = this.stops[this.i].dwell || 9000;
    this.timer = setTimeout(() => this.next(), dwell);
  };

  Tour.prototype._clear = function () {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  };

  Tour.prototype.next = function () {
    this._go(this.i + 1);
  };

  Tour.prototype.prev = function () {
    this._go(this.i - 1);
  };

  Tour.prototype.toggle = function () {
    if (!this.active) return;
    this.playing = !this.playing;
    this._labelPlay();
    if (this.playing) this._schedule();
    else this._clear();
  };

  Tour.prototype.stop = function () {
    if (!this.active) return;
    this.active = false;
    this.playing = false;
    this.transitPending = false;
    this._clear();
    this.root.hidden = true;
    if (this.els.notice) this.els.notice.hidden = true;
    this.hideTransit();
    document.body.classList.remove('tour-on');
    this.onExit();
  };

  Tour.prototype.finish = function () {
    this.stop();
    this.onFinish();
  };

  /** 语言切换后重绘当前站与路线 tab */
  Tour.prototype.refresh = function () {
    this._syncRoutes();
    if (this.els.notice && !this.els.notice.hidden) this._notice();
    if (this.els.transit && !this.els.transit.hidden) {
      this.showTransit(this.transitName, this.transitPose);
    }
    if (!this.active || this.i < 0) return;
    const stop = this.stops[this.i];
    const entry = this.findEntry(stop.target);
    if (entry) this._render(stop, entry);
  };

  GG.Tour = Tour;
})();
