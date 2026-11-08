/* ============================================================
   视角预设与相机飞行
   机位表只有一份（GG.CONFIG.views），按钮从这里生成，
   键盘映射也从同一份表读，新增机位只改配置即可。
   ============================================================ */
(function () {
  const GG = (window.GG = window.GG || {});

  function Views(opts) {
    this.camera = opts.camera;
    this.orbit = opts.orbit;
    this.root = opts.root;          // <nav id="views">
    this._fly = null;
    this._build();
  }

  Views.prototype._build = function () {
    const list = GG.CONFIG.views.filter((v) => !v.hidden);
    this.root.innerHTML = '';
    for (const v of list) {
      const b = document.createElement('button');
      b.dataset.view = v.id;
      b.textContent = GG.i18n.t(v.label, v.labelEn);
      b.title = GG.i18n.lang === 'en' ? v.labelEn : v.name;
      b.setAttribute('aria-label', b.title);
      b.addEventListener('click', () => this.set(v.id));
      this.root.appendChild(b);
    }
    /* 首屏高亮跟随 CONFIG.start.view，别让按钮停在列表第一项（京师）上 */
    const start = GG.CONFIG.start;
    this._mark(start && this.get(start.view) ? start.view : (list[0] && list[0].id));
  };

  /** 语言切换后更新按钮文案，不重建节点，避免焦点丢失 */
  Views.prototype.refresh = function () {
    const list = GG.CONFIG.views.filter((v) => !v.hidden);
    [...this.root.querySelectorAll('button')].forEach((b, i) => {
      const v = list[i];
      if (!v) return;
      b.textContent = GG.i18n.t(v.label, v.labelEn);
      b.title = GG.i18n.lang === 'en' ? v.labelEn : v.name;
      b.setAttribute('aria-label', b.title);
    });
  };

  Views.prototype._mark = function (id) {
    [...this.root.querySelectorAll('button')].forEach((b) => {
      b.classList.toggle('active', b.dataset.view === id);
    });
  };

  Views.prototype.get = function (key) {
    return GG.CONFIG.views.find((v) => v.id === key);
  };

  /** 直接落位，跳过飞行动画（URL 直链用） */
  Views.prototype.applyInstant = function (key) {
    const v = this.get(key);
    if (!v) return;
    this.jumpTo(v.p, v.t);
    this._mark(key);
  };

  /** 无动画落位 */
  Views.prototype.jumpTo = function (pos, target) {
    this.camera.position.set(pos[0], pos[1], pos[2]);
    this.orbit.target.set(target[0], target[1], target[2]);
    this.camera.lookAt(this.orbit.target);
    this.orbit.syncFromCamera();
  };

  /**
   * 取景到某座建筑：机位与 focusBuilding 共用同一套算法，
   * 导览与“聚焦”按钮因此不会出现两种构图。
   */
  Views.prototype.spotFor = function (entry) {
    const v = new THREE.Vector3();
    entry.getWorldPosition(v);
    const r = entry.userData.pickRadius || 30;
    const lblY = entry.userData.labelY || 20;
    const dist = Math.max(52, r * 3.2);
    return {
      p: [v.x + dist * 0.30, lblY * 0.86 + 16, v.z + dist * 0.86],
      t: [v.x, lblY * 0.32, v.z]
    };
  };

  /** 尊重系统“减少动效”设置：直接落位，不做镜头飞行。
      onDone 仍要回调，否则导览会一直停在「转场中」不开始计时。 */
  Views.prototype.moveTo = function (pos, target, dur, opts) {
    if (Views.reducedMotion()) {
      this.jumpTo(pos, target);
      if (opts && opts.onDone) opts.onDone();
    } else this.flyTo(pos, target, dur, opts);
  };

  Views.reducedMotion = function () {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  };

  /** 带弧线飞行切换机位 */
  Views.prototype.set = function (key) {
    const v = this.get(key);
    if (!v) return;
    this.moveTo(v.p, v.t, 1.6);
    this._mark(key);
  };

  /* v3.2 E8：跨区域不再贴地直飞。短程沿用二次贝塞尔；两站相距
     transitDist 以上时换成「先抬升、后落下」的三次曲线，控制点抬到
     区域鸟瞰高度。飞行与 ?transit= 截图共用这一份控制点算法。 */
  function transitControls(p0, p1, dist) {
    const T = GG.CONFIG.tour || {};
    const long = dist > (T.transitDist || 900);
    const lift = long
      ? Math.min(dist * (T.liftRatio || 0.45), T.liftCap || 1200)
      : Math.min(dist * 0.22, 340);
    const c1 = p0.clone(); c1.y += lift;
    const c2 = p1.clone(); c2.y += lift * 0.8;
    const mid = p0.clone().lerp(p1, 0.5);
    mid.y += lift;
    return { long, c1, c2, mid, lift };
  }

  function bezier(out, a, b, c, d, e) {
    const w = 1 - e;
    if (d) {
      const b0 = w * w * w, b1 = 3 * w * w * e, b2 = 3 * w * e * e, b3 = e * e * e;
      out.set(
        b0 * a.x + b1 * b.x + b2 * c.x + b3 * d.x,
        b0 * a.y + b1 * b.y + b2 * c.y + b3 * d.y,
        b0 * a.z + b1 * b.z + b2 * c.z + b3 * d.z
      );
    } else {
      out.set(
        w * w * a.x + 2 * w * e * b.x + e * e * c.x,
        w * w * a.y + 2 * w * e * b.y + e * e * c.y,
        w * w * a.z + 2 * w * e * b.z + e * e * c.z
      );
    }
    return out;
  }

  /** 给截图与探针用：取第 i→i+1 站转场弧线 u 处的机位（u ∈ [0,1]）。 */
  Views.transitPose = function (from, to, u) {
    const V3 = THREE.Vector3;
    const p0 = new V3(from.p[0], from.p[1], from.p[2]);
    const p1 = new V3(to.p[0], to.p[1], to.p[2]);
    const dist = p0.distanceTo(p1);
    const ctl = transitControls(p0, p1, dist);
    const pos = ctl.long
      ? bezier(new V3(), p0, ctl.c1, ctl.c2, p1, u)
      : bezier(new V3(), p0, ctl.mid, p1, null, u);
    const t = new V3(from.t[0], from.t[1], from.t[2])
      .lerp(new V3(to.t[0], to.t[1], to.t[2]), u);
    return { p: pos.toArray(), t: t.toArray(), long: ctl.long, dist, lift: ctl.lift };
  };

  /** 带弧线飞行切换机位。
      时长与弧高都随航距缩放：近距离仍是干脆的 1.2s 级，
      跨院的长航线（如六宫东西 300 米直飞）给到 2.5s 级与更高的弧，
      不再"甩"过去。跨区域时再抬升一档并延后计时（onDone 在落地时才调）。 */
  Views.prototype.flyTo = function (pos, target, dur, opts) {
    const V3 = THREE.Vector3;
    const T = GG.CONFIG.tour || {};
    const p0 = this.camera.position.clone();
    const p1 = new V3(pos[0], pos[1], pos[2]);
    const dist = p0.distanceTo(p1);
    const ctl = transitControls(p0, p1, dist);
    const cap = ctl.long ? (T.durCap || 3600) : 2900;
    const durMs = Math.min(cap, Math.max((dur || 1.5) * 1000 * 0.85, 850 + dist * 5.5));
    this._fly = {
      start: performance.now(),
      dur: durMs,
      p0, p1,
      mid: ctl.mid, c1: ctl.c1, c2: ctl.c2, long: ctl.long,
      onDone: opts && opts.onDone,
      t0: this.orbit.target.clone(),
      t1: new V3(target[0], target[1], target[2])
    };
  };

  Views.prototype.step = function () {
    const fly = this._fly;
    if (!fly) return;
    const cam = this.camera;
    const orbit = this.orbit;

    const u = Math.min(1, (performance.now() - fly.start) / fly.dur);
    const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    if (fly.long) bezier(cam.position, fly.p0, fly.c1, fly.c2, fly.p1, e);
    else bezier(cam.position, fly.p0, fly.mid, fly.p1, null, e);
    orbit.target.lerpVectors(fly.t0, fly.t1, e);
    orbit.tTarget.copy(orbit.target);
    cam.lookAt(orbit.target);

    // 同步球坐标，避免飞行结束后跳变
    const off = cam.position.clone().sub(orbit.target);
    orbit.radius = orbit.tRadius = off.length();
    orbit.theta = orbit.tTheta = Math.atan2(off.x, off.z);
    orbit.phi = orbit.tPhi = Math.acos(
      THREE.MathUtils.clamp(off.y / Math.max(off.length(), 0.001), -1, 1)
    );

    if (u >= 1) {
      this._fly = null;
      /* 落地才回调：导览据此收起「正在前往」并开始本站计时 */
      if (fly.onDone) fly.onDone();
    }
  };

  Views.prototype.isFlying = function () {
    return !!this._fly;
  };

  /** 第一人称接管相机前，取消可能还在进行的镜头飞行 */
  Views.prototype.cancel = function () {
    this._fly = null;
  };

  GG.Views = Views;
})();
