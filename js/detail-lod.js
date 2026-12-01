/* ============================================================
   细节分档（v4.1）
   屋顶下的栏杆、斗拱、脊兽、匾额、窗棂在 1000 m 外不到一个像素，
   却各自占一次 draw call。这里按**每座建筑到相机的三维距离**，
   逐座隐藏这些碎件，主体（屋顶 / 墙身 / 台基）永不参与。

   为什么不是整块 LOD：v3.3 的体量代理换的是「墙盒 + 坡顶」，
   在 overview 机位实测画面结构 RMSE 15%，三海与景山直接变成
   色块。这里只扔掉看不出来的构件，屋顶瓦色与轮廓原样保留。

   硬约束：
   - 只读遍历 + visible 赋值，**不新建任何 three 对象**，
     ?seed=1 的随机流不动（tools/rng-check.js 可逐位复核）；
   - 整座建筑都是碎件（小亭 / 值房）时整座跳过，避免远景凭空消失；
   - 悬停 / 选中的建筑强制展开，高亮不会只剩一个屋顶；
   - 拾取不受影响：Raycaster 不检查 visible，且 pickAt 取最外层
     isBuilding 祖先，点到的仍是整座建筑。
   ?detail=0 关闭，供截图与帧率对照。
   ============================================================ */
(function () {
  const GG = (window.GG = window.GG || {});
  const V3 = THREE.Vector3;

  function DetailLod(opts) {
    const C = GG.CONFIG.detail || {};
    this.enabled = GG.query.get('detail') !== '0' && C.enabled !== false;
    /* 唯一有效值入口：低配档可以覆盖（CONFIG.quality.presets.low.detailNearAll） */
    const near = GG.quality.get('detailNearAll');
    this.nearAll = near == null ? (C.nearAll == null ? 1000 : C.nearAll) : near;
    this.midAll = C.midAll == null ? 0 : C.midAll;
    this.hyst = C.hysteresis == null ? 90 : C.hysteresis;
    this.tinyVerts = C.tinyVerts == null ? 100 : C.tinyVerts;
    this.midVerts = C.midVerts == null ? 500 : C.midVerts;
    this.onChange = opts.onChange || function () {};
    this.scene = opts.scene || null;
    this.items = [];
    this.hidden = 0;
    this.built = 0;
    this._pos = new V3(1e9, 0, 1e9);
    this._hover = null;
    this._box = new THREE.Box3();
    this._v = new V3();
    if (this.enabled) this._build();
  }

  /**
   * 布局与静态合并完成后收集一次。
   * 按「最外层 isBuilding 组」归类，而不是按 registry：门楼、正殿这类
   * 子组也带 isBuilding 标记，只走 registry 会漏掉它们下面的碎件
   * （实测漏 720 件，等于三分之一的收益）。
   * 没有 isBuilding 祖先的块——地面、城墙、水面、树木——一律不动：
   * 它们本身就是画面底色，缺一块就是一块白。
   */
  DetailLod.prototype._build = function () {
    const scene = this.scene;
    if (!scene) return;
    const tinyV = this.tinyVerts, midV = this.midVerts;
    const groups = new Map();
    scene.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh) return;
      if (o.userData.noDetailCull) return;
      const pos = o.geometry && o.geometry.attributes && o.geometry.attributes.position;
      if (!pos) return;
      let p = o, outer = null;
      while (p) {
        if (p.userData && p.userData.isBuilding) outer = p;
        p = p.parent;
      }
      if (!outer) return;
      let e = groups.get(outer);
      if (!e) { e = { g: outer, tiny: [], mid: [], all: 0 }; groups.set(outer, e); }
      e.all++;
      if (pos.count < tinyV) e.tiny.push(o);
      else if (pos.count < midV) e.mid.push(o);
    });
    for (const e of groups.values()) {
      if (!e.tiny.length) continue;
      /* 整座都是碎件：远景里的小亭、值房、井亭。剔除会让它直接消失，
         而这些建筑在总平面上恰恰是识别院落节奏的点 */
      if (e.tiny.length === e.all) continue;
      this._box.setFromObject(e.g);
      const c = this._box.getCenter(this._v);
      /* 用三维距离而不是水平距离：俯瞰机位（top）就悬在建筑正上方，
         水平距离接近 0，但相机离地 980 m，屋脊细节一样只有几像素 */
      this.items.push({ g: e.g, tiny: e.tiny, mid: e.mid, cx: c.x, cy: c.y, cz: c.z, level: 0 });
    }
    this.built = this.items.length;
  };

  /**
   * 每帧可选调用。相机位移不足 100 m 且悬停未变时直接返回，
   * 只跨档时改 visible，静止观察没有逐帧开销。
   */
  DetailLod.prototype.update = function (camPos, hovered) {
    if (!this.enabled || !this.items.length) return;
    const hoverChanged = hovered !== this._hover;
    const moved = camPos.distanceToSquared(this._pos) > 1e4;
    if (!moved && !hoverChanged) return;
    this._pos.copy(camPos);
    this._hover = hovered;

    let hidden = 0;
    let changed = false;
    const hyst = this.hyst;
    for (const it of this.items) {
      const dx = it.cx - camPos.x, dy = it.cy - camPos.y, dz = it.cz - camPos.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      let lv = 0;
      /* 带滞回：已升档时要在更近的距离才降回来，边界上不来回闪 */
      if (it.level >= 1 ? d > this.nearAll - hyst : d > this.nearAll) lv = 1;
      if (this.midAll && (it.level >= 2 ? d > this.midAll - hyst : d > this.midAll)) lv = 2;
      /* 悬停 / 选中的建筑永远全展开 */
      if (it.g === hovered) lv = 0;

      if (lv !== it.level) {
        it.level = lv;
        const tinyOn = lv < 1;
        for (const o of it.tiny) o.visible = tinyOn;
        if (this.midAll && it.mid.length) {
          const midOn = lv < 2;
          for (const o of it.mid) o.visible = midOn;
        }
        changed = true;
      }
      if (lv >= 1) hidden += it.tiny.length;
      if (this.midAll && lv >= 2) hidden += it.mid.length;
    }
    this.hidden = hidden;
    if (changed) this.onChange();
  };

  /** 复位：全部碎件可见（切换 ?detail=0 的对照路径用） */
  DetailLod.prototype.restore = function () {
    for (const it of this.items) {
      it.level = 0;
      for (const o of it.tiny) o.visible = true;
      for (const o of it.mid) o.visible = true;
    }
    this.hidden = 0;
    this._pos.set(1e9, 0, 1e9);
  };

  /** 探针用 */
  DetailLod.prototype.state = function () {
    let level1 = 0, level2 = 0;
    for (const it of this.items) {
      if (it.level === 1) level1++;
      else if (it.level === 2) level2++;
    }
    return {
      enabled: this.enabled, built: this.built, hidden: this.hidden,
      level1: level1, level2: level2,
      nearAll: this.nearAll, midAll: this.midAll
    };
  };

  GG.DetailLod = DetailLod;
})();
