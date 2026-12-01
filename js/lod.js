/* ============================================================
   远景 LOD
   视距拉远时，按 620 米网格把建筑分块，整块换成体量代理：
   每块 2 个 InstancedMesh，替代块内几十上百个 draw call。

   v3.3 E11：代理不再一律「墙盒 + 坡顶」。屋顶 mesh 的实例数翻倍，
   第二组实例专画重檐建筑的副檐（单檐建筑把矩阵压成退化实例），
   瓦色改由 instanceColor 逐建筑给（黄 / 灰 / 蓝），不再按块内多数
   一刀切。两个 mesh 的数量没变，draw call 不变；三角形只多一组
   四棱锥，零随机、零外部素材。

   关键取舍：
   - 原 Group 只用 visible=false 隐藏，**仍留在 REG**。Picker 用 REG
     做射线，所以远景照样点得到、标签与聚焦机位也不受影响；
   - 近景观测（相机到注视点 < nearAll）整块不代理，保持全精度；
     低配档把 nearAll 调小，让代理更早接管；
   - 切换有 90 米滞回，阈值附近不会来回抖；
   - 代理投影并接收阴影：远景宫城整片不投影会比周围亮一截。
   ?lod=0 关闭，用于截图与帧率对照。
   ============================================================ */
(function () {
  const GG = (window.GG = window.GG || {});
  const V3 = THREE.Vector3;

  function LOD(opts) {
    const C = GG.CONFIG.lod || {};
    this.scene = opts.scene;
    this.registry = opts.registry;
    this.onChange = opts.onChange || function () {};
    this.enabled = GG.query.get('lod') !== '0' && C.enabled !== false;
    /* 唯一来源：CONFIG.lod.nearAll 是高档值，低配预设可覆盖 */
    this.nearAll = GG.quality.get('lodNearAll');
    this.farDist = C.farDist == null ? 900 : C.farDist;
    this.hyst = C.hysteresis == null ? 90 : C.hysteresis;
    this.cell = C.cell == null ? 620 : C.cell;
    this.tiers = C.tiers || {};
    this.blocks = [];
    this.farBlocks = 0;
    this.proxyCount = 0;
    this.tierStats = { double: 0, yellow: 0, gray: 0, blue: 0 };
    this._pos = new V3(1e9, 0, 1e9);
    this._box = new THREE.Box3();
    this._dummy = new THREE.Object3D();
    this._col = new THREE.Color();
    this._col2 = new THREE.Color();
    this._mats = new Map();
    if (this.enabled) this._build();
  }

  /** 墙身代理材质：克隆一份并关掉 vertexColors，几何没有 color 属性时才不会发黑 */
  LOD.prototype._mat = function (base) {
    let m = this._mats.get(base.uuid);
    if (!m) {
      m = base.clone();
      m.vertexColors = false;
      m.envMapIntensity = base.envMapIntensity;
      /* 体块没有檐口与院落空隙，同样的材质会比原建筑亮一截；
         压暗 28% 后与周围灰瓦城区的明度关系才对得上 */
      m.color.multiplyScalar(0.72);
      this._mats.set(base.uuid, m);
    }
    return m;
  };

  /** 逐建筑等级判定：只读书签数据与包围盒，不消耗随机数 */
  LOD.prototype._classify = function (it) {
    const T = this.tiers;
    const f = String((it.info && it.info.form) || '');
    const w = it.box.max.x - it.box.min.x;
    const dp = it.box.max.z - it.box.min.z;
    const h = it.box.max.y - it.box.min.y;
    const span = Math.max(w, dp);
    const double = /重檐|双檐|两层檐/.test(f) ||
      (span >= (T.doubleSpan || 26) && h >= 14 && /庑殿|歇山|殿|楼/.test(f));
    let tile = 'yellow';
    if (it.cx > 1400 && it.cz > 2200) tile = 'blue';   // 天坛一带
    else if (it.cat === '城防' || /灰瓦|灰筒瓦|绿琉璃/.test(f)) tile = 'gray';
    return { double: !!double, tile: tile };
  };

  LOD.prototype._build = function () {
    const M = GG.build && GG.build.MAT;
    if (!M || !M.wall || !M.tile) { this.enabled = false; return; }
    const T = this.tiers;
    const tc = T.tile || {};
    const tileColors = {
      yellow: new THREE.Color(tc.yellow == null ? 0xd2a448 : tc.yellow),
      gray: new THREE.Color(tc.gray == null ? 0x797d80 : tc.gray),
      blue: new THREE.Color(tc.blue == null ? 0x3c6c9c : tc.blue)
    };

    /* 分块：按建筑包围盒中心落到网格 */
    const map = new Map();
    for (const g of this.registry) {
      if (!g.userData.isBuilding) continue;
      this._box.setFromObject(g);
      if (this._box.isEmpty() || !isFinite(this._box.min.x)) continue;
      const cx = (this._box.min.x + this._box.max.x) / 2;
      const cy = (this._box.min.y + this._box.max.y) / 2;
      const cz = (this._box.min.z + this._box.max.z) / 2;
      const key = Math.floor(cx / this.cell) + ',' + Math.floor(cz / this.cell);
      let b = map.get(key);
      if (!b) {
        b = { key, x: 0, y: 0, z: 0, n: 0, items: [], proxies: [], far: false,
              tiers: { double: 0, yellow: 0, gray: 0, blue: 0 } };
        map.set(key, b);
      }
      b.x += cx; b.y += cy; b.z += cz; b.n++;
      b.items.push({
        g, box: this._box.clone(), cx, cz,
        cat: (g.userData.info || {}).cat || '',
        info: g.userData.info || null
      });
    }

    const wallGeo = new THREE.BoxGeometry(1, 1, 1);
    const roofGeo = new THREE.ConeGeometry(0.72, 1, 4, 1);
    roofGeo.rotateY(Math.PI / 4);

    /* 屋顶代理用中性材质 + instanceColor 逐实例上瓦色：
       一个 mesh 覆盖黄 / 灰 / 蓝三色，draw call 不会因分色增加。
       保留灰度 bumpMap 让明度关系贴近原瓦面，去掉彩色 map 才能
       让蓝瓦不变脏黄；远景代理的锥面本来也读不出瓦垄。 */
    const roofProxy = M.tile.clone();
    roofProxy.map = null;
    roofProxy.vertexColors = false;
    roofProxy.color.setRGB(0.72, 0.72, 0.72);
    roofProxy.bumpScale = 0.3;
    roofProxy.envMapIntensity = M.tile.envMapIntensity;
    roofProxy.needsUpdate = true;

    const d = this._dummy, col = this._col, col2 = this._col2;
    for (const b of map.values()) {
      b.x /= b.n; b.y /= b.n; b.z /= b.n;

      const wm = new THREE.InstancedMesh(wallGeo, this._mat(M.wall), b.n);
      /* 屋顶实例分两段：[0, n) 主檐、[n, 2n) 副檐（单檐退化为零尺寸） */
      const rm = new THREE.InstancedMesh(roofGeo, roofProxy, b.n * 2);

      b.items.forEach((it, i) => {
        const w = Math.max(1.2, it.box.max.x - it.box.min.x);
        const dp = Math.max(1.2, it.box.max.z - it.box.min.z);
        const h = Math.max(1.2, it.box.max.y - it.box.min.y);
        const y0 = it.box.min.y;
        const tier = this._classify(it);
        b.tiers[tier.tile]++;
        if (tier.double) b.tiers.double++;
        this.tierStats[tier.tile]++;
        if (tier.double) this.tierStats.double++;

        /* 墙身 58% / 屋顶 42%：俯视时黄瓦占比更大，才不会混成一片橙红 */
        d.rotation.set(0, 0, 0);
        d.position.set(it.cx, y0 + h * 0.29, it.cz);
        d.scale.set(w * 0.94, h * 0.58, dp * 0.94);
        d.updateMatrix();
        wm.setMatrixAt(i, d.matrix);

        d.position.set(it.cx, y0 + h * 0.58 + h * 0.21, it.cz);
        d.scale.set(w * 1.16, h * 0.42, dp * 1.16);
        d.updateMatrix();
        rm.setMatrixAt(i, d.matrix);

        /* 副檐：更宽、更扁、略低，读成「重檐」；单檐压成零尺寸实例 */
        if (tier.double) {
          d.position.set(it.cx, y0 + h * 0.58 + h * 0.21 - h * 0.42 * (T.eaveDrop || 0.3), it.cz);
          d.scale.set(w * 1.16 * (T.eaveWide || 1.3), h * 0.42 * (T.eaveFlat || 0.52),
            dp * 1.16 * (T.eaveWide || 1.3));
        } else {
          /* 退化实例落在主檐中心而不是地面：否则实例包围球多出
             从台基到屋脊的一段，阴影视锥会多算一个 draw call。 */
          d.position.set(it.cx, y0 + h * 0.58 + h * 0.21, it.cz);
          d.scale.set(0, 0, 0);
        }
        d.updateMatrix();
        rm.setMatrixAt(b.n + i, d.matrix);

        /* 每块内一点明暗差，避免整块一个色；屋顶按等级逐实例上瓦色 */
        const v = 0.9 + ((i * 37) % 7) / 55;
        col.setRGB(v, v, v * 1.01);
        wm.setColorAt(i, col);
        col.copy(tileColors[tier.tile]).multiplyScalar(v);
        rm.setColorAt(i, col);
        col2.copy(col).multiplyScalar(tier.double ? 0.86 : 1);
        rm.setColorAt(b.n + i, col2);
      });

      for (const m of [wm, rm]) {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
        m.castShadow = true;
        m.receiveShadow = true;
        m.frustumCulled = true;
        m.visible = false;
        m.matrixAutoUpdate = false;
        m.updateMatrix();
        this.scene.add(m);
      }
      b.proxies = [wm, rm];
      this.blocks.push(b);
      this.proxyCount += b.n;
    }
  };

  /**
   * 每帧调用：按相机位置与视距切换块。
   * 位移不足 20 米不重算，减少状态切换次数。
   */
  LOD.prototype.update = function (cameraPos, viewDist) {
    if (!this.enabled || !this.blocks.length) return;
    if (cameraPos.distanceToSquared(this._pos) < 400) return;
    this._pos.copy(cameraPos);

    const nearAll = viewDist < this.nearAll;
    let changed = false;
    let far = 0;
    for (const b of this.blocks) {
      /* 与 nearAll 同口径：块距用三维距离。俯视机位悬在建筑正上方时
         水平距离接近 0，但相机离地近千米，碎件代理同样成立。 */
      const dx = b.x - cameraPos.x, dy = b.y - cameraPos.y, dz = b.z - cameraPos.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      let want = b.far;
      if (nearAll) want = false;
      else if (!want && dist > this.farDist) want = true;
      else if (want && dist < this.farDist - this.hyst) want = false;
      if (want !== b.far) {
        b.far = want;
        /* 用 visible 而不是 scene.remove：六宫这类建筑的几何已经在世界
           坐标里、Group 的 position 是 0，摘出场景后世界变换会丢，
           拾取与标签都会跑到原点。Raycaster 不检查 visible，所以
           visible=false 仍然点得到。 */
        for (const it of b.items) it.g.visible = !want;
        for (const p of b.proxies) p.visible = want;
        changed = true;
      }
      if (b.far) far++;
    }
    this.farBlocks = far;
    if (changed) this.onChange();
  };

  LOD.prototype.stats = function () {
    return {
      enabled: this.enabled,
      blocks: this.blocks.length,
      farBlocks: this.farBlocks,
      proxies: this.proxyCount,
      nearAll: this.nearAll,
      tiers: Object.assign({}, this.tierStats),
      visibleGroups: this.blocks.reduce(
        (n, b) => n + (b.far ? b.proxies.length : b.items.length), 0
      )
    };
  };

  GG.LOD = LOD;
})();
