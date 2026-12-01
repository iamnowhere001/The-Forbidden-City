/* ============================================================
   建筑标签
   世界坐标 → 屏幕投影，按优先级与距离过滤，再做矩形避让。
   阈值集中在 GG.CONFIG.label。
   ============================================================ */
(function () {
  const GG = (window.GG = window.GG || {});
  const V3 = THREE.Vector3;

  function Labels(opts) {
    this.root = opts.root;          // #labels
    this.canvas = opts.canvas;      // #scene，用于取视口尺寸
    this.camera = opts.camera;
    this.orbit = opts.orbit;
    this.onSelect = opts.onSelect || function () {};
    this.onHover = opts.onHover || function () {};
    this.isHovered = opts.isHovered || function () { return false; };
    this.isSelected = opts.isSelected || function () { return false; };
    this.items = [];
    this.group = '';                 // 当前分类；空串 = 全部
    this.matches = new Set();        // 搜索命中的建筑名
    this.matchActive = false;
  }

  Labels.prototype.build = function (registry) {
    this.root.innerHTML = '';
    this.items = [];
    registry.forEach((g, i) => {
      if (!g.userData.info || !g.userData.info.name) return;
      this.items.push(this._make(g, i));
    });
    /* 语言切换会重建标签，分组与命中状态要跟着回来 */
    this.setGroup(this.group, true);
    if (this.matchActive) this.setMatches(this.matches, true);
  };

  /** 分组跳转：非本组标签移出 Tab 顺序，键盘不再逐个走完全部标签 */
  Labels.prototype.setGroup = function (cat, quiet) {
    const allowed = (GG.CONFIG.label.groups || ['']).includes(cat) ? cat : '';
    this.group = allowed;
    for (const L of this.items) {
      L.el.tabIndex = (!allowed || L.cat === allowed) ? 0 : -1;
    }
    if (!quiet) this.update();
  };

  /** 搜索命中高亮：由 ui.js 的 gg:filter 事件驱动 */
  Labels.prototype.setMatches = function (names, active) {
    this.matches = names instanceof Set ? names : new Set(names || []);
    this.matchActive = !!active;
    this.update();
  };

  Labels.prototype._make = function (entry, idx) {
    const C = GG.CONFIG.label;
    const el = document.createElement('div');
    el.className = 'lbl';
    el.dataset.idx = idx;
    const info = entry.userData.info || {};
    const p = info.prio == null
      ? (Math.abs(entry.position.x) < C.priorityCenterX ? 0 : 1)
      : info.prio;
    el.dataset.prio = p;
    el.innerHTML =
      '<span class="lbl-line"></span>' +
      '<span class="lbl-body"><span class="lbl-name">' + (info.name || '') + '</span></span>';
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', (info.name || '') + GG.i18n.t('，查看详情', ', view details'));

    el.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.onSelect(entry);
    });
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        this.onSelect(entry);
      }
    });
    el.addEventListener('pointerenter', () => this.onHover(entry));
    el.addEventListener('pointerleave', () => this.onHover(null));
    this.root.appendChild(el);

    const wp = new V3(0, entry.userData.labelY || C.defaultY, 0);
    entry.localToWorld(wp);

    return {
      el, entry, world: wp, prio: +p,
      cat: info.cat || '', name: info.name || '',
      w: 0, h: 0,
      screen: new V3(),
      visible: true
    };
  };

  Labels.prototype._hide = function (L) {
    /* 距离 / 避让 / 分组剔除的标签一并移出 Tab 顺序与读屏树。
       这一步要在「已经不可见」的早退之前做：setGroup 会把本组标签
       的 tabIndex 设回 0，而该标签可能仍被距离剔除。 */
    if (L.el.tabIndex !== -1) L.el.tabIndex = -1;
    if (L.el.getAttribute('aria-hidden') !== 'true') L.el.setAttribute('aria-hidden', 'true');
    if (!L.visible) return;
    if (L.stOp !== '0') { L.el.style.opacity = '0'; L.stOp = '0'; }
    L.el.style.pointerEvents = 'none';
    L.visible = false;
  };

  Labels.prototype.update = function () {
    const C = GG.CONFIG.label;
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight;
    const cam = this.camera;
    const camPos = cam.position;
    const occupied = [];
    const viewDist = camPos.distanceTo(this.orbit.target);
    const farLimit = Math.max(C.farLimitBase, viewDist * C.farLimitFactor);
    const isMatch = (L) => this.matchActive && this.matches.has(L.name);

    /* 搜索命中先占位，其次优先级，最后距离。
       距离每帧只算一次（原先比较器里反复算，105 个标签要算上千次），
       排序缓冲复用，静止时不再逐帧新建数组。 */
    const buf = this._sortBuf || (this._sortBuf = []);
    buf.length = 0;
    for (const L of this.items) {
      L._m = isMatch(L) ? 0 : 1;
      L._d = L.world.distanceToSquared(camPos);
      buf.push(L);
    }
    buf.sort((a, b) => a._m - b._m || a.prio - b.prio || a._d - b._d);
    const list = buf;

    for (const L of list) {
      L.el.classList.toggle('is-match', isMatch(L));
      if (this.group && L.cat !== this.group) { this._hide(L); continue; }

      const p = L.screen.copy(L.world).project(cam);
      const behind = p.z > 1 || p.z < -1;
      const dist = L.world.distanceTo(camPos);

      // 距离过滤（阈值随视野尺度自适应）
      let show = !behind;
      if (show) {
        if (L.prio > 0 && dist > farLimit) show = false;
        if (L.prio > 1 && dist > farLimit * C.farLimitPrio2Factor) show = false;
      }
      if (show && dist > C.maxDistance) show = false;

      if (!show) { this._hide(L); continue; }

      const x = (p.x * 0.5 + 0.5) * W;
      const y = (-p.y * 0.5 + 0.5) * H;

      if (!L.w) { L.w = L.el.offsetWidth || 80; L.h = L.el.offsetHeight || 24; }
      const sc = THREE.MathUtils.clamp(C.scaleRef / Math.max(dist, 1), C.scaleMin, C.scaleMax);
      const hw = (L.w * sc) / 2, hh = (L.h * sc) / 2;

      // 简单矩形避让：选中项与搜索命中项不被挤掉
      const rect = { l: x - hw, r: x + hw, t: y - hh - C.rectTopPad, b: y + hh };
      let overlap = false;
      for (const o of occupied) {
        if (rect.l < o.r && rect.r > o.l && rect.t < o.b && rect.b > o.t) { overlap = true; break; }
      }
      if (overlap && !this.isSelected(L.entry) && !isMatch(L)) { this._hide(L); continue; }
      occupied.push(rect);

      /* 值未变就不写 style：transform / opacity / zIndex 每次写都可能触发重绘 */
      const tf = `translate(-50%,-100%) translate3d(${x}px,${y}px,0) scale(${sc})`;
      if (L.stTf !== tf) { L.el.style.transform = tf; L.stTf = tf; }
      const isHover = this.isHovered(L.entry);
      const isSel = this.isSelected(L.entry);
      const op = isSel || isHover || isMatch(L)
        ? '1'
        : String(THREE.MathUtils.clamp(
            C.opacityBase - dist / C.opacityRange, C.opacityMin, C.opacityMax
          ));
      if (L.stOp !== op) { L.el.style.opacity = op; L.stOp = op; }
      const zi = String(isSel ? 90 : isHover ? 80 : isMatch(L) ? 70 : 10 + (100 - L.prio * 10));
      if (L.stZi !== zi) { L.el.style.zIndex = zi; L.stZi = zi; }
      L.el.style.pointerEvents = 'auto';
      L.el.classList.toggle('is-hover', isHover);
      L.el.classList.toggle('is-sel', isSel);
      if (L.el.tabIndex !== 0) L.el.tabIndex = 0;
      if (L.el.getAttribute('aria-hidden') === 'true') L.el.removeAttribute('aria-hidden');
      L.visible = true;
    }
  };

  /** 视口变化后强制重新测量标签尺寸 */
  Labels.prototype.invalidate = function () {
    for (const L of this.items) L.w = 0;
  };

  GG.Labels = Labels;
})();
