/* ============================================================
   远景 LOD
   视距拉远时，按 620 米网格把建筑分块，整块换成"墙盒 + 坡顶"的
   体量代理：每块 2 个 InstancedMesh，替代块内几十上百个 draw call。

   关键取舍：
   - 原 Group 只是从场景里摘掉，**仍留在 REG**。Picker 用 REG 做射线，
     所以远景照样点得到、标签与聚焦机位也不受影响；
   - 近景观测（相机到注视点 < nearAll）整块不代理，保持全精度；
   - 切换有 90 米滞回，阈值附近不会来回抖；
   - 代理不投影：远景本来就在阴影视锥之外，摘掉后阴影反而更省。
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
    this.nearAll = C.nearAll == null ? 1200 : C.nearAll;
    this.farDist = C.farDist == null ? 900 : C.farDist;
    this.hyst = C.hysteresis == null ? 90 : C.hysteresis;
    this.cell = C.cell == null ? 620 : C.cell;
    this.blocks = [];
    this.farBlocks = 0;
    this.proxyCount = 0;
    this._pos = new V3(1e9, 0, 1e9);
    this._box = new THREE.Box3();
    this._dummy = new THREE.Object3D();
    this._col = new THREE.Color();
    this._mats = new Map();
    if (this.enabled) this._build();
  }

  /** 代理材质：克隆一份并关掉 vertexColors，几何没有 color 属性时才不会发黑 */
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

  LOD.prototype._build = function () {
    const M = GG.build && GG.build.MAT;
    if (!M || !M.wall || !M.tile) { this.enabled = false; return; }

    /* 分块：按建筑包围盒中心落到网格 */
    const map = new Map();
    for (const g of this.registry) {
      if (!g.userData.isBuilding) continue;
      this._box.setFromObject(g);
      if (this._box.isEmpty() || !isFinite(this._box.min.x)) continue;
      const cx = (this._box.min.x + this._box.max.x) / 2;
      const cz = (this._box.min.z + this._box.max.z) / 2;
      const key = Math.floor(cx / this.cell) + ',' + Math.floor(cz / this.cell);
      let b = map.get(key);
      if (!b) {
        b = { key, x: 0, z: 0, n: 0, items: [], proxies: [], far: false };
        map.set(key, b);
      }
      b.x += cx; b.z += cz; b.n++;
      b.items.push({
        g, box: this._box.clone(), cx, cz,
        cat: (g.userData.info || {}).cat || ''
      });
    }

    const wallGeo = new THREE.BoxGeometry(1, 1, 1);
    const roofGeo = new THREE.ConeGeometry(0.72, 1, 4, 1);
    roofGeo.rotateY(Math.PI / 4);

    const d = this._dummy, col = this._col;
    for (const b of map.values()) {
      b.x /= b.n; b.z /= b.n;

      /* 材质按块内多数建筑定：天坛一带来蓝瓦，城门灰瓦，其余黄琉璃 */
      let blue = 0, gray = 0;
      for (const it of b.items) {
        if (it.cx > 1400 && it.cz > 2200) blue++;
        else if (it.cat === '城防') gray++;
      }
      const roofMat = blue > b.n * 0.5 ? M.tileBlue
        : (gray > b.n * 0.5 ? M.tileGray : M.tile);
      const wm = new THREE.InstancedMesh(wallGeo, this._mat(M.wall), b.n);
      const rm = new THREE.InstancedMesh(roofGeo, this._mat(roofMat), b.n);

      b.items.forEach((it, i) => {
        const w = Math.max(1.2, it.box.max.x - it.box.min.x);
        const dp = Math.max(1.2, it.box.max.z - it.box.min.z);
        const h = Math.max(1.2, it.box.max.y - it.box.min.y);
        const y0 = it.box.min.y;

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

        /* 每块内一点明暗差，避免整块一个色 */
        const v = 0.9 + ((i * 37) % 7) / 55;
        col.setRGB(v, v, v * 1.01);
        wm.setColorAt(i, col);
        rm.setColorAt(i, col);
      });

      for (const m of [wm, rm]) {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
        /* 代理也投影并接收阴影：远景宫城如果整片不投影，会比周围亮一截，
           在 capital 机位一眼能看出"这里被换过"。体块影子远看与檐口影子
           差别不大，但明暗关系必须保住。 */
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
   * 位移不足 20 米不重算，减少 scene.add / remove 的次数。
   */
  LOD.prototype.update = function (cameraPos, viewDist) {
    if (!this.enabled || !this.blocks.length) return;
    if (cameraPos.distanceToSquared(this._pos) < 400) return;
    this._pos.copy(cameraPos);

    const nearAll = viewDist < this.nearAll;
    let changed = false;
    let far = 0;
    for (const b of this.blocks) {
      const dist = Math.hypot(b.x - cameraPos.x, b.z - cameraPos.z);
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
      visibleGroups: this.blocks.reduce(
        (n, b) => n + (b.far ? b.proxies.length : b.items.length), 0
      )
    };
  };

  GG.LOD = LOD;
})();
