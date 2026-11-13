/* ============================================================
   总平面布置 —— 紫禁城
   坐标：X 东西（+东），Z 南北（+南），Y 高度。单位：米
   ============================================================ */
(function () {
  const GG = (window.GG = window.GG || {});
  const B = () => GG.build;
  const G = () => GG.geo;

  const REG = [];

  const INFO = GG.INFO || {};

  function add(scene, g, cfg) {
    g.position.set(cfg.x || 0, cfg.y || 0, cfg.z || 0);
    if (cfg.ry) g.rotation.y = cfg.ry;
    /* 只把有词条的实体挂进索引：没有名字的亭、廊、值房进 REG 会
       变成"点得到但打开是空卡"的幽灵条目，也会拖慢射线检测 */
    if (g.userData.isBuilding && g.userData.info && g.userData.info.name) {
      REG.push(g);
    }
    scene.add(g);
    return g;
  }

  /* 夜窗分级（B14）：主殿窗纸入夜全亮，次要殿宇压暗一成半，
     远看整片宫城才有等级，不再是同样亮的一片格子 */
  const MAIN_WIN = new Set([
    '太和殿', '中和殿', '保和殿', '乾清宫', '坤宁宫',
    '午门', '太和门', '乾清门', '神武门', '东华门', '西华门'
  ]);

  /* 和玺彩画：三大殿与中轴门楼。等级差不在颜色，在檐下那条金线 */
  const HEXI = new Set([
    '太和殿', '中和殿', '保和殿', '乾清宫', '坤宁宫', '交泰殿',
    '太和门', '乾清门', '午门', '神武门', '东华门', '西华门'
  ]);

  function hall(scene, cfg) {
    const info = cfg.info || {};
    const g = GG.build.createHall(Object.assign({}, cfg, {
      info: info,
      dimWin: !MAIN_WIN.has(info.name),
      hexi: HEXI.has(info.name)
    }));
    return add(scene, g, cfg);
  }

  /* ---------------- 六宫院落 ---------------- */
  function courtyard(scene, cfg) {
    const M = GG.build.buildMaterials();
    const group = new THREE.Group();
    const W = cfg.w, D = cfg.d;

    // 院墙
    const wallH = 5.5;
    const t = 1.2;
    const segs = [
      { x: 0, z: -D / 2, len: W, ry: 0 },
      { x: -W / 2, z: 0, len: D, ry: Math.PI / 2 },
      { x: W / 2, z: 0, len: D, ry: Math.PI / 2 }
    ];
    for (const s of segs) {
      const w = new THREE.Mesh(GG.geo.fitUV(new THREE.BoxGeometry(s.len, wallH, t), 0.3, wallH), M.wall);
      w.position.set(s.x, wallH / 2, s.z);
      w.rotation.y = s.ry;
      w.castShadow = true;
      w.receiveShadow = true;
      group.add(w);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(s.len, 0.7, t + 0.8), M.tileCap);
      cap.position.set(s.x, wallH + 0.35, s.z);
      cap.rotation.y = s.ry;
      group.add(cap);
    }
    // 南面墙留院门
    for (const sx of [-1, 1]) {
      const gw = W * 0.32;
      const w = new THREE.Mesh(GG.geo.fitUV(new THREE.BoxGeometry(gw, wallH, t), 0.3, wallH), M.wall);
      w.position.set(sx * (W / 2 - gw / 2), wallH / 2, D / 2);
      w.castShadow = true;
      group.add(w);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(gw, 0.7, t + 0.8), M.tileCap);
      cap.position.set(sx * (W / 2 - gw / 2), wallH + 0.35, D / 2);
      group.add(cap);
    }
    // 院门
    const gate = GG.build.createHall({
      w: W * 0.3, d: 6, h: 5.2, roofH: 3.4, style: 'xieshan',
      tiers: 1, tierH: 0.9, railing: false, stairs: false, eave: 1.4,
      green: cfg.green, info: null
    });
    gate.position.set(0, 0, D / 2);
    group.add(gate);

    // 正殿
    const main = GG.build.createHall({
      w: W * 0.62, d: D * 0.42, h: 7.6, roofH: 5.4,
      style: 'xieshan', tiers: 1, tierH: 1.6, eave: 2.2,
      green: cfg.green, info: cfg.info || {}, plaque: (cfg.info && cfg.info.name) || null,
      dimWin: true
    });
    main.position.set(0, 0, -D * 0.2);
    group.add(main);
    REG.push(main);

    // 东西配殿
    for (const sx of [-1, 1]) {
      const side = GG.build.createHall({
        w: 9, d: 20, h: 5.6, roofH: 4.2, style: 'gable',
        tiers: 1, tierH: 0.9, railing: false, stairs: false, eave: 1.3,
        green: cfg.green, info: null
      });
      side.position.set(sx * W * 0.31, 0, -D * 0.05);
      side.rotation.y = Math.PI / 2;
      group.add(side);
    }

    group.position.set(cfg.x, 0, cfg.z);
    scene.add(group);
    return group;
  }

  /* ---------------- 地面 / 绿化 / 陈设小件 ---------------- */
  // 草坪：宫苑草地，略高于城砖地坪（innerPave 在 0.004）避免共面闪烁
  function lawn(scene, w, d, x, z, y) {
    const m = new THREE.Mesh(
      GG.geo.uvScale(new THREE.PlaneGeometry(w, d),
        Math.max(1, Math.round(w / 7)), Math.max(1, Math.round(d / 7))),
      GG.build.groundMaterial('grass', 0x748a55)
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y == null ? 0.014 : y, z);
    m.receiveShadow = true;
    scene.add(m);
    return m;
  }

  // 甬路：园内浅色步道，压在草坪之上
  function path(scene, w, d, x, z, y) {
    const m = new THREE.Mesh(
      GG.geo.uvScale(new THREE.PlaneGeometry(w, d),
        Math.max(1, Math.round(w / 5)), Math.max(1, Math.round(d / 5))),
      GG.build.groundMaterial('paving', 0xb3ad9d)
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y == null ? 0.024 : y, z);
    m.receiveShadow = true;
    scene.add(m);
    return m;
  }

  // 甬路（南北向一段，自动算长宽）
  function pathNS(scene, len, w, x, z) { return path(scene, w, len, x, z); }

  // 花坛：砖砌池 + 土面 + 几丛花色
  function bed(scene, x, z, r) {
    const M = GG.build.buildMaterials();
    const g = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.BoxGeometry(r * 2, 0.55, r * 2), M.marble);
    rim.position.y = 0.28;
    rim.castShadow = true;
    rim.receiveShadow = true;
    g.add(rim);
    const soil = new THREE.Mesh(
      new THREE.BoxGeometry(r * 2 - 0.3, 0.12, r * 2 - 0.3),
      new THREE.MeshStandardMaterial({ color: 0x4a3a28, roughness: 1 })
    );
    soil.position.y = 0.5;
    g.add(soil);
    const bloom = [];
    const cols = [0xc0453f, 0xd2793a, 0xcfc06a, 0xb8548a];
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * Math.PI * 2, rr = Math.random() * (r - 0.6);
      const fg = GG.geo.xform(new THREE.SphereGeometry(0.34 + Math.random() * 0.2, 6, 5), {
        x: Math.cos(a) * rr, y: 0.78 + Math.random() * 0.22, z: Math.sin(a) * rr,
        sx: 1.2, sy: 0.7
      });
      /* v3.4：四色走顶点色，不拆 merge、不新增 BufferGeometry，
         palaces() 段的几何数量与 Math.random 调用逐位不变。 */
      const c = new THREE.Color(cols[i % cols.length]);
      const vc = new Float32Array(fg.attributes.position.count * 3);
      for (let k = 0; k < fg.attributes.position.count; k++) {
        vc[k * 3] = c.r; vc[k * 3 + 1] = c.g; vc[k * 3 + 2] = c.b;
      }
      fg.setAttribute('color', new THREE.BufferAttribute(vc, 3));
      bloom.push(fg);
    }
    const bm = new THREE.Mesh(GG.geo.merge(bloom),
      new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.9 }));
    g.add(bm);
    g.position.set(x, 0, z);
    scene.add(g);
    return g;
  }

  // 水池：宫苑小水面，配石岸
  function pool(scene, w, d, x, z) {
    const M = GG.build.buildMaterials();
    const g = new THREE.Group();
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x8d887c, roughness: 0.95 });
    for (const sx of [-1, 1]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 0.5, 1.0), rimMat);
      r.position.set(sx * 0, 0.25, sx * (d / 2 + 0.4));
      r.receiveShadow = true;
      g.add(r);
    }
    for (const sx of [-1, 1]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.5, d + 1.2), rimMat);
      r.position.set(sx * (w / 2 + 0.4), 0.25, 0);
      r.receiveShadow = true;
      g.add(r);
    }
    const wm = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M.water);
    wm.rotation.x = -Math.PI / 2;
    wm.position.y = 0.1;
    g.add(wm);
    g.position.set(x, 0, z);
    scene.add(g);
    return g;
  }

  // 铜狮：基座 + 蹲身 + 卷毛头（比简化方盒耐看）
  function lion(scene, x, z, ry) {
    const M = GG.build.buildMaterials();
    const g = new THREE.Group();
    const parts = [];
    parts.push(GG.geo.box(3.0, 1.5, 4.2, { y: 0.75 }));                     // 须弥座
    parts.push(GG.geo.box(2.4, 0.9, 1.0, { y: 1.9, z: -1.2 }));             // 后胯
    parts.push(GG.geo.xform(new THREE.SphereGeometry(1.15, 10, 8), { y: 2.35, z: -0.4, sy: 0.95 }));
    parts.push(GG.geo.xform(new THREE.SphereGeometry(0.78, 10, 8), { y: 3.05, z: 0.7, sx: 0.92, sz: 0.85 })); // 头
    parts.push(GG.geo.box(1.5, 0.9, 1.7, { y: 3.3, z: 1.35 }));             // 鬃毛
    for (const sx of [-1, 1]) {
      parts.push(GG.geo.box(0.5, 2.2, 0.55, { x: sx * 0.62, y: 2.1, z: 1.15 })); // 前腿
    }
    const m = new THREE.Mesh(GG.geo.merge(parts), M.bronze);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    g.position.set(x, 0, z);
    if (ry) g.rotation.y = ry;
    scene.add(g);
    return g;
  }

  /* 汉白玉石狮：天安门、大清门前的那几对。比铜狮小一号，连座通高约 2.4 m。
     宫门前的石狮是汉白玉，不是铜的 —— 铜狮只在太和门、太和殿前。 */
  function shishi(scene, x, z, ry) {
    const M = GG.build.buildMaterials();
    const g = new THREE.Group();
    const parts = [];
    parts.push(GG.geo.box(1.9, 0.95, 2.6, { y: 0.48 }));              // 须弥座
    parts.push(GG.geo.box(1.5, 0.55, 0.62, { y: 1.2, z: -0.72 }));    // 后胯
    parts.push(GG.geo.xform(new THREE.SphereGeometry(0.7, 10, 8), { y: 1.5, z: -0.24, sy: 0.95 }));
    parts.push(GG.geo.xform(new THREE.SphereGeometry(0.47, 10, 8), { y: 1.92, z: 0.42, sx: 0.92, sz: 0.85 }));
    parts.push(GG.geo.box(0.9, 0.55, 1.0, { y: 2.06, z: 0.8 }));      // 鬃毛
    for (const sx of [-1, 1]) {
      parts.push(GG.geo.box(0.3, 1.35, 0.34, { x: sx * 0.37, y: 1.35, z: 0.7 }));
    }
    const m = new THREE.Mesh(GG.geo.merge(parts), M.marble);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    g.position.set(x, 0, z);
    if (ry) g.rotation.y = ry;
    scene.add(g);
    return g;
  }

  // 假山：多面体碎石堆
  function rockery(scene, x, z, count, spread, yBase) {
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x5c564c, roughness: 1, flatShading: true });
    const rs = [];
    for (let i = 0; i < count; i++) {
      const r = 1.6 + Math.random() * (spread * 0.5);
      rs.push(GG.geo.xform(new THREE.DodecahedronGeometry(r, 0), {
        x: (Math.random() - 0.5) * spread,
        y: (yBase || 2) + Math.random() * (spread * 0.45),
        z: (Math.random() - 0.5) * spread * 0.8,
        ry: Math.random() * 3, sx: 1.15, sy: 0.72
      }));
    }
    const m = new THREE.Mesh(GG.geo.merge(rs), rockMat);
    m.position.set(x, 0, z);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
    return m;
  }

  // 一段院墙（两端带瓦顶，随调用摆放）；ry = 0 时沿 X 向
  // v3.4：t 可选。接皇城墙的段落必须传皇城规格 3.2 m，不能沿用院墙的 1.2 m。
  function wallRun(scene, len, x, z, ry, h, t) {
    const w = GG.build.createWall({ length: len, h: h || 5.5, t: t || 1.2 });
    w.position.set(x, 0, z);
    w.rotation.y = ry || 0;
    scene.add(w);
    return w;
  }

  // 围合一座矩形院落：北、东、西三面整墙，南面留出门洞
  function wallBox(scene, cx, cz, w, d, h, gateW) {
    wallRun(scene, w, cx, cz - d / 2, 0, h);
    wallRun(scene, d, cx - w / 2, cz, Math.PI / 2, h);
    wallRun(scene, d, cx + w / 2, cz, Math.PI / 2, h);
    const gw = gateW || 0;
    const seg = (w - gw) / 2;
    wallRun(scene, seg, cx - gw / 2 - seg / 2, cz + d / 2, 0, h);
    wallRun(scene, seg, cx + gw / 2 + seg / 2, cz + d / 2, 0, h);
  }

  // 院内地面：比城砖地坪略亮，把院落"铺"出来（材质全局共享，密度写进 UV）
  function yardPave(scene, w, d, x, z, y) {
    const m = new THREE.Mesh(
      GG.geo.uvScale(new THREE.PlaneGeometry(w, d),
        Math.max(1, Math.round(w / 6)), Math.max(1, Math.round(d / 6))),
      GG.build.groundMaterial('paving', 0xa29c8e)
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y == null ? 0.012 : y, z);
    m.receiveShadow = true;
    scene.add(m);
    return m;
  }

  /* ============================================================
     主入口：布置整个紫禁城
     ============================================================ */
  /* ============================================================
     主入口：布置整个紫禁城
     step(pct, label)：可选的进度回调；各段之间让出主线程一帧，
     加载条不再假跑，进度反映真实工作量。?seed=1 的随机流不受影响
     （让出不消耗 Math.random）。
     ============================================================ */
  GG.layout = async function (scene, step) {
    const M = GG.build.buildMaterials();   // 首次调用生成全部程序化贴图
    const t = GG.getTextures();
    window.__mark && window.__mark('layout-start');
    REG.length = 0;
    const tick = async (pct) => { if (step) step(pct); await new Promise((r) => setTimeout(r, 16)); };

    const HALL = (o) => hall(scene, o);

    /* v3.4：东西六宫院心坐标的唯一来源。scatterLayer() 的院内树位与
       layout 尾部的院内铺装 / 盆花 / 铜缸共用这一份，别再各写一套。 */
    const SIX_COURTS = [
      [150, -150], [150, -212], [150, -274], [224, -150], [224, -212], [224, -274],
      [-150, -150], [-150, -212], [-150, -274], [-224, -150], [-224, -212], [-224, -274]
    ];

    /* ---------- 地面（材质全局共享，平铺密度写进几何 UV） ----------
       视野扩到京师全城（约 8×7 km）后，地平线必须后退到 15 km 外，
       否则远山会压在外城城墙上。 */
    const ground = new THREE.Mesh(
      GG.geo.uvScale(new THREE.PlaneGeometry(30000, 30000), 1200, 1200),
      GG.build.groundMaterial('ground', 0x7d8163, 1)
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -2.2;
    ground.receiveShadow = true;
    scene.add(ground);
    window.__mark && window.__mark('ground');

    /* ---------- 远山：收束地平线，避免大地平面边缘露白 ----------
       底半径大、峰高矮，山脊才平缓；原来 420~1040 半径配 80~230 峰高，
       山形接近半球，远看像一排气球。改成宽底矮峰后是连绵山脊。
       随机调用次数保持不变，?seed=1 的树 / 散布位置不漂移。 */
    const hills = [];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + Math.random() * 0.2;
      const rr = 7500 + Math.random() * 3000;
      const hx = Math.cos(a) * rr;
      const hz = Math.sin(a) * rr * 1.15;
      const base = 1200 + Math.random() * 1000;
      const hh = 120 + Math.random() * 160;
      const g = new THREE.SphereGeometry(base, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);
      g.scale(1, hh / base, 0.78 + Math.random() * 0.46);
      hills.push(GG.geo.xform(g, { x: hx, y: -8, z: hz, ry: Math.random() * 3 }));
    }
    const hillRing = new THREE.Mesh(
      GG.geo.merge(hills),
      new THREE.MeshStandardMaterial({ color: 0x57614d, roughness: 1 })
    );
    scene.add(hillRing);
    window.__mark && window.__mark('hillRing');

    /* 城外地坪：整片灰砖 */
    const innerPave = new THREE.Mesh(
      GG.geo.uvScale(new THREE.PlaneGeometry(748, 958), 66, 84),
      GG.build.groundMaterial('paving', 0x8a8880)
    );
    innerPave.rotation.x = -Math.PI / 2;
    innerPave.position.y = 0.004;
    innerPave.receiveShadow = true;
    scene.add(innerPave);

    /* 南面城根到护城河之间的地坪：护城河内沿退到 z=574 以后，
       宫城地坪（±479）到河边留出近百米没铺装，露出的是一层草绿底色。
       补一条 100 m 宽的砖地，把这段"河岸"接上。 */
    {
      const apron = new THREE.Mesh(
        GG.geo.uvScale(new THREE.PlaneGeometry(780, 100), 70, 9),
        GG.build.groundMaterial('paving', 0x8a8880)
      );
      apron.rotation.x = -Math.PI / 2;
      apron.position.set(0, 0.003, 529);
      apron.receiveShadow = true;
      scene.add(apron);
    }

    /* 中轴铺装带 */
    const pave = new THREE.Mesh(
      GG.geo.uvScale(new THREE.PlaneGeometry(230, 940), 40, 160),
      GG.build.groundMaterial('paving', 0x9a968b)
    );
    pave.rotation.x = -Math.PI / 2;
    pave.position.set(0, 0.02, 0);
    pave.receiveShadow = true;
    scene.add(pave);

    /* 侧路铺装 */
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(
        GG.geo.uvScale(new THREE.PlaneGeometry(280, 640), 30, 30),
        GG.build.groundMaterial('paving', 0x8c887d)
      );
      p.rotation.x = -Math.PI / 2;
      p.position.set(sx * 250, 0.01, -120);
      p.receiveShadow = true;
      scene.add(p);
    }

    /* ---------- 三台（三大殿共用的三层须弥座） ---------- */
    const TAI_Z = 65, TAI_L = 236, TAI_W = 122, TAI_H = 8.1;
    const STAIR_S_W = 26, STAIR_N_W = 20;
    /* 三台的真实平面是"工"字形：太和殿与保和殿两段宽出，中和殿一段收进。
       122 × 236 的整矩形是 28 792 m²，束腰两侧各收进 22 m 之后约 2.5 万 m²，
       与实测一致。只做矩形的话，从丹陛上看就是一块大白板，
       三大殿的体量差一点也读不出来。 */
    const WAIST = { z0: -36, z1: 34, inset: 22 };
    /* 第 i 层（0 = 最下层）的轮廓：台基本体在 geo 里按比例收，
       栏杆与螭首要吃同一套数，否则束腰处的望柱会悬在空中 */
    const tierShape = (i) => {
      const w = TAI_W - i * 2.6 + 0.4;
      const l = TAI_L - i * 2.6 + 0.4;
      return {
        w, l, hw: w / 2, hd: l / 2,
        inset: WAIST.inset * (w / TAI_W),
        z0: WAIST.z0 * (l / TAI_L),
        z1: WAIST.z1 * (l / TAI_L)
      };
    };
    const t3 = GG.geo.terraceGeometry(TAI_W, TAI_L, TAI_H, 3, true, { waistCut: WAIST });
    const taiMesh = new THREE.Mesh(t3.geo, M.stone);
    taiMesh.position.set(0, 0, TAI_Z);
    taiMesh.castShadow = true;
    taiMesh.receiveShadow = true;
    scene.add(taiMesh);

    // 三台栏杆（每层，南 / 北面给大台阶留出上口；束腰处跟着轮廓拐进去）
    const tierRail = (i, gapS, gapN) => {
      const s = tierShape(i);
      const { hw, hd, inset, z0, z1 } = s;
      const gs = Math.min(gapS, s.w - 1) / 2;
      const gn = Math.min(gapN, s.w - 1) / 2;
      return {
        runs: [
          [[-hw, hd], [-gs, hd]], [[gs, hd], [hw, hd]],
          [[hw, hd], [hw, z1]], [[hw, z1], [hw - inset, z1]],
          [[hw - inset, z1], [hw - inset, z0]], [[hw - inset, z0], [hw, z0]],
          [[hw, z0], [hw, -hd]], [[hw, -hd], [gn, -hd]],
          [[-gn, -hd], [-hw, -hd]], [[-hw, -hd], [-hw, z0]],
          [[-hw, z0], [-hw + inset, z0]], [[-hw + inset, z0], [-hw + inset, z1]],
          [[-hw + inset, z1], [-hw, z1]], [[-hw, z1], [-hw, hd]]
        ],
        posts: [[-gs, hd], [gs, hd], [-gn, -hd], [gn, -hd]]
      };
    };
    for (let i = 0; i < 3; i++) {
      const s = tierShape(i);
      const rail = GG.geo.railingGeometry(s.w, s.l, 1.1, 1.0, null,
        tierRail(i, STAIR_S_W + 1.2, STAIR_N_W + 1.2));
      const rm = new THREE.Mesh(rail, M.marble);
      rm.position.set(0, TAI_H * ((i + 1) / 3) - 0.02, TAI_Z);
      rm.castShadow = true;
      rm.receiveShadow = true;
      scene.add(rm);
    }
    // 三台南面大台阶（御路）
    const bigStair = GG.geo.stairsGeometry(STAIR_S_W, TAI_H, 36, 12, 's');
    const bs = new THREE.Mesh(bigStair, M.stone);
    bs.position.set(0, 0, TAI_Z + TAI_L / 2 - 0.4);
    bs.castShadow = true;
    bs.receiveShadow = true;
    scene.add(bs);
    // 北面台阶
    const bStair = GG.geo.stairsGeometry(STAIR_N_W, TAI_H, 36, 9, 's');
    const bsm = new THREE.Mesh(bStair, M.stone);
    bsm.position.set(0, 0, TAI_Z - TAI_L / 2 + 0.4);
    bsm.rotation.y = Math.PI;
    bsm.castShadow = true;
    bsm.receiveShadow = true;
    scene.add(bsm);

    /* 束腰两侧的东西踏跺：中和殿一段收进 22 m 之后，束腰的侧面是
       一堵 8.1 m 高的白墙，没有上下口就成了死面。真实三台在
       中和殿东西两侧各有踏跺，这里补上。 */
    for (const sx of [-1, 1]) {
      const sd = GG.geo.stairsGeometry(14, TAI_H, 30, 9, 's');
      const sm = new THREE.Mesh(sd, M.stone);
      sm.position.set(sx * (TAI_W / 2 - WAIST.inset + 0.2), 0, 66);
      sm.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      sm.castShadow = true;
      sm.receiveShadow = true;
      scene.add(sm);
    }

    /* 台阶两侧的望柱与扶手：栏杆在台阶上口断开以后，如果台阶两侧
       没有栏板接住，那个缺口就只是一个豁口。 */
    (function stairRails() {
      const parts = [];
      const addRun = (w, depth, zTop, dir) => {
        const ang = Math.atan2(TAI_H, depth);
        const slope = Math.hypot(TAI_H, depth);
        for (const sx of [-1, 1]) {
          const x = sx * (w / 2 + 0.72);
          const n = 12;
          for (let k = 0; k <= n; k++) {
            const t = k / n;
            const y = TAI_H * (1 - t);
            const z = zTop + dir * depth * t;
            parts.push(GG.geo.box(0.28, 1.0, 0.28, { x, y: y + 0.5, z }));
            parts.push(GG.geo.box(0.4, 0.12, 0.4, { x, y: y + 1.05, z }));
            parts.push(GG.geo.box(0.46, 0.16, 0.46, { x, y: y + 0.08, z }));
          }
          parts.push(GG.geo.box(0.22, 0.16, slope + 0.4, {
            x, y: TAI_H / 2 + 0.62, z: zTop + dir * depth / 2,
            rx: dir > 0 ? ang : -ang
          }));
          parts.push(GG.geo.box(0.3, 0.12, slope + 0.4, {
            x, y: TAI_H / 2 + 0.48, z: zTop + dir * depth / 2,
            rx: dir > 0 ? ang : -ang
          }));
        }
      };
      addRun(STAIR_S_W, 12, TAI_Z + TAI_L / 2 - 0.4, 1);
      addRun(STAIR_N_W, 9, TAI_Z - TAI_L / 2 + 0.4, -1);
      const m = new THREE.Mesh(GG.geo.merge(parts), M.marble);
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
    })();

    /* ---------- 三台螭首 ----------
       每层须弥座外沿的汉白玉排水龙头，紫禁城三台共有 1142 只。
       没有它，台基边缘就是一条干净的白线；有了它，台基才有"层层叠起"的分量。
       v2.8 起沿工字形轮廓铺：按原矩形四边铺的话，束腰那一段的螭首会浮在空气里。 */
    {
      const spouts = [];
      const step = 3.4;
      const spoutAt = (x, z, nx, nz, y) => {
        const onZ = Math.abs(nz) >= Math.abs(nx);      // 南北面 / 东西面
        const out = onZ ? Math.sign(nz) : Math.sign(nx);
        spouts.push(onZ
          ? GG.geo.box(0.5, 0.36, 1.15, { x, y, z })
          : GG.geo.box(1.15, 0.36, 0.5, { x, y, z }));
        const hx = onZ ? x : x + out * 0.64;
        const hz = onZ ? z + out * 0.64 : z;
        spouts.push(onZ
          ? GG.geo.box(0.36, 0.32, 0.46, { x: hx, y: y + 0.02, z: hz })
          : GG.geo.box(0.46, 0.32, 0.36, { x: hx, y: y + 0.02, z: hz }));
        const sx2 = onZ ? x : x + out * 0.84;
        const sz2 = onZ ? z + out * 0.84 : z;
        spouts.push(onZ
          ? GG.geo.box(0.22, 0.18, 0.3, { x: sx2, y: y - 0.03, z: sz2 })
          : GG.geo.box(0.3, 0.18, 0.22, { x: sx2, y: y - 0.03, z: sz2 }));
        // 龙角：两只小翘角，远看是一排带角的兽头
        for (const k of [-1, 1]) {
          spouts.push(GG.geo.xform(new THREE.CylinderGeometry(0.025, 0.06, 0.2, 4), {
            x: onZ ? x + k * 0.13 : hx,
            y: y + 0.19,
            z: onZ ? hz : z + k * 0.13
          }));
        }
      };
      for (let i = 0; i < 3; i++) {
        const s = tierShape(i);
        const y = TAI_H * ((i + 1) / 3) - 0.52;
        const pl = GG.geo.terracePath(s.hw, s.hd, s.inset, s.z0, s.z1);
        for (let k = 0; k < pl.length; k++) {
          const a = pl[k], b = pl[(k + 1) % pl.length];
          const dx = b[0] - a[0], dz = b[1] - a[1];
          const len = Math.hypot(dx, dz);
          if (len < 0.6) continue;
          // 闭合折线按"南→东→北→西"走，外法向是方向向量顺时针转 90°
          const nx = -dz / len, nz = dx / len;
          const n = Math.max(1, Math.round(len / step));
          for (let m = 0; m < n; m++) {
            const t = (m + 0.5) / n;
            const px = a[0] + (b[0] - a[0]) * t + nx * 0.22;
            const pz = a[1] + (b[1] - a[1]) * t + nz * 0.22;
            spoutAt(px, TAI_Z + pz, nx, nz, y);
          }
        }
      }
      const sm = new THREE.Mesh(GG.geo.merge(spouts), M.marble);
      sm.castShadow = true;
      sm.receiveShadow = true;
      scene.add(sm);
    }

    /* ---------- 内金水河 & 金水桥 ----------
       真实的内金水河不是一条平滑曲线：它由若干直段与折角勾成，两帮是
       条石砌的河岸，水面低于地面。旧版用一根压扁的 TubeGeometry 直接
       铺在地面上，远看是一条蓝带子，走近既没有岸也没有深度 —— 太和门
       广场的"平"有一半是这条河造成的。
       改成"直段 + 折角 + 双帮条石河岸"：水面 0.3 m，河帮 0.92 m，
       从人视高度能看见两道石岸夹着一道水。 */
    const riverPts = [
      [-112, 355], [-100, 352], [-52, 339], [52, 339], [100, 352], [112, 355]
    ];
    const RIVER_HW = 6.4;                 // 河身半宽（真实约 6~7 m）
    const BANK_W = 1.1, BANK_H = 0.62;
    const riverSegs = [];
    for (let i = 0; i < riverPts.length - 1; i++) {
      const [x0, z0] = riverPts[i];
      const [x1, z1] = riverPts[i + 1];
      const dx = x1 - x0, dz = z1 - z0;
      riverSegs.push({
        x0, z0, dx, dz,
        mx: (x0 + x1) / 2, mz: (z0 + z1) / 2,
        len: Math.hypot(dx, dz), ang: Math.atan2(dx, dz)
      });
    }
    /* 桥要落在河心上：按机位给出给定 x 处的河心 z */
    const riverZAt = (x) => {
      for (const s of riverSegs) {
        const lo = Math.min(s.x0, s.x0 + s.dx), hi = Math.max(s.x0, s.x0 + s.dx);
        if (Math.abs(s.dx) > 0.001 && x >= lo - 0.01 && x <= hi + 0.01) {
          return s.z0 + ((x - s.x0) / s.dx) * s.dz;
        }
      }
      return 348;
    };
    {
      const waterParts = [], bankParts = [], floorParts = [];
      for (const s of riverSegs) {
        waterParts.push(GG.geo.box(RIVER_HW * 2, 0.16, s.len + 0.6, {
          x: s.mx, y: 0.22, z: s.mz, ry: s.ang
        }));
        floorParts.push(GG.geo.box(RIVER_HW * 2 + BANK_W * 2, 0.12, s.len + 0.6, {
          x: s.mx, y: 0.06, z: s.mz, ry: s.ang
        }));
        for (const sx of [-1, 1]) {
          const off = sx * (RIVER_HW + BANK_W / 2);
          bankParts.push(GG.geo.box(BANK_W, BANK_H, s.len + 0.6, {
            x: s.mx + Math.cos(s.ang) * off,
            y: BANK_H / 2,
            z: s.mz - Math.sin(s.ang) * off,
            ry: s.ang
          }));
        }
      }
      const fm = new THREE.Mesh(GG.geo.merge(floorParts), M.darkStone);
      fm.receiveShadow = true;
      scene.add(fm);
      const wm = new THREE.Mesh(GG.geo.merge(waterParts), M.water);
      wm.receiveShadow = true;
      scene.add(wm);
      const bm = new THREE.Mesh(GG.geo.merge(bankParts), M.stone);
      bm.castShadow = true;
      bm.receiveShadow = true;
      scene.add(bm);
      /* 折角处的角石：两段河帮相交会留一个楔形缺口，压一块方石补上 */
      const cornerParts = [];
      for (let i = 1; i < riverPts.length - 1; i++) {
        const [cx, cz] = riverPts[i];
        cornerParts.push(GG.geo.box(BANK_W + 0.5, BANK_H, BANK_W + 0.5, {
          x: cx, y: BANK_H / 2, z: cz
        }));
      }
      const cm = new THREE.Mesh(GG.geo.merge(cornerParts), M.stone);
      cm.castShadow = true;
      scene.add(cm);
    }

    // 五座金水桥（中为御路桥，两侧王公桥、品级桥，宽度依次递减）
    /* 桥栏：望柱 + 栏板。旧版是两道实心方块，凑近像两块挡板；
       金水桥的汉白玉栏杆是这片广场唯一能走近看细部的石活。
       桥面同时也压薄了：1.5 m 厚的整块白板横在河上，读起来像挡水墙。 */
    const DECK_Y = 1.15, DECK_H = 0.6;
    const bridgeRail = (bx, cz, bw) => {
      const len = 17, y0 = DECK_Y + DECK_H / 2;
      const posts = [], panels = [];
      const n = 7;
      for (const sx of [-1, 1]) {
        const rx = bx + sx * (bw / 2 - 0.18);
        for (let i = 0; i <= n; i++) {
          const rz = cz - len / 2 + (len * i) / n;
          posts.push(GG.geo.box(0.34, 1.0, 0.34, { x: rx, y: y0 + 0.5, z: rz }));
          posts.push(GG.geo.box(0.44, 0.08, 0.44, { x: rx, y: y0 + 1.04, z: rz }));
          posts.push(GG.geo.xform(new THREE.CylinderGeometry(0.13, 0.2, 0.24, 4), {
            x: rx, y: y0 + 1.2, z: rz, ry: Math.PI / 4
          }));
          if (i < n) {
            const seg = len / n - 0.42;
            const pz = rz + len / (2 * n);
            panels.push(GG.geo.box(seg, 0.12, 0.3, { x: rx, y: y0 + 0.06, z: pz }));
            panels.push(GG.geo.box(seg, 0.58, 0.16, { x: rx, y: y0 + 0.52, z: pz }));
            panels.push(GG.geo.box(seg, 0.12, 0.3, { x: rx, y: y0 + 0.98, z: pz }));
          }
        }
      }
      const pm = new THREE.Mesh(GG.geo.merge(posts), M.marble);
      pm.castShadow = true;
      pm.receiveShadow = true;
      scene.add(pm);
      const sm = new THREE.Mesh(GG.geo.merge(panels), M.marble);
      sm.castShadow = true;
      sm.receiveShadow = true;
      scene.add(sm);
    };
    const bridgeX = [-72, -36, 0, 36, 72];
    const bridgeW = [7, 9.5, 13, 9.5, 7];
    bridgeX.forEach((bx, i) => {
      const bw = bridgeW[i];
      const bz = riverZAt(bx);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(bw, DECK_H, 17), M.marble);
      deck.position.set(bx, DECK_Y, bz);
      deck.castShadow = true;
      deck.receiveShadow = true;
      scene.add(deck);
      bridgeRail(bx, bz, bw);
    });


    /* 跨段共享量：由分段函数赋值，后续段读取 */
    let GARDEN_Z, HILL, hillY;

    /* ===== 前朝与两翼 ===== */
    function frontCourt() {
      /* ================= 中轴建筑 ================= */

      // 午门：凹字形城台 + 正楼 + 四座阙亭，即"五凤楼"
      /* 平面是个朝南开口的凹：主体城台横在中轴，两翼向南伸出，
         正楼压在主体上，四座重檐攒尖阙亭立在两翼两端与根部。
         之前是普通的矩形门楼，正面看不到那个"凹"，五凤楼就没了。 */
      (function buildWumen() {
        const g = new THREE.Group();
        const H = 12.5;
        const mainW = 100, mainD = 34;
        const wingW = 26, wingD = 44;
        const addBox = (w, d, cx, cz, h, mat) => {
          const m = new THREE.Mesh(GG.geo.fitUV(new THREE.BoxGeometry(w, h, d), 0.2, h), mat);
          m.position.set(cx, h / 2, cz);
          m.castShadow = true;
          m.receiveShadow = true;
          g.add(m);
          /* 须弥座：城台不直接落地，底下压一道汉白玉台基 */
          const plinth = new THREE.Mesh(
            GG.geo.fitUV(new THREE.BoxGeometry(w + 1.7, 1.15, d + 1.7), 0.3, 1.15), M.stone
          );
          plinth.position.set(cx, 0.575, cz);
          plinth.castShadow = true;
          plinth.receiveShadow = true;
          g.add(plinth);
          return m;
        };
        /* 城台主体 + 两翼 */
        addBox(mainW, mainD, 0, 0, H, M.wall);
        for (const sx of [-1, 1]) {
          addBox(wingW, wingD, sx * (mainW / 2 - wingW / 2), mainD / 2 + wingD / 2, H, M.wall);
        }
        /* 城台压顶：石台面 + 黄琉璃瓦走边 + 宇墙 */
        const capAt = (w, d, cx, cz) => {
          const slab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 0.42, d + 0.7), M.stone);
          slab.position.set(cx, H + 0.21, cz);
          slab.receiveShadow = true;
          g.add(slab);
          const rim = [];
          for (const sz of [-1, 1]) {
            rim.push(GG.geo.box(w + 0.9, 0.34, 0.62, { x: cx, y: H + 0.58, z: cz + sz * (d / 2 + 0.2) }));
            rim.push(GG.geo.box(0.62, 0.34, d + 0.9, { x: cx + sz * (w / 2 + 0.2), y: H + 0.58, z: cz }));
          }
          const rm = new THREE.Mesh(GG.geo.merge(rim), M.tileCapYellow);
          rm.castShadow = true;
          g.add(rm);

          /* 宇墙：城台顶四周的低矮女墙，顶压黄琉璃瓦 */
          const pw = [];
          for (const sz of [-1, 1]) {
            pw.push(GG.geo.box(w, 1.05, 0.4, { x: cx, y: H + 0.95, z: cz + sz * (d / 2 - 0.2) }));
            pw.push(GG.geo.box(0.4, 1.05, d, { x: cx + sz * (w / 2 - 0.2), y: H + 0.95, z: cz }));
          }
          /* v3.4：城台顶是汉白玉栏板，不是红墙女墙，也不做品字垛
             （《紫禁城的城》：堞墙与品字垛只属于城垣顶）。 */
          const pm = new THREE.Mesh(GG.geo.merge(pw), M.marble);
          pm.castShadow = true;
          g.add(pm);
          const pc = [];
          for (const sz of [-1, 1]) {
            pc.push(GG.geo.box(w + 0.5, 0.24, 0.78, { x: cx, y: H + 1.6, z: cz + sz * (d / 2 - 0.2) }));
            pc.push(GG.geo.box(0.78, 0.24, d + 0.5, { x: cx + sz * (w / 2 - 0.2), y: H + 1.6, z: cz }));
          }
          const pcm = new THREE.Mesh(GG.geo.merge(pc), M.stone);
          pcm.castShadow = true;
          g.add(pcm);
        };
        capAt(mainW, mainD, 0, 0);
        for (const sx of [-1, 1]) {
          capAt(wingW, wingD, sx * (mainW / 2 - wingW / 2), mainD / 2 + wingD / 2);
        }

        /* 门洞：主体南面三间，两翼内侧各一间（明三暗五） */
        const door = (w, h, x, z, ry) => {
          const dk = new THREE.Mesh(
            new THREE.PlaneGeometry(w, h),
            new THREE.MeshStandardMaterial({ color: 0x1a0f0a, roughness: 1 })
          );
          dk.position.set(x, h / 2, z);
          dk.rotation.y = ry;
          g.add(dk);
          const arch = new THREE.Mesh(
            new THREE.RingGeometry(w * 0.5, w * 0.63, 14, 1, 0, Math.PI), M.stone
          );
          arch.position.set(x, h, z);
          arch.rotation.y = ry;
          g.add(arch);
        };
        const doorH = H * 0.66;
        for (let i = -1; i <= 1; i++) {
          const w = i === 0 ? 9.5 : 7.4;
          door(w, doorH, i * 22, mainD / 2 + 0.06, 0);
        }
        for (const sx of [-1, 1]) {
          door(6.2, doorH * 0.9, sx * (mainW / 2 - wingW) + sx * 0.06,
            mainD / 2 + wingD * 0.5, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
        }

        /* 正楼：重檐庑殿，面阔九间 */
        const main = GG.build.createHall({
          w: 62, d: 24, h: 13, roofH: 10, style: 'hip', double: true,
          tiers: 0, stairs: false, eave: 2.9, hexi: true,
          info: INFO.wumen, plaque: '午门'
        });
        main.position.set(0, H + 0.4, -4);
        g.add(main);

        /* 四座阙亭：重檐攒尖，压在两翼的根部与南端 */
        for (const sx of [-1, 1]) {
          for (const cz of [mainD / 2 + 6, mainD / 2 + wingD - 8]) {
            const p = GG.build.createPavilion({
              w: 13, h: 5.2, roofH: 4.8, tiers: 2, info: null
            });
            p.position.set(sx * (mainW / 2 - wingW / 2), H + 0.4, cz);
            g.add(p);
          }
        }

        /* 雁翅楼：两翼城台上各一道长庑，把同侧的两座阙亭连起来。
           《国朝宫史》"左、右两掖明廊各三间，折向南建廊庑 13 间连至四隅，
           四隅各建一重檐四脊攒尖顶方亭，亭间连以长庑"。
           旧版两翼只有光城台加两座小亭，远看五凤楼只有"五凤"没有"楼"。
           城台进深 44 m，两亭之间只剩 17 m，做不满 13 间，取 18 m 通长
           连房 —— 比例上仍是"亭—庑—亭"，不做逐间考订。 */
        for (const sx of [-1, 1]) {
          const gal = GG.build.createCorridor({
            length: 18, depth: 9, h: 4.2, roofH: 3.4, info: null
          });
          gal.position.set(sx * (mainW / 2 - wingW / 2), H + 0.4, mainD / 2 + 22);
          gal.rotation.y = Math.PI / 2;
          g.add(gal);
        }

        /* v3.4：内侧登城马道。故宫博物院《紫禁城的城》记「午门内侧城台
           左、右各有 3 段三折马道」；这里按模型体量折成左右各一道斜坡
           示意，不做逐段考订 —— 有马道，城台才和两侧城墙连成一条线。 */
        for (const sx of [-1, 1]) {
          const rp = GG.build.createRamp({ w: 6, len: 26, rise: H });
          rp.position.set(sx * 32, 0, -mainD / 2 - 12);
          rp.rotation.y = Math.PI;   // 高端朝南抵住城台北面
          g.add(rp);
        }

        /* 整体南移 33 m：城台南面要对上宫城南墙（z=480），两翼伸到
           z≈524。旧版停在 430，午门与宫城墙之间留了一段 33 m 的错位，
           从太和门广场南望，午门和城墙是两截。 */
        g.position.set(0, 0, 493);
        g.userData.info = INFO.wumen;
        g.userData.isBuilding = true;
        g.userData.labelY = H + 26;
        g.userData.pickRadius = 56;
        REG.push(g);
        scene.add(g);
      })();

      // 太和门
      HALL({
        x: 0, z: 302, ry: 0, info: INFO.taihemen, plaque: '太和门',
        w: 42, d: 17, h: 10.5, roofH: 9, style: 'xieshan', double: true,
        tiers: 2, tierH: 2.0, eave: 2.6
      });

      // 太和殿（位于三台之上）
      /* 面阔十一间 → 檐柱 12 根，柱距 63.96/11 ≈ 5.8 m。
         走兽十只是全国孤例（其余最高九只），单列。
         殿身直接坐在三台上，只有一道 0.6 m 的台基；
         原来那道 2.4 m 的"月台"把殿身埋了 1.4 m，殿看着矮了一截。 */
      const thd = HALL({
        x: 0, y: TAI_H, z: 140, info: INFO.taihedian, plaque: '建极绥猷',
        w: 64, d: 37, h: 15.2, roofH: 7.9, style: 'hip', double: true,
        tiers: 1, tierH: 0.6, railing: false, eave: 3.0, colStep: 5.82,
        beasts: 10, interior: true, porch: 2.2,
        /* 太和殿的重檐：下层檐柱高 11 m，腰檐 3.8 m，上层屋身 4.2 m，
           上檐 7.9 m，加三台 8.1 m 后通高约 35.6 m（实物 35.05 m）。 */
        lowerH: 11.0, upperH: 4.2, skirtH: 3.8, upperScale: 0.80,
        upperOnSkirt: true, facade: 'taihe', roofDetail: true, dougongDetail: true
      });

      // 中和殿
      HALL({
        x: 0, y: TAI_H, z: 62, info: INFO.zhonghedian, plaque: '中和殿',
        w: 26, d: 26, h: 9, roofH: 8.5, style: 'pyramid',
        tiers: 1, tierH: 2.0, eave: 2.8, railing: true,
        facade: 'taihe', bays: 5, roofDetail: true, dougongDetail: true
      });

      // 保和殿
      HALL({
        x: 0, y: TAI_H, z: -14, info: INFO.baohedian, plaque: '保和殿',
        w: 50, d: 26, h: 11, roofH: 11, style: 'xieshan', double: true,
        tiers: 1, tierH: 2.0, eave: 3.0,
        facade: 'taihe', bays: 9, roofDetail: true, dougongDetail: true
      });

      // 乾清门
      HALL({
        x: 0, z: -108, info: INFO.qianqingmen, plaque: '乾清门',
        w: 32, d: 15, h: 8, roofH: 6, style: 'xieshan',
        tiers: 1, tierH: 1.8, eave: 2.2, double: false
      });

      // 乾清宫
      HALL({
        x: 0, z: -190, info: INFO.qianqinggong, plaque: '乾清宫',
        w: 46, d: 26, h: 10.5, roofH: 11, style: 'hip', double: true,
        tiers: 1, tierH: 2.0, eave: 2.9, roofDetail: true, dougongDetail: true
      });
      // 交泰殿
      HALL({
        x: 0, z: -248, info: INFO.jiaotaidian, plaque: '交泰殿',
        w: 17, d: 17, h: 7, roofH: 6.5, style: 'pyramid',
        tiers: 1, tierH: 1.6, eave: 2.0
      });
      // 坤宁宫
      HALL({
        x: 0, z: -302, info: INFO.kunninggong, plaque: '坤宁宫',
        w: 40, d: 22, h: 10, roofH: 10.5, style: 'hip', double: true,
        tiers: 1, tierH: 2.0, eave: 2.8, roofDetail: true, dougongDetail: true
      });
      // 坤宁门
      HALL({
        x: 0, z: -354, info: INFO.kunningmen, plaque: '坤宁门',
        w: 22, d: 11, h: 6.5, roofH: 5, style: 'xieshan',
        tiers: 1, tierH: 1.4, eave: 1.8
      });

      /* 神武门：北京市文物局记「城台与城墙同高，高约 9.9 m，深 19 m，
         辟 3 个券洞门」，城楼重檐庑殿顶、四周围白石栏，内侧左右各两段马道。
         v3.4 前写成 1 个门洞、台高 12 m 且没有马道，与相邻的 9.9 m 城墙
         断开，也和词条「城台开三门」自相矛盾。 */
      const swm = GG.build.createGateTower({
        w: 62, d: 19, h: 9.9,
        plinthH: 1.0,
        mainW: 42, mainD: 16, mainH: 10, roofH: 8,
        doors: 3, wings: false, style: 'hip', parapetStone: true,
        doorSpec: [
          { x: 0, w: 5.2, h: 6.4 },
          { x: 13, w: 4.4, h: 5.6 },
          { x: -13, w: 4.4, h: 5.6 }
        ],
        ramps: { w: 6, len: 22 },
        info: INFO.shenwumen, plaque: '神武门'
      });
      add(scene, swm, { x: 0, z: -462 });

      /* ---------- 太和殿广场：御路、品级山、铜陈设 ---------- */
      // 御路（中轴浅色石板带）
      const axisRoad = new THREE.Mesh(
        GG.geo.uvScale(new THREE.PlaneGeometry(15, 116), 4, 40),
        GG.build.groundMaterial('paving', 0xc4bfae, 0.94)
      );
      axisRoad.rotation.x = -Math.PI / 2;
      axisRoad.position.set(0, 0.035, 243);
      axisRoad.receiveShadow = true;
      scene.add(axisRoad);

      // 三台大台阶中央的云龙御路
      const yuLu = new THREE.Mesh(
        GG.geo.uvScale(new THREE.BoxGeometry(6.6, 0.3, 14.7), 3.0, 7.0),
        new THREE.MeshStandardMaterial({
          map: t.carvedStone, bumpMap: t.carvedStone, bumpScale: 0.8,
          color: 0xc9c1ab, roughness: 0.8, metalness: 0.03
        })
      );
      yuLu.position.set(0, 4.22, 188.8);
      yuLu.rotation.x = 0.594;
      yuLu.castShadow = true;
      yuLu.receiveShadow = true;
      scene.add(yuLu);
      // 御路两侧的垂带压边，让斜面和踏步分开
      for (const sx of [-1, 1]) {
        const edge = new THREE.Mesh(
          new THREE.BoxGeometry(0.48, 0.16, 14.7),
          M.marble
        );
        edge.position.set(sx * 3.54, 4.3, 188.8);
        edge.rotation.x = 0.594;
        edge.castShadow = true;
        edge.receiveShadow = true;
        scene.add(edge);
      }

      // 品级山：广场东西各九座。石座 + 三峰山形 + 正面题名石
      const pins = [], pinPlaques = [];
      const pinjiShan = (x, z) => {
        // 石座：下枋、束腰、上枋三步，顶上才是三峰山形
        pins.push(GG.geo.box(1.4, 0.22, 1.15, { x, y: 0.11, z }));
        pins.push(GG.geo.box(1.12, 0.18, 0.88, { x, y: 0.31, z }));
        pins.push(GG.geo.box(1.34, 0.16, 1.1, { x, y: 0.48, z }));
        for (const [dx, r, h] of [[-0.3, 0.4, 0.5], [0, 0.5, 0.8], [0.3, 0.36, 0.58]]) {
          pins.push(GG.geo.xform(new THREE.ConeGeometry(r, h, 4), {
            x: x + dx, y: 0.56 + h / 2, z, ry: Math.PI / 4
          }));
        }
        pinPlaques.push(GG.geo.box(0.44, 0.3, 0.04, { x, y: 0.3, z: z + 0.6 }));
      };
      for (let i = 0; i < 9; i++) {
        const z = 200 + i * 10.5;
        for (const sx of [-1, 1]) pinjiShan(sx * 9.5, z);
      }
      const pinMesh = new THREE.Mesh(GG.geo.merge(pins), M.marble);
      pinMesh.castShadow = true;
      pinMesh.receiveShadow = true;
      scene.add(pinMesh);
      const pinPlaqueMesh = new THREE.Mesh(GG.geo.merge(pinPlaques), M.darkStone);
      pinPlaqueMesh.castShadow = true;
      scene.add(pinPlaqueMesh);

      // 三台顶面（即太和殿月台）上的陈设
      /* 殿身现在直接坐在三台上，陈设也落在三台顶面 8.1 m 处。
         日晷在东、嘉量在西，铜龟铜鹤各一对，前后分列。 */
      const BR = GG.build.createBronzeSet;
      const Y_TAI = TAI_H;
      for (const sx of [-1, 1]) {
        const turtle = BR('turtle', sx * 15, 176);
        turtle.position.y = Y_TAI;
        turtle.rotation.y = sx > 0 ? -0.3 : 0.3;
        turtle.scale.setScalar(1.25);
        scene.add(turtle);

        const crane = BR('crane', sx * 15, 165);
        crane.position.y = Y_TAI;
        crane.rotation.y = sx > 0 ? -0.4 : 0.4;
        scene.add(crane);
      }
      /* 日晷（东）/ 嘉量（西） */
      const gn = BR('sundial', 30, 172);
      gn.position.y = Y_TAI;
      scene.add(gn);
      const jl = BR('jialiang', -30, 172);
      jl.position.y = Y_TAI;
      scene.add(jl);

      /* 三台上的十八座铜鼎：东西各九，乾隆年间增置。
         收进束腰以后，鼎只能排在太和殿那一段宽出的台面上（z > 99），
         原来一路排到 z=58 的话，最后两只就悬在束腰外面的空中了。 */
      for (const sx of [-1, 1]) {
        for (let i = 0; i < 9; i++) {
          const d = BR('ding', sx * 54, 172 - i * 6.5);
          d.position.y = Y_TAI;
          d.scale.setScalar(0.92);
          scene.add(d);
        }
      }

      // 广场太平缸
      for (const [vx, vz] of [[-56, 258], [56, 258], [-56, 214], [56, 214]]) {
        const v = BR('vat', vx, vz);
        v.scale.setScalar(1.25);
        scene.add(v);
      }

      /* ================= 前朝两翼 ================= */

      // 体仁阁 / 弘义阁
      HALL({
        x: 92, z: 140, info: INFO.tirenge, plaque: '体仁阁',
        w: 30, d: 18, h: 11.5, roofH: 8.5, style: 'xieshan', double: true,
        tiers: 2, tierH: 1.6, eave: 2.4
      });
      HALL({
        x: -92, z: 140, info: INFO.hongyige, plaque: '弘义阁',
        w: 30, d: 18, h: 11.5, roofH: 8.5, style: 'xieshan', double: true,
        tiers: 2, tierH: 1.6, eave: 2.4
      });

      // 太和殿广场东西庑
      for (const sx of [-1, 1]) {
        const c = GG.build.createCorridor({
          length: 108, depth: 9, h: 5.2, roofH: 4.6, info: null
        });
        add(scene, c, { x: sx * 104, z: 242, ry: Math.PI / 2 });
      }
      // 太和门广场东西庑
      for (const sx of [-1, 1]) {
        const c = GG.build.createCorridor({
          length: 120, depth: 9, h: 5.0, roofH: 4.4, info: null
        });
        add(scene, c, { x: sx * 104, z: 378, ry: Math.PI / 2 });
      }

      // 协和门 / 熙和门
      HALL({
        x: 104, z: 318, ry: Math.PI / 2, info: INFO.xiehemen, plaque: '协和门',
        w: 22, d: 12, h: 8, roofH: 6.5, style: 'xieshan',
        tiers: 1, tierH: 1.4, eave: 1.8
      });
      HALL({
        x: -104, z: 318, ry: Math.PI / 2, info: INFO.xihemen, plaque: '熙和门',
        w: 22, d: 12, h: 8, roofH: 6.5, style: 'xieshan',
        tiers: 1, tierH: 1.4, eave: 1.8
      });

      // 后三宫东西庑
      for (const sx of [-1, 1]) {
        const c = GG.build.createCorridor({ length: 150, depth: 8.5, h: 4.8, roofH: 4.2, info: null });
        add(scene, c, { x: sx * 46, z: -230, ry: Math.PI / 2 });
      }

      /* ---------- 内廷门阙：把各段广场与两路的边界立起来 ---------- */
      // 昭德门 / 贞度门：太和门两翼，前朝正门的东西侧门
      /* 《古今图书集成·职方典》："太和门之左曰昭德门，右曰贞度门。"
         左为东、右为西 —— 旧版把两座门做反了，东边挂了贞度门的匾。 */
      for (const sx of [-1, 1]) {
        HALL({
          x: sx * 56, z: 306, info: null,
          plaque: sx > 0 ? '昭德门' : '贞度门',
          w: 16, d: 10, h: 7, roofH: 5.4, style: 'xieshan',
          tiers: 1, tierH: 1.2, eave: 1.6
        });
      }
      /* 中左门 / 中右门：太和殿广场北口、三台东西两侧的侧门
         （"太和殿之左曰中左门，右曰中右门"）。
         缺这两道门，广场的东北、西北两个角是敞的，从丹陛上望出去
         能一直看到奉先殿，围合感就散了。 */
      for (const sx of [-1, 1]) {
        HALL({
          x: sx * 80, z: 186, info: null,
          plaque: sx > 0 ? '中左门' : '中右门',
          w: 16, d: 10, h: 7, roofH: 5.4, style: 'xieshan',
          tiers: 1, tierH: 1.2, eave: 1.6
        });
        for (const [a, b] of [[62, 72], [88, 99]]) {
          wallRun(scene, b - a, (sx * (a + b)) / 2, 186, 0, 5.5);
        }
      }
      // 后左门 / 后右门：三台东西两阙，乾清门广场的南口
      for (const sx of [-1, 1]) {
        HALL({
          x: sx * 72, z: -56, info: null,
          plaque: sx > 0 ? '后左门' : '后右门',
          w: 15, d: 9.5, h: 6.6, roofH: 5, style: 'xieshan',
          tiers: 1, tierH: 1.2, eave: 1.5
        });
      }
      // 景运门 / 隆宗门：乾清门广场东西两阙（清代军机处即在隆宗门内值房）
      for (const sx of [-1, 1]) {
        HALL({
          x: sx * 52, z: -108, info: sx > 0 ? INFO.jingyunmen : INFO.longzongmen,
          plaque: sx > 0 ? '景运门' : '隆宗门',
          w: 17, d: 10, h: 7, roofH: 5.6, style: 'xieshan',
          tiers: 1, tierH: 1.4, eave: 1.7
        });
      }
      // 乾清门前铜狮（与太和门一对东西对峙）
      for (const sx of [-1, 1]) lion(scene, sx * 11, -98, sx > 0 ? -0.22 : 0.22);

      /* ---------- 内廷两侧院落：养心殿 / 斋宫 / 毓庆宫 + 乾清宫东西小殿 ---------- */
      // 乾清宫东西小殿：弘德殿（西）/ 昭仁殿（东）
      HALL({
        x: -34, z: -190, info: INFO.hongdedian, plaque: '弘德殿',
        w: 10, d: 10, h: 6.2, roofH: 4.6, style: 'xieshan',
        tiers: 1, tierH: 1.2, eave: 1.5
      });
      HALL({
        x: 34, z: -190, info: INFO.zhaorendian, plaque: '昭仁殿',
        w: 10, d: 10, h: 6.2, roofH: 4.6, style: 'xieshan',
        tiers: 1, tierH: 1.2, eave: 1.5
      });

      // 养心殿院落（内廷西路，雍正以后皇帝的实际寝宫与理政之所）
      const YX = { x: -88, z: -150, w: 52, d: 62 };
      yardPave(scene, YX.w - 4, YX.d - 4, YX.x, YX.z);
      wallBox(scene, YX.x, YX.z, YX.w, YX.d, 5.2, 14);
      HALL({
        x: YX.x, z: -117, info: null, plaque: '养心门',
        w: 14, d: 8, h: 6.2, roofH: 4.8, style: 'xieshan',
        tiers: 1, tierH: 1.1, eave: 1.5
      });
      HALL({
        x: YX.x, z: -146, info: INFO.yangxindian, plaque: '养心殿',
        w: 30, d: 16, h: 9, roofH: 7, style: 'xieshan',
        tiers: 1, tierH: 1.8, eave: 2.2
      });
      HALL({
        x: YX.x, z: -172, info: null,
        w: 24, d: 12, h: 7, roofH: 5.4, style: 'xieshan',
        tiers: 1, tierH: 1.4, eave: 1.8
      });
      for (const sx of [-1, 1]) {
        const side = GG.build.createHall({
          w: 7, d: 15, h: 5.2, roofH: 3.9, style: 'gable',
          tiers: 1, tierH: 0.8, railing: false, stairs: false, eave: 1.2, info: null
        });
        side.position.set(YX.x + sx * 18, 0, -146);
        side.rotation.y = Math.PI / 2;
        scene.add(side);
      }
      // 军机处值房（隆宗门内，清代最高承旨机构）
      const jjc = GG.build.createCorridor({ length: 26, depth: 9, h: 4.2, roofH: 3.4, info: INFO.junjichu });
      add(scene, jjc, { x: YX.x, z: -96, ry: Math.PI / 2 });

      // 斋宫院落（内廷东路，大祀前斋戒之所）
      const ZG = { x: 88, z: -136, w: 48, d: 54 };
      yardPave(scene, ZG.w - 4, ZG.d - 4, ZG.x, ZG.z);
      wallBox(scene, ZG.x, ZG.z, ZG.w, ZG.d, 5.0, 14);
      HALL({
        x: ZG.x, z: -134, info: INFO.zhaigong, plaque: '斋宫',
        w: 26, d: 15, h: 8.5, roofH: 6.6, style: 'xieshan', double: true,
        tiers: 1, tierH: 1.6, eave: 2.0
      });
      for (const sx of [-1, 1]) {
        const side = GG.build.createHall({
          w: 7, d: 14, h: 4.8, roofH: 3.6, style: 'gable',
          tiers: 1, tierH: 0.8, railing: false, stairs: false, eave: 1.1, info: null
        });
        side.position.set(ZG.x + sx * 15, 0, -136);
        side.rotation.y = Math.PI / 2;
        scene.add(side);
      }

      // 毓庆宫院落（斋宫之北，皇子读书、居住之地）
      const YQ = { x: 88, z: -204, w: 48, d: 54 };
      yardPave(scene, YQ.w - 4, YQ.d - 4, YQ.x, YQ.z);
      wallBox(scene, YQ.x, YQ.z, YQ.w, YQ.d, 5.0, 14);
      HALL({
        x: YQ.x, z: -202, info: INFO.yuqingong, plaque: '毓庆宫',
        w: 26, d: 15, h: 8.5, roofH: 6.6, style: 'xieshan', double: true,
        tiers: 1, tierH: 1.6, eave: 2.0
      });

      /* ================= 东西两路 ================= */

      // 文华殿
      HALL({
        x: 186, z: 250, info: INFO.wenhuadian, plaque: '文华殿',
        w: 34, d: 22, h: 10, roofH: 8, style: 'xieshan',
        tiers: 2, tierH: 1.6, eave: 2.4, green: false
      });
      // 武英殿
      HALL({
        x: -186, z: 250, info: INFO.wuyingdian, plaque: '武英殿',
        w: 34, d: 22, h: 10, roofH: 8, style: 'xieshan',
        tiers: 2, tierH: 1.6, eave: 2.4
      });
      // 奉先殿
      HALL({
        x: 150, z: -30, info: INFO.fengxiandian, plaque: '奉先殿',
        w: 36, d: 20, h: 10.5, roofH: 8, style: 'hip', double: true,
        tiers: 2, tierH: 1.6, eave: 2.4
      });
      // 慈宁宫
      HALL({
        x: -200, z: -55, info: INFO.cininggong, plaque: '慈宁宫',
        w: 36, d: 22, h: 10, roofH: 8, style: 'xieshan', double: true,
        tiers: 2, tierH: 1.6, eave: 2.4
      });
      // 寿康宫
      HALL({
        x: -286, z: -55, info: INFO.shoukanggong, plaque: '寿康宫',
        w: 26, d: 16, h: 8.5, roofH: 6.5, style: 'xieshan',
        tiers: 1, tierH: 1.6, eave: 2.0
      });
      /* 皇极殿已迁入下方「宁寿宫区」院落内居中布置，见东路一节 */

      /* ---------- 文华殿后 / 武英殿后：配套院落 ---------- */
      // 文华殿后：主敬殿 + 文渊阁（黑瓦绿剪边，藏《四库全书》）
      HALL({
        x: 186, z: 222, info: INFO.zhuijingdian, plaque: '主敬殿',
        w: 26, d: 14, h: 8, roofH: 6.4, style: 'xieshan',
        tiers: 1, tierH: 1.4, eave: 1.9
      });
      HALL({
        x: 186, z: 196, info: INFO.wenyuange, plaque: '文渊阁',
        w: 28, d: 15, h: 9, roofH: 7, style: 'xieshan', green: true,
        tiers: 1, tierH: 1.5, eave: 2.0
      });
      // 武英殿后：浴德堂 + 南薰殿
      HALL({
        x: -186, z: 222, info: INFO.nudetang, plaque: '浴德堂',
        w: 18, d: 12, h: 6.5, roofH: 5, style: 'xieshan',
        tiers: 1, tierH: 1.2, eave: 1.6
      });
      HALL({
        x: -186, z: 302, info: INFO.nanxundian, plaque: '南薰殿',
        w: 26, d: 14, h: 7.5, roofH: 6, style: 'xieshan',
        tiers: 1, tierH: 1.4, eave: 1.8
      });

      /* ---------- 文华殿 / 武英殿 的院墙与配殿 ----------
         这两区在南三所与内金水河之间，是外朝东西两路最靠南的一组院落。
         旧版只有三座正殿浮在一片空地上，没有院墙、没有配殿，从东南角
         看过去就是两块空地 —— 与真实的"三进四合院 + 东西配殿"差得远。
         这里补的是院墙与配殿，不动正殿尺度。 */
      for (const sx of [-1, 1]) {
        wallBox(scene, sx * 182, 231, 86, 106, 5.6, 18);
        yardPave(scene, 82, 102, sx * 182, 231, 0.0125);
        for (const s2 of [-1, 1]) {
          const side = GG.build.createHall({
            w: 8, d: 16, h: 5.6, roofH: 4.2, style: 'gable',
            tiers: 1, tierH: 0.9, railing: false, stairs: false,
            eave: 1.3, info: null
          });
          side.position.set(sx * 182 + s2 * 32, 0, 250);
          side.rotation.y = Math.PI / 2;
          scene.add(side);
        }
      }

      /* ---------- 东南 / 西南角的值房院落 ----------
         文华殿以南到南墙之间（z 300~460）、东西两路最南端，是宫城里
         最后两块空地。真实这里是銮驾库、上驷院、内务府、尚衣监一类
         库房衙署，都是小院连小院。这一版按"院墙 + 正房 + 东西厢房"
         补四组，不题名、不进索引 —— 只是体量，避免造出点开是空卡的条目。 */
      for (const sx of [-1, 1]) {
        for (const cz of [370, 432]) {
          const cx = sx * 246;
          wallBox(scene, cx, cz, 84, 62, 5.2, 14);
          yardPave(scene, 80, 58, cx, cz, 0.0125);
          HALL({
            x: cx, z: cz - 12, info: null, plaque: null,
            w: 30, d: 13, h: 6.4, roofH: 5, style: 'gable',
            tiers: 1, tierH: 1.1, eave: 1.6
          });
          for (const s2 of [-1, 1]) {
            const side = GG.build.createHall({
              w: 8, d: 20, h: 5.2, roofH: 4, style: 'gable',
              tiers: 1, tierH: 0.8, railing: false, stairs: false,
              eave: 1.2, info: null
            });
            side.position.set(cx + s2 * 32, 0, cz - 4);
            side.rotation.y = Math.PI / 2;
            scene.add(side);
          }
        }
      }

    }

    /* ===== 六宫与两翼附属院落 ===== */
    function palaces() {
      /* ================= 东六宫 ================= */
      const eastSix = [
        [INFO.jingrengong, 150, -150], [INFO.chengqiangong, 150, -212], [INFO.zhongcuigong, 150, -274],
        [INFO.yanxigong, 224, -150], [INFO.yonghegong, 224, -212], [INFO.jingyanggong, 224, -274]
      ];
      for (const [info, x, z] of eastSix) {
        courtyard(scene, { x, z, w: 62, d: 66, info });
      }

      /* ================= 西六宫 ================= */
      const westSix = [
        [INFO.yongshougong, -150, -150], [INFO.yikungong, -150, -212], [INFO.chuxiugong, -150, -274],
        [INFO.qixianggong, -224, -150], [INFO.changchungong, -224, -212], [INFO.xianfugong, -224, -274]
      ];
      for (const [info, x, z] of westSix) {
        courtyard(scene, { x, z, w: 62, d: 66, info });
      }

      /* ================= 东西华门 & 附属值房 =================
         故宫博物院《东华门》《西华门》：「平面矩形，红色城台，汉白玉须弥座，
         当中辟 3 座券门……城台上建有城楼，黄琉璃瓦重檐庑殿顶」；
         文物局记二门「城台、城楼形制与神武门略同」。
         v3.4 前这里只是一座 createHall 殿宇，32 m 城墙缺口里既没有城台也
         没有门洞，与两侧 9.9 m 带垛口的宫墙完全接不上。 */
      for (const sx of [-1, 1]) {
        const g = GG.build.createGateTower({
          w: 32, d: 19, h: 9.9,
          plinthH: 1.0,
          mainW: 26, mainD: 12, mainH: 8.4, roofH: 6.4,
          doors: 3, wings: false, style: 'hip', parapetStone: true,
          doorSpec: [
            { x: 0, w: 4.6, h: 6.0 },
            { x: 8.4, w: 3.8, h: 5.2 },
            { x: -8.4, w: 3.8, h: 5.2 }
          ],
          info: sx > 0 ? INFO.donghuamen : INFO.xihuamen,
          plaque: sx > 0 ? '东华门' : '西华门'
        });
        g.position.set(sx * 376, 0, 196);   // w=32 正好填满 z 180…212 的缺口
        g.rotation.y = Math.PI / 2;
        scene.add(g);
        REG.push(g);
      }

      // 城墙内侧的值房 / 库房（填充东西两翼与北侧空地）
      const fills = [
        [-316, 300], [-316, 268], [-316, 168], [-316, 60], [-316, -10],
        [316, 300], [316, 268], [316, 168], [316, 60], [316, -40],
        [-316, -230], [316, -230], [316, -140],
        [280, -180], [280, -250], [-280, -250],
        [-160, -440], [-160, -390], [160, -390], [160, -440],
        [-112, -440], [112, -440], [-330, -440], [330, -440],
        [272, -350]
      ];
      for (const [fx, fz] of fills) {
        const c = GG.build.createCorridor({
          length: 62, depth: 11, h: 4.6, roofH: 3.8, info: null
        });
        c.position.set(fx, 0, fz);
        c.rotation.y = Math.PI / 2;
        scene.add(c);
      }

      /* ================= 外东路：南三所 / 箭亭 / 上驷院 ================= */
      // 南三所：三所并列的皇子居所，绿琉璃瓦（俗称“阿哥所”）
      for (let i = 0; i < 3; i++) {
        const cx = 246 + i * 30;
        yardPave(scene, 26, 56, cx, 256);
        wallBox(scene, cx, 256, 30, 60, 5.0, 12);
        HALL({
          x: cx, z: 246, info: i === 1 ? INFO.nansansuo : null,
          plaque: i === 1 ? '南三所' : null, green: true,
          w: 20, d: 12, h: 7, roofH: 5.6, style: 'xieshan',
          tiers: 1, tierH: 1.3, eave: 1.7
        });
      }
      // 箭亭：四面开敞的方殿（习射、阅武之所）
      HALL({
        x: 250, z: 150, info: INFO.jianting, plaque: '箭亭',
        w: 20, d: 20, h: 7, roofH: 6, style: 'xieshan',
        tiers: 1, tierH: 1.4, eave: 1.9, railing: false, stairs: false
      });
      // 上驷院：御马衙署
      yardPave(scene, 36, 56, 200, 150);
      wallBox(scene, 200, 150, 40, 60, 5.0, 12);
      HALL({
        x: 200, z: 140, info: INFO.shangsiyuan, plaque: '上驷院',
        w: 24, d: 14, h: 7, roofH: 5.6, style: 'xieshan',
        tiers: 1, tierH: 1.3, eave: 1.7
      });
      // 东华门内的库房值房（补齐东南角近墙空地）
      for (const [fx, fz] of [[348, 300], [348, 120], [270, 60], [200, 300]]) {
        const c = GG.build.createCorridor({ length: 46, depth: 11, h: 4.4, roofH: 3.6, info: null });
        c.position.set(fx, 0, fz);
        c.rotation.y = Math.PI / 2;
        scene.add(c);
      }

      /* ================= 外西路：咸安宫 / 英华殿 / 内务府 ================= */
      yardPave(scene, 52, 60, -250, 150);
      wallBox(scene, -250, 150, 56, 64, 5.2, 14);
      HALL({
        x: -250, z: 142, info: INFO.xianangong, plaque: '咸安宫',
        w: 30, d: 16, h: 8, roofH: 6.4, style: 'xieshan',
        tiers: 1, tierH: 1.5, eave: 1.9
      });
      HALL({
        x: -290, z: 60, info: INFO.yinghuadian, plaque: '英华殿',
        w: 26, d: 16, h: 8.5, roofH: 6.5, style: 'xieshan',
        tiers: 1, tierH: 1.5, eave: 1.9
      });
      HALL({
        x: -140, z: 90, info: INFO.neiwufu, plaque: '内务府',
        w: 32, d: 18, h: 7.5, roofH: 6, style: 'xieshan',
        tiers: 1, tierH: 1.5, eave: 1.9
      });
      // 西侧近墙库房值房（补齐西南角空地）
      for (const [fx, fz] of [[-348, 300], [-348, 120], [-140, 150], [-330, 30]]) {
        const c = GG.build.createCorridor({ length: 46, depth: 11, h: 4.4, roofH: 3.6, info: null });
        c.position.set(fx, 0, fz);
        c.rotation.y = Math.PI / 2;
        scene.add(c);
      }

      /* ---------- 西路：寿安宫 + 慈宁宫花园 ---------- */
      HALL({
        x: -245, z: -25, info: INFO.shouangong, plaque: '寿安宫',
        w: 26, d: 16, h: 8.5, roofH: 6.5, style: 'xieshan', double: true,
        tiers: 2, tierH: 1.6, eave: 2.0
      });

      // 慈宁宫花园：咸若馆 / 临溪亭 / 含清斋 围一方水池
      const CNG = { x: -318, z: -135, w: 90, d: 150 };
      yardPave(scene, CNG.w - 6, CNG.d - 6, CNG.x, CNG.z);
      wallBox(scene, CNG.x, CNG.z, CNG.w, CNG.d, 5.5, 18);
      HALL({
        x: CNG.x, z: -196, info: null, plaque: '咸若馆',
        w: 20, d: 12, h: 8, roofH: 6, style: 'xieshan',
        tiers: 1, tierH: 1.4, eave: 1.8
      });
      const lxt = GG.build.createPavilion({
        w: 9, h: 4.6, roofH: 5, tiers: 1, info: INFO.linxiting
      });
      add(scene, lxt, { x: CNG.x, z: -152 });
      HALL({
        x: CNG.x, z: -100, info: null, plaque: '含清斋',
        w: 22, d: 13, h: 8, roofH: 6, style: 'xieshan',
        tiers: 1, tierH: 1.4, eave: 1.8
      });
      pool(scene, 22, 34, CNG.x, -128);
      lawn(scene, CNG.w - 14, 32, CNG.x, -128);
      bed(scene, CNG.x - 26, -100, 2.6);
      bed(scene, CNG.x + 26, -100, 2.6);

      /* ---------- 东路：宁寿宫区（乾隆内廷） + 乾隆花园 ---------- */
      const NS = { x: 236, z: -398, w: 120, d: 152 };
      yardPave(scene, NS.w - 8, NS.d - 8, NS.x, NS.z);
      wallBox(scene, NS.x, NS.z, NS.w, NS.d, 5.5, 26);
      // 皇极门：南口
      HALL({
        x: NS.x, z: -322, info: null, plaque: '皇极门',
        w: 24, d: 12, h: 8, roofH: 6, style: 'xieshan',
        tiers: 1, tierH: 1.4, eave: 1.8
      });
      // 皇极殿：正殿（原址 z=-330 孤立在院落南侧，北移入院内居中）
      HALL({
        x: NS.x, z: -352, info: INFO.huangjidian, plaque: '皇极殿',
        w: 38, d: 22, h: 11, roofH: 8.5, style: 'xieshan', double: true,
        tiers: 2, tierH: 1.8, eave: 2.6
      });
      // 宁寿宫：皇极殿之后的寝宫
      HALL({
        x: NS.x, z: -392, info: INFO.ningshougong, plaque: '宁寿宫',
        w: 32, d: 18, h: 10, roofH: 8, style: 'xieshan', double: true,
        tiers: 2, tierH: 1.6, eave: 2.4
      });
      // 养性殿：北端正殿
      HALL({
        x: NS.x, z: -434, info: INFO.yangxingdian, plaque: '养性殿',
        w: 28, d: 16, h: 9, roofH: 7, style: 'xieshan', double: true,
        tiers: 1, tierH: 1.6, eave: 2.0
      });
      // 乐寿堂：东路
      HALL({
        x: 272, z: -412, info: INFO.leshoutang, plaque: '乐寿堂',
        w: 22, d: 14, h: 8, roofH: 6.5, style: 'xieshan',
        tiers: 1, tierH: 1.4, eave: 1.8
      });
      // 畅音阁：西路大戏台，三层檐
      HALL({
        x: 200, z: -374, info: INFO.changyinge, plaque: '畅音阁',
        w: 20, d: 13, h: 8.5, roofH: 6.5, style: 'xieshan',
        tiers: 3, tierH: 1.6, eave: 1.9
      });
      // 倦勤斋：西路
      HALL({
        x: 200, z: -432, info: INFO.juanqinzhai, plaque: '倦勤斋',
        w: 18, d: 12, h: 7, roofH: 5.5, style: 'gable',
        tiers: 1, tierH: 1.2, eave: 1.5
      });
      lawn(scene, NS.w - 26, 30, NS.x, -400);

      // 乾隆花园：符望阁 / 古华轩 / 禊赏亭 + 假山
      const QLG = { x: 336, z: -375, w: 76, d: 92 };
      yardPave(scene, QLG.w - 6, QLG.d - 6, QLG.x, QLG.z);
      wallBox(scene, QLG.x, QLG.z, QLG.w, QLG.d, 4.6, 14);
      HALL({
        x: QLG.x, z: -390, info: INFO.fuwangge, plaque: '符望阁',
        w: 14, d: 14, h: 7, roofH: 6.5, style: 'pyramid',
        tiers: 2, tierH: 1.6, eave: 2.0, green: true
      });
      const ghx = GG.build.createPavilion({
        w: 10, h: 4.6, roofH: 4.4, tiers: 2, info: null, green: true
      });
      add(scene, ghx, { x: 322, z: -352 });
      const xst = GG.build.createPavilion({
        w: 7, h: 4, roofH: 4, tiers: 1, info: null, green: true
      });
      add(scene, xst, { x: 354, z: -398 });
      rockery(scene, QLG.x, -414, 8, 12, 2);
      lawn(scene, QLG.w - 16, 34, QLG.x, -366);
      bed(scene, 312, -396, 2.2);

      /* ================= 御花园 ================= */
      GARDEN_Z = -410;
      // 钦安殿
      HALL({
        x: 0, z: GARDEN_Z + 12, info: INFO.qinandian, plaque: '钦安殿',
        w: 20, d: 14, h: 8, roofH: 5.5, style: 'xieshan', double: true,
        tiers: 2, tierH: 1.2, eave: 2.0
      });
      // 万春亭 / 千秋亭
      const wc = GG.build.createPavilion({
        w: 11, h: 5.4, roofH: 7, tiers: 2, info: INFO.wanchunting
      });
      add(scene, wc, { x: 40, z: GARDEN_Z - 4 });
      const qq = GG.build.createPavilion({
        w: 11, h: 5.4, roofH: 7, tiers: 2, info: INFO.qianqiuting
      });
      add(scene, qq, { x: -40, z: GARDEN_Z - 4 });
      // 浮碧亭 / 澄瑞亭
      for (const sx of [-1, 1]) {
        const p = GG.build.createPavilion({ w: 8, h: 4.4, roofH: 5, tiers: 1, info: null });
        add(scene, p, { x: sx * 40, z: GARDEN_Z - 44 });
      }

      // 堆秀山（假山 + 御景亭）
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x5c564c, roughness: 1, flatShading: true });
      const rocks = [];
      for (let i = 0; i < 14; i++) {
        const r = 3 + Math.random() * 3.4;
        rocks.push(
          GG.geo.xform(new THREE.DodecahedronGeometry(r, 0), {
            x: (Math.random() - 0.5) * 16,
            y: 2 + Math.random() * 6,
            z: (Math.random() - 0.5) * 12,
            ry: Math.random() * 3, sx: 1.2, sy: 0.8
          })
        );
      }
      /* v3.4：堆秀山在御花园**东北**隅、北倚宫墙（故宫博物院《御花园》），
         与西北的延晖阁左右均衡；旧版放在 x=-52 的西侧，方位正好反了。
         只改 position、不增删几何，随机流不变。 */
      const rockMesh = new THREE.Mesh(GG.geo.merge(rocks), rockMat);
      rockMesh.position.set(52, 0, GARDEN_Z - 58);
      rockMesh.castShadow = true;
      rockMesh.receiveShadow = true;
      scene.add(rockMesh);
      const yjt = GG.build.createPavilion({ w: 7, h: 4, roofH: 4.2, tiers: 1, info: INFO.duixiushan });
      add(scene, yjt, { x: 52, y: 10, z: GARDEN_Z - 58 });

      /* ---------- 御花园的地面：草坪 / 甬路 / 水池 / 花坛 / 井亭 ---------- */
      // 整园铺草，殿宇台基从草里长出来
      lawn(scene, 158, 112, 0, GARDEN_Z - 10);
      // 万春亭—千秋亭前的一方水池，把中轴甬路分成南北两段
      pool(scene, 60, 14, 0, GARDEN_Z - 24);
      // 中轴甬路：坤宁门 → 水池 → 神武门
      path(scene, 11, 52, 0, GARDEN_Z - 10);
      path(scene, 11, 29, 0, GARDEN_Z - 45);
      // 东西向甬路：万春亭—千秋亭一线与南端一路
      path(scene, 116, 8, 0, GARDEN_Z - 4);
      path(scene, 96, 7, 0, GARDEN_Z - 50);
      // 花坛若干（避开殿宇台基、水池与神武门）
      for (const [bx, bz] of [
        [0, GARDEN_Z - 30], [-62, GARDEN_Z + 6], [62, GARDEN_Z + 6],
        [-58, GARDEN_Z - 56], [34, GARDEN_Z + 26], [-34, GARDEN_Z + 26]
      ]) {
        bed(scene, bx, bz, 3.0);
      }
      /* 井亭：v3.4 从园北半部 (±66, -442/-460) 让到东西两侧偏南，
         把北端腾给依墙楼阁与堆秀山。只改坐标，几何数量不变。 */
      for (const sx of [-1, 1]) {
        for (const zoff of [20, 0]) {
          const jt = GG.build.createPavilion({ w: 5, h: 3.2, roofH: 3.0, tiers: 1, info: null, green: true });
          add(scene, jt, { x: sx * 72, z: GARDEN_Z + zoff });
        }
      }

      /* ---------- v3.4：依墙楼阁 ----------
         故宫博物院《御花园》记全园近 20 座建筑，东路绛雪轩、摛藻堂，
         西路养性斋、位育斋、延晖阁，另有四神祠、井亭、鹿台。旧版园内
         只有 1 殿 4 亭 4 井亭，缺的正是这一圈依围墙布置的楼阁。
         这里补 6 座可交互楼阁并配词条；形制按「示意」处理，不做逐间考订，
         也不挂匾额（匾额口径保持 85 块不变）。 */
      const gardenHalls = [
        { info: INFO.jiangxuexuan, x: 72, z: -370, ry: -Math.PI / 2, w: 20, d: 8, h: 6.2, roofH: 4.4, style: 'gable' },
        { info: INFO.yangxingzhai, x: -72, z: -370, ry: Math.PI / 2, w: 20, d: 8, h: 7.4, roofH: 5.0, style: 'xieshan' },
        { info: INFO.chizaotang, x: 72, z: -452, ry: -Math.PI / 2, w: 20, d: 8, h: 6.4, roofH: 4.6, style: 'gable' },
        { info: INFO.weiyuzhai, x: -72, z: -452, ry: Math.PI / 2, w: 20, d: 8, h: 6.4, roofH: 4.6, style: 'gable' },
        { info: INFO.yanhuige, x: -52, z: -470, ry: 0, w: 16, d: 9, h: 8.6, roofH: 5.6, style: 'xieshan' },
        { info: INFO.sishenci, x: -72, z: -430, ry: Math.PI / 2, w: 10, d: 7, h: 5.2, roofH: 3.8, style: 'xieshan' }
      ];
      for (const h of gardenHalls) {
        HALL({
          x: h.x, z: h.z, ry: h.ry, info: h.info,
          w: h.w, d: h.d, h: h.h, roofH: h.roofH, style: h.style,
          tiers: 1, tierH: 1.0, eave: 1.4
        });
      }

    }

    /* ===== 城墙、角楼与护城河 ===== */
    function defenses() {
      /* ================= 城墙 & 角楼 ================= */
      /* 实测数据（故宫博物院《紫禁城的城垣》）：南北 961 m、东西 753 m，
         墙高 9.90 m，底宽 8.62 m、顶宽 6.66 m，两侧收分 0.96 m。
         旧版取 h=9.6 / t=2.6：墙比真实的薄了三分之二，从任何一个机位看
         都只是一条立在护城河边上的红线，宫城因此"立"不起来。
         这里取 t=8.0（收分用底/顶平均），外加外侧堞墙与内侧宇墙。 */
      const WALL_X = 376, WALL_Z = 480, WALL_H = 9.9, WALL_T = 8.0;
      /* 四面城墙各依城门留缺口：午门、神武门居中，东西华门位于 z=196 偏南 */
      const wallRuns = [
        { axis: 'x', pos: WALL_Z, from: -WALL_X, to: WALL_X, gaps: [[-50, 50]] },   // 南墙 · 午门
        { axis: 'x', pos: -WALL_Z, from: -WALL_X, to: WALL_X, gaps: [[-33, 33]] },  // 北墙 · 神武门
        { axis: 'z', pos: WALL_X, from: -WALL_Z, to: WALL_Z, gaps: [[180, 212]] },  // 东墙 · 东华门
        { axis: 'z', pos: -WALL_X, from: -WALL_Z, to: WALL_Z, gaps: [[180, 212]] }  // 西墙 · 西华门
      ];
      for (const run of wallRuns) {
        const spans = [];
        let cursor = run.from;
        for (const gap of run.gaps) {
          if (gap[0] > cursor) spans.push([cursor, gap[0]]);
          cursor = gap[1];
        }
        if (cursor < run.to) spans.push([cursor, run.to]);
        for (const [a, b] of spans) {
          const w = GG.build.createWall({
            length: b - a, h: WALL_H, t: WALL_T,
            rampart: true, crenelH: 1.34, crenelT: 0.37, pitch: 2.2,
            parapetH: 1.0,
            capMat: M.tileCapYellow, ridgeMat: M.ridge
          });
          if (run.axis === 'x') {
            w.position.set((a + b) / 2, 0, run.pos);
          } else {
            w.position.set(run.pos, 0, (a + b) / 2);
            w.rotation.y = Math.PI / 2;
          }
          scene.add(w);
        }
      }

      // 四角马道：城内地面登上城墙顶的斜坡（高端抵墙体内侧）
      const RD = 26;
      const ramps = [
        { x: WALL_X - 28, z: WALL_Z - 14, ry: Math.PI },      // 南墙东段
        { x: -WALL_X + 28, z: WALL_Z - 14, ry: Math.PI },     // 南墙西段
        { x: WALL_X - 28, z: -WALL_Z + 14, ry: 0 },           // 北墙东段
        { x: -WALL_X + 28, z: -WALL_Z + 14, ry: 0 }           // 北墙西段
      ];
      for (const r of ramps) {
        const rp = GG.build.createRamp({ w: 6, len: RD, rise: WALL_H + 1.1 });
        rp.position.set(r.x, 0, r.z);
        rp.rotation.y = r.ry;
        scene.add(rp);
      }

      // 角楼：三重檐、十字歇山顶，压住城墙转角
      /* 上一版是三层方形盒子各叠两片悬山，读起来像塔。角楼的辨识点
         是"下两层为腰檐环抱、顶层十字脊"——下层两道腰檐用截顶的
         庑殿环，顶层才是两片悬山十字相交。 */
      const RC = GG.CONFIG.roof;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const g = new THREE.Group();
          /* 台座 */
          const base = new THREE.Mesh(new THREE.BoxGeometry(20, 1.4, 20), M.stone);
          base.position.y = 0.7;
          base.castShadow = true;
          base.receiveShadow = true;
          g.add(base);

          const tiers = [
            { w: 16, h: 4.4, eave: 2.3, skirt: 3.2 },
            { w: 11.5, h: 3.6, eave: 1.9, skirt: 2.7 },
            { w: 7.6, h: 3.2 }
          ];
          let y = 1.4;
          for (let i = 0; i < 2; i++) {
            const t = tiers[i];
            const body = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.w), M.wall);
            body.position.y = y + t.h / 2;
            body.castShadow = true;
            body.receiveShadow = true;
            g.add(body);
            /* 周围廊柱：角楼四面通透，柱子比墙更抢眼 */
            const cm = new THREE.Mesh(GG.geo.columnRing(t.w + 0.6, t.w + 0.6, t.h, 3.1), M.column);
            cm.position.y = y;
            cm.castShadow = true;
            g.add(cm);

            const next = tiers[i + 1];
            const hw = t.w / 2 + t.eave;
            const rg = GG.geo.roofGeometry({
              hw: hw, hd: hw,
              topX: next.w / 2 - 0.4, topZ: next.w / 2 - 0.4,
              h: t.skirt, curv: 1.06, lift: hw * 0.055,
              uSeg: 14, vSeg: 4, withSides: true, sideVMax: 1
            });
            const rm = new THREE.Mesh(rg, M.tile);
            rm.position.y = y + t.h;
            rm.castShadow = true;
            rm.receiveShadow = true;
            g.add(rm);
            /* 腰檐正脊（围脊） */
            const rim = new THREE.Mesh(
              new THREE.BoxGeometry(next.w + 0.6, 0.5, next.w + 0.6), M.ridge
            );
            rim.position.y = y + t.h + t.skirt * 0.9;
            g.add(rim);
            y += t.h + t.skirt * 0.5;
          }

          /* 顶层屋身 + 十字歇山 */
          const top = tiers[2];
          const body3 = new THREE.Mesh(new THREE.BoxGeometry(top.w, top.h, top.w), M.wall);
          body3.position.y = y + top.h / 2;
          body3.castShadow = true;
          g.add(body3);
          const hw3 = top.w / 2 + 1.9;
          for (let k = 0; k < 2; k++) {
            const rg = GG.geo.roofGeometry({
              hw: hw3, hd: hw3, topX: hw3, topZ: 0,
              h: 4.3, curv: RC.curv, lift: 0.78,
              uSeg: 10, vSeg: 5, withSides: false, sideVMax: 0
            });
            const rm = new THREE.Mesh(rg, M.tile);
            rm.position.y = y + top.h;
            rm.rotation.y = (k * Math.PI) / 2;
            rm.castShadow = true;
            rm.receiveShadow = true;
            g.add(rm);
          }
          /* 宝顶 */
          const finial = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), M.gold);
          finial.position.y = y + top.h + 4.3 + 0.5;
          g.add(finial);
          const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.5, 6), M.gold);
          rod.position.y = y + top.h + 4.3 + 1.1;
          g.add(rod);

          /* 角楼压在城墙转角上：本体从墙顶 9.9 m 起算。
             旧版从地面起算，墙加厚之后整座楼会被埋进墙身里。 */
          g.position.set(sx * (WALL_X - 3), WALL_H, sz * (WALL_Z - 3));
          g.userData.info = INFO.jiaolou;
          g.userData.isBuilding = true;
          g.userData.labelY = WALL_H + 22;
          g.userData.pickRadius = 17;
          REG.push(g);
          scene.add(g);
        }
      }

      /* ================= 护城河 ================= */
      /* 河宽 52 m（实测），东西北三面距城根 14 m。
         南岸要给午门城台让位：午门两翼伸到 z≈555，河不能压在城台底下，
         所以南段河道单独向南推 40 m（内沿 574、外沿 626）。
         注意这里的坐标：Shape 建在 XY 平面上，再绕 X 轴转 -90° 落到地面，
         旋转把 y 翻成 -z —— **形状里的 y 是世界 z 的相反数**。
         旧版南北对称，翻不翻看不出来；一旦南北不对称，正负号写错就会
         把整条南河翻到北边去。 */
      const moatShape = new THREE.Shape();
      const MW = WALL_X + 62;              // 438
      const Y_N = WALL_Z + 62;             // 形状 +542 → 世界 z = -542
      const Y_S = 626;                     // 形状 -626 → 世界 z = +626
      moatShape.moveTo(-MW, -Y_S);
      moatShape.lineTo(MW, -Y_S);
      moatShape.lineTo(MW, Y_N);
      moatShape.lineTo(-MW, Y_N);
      moatShape.lineTo(-MW, -Y_S);
      const hole = new THREE.Path();
      const IW = WALL_X + 14;              // 390
      const IY_N = WALL_Z + 14;            // 494
      const IY_S = 574;
      hole.moveTo(-IW, -IY_S);
      hole.lineTo(-IW, IY_N);
      hole.lineTo(IW, IY_N);
      hole.lineTo(IW, -IY_S);
      hole.lineTo(-IW, -IY_S);
      moatShape.holes.push(hole);
      const moatGeo = new THREE.ShapeGeometry(moatShape);
      const moat = new THREE.Mesh(moatGeo, M.water);
      moat.rotation.x = -Math.PI / 2;
      moat.position.y = 0.08;
      scene.add(moat);
      // 河岸
      const bankGeo = new THREE.ShapeGeometry(moatShape);
      const bank = new THREE.Mesh(bankGeo, new THREE.MeshStandardMaterial({ color: 0x7d7a6c, roughness: 1 }));
      bank.rotation.x = -Math.PI / 2;
      bank.position.y = 0.02;
      bank.receiveShadow = true;
      scene.add(bank);

      /* 护城河上的四座石桥：东华门 / 西华门 / 午门（南） / 神武门（北） */
      for (const b of [
        { x: 414, z: 196, along: 'x' },
        { x: -414, z: 196, along: 'x' },
        { x: 0, z: 600, along: 'z' },
        { x: 0, z: -518, along: 'z' }
      ]) {
        const span = 52, wide = 14;
        const deck = new THREE.Mesh(
          b.along === 'x'
            ? new THREE.BoxGeometry(span, 1.3, wide)
            : new THREE.BoxGeometry(wide, 1.3, span),
          M.marble
        );
        deck.position.set(b.x, 0.75, b.z);
        deck.castShadow = true;
        deck.receiveShadow = true;
        scene.add(deck);
        for (const s of [-1, 1]) {
          const rail = new THREE.Mesh(
            b.along === 'x'
              ? new THREE.BoxGeometry(span, 1.1, 0.5)
              : new THREE.BoxGeometry(0.5, 1.1, span),
            M.marble
          );
          rail.position.set(
            b.along === 'x' ? b.x : b.x + s * (wide / 2 - 0.3),
            1.4,
            b.along === 'x' ? b.z + s * (wide / 2 - 0.3) : b.z
          );
          rail.castShadow = true;
          scene.add(rail);
        }
      }

    }

    /* ===== 景山与宫外中轴 ===== */
    function environs() {
      /* ================= 景山（紫禁城北面的万岁山，中轴线的收束） ================= */
      HILL = { x: 0, z: -880, r: 200, h: 46 };
      const hillGeo = new THREE.SphereGeometry(HILL.r, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2);
      hillGeo.scale(1, HILL.h / HILL.r, 0.72);
      const hillMat = GG.build.groundMaterial('ground', 0x6f7452, 1);
      const hillTexUv = GG.geo.uvScale(hillGeo, 26, 18);
      const hill = new THREE.Mesh(hillTexUv, hillMat);
      hill.position.set(HILL.x, -0.1, HILL.z);
      hill.receiveShadow = true;
      scene.add(hill);
      /* 万岁山本身是一个可点地标：山上四亭没有词条，射线打中亭子后
         会继续往下找，最终落到山体上 */
      hill.userData.info = INFO.jingshan;
      hill.userData.isBuilding = true;
      hill.userData.labelY = HILL.h + 6;
      hill.userData.pickRadius = HILL.r * 0.95;
      if (INFO.jingshan) REG.push(hill);

      // 山面高度函数（树与亭都贴着坡面落座）
      hillY = (x, z) => {
        const dx = (x - HILL.x) / HILL.r;
        const dz = (z - HILL.z) / (HILL.r * 0.72);
        const dd = dx * dx + dz * dz;
        return dd >= 1 ? 0 : Math.max(0, HILL.h * Math.sqrt(1 - dd) - 1.2);
      };
      // 山巅万春亭
      const wz = GG.build.createPavilion({ w: 9, h: 5, roofH: 5.6, tiers: 2, info: null });
      wz.position.set(HILL.x, HILL.h - 0.6, HILL.z);
      scene.add(wz);
      // 山肩四亭：周赏 / 观妙 / 辑芳 / 富览
      const hillPav = [
        { x: 150, z: -880, p: '周赏亭' },
        { x: -150, z: -880, p: '观妙亭' },
        { x: 0, z: -1010, p: '辑芳亭' },
        { x: 0, z: -750, p: '富览亭' }
      ];
      for (const hp of hillPav) {
        const p = GG.build.createPavilion({ w: 8, h: 4.4, roofH: 5, tiers: 1, info: null });
        add(scene, p, { x: hp.x, y: hillY(hp.x, hp.z), z: hp.z });
      }
      // 寿皇殿建筑群：景山正北，与神武门—景山同处一条中轴
      const SH = { x: 0, z: -1080, w: 120, d: 110 };
      yardPave(scene, SH.w - 8, SH.d - 8, SH.x, SH.z);
      wallBox(scene, SH.x, SH.z, SH.w, SH.d, 5.5, 22);
      HALL({
        x: SH.x, z: SH.z + 48, info: null, plaque: '寿皇门',
        w: 22, d: 11, h: 8, roofH: 6, style: 'xieshan',
        tiers: 1, tierH: 1.4, eave: 1.8
      });
      HALL({
        x: SH.x, z: SH.z - 8, info: INFO.shouhuangdian, plaque: '寿皇殿',
        w: 34, d: 20, h: 10, roofH: 8, style: 'xieshan', double: true,
        tiers: 2, tierH: 1.6, eave: 2.4
      });
      for (const sx of [-1, 1]) {
        const side = GG.build.createHall({
          w: 15, d: 19, h: 6.6, roofH: 4.8, style: 'gable',
          tiers: 1, tierH: 0.9, railing: false, stairs: false, eave: 1.3, info: null
        });
        side.position.set(sx * 44, 0, SH.z - 8);
        side.rotation.y = Math.PI / 2;
        scene.add(side);
      }

      /* ================= 宫城外 · 南面中轴（端门—天安门—大清门） =================
         v2.9 重排。原先这段是压缩的：端门 656 / 天安门 792 / 大清门 890，
         整条南轴 230 m 走完，千步廊只有 74 m，天安门前既放不下外金水河，
         也没有地方立七座桥，大清门更像一座小土地庙。
         按实测重排（1:1）：天安门城台压在皇城南墙线上（z=800），
         外金水河 872，长安街 908，千步廊 946–1360，大清门 1372，
         天安门到大清门 545 m —— 《清会典》记这段 T 字广场南北 540 m。
         改这几个数要同步 city.js 的 blocked() 与皇城南墙的缺口。

         史实出处：
         · 天安门  城台高 13 m、下为 1.59 m 汉白玉须弥座、辟五券门（中门
           8.82 × 5.25）、城楼面阔九间进深五间、重檐歇山、通高 33.7 m。
           《大明会典》："天安门五阙，上覆重楼九间，彤扉三十有六。门前
           环河，跨石梁五，石桥前立华表二。门之内立华表二。"
         · 外金水河  宽 16 m；七桥：御路桥长 42 / 宽 8.55、王公桥 37.6 /
           5.78、品级桥 34.97 / 4.66、公生桥 26.43；桥距 5 m，桥南距门洞 62 m。
         · 千步廊  "东西向各百有十间，又折而北向各三十四间，皆联檐通脊"，
           硬山灰筒瓦、红墙；北端接长安左门、长安右门（各三阙）。
         · 大清门  砖石仿木，面阔五间 37.34 m、进深三间 14.37 m、
           汉白玉须弥座、红墙、中央三间辟券门、单檐歇山五样黄琉璃，
           通高 15.61 m（故宫博物院《明代北京皇城诸内门考》）。 */
      const TA_Z = 800;                       // 天安门城台中心（皇城南墙线）
      /* B31：实测外金水河全长 520 m（西通太液池、东通御河），v2.9 只做了
         天安门前的 372 m，两端在长安左右门内侧齐刷刷截断。半长 260 之后
         河身会穿过 x=±196 的皇城折返墙，那段墙必须开水关券洞。 */
      const YH_Z = 872, YH_W = 16, YH_HL = 260;
      const CA_Z = 908;                       // 长安街（T 字横杠）
      const QB_Z0 = 946, QB_Z1 = 1360;        // 千步廊廊房南北两段
      const QB_XIN = 26, QB_D = 10;           // 廊房内墙到中轴 / 进深
      const QB_PITCH = 3.76;                  // B32：一间的柱距（414 m / 110 间）
      const QB_FL = 34 * QB_PITCH;            // 折廊 34 间 = 127.84 m
      const CA_X = 196;                       // 长安左门（+）/ 长安右门（−）
      const DQ_Z = 1372;                      // 大清门
      /* 皇城墙规格（与 city.js 的 HC 同一组数）：T 字外郛是皇城的一部分，
         不能再用 1.2 m 的院墙糊过去，否则长安左右门看着像孤立的门楼（B33）。 */
      const HC_WALL = { h: 7.5, t: 3.2 };

      /* ---------- T 字广场铺装 ---------- */
      {
        /* 铺装从端门（700）一直铺到大清门以南（1400）：端门与天安门之间
           也是皇城内的御道院子，不铺的话两边是两块大草地。 */
        const m = new THREE.Mesh(
          GG.geo.uvScale(new THREE.PlaneGeometry(420, 700), 44, 72),
          GG.build.groundMaterial('paving', 0x9c968a, 0.96)
        );
        m.rotation.x = -Math.PI / 2;
        m.position.set(0, 0.01, 1050);
        m.receiveShadow = true;
        scene.add(m);
        // 御道：中轴一条浅色石板路，从城台下一直到大清门
        const road = new THREE.Mesh(
          GG.geo.uvScale(new THREE.PlaneGeometry(34, 552), 6, 92),
          GG.build.groundMaterial('paving', 0xb0a996, 0.94)
        );
        road.rotation.x = -Math.PI / 2;
        road.position.set(0, 0.02, 1094);
        road.receiveShadow = true;
        scene.add(road);
      }

      /* ---------- 端门内广场：御道两侧的朝房 ----------
         《国朝宫史》："端门之内，东朝房五楹为礼科公署，西朝房五楹为工科
         公署……左右朝房各四十二楹，为六部九卿朝房。"端门至午门之间的
         院落 30680 m²，两侧合计百余间 —— 是这些低矮连房把它围成一条街。
         不做逐间考订：每侧两段通脊连房，进深与檐口按真实朝房比例。 */
      for (const sx of [-1, 1]) {
        for (const [z0, z1] of [[590, 634], [638, 682]]) {
          const c = GG.build.createCorridor({
            length: z1 - z0, depth: 10, h: 4.4, roofH: 3.6, info: null
          });
          add(scene, c, { x: sx * 100, z: (z0 + z1) / 2, ry: sx > 0 ? -Math.PI / 2 : Math.PI / 2 });
        }
        /* 阙左门（东）/ 阙右门（西）：午门左右稍南，坐西朝东 / 坐东朝西，
           面阔三间单檐歇山，出门东为太庙、西为社稷坛，门外有下马碑。 */
        HALL({
          x: sx * 100, z: 575, ry: sx > 0 ? Math.PI / 2 : -Math.PI / 2,
          info: null, plaque: sx > 0 ? '阙左门' : '阙右门',
          w: 15, d: 10, h: 7, roofH: 5.5, style: 'xieshan',
          tiers: 1, tierH: 1.2, eave: 1.6
        });
      }

      /* ---------- 外金水河 ---------- */
      {
        const bed = new THREE.Mesh(
          GG.geo.box(YH_HL * 2 + 3, 0.16, YH_W + 2.8, { y: 0.04, z: YH_Z }), M.darkStone
        );
        bed.receiveShadow = true;
        scene.add(bed);
        const wm = new THREE.Mesh(
          GG.geo.box(YH_HL * 2, 0.18, YH_W, { y: 0.2, z: YH_Z }), M.water
        );
        wm.receiveShadow = true;
        scene.add(wm);
        const banks = [];
        for (const sz of [-1, 1]) {
          banks.push(GG.geo.box(YH_HL * 2 + 3, 0.8, 1.4, {
            y: 0.4, z: YH_Z + sz * (YH_W / 2 + 0.7)
          }));
        }
        for (const sx of [-1, 1]) {
          banks.push(GG.geo.box(1.4, 0.8, YH_W + 2.8, {
            x: sx * (YH_HL + 0.7), y: 0.4, z: YH_Z
          }));
        }
        const bm = new THREE.Mesh(GG.geo.merge(banks), M.marble);
        bm.castShadow = true;
        bm.receiveShadow = true;
        scene.add(bm);
        /* 广场铺装只到 x=±210，河延到 ±260 之后两端各有 50 m 落在草地上。
           补两片地坪，水下那部分被水面盖住，露出来的是河岸。 */
        for (const sx of [-1, 1]) {
          yardPave(scene, 50, 76, sx * 235, YH_Z, 0.012);
          /* 《日下旧闻考》记外金水河「今东西侧为暗沟」：端头收一个石券口，
             不把 520 m 的河做成一条两头砌死的水槽。 */
          const mouth = new THREE.Mesh(
            new THREE.RingGeometry(YH_W * 0.26, YH_W * 0.34, 14, 1, 0, Math.PI),
            M.darkStone
          );
          mouth.rotation.y = sx * Math.PI / 2;
          mouth.position.set(sx * (YH_HL + 1.52), 1.05, YH_Z);
          scene.add(mouth);
          const throat = new THREE.Mesh(
            new THREE.BoxGeometry(0.12, 1.05, YH_W * 0.52), M.darkStone
          );
          throat.position.set(sx * (YH_HL + 1.52), 0.53, YH_Z);
          scene.add(throat);
        }
      }

      /* ---------- 外金水桥：七座三孔拱券 ----------
         旧版整个南轴没有这条河。天安门最标志性的一组石活（七桥 + 华表
         + 石狮）缺席，从南往北看只剩一片砖地。 */
      /* 桥面用的汉白玉：比广场铺装亮一档，否则从高处看桥和地是一样的灰 */
      const marbleBright = new THREE.MeshStandardMaterial({
        color: 0xd6d0be, roughness: 0.82, metalness: 0.02, envMapIntensity: 0.2
      });
      const archBridge = (cx, bw, len, rise) => {
        const n = 10, segLen = len / n;
        const prof = (t) => Math.sin(Math.PI * t);
        const deck = [], posts = [], panels = [];
        /* 桥体：桥面下面必须跟着一段桥身，否则桥面是一块浮在半空的板。
           河身以内的桥身落在水里，河身以外落在岸上，分两段建。 */
        const body = [];
        for (let i = 0; i < n; i++) {
          const t = (i + 0.5) / n;
          const dy = (prof((i + 1) / n) - prof(i / n)) * rise;
          const zc = YH_Z - len / 2 + segLen * (i + 0.5);
          const yTop = 0.85 + prof(t) * rise;
          const ang = -Math.atan2(dy, segLen);
          /* x: cx 不能省 —— 省了七座桥会全部叠在中轴上（第一版就是这样） */
          deck.push(GG.geo.box(bw, 0.34, segLen + 0.12, { x: cx, z: zc, y: yTop, rx: ang }));
          const hBody = yTop - 0.17;
          body.push(GG.geo.box(bw - 0.34, hBody, segLen + 0.1, {
            x: cx, z: zc, y: hBody / 2, rx: ang
          }));
        }
        /* 栏杆：望柱沿桥身每段一根，栏板顺着桥面起伏。
           栏板的长边必须沿 Z（桥是南北向的），写成沿 X 会变成一道道
           横飞的白色横梁 —— 第一版就是这么错的。 */
        for (let i = 0; i <= n; i++) {
          const t = i / n;
          const z = YH_Z - len / 2 + segLen * i;
          const py = 0.85 + prof(t) * rise + 0.25;
          for (const sx of [-1, 1]) {
            const rx = cx + sx * (bw / 2 - 0.17);
            posts.push(GG.geo.box(0.32, 1.0, 0.32, { x: rx, y: py + 0.5, z: z }));
            posts.push(GG.geo.box(0.42, 0.1, 0.42, { x: rx, y: py + 1.03, z: z }));
            posts.push(GG.geo.xform(new THREE.CylinderGeometry(0.13, 0.19, 0.24, 4), {
              x: rx, y: py + 1.18, z: z, ry: Math.PI / 4
            }));
            if (i < n) {
              const t2 = (i + 0.5) / n;
              const py2 = 0.85 + prof(t2) * rise + 0.25;
              const z2 = YH_Z - len / 2 + segLen * (i + 0.5);
              panels.push(GG.geo.box(0.28, 0.1, segLen - 0.42, { x: rx, y: py2 + 0.96, z: z2 }));
              panels.push(GG.geo.box(0.17, 0.46, segLen - 0.42, { x: rx, y: py2 + 0.56, z: z2 }));
              panels.push(GG.geo.box(0.28, 0.1, segLen - 0.42, { x: rx, y: py2 + 0.16, z: z2 }));
            }
          }
        }
        const bm = new THREE.Mesh(GG.geo.merge(body), M.marble);
        bm.castShadow = true;
        bm.receiveShadow = true;
        scene.add(bm);
        const dm = new THREE.Mesh(GG.geo.merge(deck), marbleBright);
        dm.castShadow = true;
        dm.receiveShadow = true;
        scene.add(dm);
        /* 三孔拱券：桥身两侧各开三个券洞，用一块发暗的面板贴上去。
           桥身是一块实心楔形石，不开洞的话从长安街看就是一道白墙。 */
        const holes = [];
        for (const sx of [-1, 1]) {
          const hx = cx + sx * (bw / 2 - 0.15);
          for (let k = 0; k < 3; k++) {
            const az = YH_Z - YH_W / 2 + (YH_W * (k + 0.5)) / 3;
            const aw = YH_W / 3 - 1.5;
            const ah = 1.05;
            holes.push(GG.geo.box(0.1, ah, aw, { x: hx, y: 0.42 + ah / 2, z: az }));
            holes.push(GG.geo.xform(new THREE.CircleGeometry(aw / 2, 10, 0, Math.PI), {
              x: hx, y: 0.42 + ah, z: az, ry: sx > 0 ? Math.PI / 2 : -Math.PI / 2
            }));
          }
        }
        const hm = new THREE.Mesh(GG.geo.merge(holes), M.darkStone);
        scene.add(hm);
        const pm = new THREE.Mesh(GG.geo.merge(posts), M.marble);
        pm.castShadow = true;
        scene.add(pm);
        const sm = new THREE.Mesh(GG.geo.merge(panels), M.marble);
        sm.castShadow = true;
        scene.add(sm);
      };
      /* 五座正桥与五个门洞一一对应，桥距 5 m */
      const BRIDGE = [
        { x: 0, w: 8.55, len: 42, rise: 1.95 },
        { x: 12.17, w: 5.78, len: 37.6, rise: 1.6 },
        { x: -12.17, w: 5.78, len: 37.6, rise: 1.6 },
        { x: 22.39, w: 4.66, len: 34.97, rise: 1.35 },
        { x: -22.39, w: 4.66, len: 34.97, rise: 1.35 }
      ];
      for (const b of BRIDGE) archBridge(b.x, b.w, b.len, b.rise);
      // 公生桥：太庙 / 社稷坛门外的两座，四品以下官员走
      for (const sx of [-1, 1]) archBridge(sx * 170, 7.2, 26.43, 1.1);

      /* ---------- 华表四根 ----------
         《大明会典》："石桥前立华表二。门之内立华表二。"高 9.57 m、
         径 0.98 m，八角须弥座，柱头承露盘上一只蹲兽。旧版只是两根
         光柱子加一块方板，远看像路灯。 */
      const huabiao = (hx, hz) => {
        const parts = [];
        // 八角须弥座
        parts.push(GG.geo.xform(new THREE.CylinderGeometry(1.5, 1.7, 0.5, 8), { x: hx, y: 0.25, z: hz }));
        parts.push(GG.geo.xform(new THREE.CylinderGeometry(1.35, 1.35, 0.9, 8), { x: hx, y: 0.95, z: hz }));
        parts.push(GG.geo.xform(new THREE.CylinderGeometry(1.6, 1.35, 0.35, 8), { x: hx, y: 1.58, z: hz }));
        // 柱身（上细下粗）
        parts.push(GG.geo.xform(new THREE.CylinderGeometry(0.44, 0.52, 6.6, 10), { x: hx, y: 5.05, z: hz }));
        // 云板：横插在柱身上部的两块云头板
        parts.push(GG.geo.box(3.5, 0.34, 0.42, { x: hx, y: 7.1, z: hz }));
        parts.push(GG.geo.box(2.5, 0.5, 0.3, { x: hx, y: 7.1, z: hz }));
        // 承露盘 + 蹲兽
        parts.push(GG.geo.xform(new THREE.CylinderGeometry(0.95, 0.8, 0.24, 10), { x: hx, y: 8.62, z: hz }));
        parts.push(GG.geo.xform(new THREE.SphereGeometry(0.42, 8, 7), {
          x: hx, y: 9.05, z: hz, sy: 1.15
        }));
        parts.push(GG.geo.box(0.34, 0.28, 0.6, { x: hx, y: 9.28, z: hz + 0.18 }));
        const m = new THREE.Mesh(GG.geo.merge(parts), M.marble);
        m.castShadow = true;
        m.receiveShadow = true;
        scene.add(m);
      };
      for (const sx of [-1, 1]) {
        huabiao(sx * 26, YH_Z + 30);      // 石桥前
        huabiao(sx * 26, TA_Z - 42);      // 门之内（端门之间）
      }

      /* ---------- 石狮：金水桥南北各一对 ---------- */
      for (const sx of [-1, 1]) {
        shishi(scene, sx * 15, YH_Z + 30, sx > 0 ? -0.15 : 0.15);
        shishi(scene, sx * 15, YH_Z - 26, sx > 0 ? 0.15 : -0.15);
      }

      /* ---------- 天安门 ----------
         城台本体 72 × 40 × 13（"长 120 米"含两侧马道各 24 m），
         下压 1.59 m 汉白玉须弥座；五券门按实测：中门 5.25 × 8.82，
         其余四门 4.6 × 7.4，门心与桥心对齐（0 / ±12.17 / ±22.39）。
         城楼面阔九间 57.14、进深五间 20.97，加周围廊取 63 × 27。 */
      {
        const tam = GG.build.createGateTower({
          w: 72, d: 40, h: 13,
          plinthH: 1.59,
          mainW: 63, mainD: 27, mainH: 10.6, roofH: 8.6,
          doors: 5, wings: false, style: 'xieshan',
          doorSpec: [
            { x: 0, w: 5.25, h: 8.82 },
            { x: 12.17, w: 4.6, h: 7.4 },
            { x: -12.17, w: 4.6, h: 7.4 },
            { x: 22.39, w: 4.6, h: 7.4 },
            { x: -22.39, w: 4.6, h: 7.4 }
          ],
          ramps: { w: 9, len: 38 },
          info: INFO.tiananmen, plaque: '天安门', dimWin: false
        });
        add(scene, tam, { x: 0, z: TA_Z });
      }

      /* ---------- 端门：形制与天安门同，略小 ---------- */
      {
        const dm = GG.build.createGateTower({
          w: 60, d: 30, h: 11.5,
          plinthH: 1.2,
          mainW: 52, mainD: 22, mainH: 9.2, roofH: 7.6,
          doors: 5, wings: false, style: 'xieshan',
          doorSpec: [
            { x: 0, w: 5.0, h: 8.0 },
            { x: 10.6, w: 4.3, h: 6.8 },
            { x: -10.6, w: 4.3, h: 6.8 },
            { x: 20.2, w: 4.3, h: 6.8 },
            { x: -20.2, w: 4.3, h: 6.8 }
          ],
          info: INFO.duanmen, plaque: '端门'
        });
        add(scene, dm, { x: 0, z: 700 });
      }

      /* ---------- 千步廊 ----------
         《清会典》："门之内千步廊，东西向，各百有十间，又折而北向
         各三十四间，皆联檐通脊。"硬山灰筒瓦、红墙，是明清两代中央
         衙署的办公用房，文东武西。
         旧版每侧只有一段 74 m 的廊子，两头断开，读不出"一条街"。 */
      for (const sx of [-1, 1]) {
        /* B32：南北向 110 间分两段各 55 间（单段 200 m 太长，几何 UV 会拉花）。
           两段合计 410 m / 110 间 = 3.73 m，与史料约 3.8 m 的柱距吻合 ——
           v2.9 的长度本来就是按间数排的，错的是柱列按 12 m 一段自动生成，
           5.8 m 一根柱，走过去数出来只有七十来间。现在按 bays 逐间立枋。 */
        /* 两段首尾相接，不留 4 m 缝：史料「皆联檐通脊」，近景里一道
           断口会把 110 间读成两条各自独立的廊子。 */
        for (const [z0, z1] of [[QB_Z0, 1152], [1152, QB_Z1]]) {
          const c = GG.build.createCorridor({
            length: z1 - z0, depth: QB_D, h: 4.6, roofH: 3.4, bays: 55,
            tileMat: M.tileGray, ridgeMat: M.darkStone, noGlow: true, info: null
          });
          add(scene, c, {
            x: sx * (QB_XIN + QB_D / 2), z: (z0 + z1) / 2,
            ry: sx > 0 ? -Math.PI / 2 : Math.PI / 2
          });
        }
        // 折而北向：34 间，沿长安街南侧向东 / 西展开，柱距与南北廊一致
        const f = GG.build.createCorridor({
          length: QB_FL, depth: QB_D, h: 4.6, roofH: 3.4, bays: 34,
          tileMat: M.tileGray, ridgeMat: M.darkStone, noGlow: true, info: null
        });
        add(scene, f, { x: sx * (36 + QB_FL / 2), z: QB_Z0 - 4, ry: Math.PI });
        /* 折廊东 / 西端离长安门还有 32 m，用一段红墙接到门侧，
           「东接长安左门、西接长安右门」才不是一句空话。
           v3.4：这一段属 T 字外郛，必须用皇城规格 h 7.5 / t 3.2；
           旧版沿用院墙 5.5 / 1.2，墙顶与两端长安门城台接不上。 */
        const joinLen = CA_X - 36 - QB_FL;
        wallRun(scene, joinLen, sx * (CA_X - joinLen / 2), QB_Z0 - 4, 0, HC_WALL.h, HC_WALL.t);
      }


      /* ---------- 千步廊两侧的衙署 ----------
         《清会典》："千步廊两侧分置中央衙署，分列齐整、次第分明"，文东武西。
         真实是六部九卿的办公院落，一进一进的四合院，硬山灰筒瓦。
         只做体量：院墙 + 正房 + 两厢，不题名、不进索引（与四角值房同一口径）。 */
      for (const sx of [-1, 1]) {
        for (const cz of [1040, 1160, 1280]) {
          const cx = sx * 110;
          yardPave(scene, 72, 96, cx, cz, 0.0125);
          wallBox(scene, cx, cz, 76, 100, 5.0, 12);
          const main = GG.build.createCorridor({
            length: 52, depth: 10, h: 4.6, roofH: 3.6,
            tileMat: M.tileGray, ridgeMat: M.darkStone, noGlow: true, info: null
          });
          add(scene, main, { x: cx, z: cz - 30, ry: Math.PI });
          for (const s2 of [-1, 1]) {
            const wing = GG.build.createCorridor({
              length: 30, depth: 8, h: 4.0, roofH: 3.0,
              tileMat: M.tileGray, ridgeMat: M.darkStone, noGlow: true, info: null
            });
            add(scene, wing, {
              x: cx + s2 * 30, z: cz + 12, ry: s2 > 0 ? -Math.PI / 2 : Math.PI / 2
            });
          }
        }
      }

      /* ---------- 长安左门（东）/ 长安右门（西）与 T 字外郛（B33）----------
         天安门的东、西复门，各三阙，门洞东西向，长安街由此穿过。
         左门俗称龙门（殿试放榜），右门俗称虎门（秋审勾决）。
         v2.9 只给门配了一道 1.2 m 厚的院墙，门孤零零地立在 T 字四角。
         北京市文物局记皇城南垣「前复筑 T 形宫廷广场」，两门「南各与
         千步廊东西两端相接，封闭 T 字广场」—— 广场本身是皇城向南凸出
         的外郛，墙必须是皇城规格，且四向连成一条线。 */
      const hcRun = (len, x, z, ry) => {
        const w = GG.build.createWall({
          length: len, h: HC_WALL.h, t: HC_WALL.t, crenel: false,
          /* v3.4：与 city.js 的皇城墙帽同源（0.95 / 0.85）。
             旧版漏传这两个值，工厂回落 0.46 / 0.55，两段墙在 z=800
             接线处坡度与出檐突然变窄，看得出是两截拼起来的。 */
          capRise: 0.95, capOver: 0.85,
          capMat: M.tileCapYellow, ridgeMat: M.ridge
        });
        w.position.set(x, 0, z);
        w.rotation.y = ry;
        scene.add(w);
        return w;
      };
      /* 水关：河延到 ±260 之后会穿过 x=±196 的折返墙（B31）。
         墙在 z 862…882 断开，上部过梁与黄琉璃压顶不断，下部三孔券脸
         压在两岸石墩上 —— 从长安街方向看是「河从红墙下穿过去」。 */
      const sluice = (wx) => {
        const SPAN = 20, HOLE = 4.2, PITCH = SPAN / 3;
        const PIER = (PITCH - HOLE) / 2;
        const piers = [], holes = [], rings = [];
        for (let k = -1; k <= 1; k++) {
          const cz = YH_Z + k * PITCH;
          /* 券间墩 + 券顶以上的实墙：墙必须是实体，只在三处留洞。
             只在墙两面贴暗色板的话，斜俯瞰会看成「几块石板插在河里」。 */
          for (const s of [-1, 1]) {
            piers.push(GG.geo.box(HC_WALL.t, 4.3, PIER, {
              x: wx, y: 2.15, z: cz + s * (HOLE / 2 + PIER / 2)
            }));
          }
          piers.push(GG.geo.box(HC_WALL.t, 0.7, HOLE, {
            x: wx, y: 3.95, z: cz
          }));
          for (const side of [-1, 1]) {
            const hx = wx + side * (HC_WALL.t / 2 + 0.03);
            const ry = side * Math.PI / 2;
            holes.push(GG.geo.box(0.1, 1.5, HOLE, { x: hx, y: 0.75, z: cz }));
            holes.push(GG.geo.xform(
              new THREE.CircleGeometry(HOLE / 2, 16, 0, Math.PI),
              { x: hx, y: 1.5, z: cz, ry }
            ));
            rings.push(GG.geo.xform(
              new THREE.RingGeometry(HOLE / 2, HOLE / 2 + 0.42, 16, 1, 0, Math.PI),
              { x: hx + side * 0.02, y: 1.5, z: cz, ry }
            ));
          }
        }
        const pm = new THREE.Mesh(GG.geo.merge(piers), M.wall);
        pm.castShadow = true;
        pm.receiveShadow = true;
        scene.add(pm);
        scene.add(new THREE.Mesh(GG.geo.merge(holes), M.darkStone));
        scene.add(new THREE.Mesh(GG.geo.merge(rings), M.marble));
        const lintel = new THREE.Mesh(
          GG.geo.box(HC_WALL.t + 0.6, 3.2, 20.4, { x: wx, y: 5.9, z: YH_Z }), M.wall
        );
        lintel.castShadow = true;
        lintel.receiveShadow = true;
        scene.add(lintel);
        const cap = new THREE.Mesh(
          GG.geo.box(HC_WALL.t + 1.4, 0.55, 21, { x: wx, y: 7.72, z: YH_Z }),
          M.tileCapYellow
        );
        cap.castShadow = true;
        scene.add(cap);
      };
      for (const sx of [-1, 1]) {
        const g = GG.build.createGateTower({
          w: 31.34, d: 13.14, h: 6.6,
          plinthH: 1.0,
          mainW: 25, mainD: 10, mainH: 4.6, roofH: 4.0,
          doors: 3, wings: false, style: 'xieshan',
          doorSpec: [
            { x: 0, w: 4.2, h: 5.2 },
            { x: 8.4, w: 3.6, h: 4.6 },
            { x: -8.4, w: 3.6, h: 4.6 }
          ],
          plaque: sx > 0 ? '长安左门' : '长安右门',
          info: null
        });
        add(scene, g, { x: sx * CA_X, z: CA_Z, ry: Math.PI / 2 });
        /* 折返点：皇城南墙（z=800，city.js 横贯 ±1120）在此转南。
           一个方形墩把 T 形接头做实，不然横墙与折返墙只是穿模相交。 */
        const pier = new THREE.Mesh(
          GG.geo.box(11, HC_WALL.h, 11, {
            x: sx * CA_X, y: HC_WALL.h / 2, z: TA_Z
          }), M.wall
        );
        pier.castShadow = true;
        pier.receiveShadow = true;
        scene.add(pier);
        scene.add(new THREE.Mesh(
          GG.geo.box(12.4, 0.6, 12.4, { x: sx * CA_X, y: HC_WALL.h + 0.3, z: TA_Z }),
          M.tileCapYellow
        ));
        /* 北段到水关，水关到门北端；门占 z 892…924，长安街从券洞穿过 */
        hcRun(62, sx * CA_X, 831, Math.PI / 2);      // 800 → 862
        sluice(sx * CA_X);                            // 862 → 882
        hcRun(10, sx * CA_X, 887, Math.PI / 2);      // 882 → 892
        /* 门南端 → 大清门：T 字广场的东西外墙（内包千步廊与两侧衙署） */
        hcRun(DQ_Z - 924, sx * CA_X, (924 + DQ_Z) / 2, Math.PI / 2);
        /* 大清门两翼南墙：外郛封口，广场到此为止 */
        hcRun(CA_X - 18.7, sx * (CA_X + 18.7) / 2, DQ_Z, 0);
      }

      /* ---------- 大清门（明大明门 / 民国中华门）----------
         实测：面阔五间 37.34 m、进深三间 14.37 m、通高 15.61 m，
         汉白玉须弥座 + 红色抹灰墙身，中央三间辟券门，单檐歇山五样
         黄琉璃。砖石仿木，没有柱廊 —— 屋顶直接落在墙上。
         门前"地正方，绕以石阑，左右石狮各一，下马石牌各一"。 */
      {
        const W = 37.34, D = 14.37, PH = 1.3, BH = 6.2;
        const g = new THREE.Group();
        const p = GG.geo.terraceGeometry(W + 2.6, D + 2.6, PH, 1, true);
        const pm = new THREE.Mesh(p.geo, M.marble);
        pm.castShadow = true;
        pm.receiveShadow = true;
        g.add(pm);
        const body = new THREE.Mesh(GG.geo.fitUV(new THREE.BoxGeometry(W, BH, D), 0.3, BH), M.wall);
        body.position.y = PH + BH / 2;
        body.castShadow = true;
        body.receiveShadow = true;
        g.add(body);
        const dws = [{ x: 0, w: 5.4, h: 5.6 }, { x: 8.6, w: 4.6, h: 5.0 }, { x: -8.6, w: 4.6, h: 5.0 }];
        for (const d of dws) {
          const pl = new THREE.Mesh(
            new THREE.PlaneGeometry(d.w, d.h),
            new THREE.MeshStandardMaterial({ color: 0x181009, roughness: 1 })
          );
          pl.position.set(d.x, PH + d.h / 2, D / 2 + 0.06);
          g.add(pl);
          /* 券脸外圈收窄到 0.54 w：0.62 w 时中门券顶到 10.25 m，
             正好压住檐下 9.9 m 的「大清门」石匾，蓝字只剩上半截。 */
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(d.w * 0.5, d.w * 0.54, 14, 1, 0, Math.PI), M.stone
          );
          ring.position.set(d.x, PH + d.h, D / 2 + 0.08);
          g.add(ring);
        }
        const roof = GG.build.createHall({
          w: W - 2.6, d: D - 1.4, h: 3.0, roofH: 4.8,
          style: 'xieshan', tiers: 0, railing: false, stairs: false,
          eave: 2.5, info: INFO.daqingmen, plaque: '大清门', dimWin: true
        });
        roof.position.y = PH + BH;
        g.add(roof);
        g.position.set(0, 0, DQ_Z);
        g.userData.info = INFO.daqingmen;
        g.userData.isBuilding = true;
        g.userData.labelY = PH + BH + 3.0 + 4.8 + 3;
        g.userData.pickRadius = 24;
        scene.add(g);
        REG.push(g);

        /* 棋盘街：大清门前的方形广场，"绕以石阑"。 */
        const YZ = DQ_Z + 34;
        yardPave(scene, 132, 56, 0, YZ, 0.0125);
        const rail = new THREE.Mesh(
          GG.geo.railingGeometry(132, 56, 1.15, 1.0, { s: 40, n: 40 }), M.marble
        );
        rail.position.set(0, 0.02, YZ);
        rail.castShadow = true;
        rail.receiveShadow = true;
        scene.add(rail);
        for (const sx of [-1, 1]) {
          shishi(scene, sx * 23, DQ_Z + 13, sx > 0 ? -0.15 : 0.15);
          /* 下马碑（B34）：《日下旧闻考》「左右石狮各一，下马石牌各一」；
             故宫博物院《下马碑》记碑正反两面刻「官员人等至此下马」八字。
             v2.9 只是一块 1.4 × 3.2 的光面石板，近看读不出是碑。 */
          const parts = [
            GG.geo.box(2.4, 0.22, 1.3, { y: 0.11 }),     // 三层石条基座
            GG.geo.box(2.1, 0.22, 1.15, { y: 0.33 }),
            GG.geo.box(1.9, 0.2, 1.02, { y: 0.54 }),
            GG.geo.box(1.4, 3.0, 0.42, { y: 2.14 }),     // 碑身
            GG.geo.box(1.75, 0.38, 0.52, { y: 3.78 }),   // 碑额
            GG.geo.box(1.9, 0.16, 0.6, { y: 4.02 })
          ];
          for (const s2 of [-1, 1]) {
            // 抱鼓石：碑身四角戗石，圆面朝南北
            parts.push(GG.geo.xform(new THREE.CylinderGeometry(0.5, 0.5, 0.24, 14), {
              x: s2 * 0.86, y: 1.1, z: 0, rx: Math.PI / 2
            }));
            parts.push(GG.geo.box(0.5, 0.22, 0.34, { x: s2 * 0.86, y: 0.65, z: 0 }));
          }
          const st = new THREE.Group();
          const sm = new THREE.Mesh(GG.geo.merge(parts), M.stone);
          sm.castShadow = true;
          sm.receiveShadow = true;
          st.add(sm);
          const faceMat = new THREE.MeshStandardMaterial({
            map: GG.getStele('官员人等至此下马'), roughness: 1, metalness: 0
          });
          const faceGeo = new THREE.PlaneGeometry(1.12, 2.8);
          for (const sz of [-1, 1]) {
            const face = new THREE.Mesh(faceGeo, faceMat);
            face.position.set(0, 2.14, sz * 0.216);
            if (sz < 0) face.rotation.y = Math.PI;
            st.add(face);
          }
          st.position.set(sx * 16, 0, DQ_Z + 16);
          scene.add(st);
        }
      }


      /* ---------- 太庙 / 社稷坛 ----------
         两组坛庙原来各只有一座正殿 + 一座门，围着 190 × 148 的空院子，
         从斜俯瞰看是整个南轴最空的两块地。真实太庙是"戟门—前殿—中殿—
         后殿"三进院，配殿与廊庑贴着院墙；社稷坛是"戟门—拜殿—方坛"。
         这一版补院内的第二、三进殿与东西配殿、东西廊庑，不做逐间考订。
         位置也南移到 762：端门在 700，太庙应当在端门与天安门之间。 */
      const TM = { x: 300, z: 762, w: 196, d: 196 };
      yardPave(scene, TM.w - 8, TM.d - 8, TM.x, TM.z);
      wallBox(scene, TM.x, TM.z, TM.w, TM.d, 5.8, 20);
      HALL({
        x: TM.x, z: 848, info: null, plaque: '戟门',
        w: 22, d: 11, h: 7.5, roofH: 5.5, style: 'xieshan',
        tiers: 1, tierH: 1.4, eave: 1.8
      });
      HALL({
        x: TM.x, z: 792, info: INFO.taimiao, plaque: '享殿',
        w: 66, d: 34, h: 12, roofH: 10, style: 'hip', double: true,
        tiers: 2, tierH: 1.8, eave: 2.6
      });
      HALL({
        x: TM.x, z: 744, info: null, plaque: '中殿',
        w: 56, d: 26, h: 10, roofH: 8.5, style: 'hip', double: true,
        tiers: 2, tierH: 1.6, eave: 2.3
      });
      HALL({
        x: TM.x, z: 702, info: null, plaque: '后殿',
        w: 48, d: 24, h: 9.5, roofH: 8, style: 'hip', double: true,
        tiers: 2, tierH: 1.5, eave: 2.2
      });
      for (const sx of [-1, 1]) {
        // 东西配殿（前殿两侧）
        const side = GG.build.createHall({
          w: 16, d: 42, h: 7.5, roofH: 5.6, style: 'xieshan',
          tiers: 1, tierH: 1.2, railing: false, stairs: true, eave: 1.6, info: null
        });
        side.position.set(TM.x + sx * 58, 0, 792);
        side.rotation.y = Math.PI / 2;
        scene.add(side);
        // 东西廊庑：贴院墙的一长排连房
        const c = GG.build.createCorridor({
          length: 150, depth: 9, h: 4.4, roofH: 3.6, info: null
        });
        add(scene, c, { x: TM.x + sx * 88, z: 780, ry: Math.PI / 2 });
      }
      // 二进院的分隔墙 + 中门
      for (const sx of [-1, 1]) {
        wallRun(scene, 70, TM.x + sx * 60, 768, 0, 5.2);
      }
      HALL({
        x: TM.x, z: 768, info: null,
        w: 18, d: 9, h: 6.4, roofH: 5, style: 'xieshan',
        tiers: 1, tierH: 1.1, eave: 1.5
      });
      lawn(scene, TM.w - 16, 34, TM.x, 866);
      bed(scene, TM.x - 70, 866, 3.2);
      bed(scene, TM.x + 70, 866, 3.2);

      // 社稷坛（中山公园）：中轴西侧，五色土祭坛 + 拜殿
      const SJ = { x: -300, z: 762, w: 196, d: 196 };
      yardPave(scene, SJ.w - 8, SJ.d - 8, SJ.x, SJ.z);
      wallBox(scene, SJ.x, SJ.z, SJ.w, SJ.d, 5.8, 20);
      HALL({
        x: SJ.x, z: 848, info: null, plaque: '戟门',
        w: 22, d: 11, h: 7.5, roofH: 5.5, style: 'xieshan',
        tiers: 1, tierH: 1.4, eave: 1.8
      });
      HALL({
        x: SJ.x, z: 800, info: null, plaque: '拜殿',
        w: 62, d: 26, h: 9, roofH: 8, style: 'xieshan', double: true,
        tiers: 2, tierH: 1.6, eave: 2.2
      });
      for (const sx of [-1, 1]) {
        const side = GG.build.createHall({
          w: 16, d: 38, h: 7.2, roofH: 5.4, style: 'xieshan',
          tiers: 1, tierH: 1.2, railing: false, stairs: true, eave: 1.6, info: null
        });
        side.position.set(SJ.x + sx * 56, 0, 800);
        side.rotation.y = Math.PI / 2;
        scene.add(side);
        const c = GG.build.createCorridor({
          length: 150, depth: 9, h: 4.4, roofH: 3.6, info: null
        });
        add(scene, c, { x: SJ.x + sx * 88, z: 786, ry: Math.PI / 2 });
      }
      // 社稷坛：三层方坛 + 五色土
      {
        const alt = new THREE.Group();
        const altGeo = GG.geo.terraceGeometry(46, 46, 3.2, 3);
        const am = new THREE.Mesh(altGeo.geo, M.stone);
        am.castShadow = true;
        am.receiveShadow = true;
        alt.add(am);
        const ar = new THREE.Mesh(GG.geo.railingGeometry(46, 46, 1.0, 0.8), M.marble);
        ar.position.y = 3.2;
        ar.castShadow = true;
        alt.add(ar);
        // 五色土：东青、南赤、中黄、西白、北黑
        const soilCols = [0x5f8f86, 0xb06a4a, 0xc9a94e, 0xd8d2c2, 0x5a5a60];
        const soilMats = soilCols.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1 }));
        const top = 3.32;
        const cells = [
          { x: 10, z: 0, m: 0 },   // 东青
          { x: 0, z: 10, m: 1 },   // 南赤
          { x: 0, z: 0, m: 2 },    // 中黄
          { x: -10, z: 0, m: 3 },  // 西白
          { x: 0, z: -10, m: 4 }   // 北黑
        ];
        for (const cell of cells) {
          const s = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), soilMats[cell.m]);
          s.rotation.x = -Math.PI / 2;
          s.position.set(cell.x, top, cell.z);
          s.receiveShadow = true;
          alt.add(s);
        }
        // 坛 central 社主石柱
        const zhu = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 5.6, 10), M.marble);
        zhu.position.set(0, top + 2.8, 0);
        zhu.castShadow = true;
        alt.add(zhu);
        alt.position.set(SJ.x, 0, SJ.z - 70);
        alt.userData.info = INFO.shejitan;
        alt.userData.isBuilding = true;
        alt.userData.labelY = 9;
        alt.userData.pickRadius = 30;
        scene.add(alt);
        REG.push(alt);
      }

      /* ================= 皇城 / 内城 / 外城 =================
         宫城之外的城市骨架。不消耗 Math.random（内部独立 LCG），
         所以不会推动 ?seed=1 的既有随机流。
         第二个参数把城门与坛庙挂进索引：远景也能点开读词条。 */
      if (GG.city) {
        GG.city.build(scene, (group, key, labelY, radius) => {
          const info = INFO[key];
          if (!group || !info) return;
          group.userData.info = info;
          group.userData.isBuilding = true;
          group.userData.labelY = labelY || group.userData.labelY || 24;
          group.userData.pickRadius = radius || group.userData.pickRadius || 30;
          REG.push(group);
        });
      }

    }

    /* ===== 树木与小件 ===== */
    function scatterLayer() {
      /* ================= 树木 ================= */
      const tg = GG.build.treeGeometries();
      const pinePos = [];
      const cypPos = [];

      // 在矩形区域内散布（带成簇效果，避免均匀网格感）
      function scatter(list, count, x0, x1, z0, z1, sMin, sMax, yFn) {
        const clusters = Math.max(2, Math.round(count / 6));
        const cs = [];
        for (let c = 0; c < clusters; c++) {
          cs.push([x0 + Math.random() * (x1 - x0), z0 + Math.random() * (z1 - z0)]);
        }
        for (let i = 0; i < count; i++) {
          const useCluster = Math.random() < 0.72;
          let x, z;
          if (useCluster) {
            const c = cs[Math.floor(Math.random() * cs.length)];
            const a = Math.random() * Math.PI * 2, r = Math.pow(Math.random(), 0.6) * (Math.min(x1 - x0, z1 - z0) * 0.22 + 6);
            x = c[0] + Math.cos(a) * r;
            z = c[1] + Math.sin(a) * r;
          } else {
            x = x0 + Math.random() * (x1 - x0);
            z = z0 + Math.random() * (z1 - z0);
          }
          x = Math.max(x0, Math.min(x1, x));
          z = Math.max(z0, Math.min(z1, z));
          const s = sMin + Math.random() * (sMax - sMin);
          list.push([x, z, s, yFn ? yFn(x, z) : 0]);
        }
      }

      // 御花园：最密
      scatter(cypPos, 16, -56, 56, GARDEN_Z - 40, GARDEN_Z + 34, 0.72, 1.05);
      scatter(pinePos, 20, -58, 58, GARDEN_Z - 42, GARDEN_Z + 36, 0.68, 1.0);
      // 慈宁宫花园（西路，含清斋前一方水池边）
      scatter(cypPos, 7, -356, -280, -206, -62, 0.66, 0.95);
      scatter(pinePos, 8, -356, -280, -206, -62, 0.62, 0.9);
      // 宁寿宫区与乾隆花园
      scatter(cypPos, 7, 186, 288, -462, -330, 0.6, 0.92);
      scatter(pinePos, 8, 186, 288, -462, -330, 0.58, 0.9);
      scatter(cypPos, 8, 302, 368, -416, -334, 0.55, 0.85);
      scatter(pinePos, 6, 302, 368, -416, -334, 0.52, 0.8);
      // 寿皇殿院与景山东麓
      scatter(pinePos, 10, 214, 326, -950, -850, 0.6, 0.9);
      scatter(cypPos, 8, 214, 326, -950, -850, 0.58, 0.85);
      scatter(pinePos, 26, -250, 200, -1015, -790, 0.75, 1.25, hillY);
      // 太庙 / 社稷坛
      scatter(pinePos, 30, 210, 380, 662, 780, 0.7, 1.1);
      scatter(cypPos, 12, 210, 380, 662, 780, 0.68, 1.0);
      scatter(cypPos, 26, -380, -210, 662, 780, 0.7, 1.1);
      // 东西六宫各院前庭（院心坐标见 layout 顶部的 SIX_COURTS）
      for (const [cx, cz] of SIX_COURTS) {
        scatter(cypPos, 2, cx - 18, cx + 18, cz + 6, cz + 24, 0.5, 0.78);
        scatter(pinePos, 1, cx - 18, cx + 18, cz + 6, cz + 24, 0.5, 0.75);
      }
      // 城墙内侧林荫（避开四角马道：x 322..344）
      for (const sx of [-1, 1]) {
        scatter(pinePos, 18, sx > 0 ? 322 : -362, sx > 0 ? 344 : -322, -430, 430, 0.75, 1.15);
        scatter(cypPos, 10, sx > 0 ? 322 : -362, sx > 0 ? 344 : -322, -430, 430, 0.7, 1.05);
      }
      // 东西路院落间隙（北半段；南半段已布置外东路 / 外西路院落，不再撒树）
      for (const sx of [-1, 1]) {
        scatter(cypPos, 9, sx > 0 ? 262 : -318, sx > 0 ? 318 : -262, -330, 20, 0.6, 0.9);
        scatter(pinePos, 7, sx > 0 ? 262 : -318, sx > 0 ? 318 : -262, -330, 20, 0.55, 0.85);
      }
      // 前朝两翼（文华殿 / 武英殿 内侧）古树成行
      scatter(pinePos, 10, 112, 162, 150, 290, 0.7, 1.05);
      scatter(cypPos, 7, 112, 162, 150, 290, 0.66, 0.98);
      scatter(pinePos, 10, -162, -112, 150, 290, 0.7, 1.05);
      scatter(cypPos, 7, -162, -112, 150, 290, 0.66, 0.98);
      // 外东路 / 外西路南段院落之南
      scatter(pinePos, 8, 210, 330, 300, 400, 0.7, 1.05);
      scatter(cypPos, 6, 210, 330, 300, 400, 0.66, 1.0);
      scatter(pinePos, 8, -330, -210, 300, 400, 0.7, 1.05);
      scatter(cypPos, 6, -330, -210, 300, 400, 0.66, 1.0);
      // 景山：满山松柏（hillY 已在景山一节定义）
      scatter(pinePos, 90, HILL.x - HILL.r, HILL.x + HILL.r, HILL.z - HILL.r * 0.72, HILL.z + HILL.r * 0.72, 0.9, 1.5, hillY);
      scatter(cypPos, 60, HILL.x - HILL.r, HILL.x + HILL.r, HILL.z - HILL.r * 0.72, HILL.z + HILL.r * 0.72, 0.85, 1.35, hillY);
      // 护城河外林带
      scatter(pinePos, 30, -620, 620, -700, -560, 1.0, 1.55);
      scatter(pinePos, 26, -620, 620, 646, 780, 1.0, 1.55);
      scatter(cypPos, 22, 520, 700, -560, 560, 1.0, 1.5);
      scatter(cypPos, 22, -700, -520, -560, 560, 1.0, 1.5);

      /* 京师（皇城 / 内城 / 外城）的树位由 city.js 预算好，
         这里并进同一批实例；放在既有 scatter 之后，前序随机流不变。 */
      if (GG.city && GG.city.treeSpots) {
        for (const p of GG.city.treeSpots.pine) pinePos.push(p);
        for (const p of GG.city.treeSpots.cyp) cypPos.push(p);
      }

      /* v3.4：御花园补植古树。史实园内现存古树 160 余株，旧版只有 36 棵
         松柏；这里按连理柏、坤宁门古楸、十八罗汉柏、驼峰柏、龙爪槐的
         名义补 30 株示意树位（固定坐标，不调用 Math.random）。
         追加在所有 scatter 与京师 treeSpots 之后：前序随机流逐位不变，
         新实例只消耗各自末尾的旋转 / 着色随机数，不挪任何既有树位。 */
      const gardenTrees = [
        [0, -386, 1.15, 0],                     // 连理柏（天一门内、中轴）
        [8, -368, 0.95, 0], [-8, -368, 0.95, 0],  // 坤宁门前古楸
        [40, -396, 1.0, 0], [28, -414, 0.9, 0],   // 驼峰柏 / 凤凰柏
        [60, -372, 1.1, 0], [-60, -372, 1.1, 0],  // 东南 / 西南龙爪槐
        [18, -382, 0.92, 0], [-18, -382, 0.92, 0],
        [18, -396, 0.88, 0], [-18, -396, 0.88, 0],
        [18, -410, 0.9, 0], [-18, -410, 0.9, 0],
        [18, -418, 0.86, 0], [-18, -418, 0.86, 0],
        [18, -450, 0.92, 0], [-18, -450, 0.92, 0],
        [18, -462, 0.88, 0], [-18, -462, 0.88, 0],
        [46, -386, 0.85, 0], [-46, -386, 0.85, 0],
        [48, -452, 0.9, 0], [-48, -452, 0.9, 0],
        [0, -466, 0.95, 0],
        [34, -440, 0.86, 0], [-34, -440, 0.86, 0]
      ];
      for (const p of gardenTrees) cypPos.push(p);
      for (const p of [[24, -400, 0.8, 0], [-24, -400, 0.8, 0],
                       [26, -456, 0.82, 0], [-26, -456, 0.82, 0]]) pinePos.push(p);

      const dummy = new THREE.Object3D();
      const _tc = new THREE.Color();
      function inst(geo, mat, list, shadow, tint) {
        const im = new THREE.InstancedMesh(geo, mat, list.length);
        im.castShadow = shadow;
        im.receiveShadow = true;
        list.forEach((p, i) => {
          dummy.position.set(p[0], p[3] || 0, p[1]);
          dummy.scale.setScalar(p[2]);
          dummy.rotation.y = Math.random() * Math.PI * 2;
          dummy.updateMatrix();
          im.setMatrixAt(i, dummy.matrix);
          if (tint) {
            const v = 0.72 + Math.random() * 0.62;
            _tc.setRGB(v * (0.9 + Math.random() * 0.2), v, v * (0.85 + Math.random() * 0.2));
            im.setColorAt(i, _tc);
          }
        });
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        scene.add(im);
        return im;
      }
      inst(tg.pine.trunk, M.trunk, pinePos, false);
      inst(tg.pine.leaf, M.leaf, pinePos, true, true);
      inst(tg.pine.top, M.leaf2, pinePos, false, true);
      inst(tg.cypress.trunk, M.trunk, cypPos, false);
      inst(tg.cypress.leaf, M.leaf, cypPos, true, true);
      inst(tg.cypress.top, M.leaf2, cypPos, false, true);

      /* ================= 华表 / 铜狮 之类的小品（简） ================= */
      const ornament = [];
      // 太和门前的铜狮
      for (const sx of [-1, 1]) lion(scene, sx * 14, 318, sx > 0 ? -0.2 : 0.2);
      /* v3.4：这一对原置于体仁阁 / 弘义阁前，故宫博物院《故宫的铜狮》
         记载的六对里没有这个位置；改置长春宫前——六宫中唯一有铜狮的院落。
         只改坐标、不增删 lion() 调用，几何数量与随机流次数逐位不变。 */
      for (const sx of [-1, 1]) lion(scene, -224 + sx * 10, -173, sx > 0 ? -0.2 : 0.2);
      // 午门前的陈设（嘉量亭 / 日晷原在阙门内，这里只留一对石碑）
      for (const sx of [-1, 1]) {
        ornament.push(GG.geo.xform(new THREE.CylinderGeometry(0.7, 0.9, 8, 10), { x: sx * 30, y: 4, z: 634 }));
        ornament.push(GG.geo.box(2.6, 0.6, 2.6, { x: sx * 30, y: 8.3, z: 634 }));
      }
      const orn = new THREE.Mesh(GG.geo.merge(ornament), M.darkStone);
      orn.castShadow = true;
      scene.add(orn);

    }

    /* 按原顺序执行：对象创建顺序不变，?seed=1 的随机数流才一致。
       段间让出主线程，加载条反映真实进度（让出不消耗随机数）。 */
    window.__mark && window.__mark('pre-frontCourt');
    if (step) step(30);
    await new Promise((r) => setTimeout(r, 16));
    frontCourt();
    window.__mark && window.__mark('frontCourt');

    if (step) step(52);
    await new Promise((r) => setTimeout(r, 16));
    palaces();
    window.__mark && window.__mark('palaces');

    if (step) step(66);
    await new Promise((r) => setTimeout(r, 16));
    defenses();
    window.__mark && window.__mark('defenses');

    if (step) step(74);
    await new Promise((r) => setTimeout(r, 16));
    environs();
    window.__mark && window.__mark('environs');

    if (step) step(82);
    await new Promise((r) => setTimeout(r, 16));
    scatterLayer();
    window.__mark && window.__mark('scatterLayer');

    if (step) step(94);
    await new Promise((r) => setTimeout(r, 16));

    /* ================= 宫灯：夜间点亮的自发光灯笼 =================
       灯体与灯杆各一个 InstancedMesh，16 座合计 2 个 draw call。
       材质强度由 Stage.setSun 按夜晚系数调节，白天完全不发光。 */
    const lanternSpots = [
      [-78, 232], [78, 232], [-78, 300], [78, 300],
      [-46, 356], [46, 356], [-58, -128], [58, -128],
      [-58, -212], [58, -212], [-40, -322], [40, -322],
      [-158, -140], [158, -140], [-196, 62], [196, 62]
    ];
    const lampGeo = new THREE.SphereGeometry(0.62, 8, 6);
    lampGeo.scale(1, 1.3, 1);
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0x6d2011, emissive: 0xff9a48, emissiveIntensity: 0, roughness: 0.82
    });
    const lampMesh = new THREE.InstancedMesh(lampGeo, lampMat, lanternSpots.length);
    const poleGeo = new THREE.CylinderGeometry(0.07, 0.10, 3.1, 5);
    const poleMesh = new THREE.InstancedMesh(poleGeo, M.wood, lanternSpots.length);
    poleMesh.castShadow = true;
    const _lampDummy = new THREE.Object3D();
    lanternSpots.forEach(([x, z], i) => {
      _lampDummy.position.set(x, 3.75, z);
      _lampDummy.updateMatrix();
      lampMesh.setMatrixAt(i, _lampDummy.matrix);
      _lampDummy.position.set(x, 1.55, z);
      _lampDummy.updateMatrix();
      poleMesh.setMatrixAt(i, _lampDummy.matrix);
    });
    lampMesh.instanceMatrix.needsUpdate = true;
    poleMesh.instanceMatrix.needsUpdate = true;
    scene.add(poleMesh);
    scene.add(lampMesh);
    GG.build.MAT.lantern = lampMat;

    /* 灯晕：16 个加法混合的点精灵，一个 draw call。
       只有发光体本身时，夜里是一排小红点；加一圈柔光才像灯笼。 */
    const glowPos = new Float32Array(lanternSpots.length * 3);
    lanternSpots.forEach(([x, z], i) => {
      glowPos[i * 3] = x;
      glowPos[i * 3 + 1] = 3.75;
      glowPos[i * 3 + 2] = z;
    });
    const glowGeo = new THREE.BufferGeometry();
    glowGeo.setAttribute('position', new THREE.BufferAttribute(glowPos, 3));
    const glowMat = new THREE.PointsMaterial({
      map: t.glow, size: 11, sizeAttenuation: true, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false,
      color: 0xffb066, opacity: 0
    });
    const glow = new THREE.Points(glowGeo, glowMat);
    glow.frustumCulled = false;
    glow.renderOrder = 4;
    scene.add(glow);
    GG.build.MAT.lanternGlow = glowMat;

    /* ============================================================
       v3.4 后宫与御花园陈设（纯装饰，不进 REG）
       ------------------------------------------------------------
       与宫灯同属 layout 尾部：scatterLayer() 的树位、实例旋转与着色
       随机流已全部走完，这里只新增几何与固定坐标，?seed=1 下宫城树位
       逐位不变；新增陈设一概不挂 info，避免变成「点得开、空卡」的幽灵条目。
       史实口径：紫禁城铜狮共 6 对（太和门 / 乾清门 / 养心门 / 长春宫 /
       宁寿门 / 养性门），东西六宫门前并无石狮；宫中因防火、防刺客，
       除园苑外树木稀少，六宫院内只补铺装、盆花、铜缸，不成片种树。
       ============================================================ */
    {
      const BR = GG.build.createBronzeSet;

      /* 补齐史实六对铜狮中尚缺的三对；长春宫那一对由 scatterLayer 改坐标迁入 */
      const lionSpots = [
        [-88 - 9, -108, 0.2], [-88 + 9, -108, -0.2],     // 养心门
        [236 - 11, -312, 0.2], [236 + 11, -312, -0.2],   // 宁寿门（皇极门位）
        [236 - 10, -422, 0.2], [236 + 10, -422, -0.2]    // 养性门
      ];
      for (const [lx, lz, ry] of lionSpots) lion(scene, lx, lz, ry);

      /* 六宫院内：铺装 + 四盆盆花 + 一口太平缸。
         院宽 62、深 66，正殿在北、配殿贴东西，空地只有中轴南半条；
         点位压在 x ±26、z +2…+24 之间，不穿台基也不挡院门。 */
      const potSpots = [];
      for (const [cx, cz] of SIX_COURTS) {
        yardPave(scene, 50, 54, cx, cz, 0.012);
        potSpots.push([cx - 15, cz + 2], [cx + 15, cz + 2],
                      [cx - 15, cz + 16], [cx + 15, cz + 16]);
        const vat = BR('vat', cx + 26, cz + 20);
        vat.scale.setScalar(0.85);
        scene.add(vat);
      }

      /* 御花园：盆景、奇石、天一门前的铜香炉 */
      for (const [px, pz] of [
        [-30, -396], [30, -396], [-30, -452], [30, -452],
        [-58, -426], [58, -426], [-12, -462], [12, -462]
      ]) potSpots.push([px, pz]);
      const incense = BR('ding', 0, -386);
      incense.scale.setScalar(0.8);
      scene.add(incense);

      /* 盆花：两个 InstancedMesh、固定坐标、零 Math.random */
      const potGeo = new THREE.CylinderGeometry(0.95, 0.72, 1.0, 10);
      const bloomGeo = new THREE.SphereGeometry(1.12, 8, 6);
      const potMesh = new THREE.InstancedMesh(potGeo, M.marble, potSpots.length);
      const bloomMesh = new THREE.InstancedMesh(
        bloomGeo,
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }),
        potSpots.length
      );
      const _pd = new THREE.Object3D();
      const _pc = new THREE.Color();
      const petalCols = [0xc0453f, 0xd2793a, 0xcfc06a, 0xb8548a];
      potSpots.forEach(([px, pz], i) => {
        _pd.position.set(px, 0.5, pz);
        _pd.scale.setScalar(1);
        _pd.updateMatrix();
        potMesh.setMatrixAt(i, _pd.matrix);
        _pd.position.set(px, 1.62, pz);
        _pd.scale.set(1, 0.78, 1);
        _pd.updateMatrix();
        bloomMesh.setMatrixAt(i, _pd.matrix);
        bloomMesh.setColorAt(i, _pc.setHex(petalCols[i % petalCols.length]));
      });
      potMesh.instanceMatrix.needsUpdate = true;
      bloomMesh.instanceMatrix.needsUpdate = true;
      if (bloomMesh.instanceColor) bloomMesh.instanceColor.needsUpdate = true;
      potMesh.castShadow = true;
      bloomMesh.castShadow = true;
      scene.add(potMesh);
      scene.add(bloomMesh);

      /* 奇石：园中散布的太湖石示意，固定坐标零随机 */
      const rockSpots = [
        [-24, -388], [24, -388], [-46, -440], [46, -440],
        [-62, -410], [62, -410], [-36, -466], [36, -466]
      ];
      const rockMesh = new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(1.7, 0), M.stone, rockSpots.length
      );
      rockSpots.forEach(([rx, rz], i) => {
        _pd.position.set(rx, 1.2, rz);
        _pd.scale.set(0.8 + (i % 3) * 0.18, 1 + (i % 2) * 0.35, 0.85);
        _pd.updateMatrix();
        rockMesh.setMatrixAt(i, _pd.matrix);
      });
      rockMesh.instanceMatrix.needsUpdate = true;
      rockMesh.castShadow = true;
      rockMesh.receiveShadow = true;
      scene.add(rockMesh);
    }

    return REG;
  };

  GG.INFO = INFO;
  GG.REGISTRY = REG;
})();
