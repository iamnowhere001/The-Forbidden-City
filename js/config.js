/* ============================================================
   全局配置
   颜色、光照、雾、标签阈值、机位表、屋顶曲率集中在这里。
   改场景基调只需要动这个文件，不必翻 app.js。
   ============================================================ */
(function () {
  const GG = (window.GG = window.GG || {});

  GG.CONFIG = {
    /* ---------- 渲染质量（低端机降级时改这里） ---------- */
    quality: {
      pixelRatioCap: 2.0,
      /* 动态分辨率：帧率低于 downFps 逐级降渲染倍率，稳定在 upFps 以上再逐级升回。
         软渲染（截图回归）同样生效，只是 SwiftShader 下降档也救不回来，属预期。
         基准机是 M4，45/57 的阈值定得太保守，轻微抖动就掉档；放到 40/58。 */
      drs: { scales: [1, 0.92, 0.84], downFps: 40, upFps: 58, needGood: 2 },
      shadowMapSize: 8192,
      /* 视锥上界即远景覆盖；实际值按视距在 minExtent…right 之间自适应 */
      shadowCamera: {
        left: -760, right: 760, top: 820, bottom: -820,
        near: 120, far: 2400,
        minExtent: 150, minDistance: 300
      },
      shadowBias: -0.0004,
      shadowNormalBias: 0.05,
      /* 阴影锚点：阴影视锥跟随注视点平移，同样大的阴影图覆盖可视区域，
         远景建筑才有影；偏移超过 anchorEps 米才重定向。
         v4.2（M3）：锚点先量化到 shadowAnchorStep 网格再比 eps——
         连续跟随在平移 / 飞行 / 漫游时每帧都会触发整张阴影图重渲，
         eps 只挡得住在原地旋转。量化为 64 m 后只在跨格时更新。 */
      shadowDistance: 760,
      shadowAnchorEps: 60,
      shadowAnchorStep: 64,
      /* v3.3 E14：分档预设。high 沿用上面的默认值（空对象 = 不覆盖），
         low 只列不同的项。?quality=high|low 强制；未指定时 Stage 检测
         软渲染自动落 low。各模块一律通过 GG.quality.get() 读有效值。 */
      presets: {
        high: {},
        low: {
          pixelRatioCap: 1.0,
          shadowMapSize: 1024,
          drs: { scales: [0.8, 0.7, 0.6], downFps: 22, upFps: 40, needGood: 3 },
          lodNearAll: 1200,
          /* 低配档更早进入细节剔除：软渲染 / 核显上，600 m 外的栏杆与
             斗拱同样不到一个像素，先换帧率 */
          detailNearAll: 600,
          weatherParticles: false,
          envBlend: false
        }
      }
    },

    camera: {
      fov: 45,
      near: 0.8,
      far: 30000,
      start: [0, 2800, 5000]
    },

    fog: {
      color: 0xc3cdd8,
      density: 0.000085
    },

    /* ---------- 曝光：base + k * gain，k 为太阳高度系数 ---------- */
    exposure: { base: 0.82, sunGain: 0.06 },

    /* ---------- 日照：t = 0 / 1 深夜，0.25 日出，0.5 正午，0.75 日落 ---------- */
    sun: {
      elevationBase: 5,
      elevationGain: 62,
      azimuthStart: -78,
      azimuthSweep: 156,
      distance: [700, 760, 700],
      intensityBase: 1.0,
      intensityGain: 0.9,
      ambientBase: 0.18,
      ambientFall: 0.12,
      hemiBase: 0.30,
      hemiFall: 0.14,
      cloudBase: 0.72,
      cloudGain: 0.2,
      defaultT: 0.5
    },

    /* ---------- 昼夜：t = 0/1 深夜，0.25 日出，0.5 正午，0.75 日落 ---------- */
    day: {
      sunrise: 0.25,
      sunset: 0.75,
      nightFall: 0.16,          // 太阳高度系数 k 低于此值开始入夜
      skyTop: 0x070c1a,
      skyBottom: 0x121a2c,
      haze: 0x0f141e,
      ambient: 0x1b2436,
      ambientI: 0.11,
      hemiSky: 0x1b2740,
      hemiI: 0.13,
      moon: 0xd6e2ff,
      moonI: 0.28,
      exposure: 0.74,
      /* 窗纸与宫灯：夜间自发光，白天归零 */
      windowGlow: 0xffb35c,
      windowEmissive: 0.85,
      lanternGlow: 0xffa23c,
      lanternEmissive: 1.0
    },

    timePresets: { dawn: 0.27, noon: 0.5, dusk: 0.73, night: 0.0 },

    /* ---------- 天空与雾的配色 ---------- */
    colors: {
      sunLow: 0xff9a4e,
      sunHigh: 0xfffaf0,
      skyTopLow: 0x38496c,
      skyTopHigh: 0x4274ad,
      skyBottomLow: 0xe0a687,
      skyBottomHigh: 0xd2e2ef,
      ambientLow: 0xd8bda6,
      ambientHigh: 0xcddced,
      fogTint: 0xb9c4d1,
      fogTintAmount: 0.55,
      hazeWhite: 0xffffff,
      hazeAmount: 0.08,
      /* 着色器初始值，setSun 会在首帧覆盖 */
      skyInitial: { top: 0x2f6fbe, bottom: 0xd8e6f2, haze: 0xc3cdd8, sun: 0xfff4de },
      /* 程序化环境贴图的三段色 */
      envSky: { top: 0x6fa8d8, bottom: 0xe8e2d2, ground: 0x8f8878 }
    },

    /* ---------- 标签阈值（远距离过滤 / 避让 / 缩放） ---------- */
    /* ---------- 远景 LOD ----------
       视距拉远时把每块建筑换成体量代理（墙盒 + 坡顶），原 Group 移出
       场景但保留在 REG，拾取 / 标签 / 聚焦机位不受影响。
       nearAll 以内全精度；farDist 以外才代理；hysteresis 防阈值抖动。
       ?lod=0 可整体关闭，用于截图与帧率对照。 */
    lod: {
      enabled: true,
      nearAll: 3200,
      farDist: 900,
      hysteresis: 90,
      cell: 620,
      /* v3.3 E11：体量代理的等级差异。仍然是每块 2 个 InstancedMesh，
         屋顶靠第二组实例画副檐，靠 instanceColor 逐建筑分瓦色。 */
      tiers: {
        doubleSpan: 26,        // 包围盒最大边 ≥ 此值才可能判重檐
        eaveDrop: 0.24,        // 副檐相对屋顶段的下移量
        eaveWide: 1.16,        // 副檐相对主檐的宽度倍率
        eaveFlat: 0.42,        // 副檐相对主檐的高度倍率
        /* 三色瓦取各材质自身 albedo 的近似值（黄 = M.tile.color）。
           调太亮 / 太橙会让 capital 整片远景宫城偏离 v3.0 基线，
           结构 RMSE 顶到 2% 阈值；等级差异靠色相而不是亮度拉开。 */
        tile: { yellow: 0xb29b72, gray: 0x8a8a84, blue: 0x3f6391 }
      }
    },

    /* ---------- 细节分档（v4.1） ----------
       屋顶下的栏杆、斗拱、脊兽、匾额、窗棂在 1000 m 外不到一个像素，
       却各自占一次 draw call。按每座建筑到相机的**三维距离**逐座
       隐藏这些碎件，主体（屋顶 / 墙身 / 台基）永不参与剔除。
       实测 overview 机位 3339 → 1386 次绘制、36.8 → 60.1 fps，
       十机位最大结构 RMSE 0.956%（判定阈值 2%）。
       midAll > 0 时启用第二档（连 100–500 顶点的中件一起隐藏），
       实测 RMSE 0.719%，默认关——先只吃最稳的那一刀。
       tinyVerts / midVerts 是**顶点数**口径，不是世界尺寸：
       地面方砖也小，但它们不属于任何建筑，一律不受影响。 */
    detail: {
      enabled: true,
      nearAll: 1000,
      /* v4.2（M3）：启用第二档。100–500 顶点的中件（栏杆、斗拱、
         门窗条带）在 2000 m 外同样不足一像素；实测结构 RMSE 0.719%，
         低于 2% 阈值。近景与 1000–2000 m 的中景不受影响。 */
      midAll: 2000,
      hysteresis: 90,
      tinyVerts: 100,
      midVerts: 500
    },

    /* ---------- 城市肌理（v3.3 E13） ----------
       merlonBasePitch 是几何创建步长，**必须锁在 15**：G.box() 每建一个
       BufferGeometry 就消耗一次 Math.random，改步长会挪走 ?seed=1 的
       树位随机流（实测 garden 结构 RMSE 从 0.46% 涨到 5.05%）。
       视觉加密靠 merlonSplit：在同一个 geometry 内复制出第二排垛，
       等效垛距 = 15 / 2 = 7.5 m，对象创建次数不变。 */
    city: {
      merlonBasePitch: 15,
      merlonSplit: 2,
      merlonW: 3.3,
      /* 远景连排屋脊档位：四选一、只让 1/4 的连排抬高 16%。
         四档全变会把整片城市的像素级差异铺满 capital 机位（结构 RMSE
         超 2%）；少数派抬高仍能打断「一条等高直线」，零随机、零新增实例。 */
      ridgeSteps: [1, 1, 1, 1.16]
    },

    label: {
      /* v3.1：首次打开只显示一个分类，不再让「全部」当默认值。
         回归工具用 ?labelgroup=（空值）显式回到全部，基线口径不变。 */
      defaultGroup: '前朝',
      defaultY: 20,
      priorityCenterX: 2,
      farLimitBase: 340,
      farLimitFactor: 0.82,
      farLimitPrio2Factor: 0.55,
      maxDistance: 1500,
      scaleRef: 260,
      scaleMin: 0.62,
      scaleMax: 1.05,
      opacityBase: 1.25,
      opacityRange: 900,
      opacityMin: 0.35,
      opacityMax: 0.92,
      rectTopPad: 6,
      updateEvery: 2,
      /* 标注分组跳转的循环顺序，空串 = 全部；按钮 / 键位 / URL 都从这里推导 */
      groups: ['', '前朝', '后寝', '东路', '西路', '城防', '宫外']
    },

    /* ---------- 首次打开的主路径（v3.1） ----------
       推荐机位 / 分组 / 清单 / 导览只写这一份；入口卡、?start=1 深链与
       探针全部从这里推导，不要在 app.js 或 index.html 另写一套。 */
    start: {
      view: 'axis',
      label: '前朝',
      quest: 'axis',
      tour: 'axis'
    },

    /* ---------- 导览转场（v3.2 E8） ----------
       两站水平距超过 transitDist 时先抬升到区域鸟瞰、再落到下一站，
       不再贴地直飞；落地后才开始本站计时（续播）。
       截图用的 ?transit= 也读这一组参数，弧线只有一份算法。 */
    tour: {
      transitDist: 900,
      liftRatio: 0.45,
      liftCap: 1200,
      durCap: 3600
    },

    /* ---------- 轨道控制器 ---------- */
    orbit: {
      target: [0, 10, 40],
      phi: 1.0,
      radius: 2400,
      damp: 0.12,
      minR: 26,
      maxR: 11000,
      minPhi: 0.08,
      maxPhi: 1.47,
      panBounds: { x: 4400, z: 4900, yMin: -10, yMax: 260 },
      /* init 时的临时机位：在飞向全景之前先把镜头放到远处 */
      boot: { target: [0, 6, 300], radius: 8200, phi: 0.9 }
    },

    /* ---------- 拾取高亮与地面光圈 ---------- */
    highlight: { emissive: 0x6a4a12, intensity: 0.5 },
    ring: { color: 0xe8c15a, inner: 0.86, outer: 1.0, radiusFactor: 1.15 },

    /* ---------- 屋顶形制（米制，参数含义见 geo.js） ---------- */
    roof: {
      curv: 1.55,        // 举折曲率：越大屋面越凹
      liftRatio: 0.042,  // 翼角起翘 = min(hw, hd) * ratio（0.024 时几乎看不出翘角）
      hipTopFactor: 0.76 // 庑殿推山：topX = hw - hd * factor
    },

    /* ---------- 第一人称漫游 ----------
       碰撞是粗粒度的：注册建筑的包围盒 + 四面宫墙 AABB + 宫城内边界。
       城外胡同是实例化体块，没有逐院碰撞，所以漫游范围只在宫城以内。 */
    fps: {
      eye: 1.7,                 // 人眼高度（米），不做台阶 / 斜坡
      bodyRadius: 0.62,
      walk: 6.2,
      run: 11.5,
      lookSpeed: 0.0022,
      maxPitch: 1.25,
      plaqueEvery: 8,          // 准星拾取节流：每 N 帧一次
      exitDistance: 90,        // 退出时注视点前移距离，供 orbit 反算球坐标
      /* 漫游边界贴城墙内壁：墙厚 8 m，中线在 ±376 / ±480，内壁退到 ±372 / ±476 */
      bounds: { minX: -371.4, maxX: 371.4, minZ: -475.4, maxZ: 475.4 },
      /* 四面宫墙按整墙阻挡（城门洞不做通行判定），格式 [minX, minZ, maxX, maxZ] */
      walls: [
        [-376, 476, 376, 484],
        [-376, -484, 376, -476],
        [372, -480, 380, 480],
        [-380, -480, -372, 480]
      ],
      /* 出生点按当前 orbit.target 的 XZ 就近选，撞上建筑就顺延下一个 */
      spawns: [
        { p: [0, 0, 400], yaw: 0 },
        { p: [0, 0, 250], yaw: 0 },
        { p: [0, 0, -160], yaw: Math.PI },
        { p: [-42, 0, -330], yaw: 0 },
        { p: [42, 0, -330], yaw: 0 },
        { p: [-140, 0, -110], yaw: 0 },
        { p: [140, 0, -110], yaw: 0 }
      ]
    },

    /* ---------- 机位表（单一数据源：按钮、键位、URL 都从这里生成） ----------
       p = 相机位置 [x,y,z]，t = 注视点。
       hidden: 不生成按钮，但仍可用 ?view=xxx 直达。
       键位说明：8/9 沿用 v0.9 的约定（东南角是后加的机位，键位排在俯瞰之后），
       与按钮显示顺序不一致，属有意保留。 */
    views: [
      { id: 'capital', label: '京师', labelEn: 'Capital', name: '京师', key: '0', p: [3600, 1500, 5200], t: [0, 0, 400] },
      { id: 'overview', label: '全景', labelEn: 'Overview', name: '全景', key: '1', p: [0, 1300, 2600], t: [0, 0, 200] },
      { id: 'axis', label: '中轴', labelEn: 'Axis', name: '中轴', key: '2', p: [0, 88, 648], t: [0, 44, 120] },
      { id: 'taihe', label: '广场', labelEn: 'Square', name: '太和殿广场', key: '3', p: [0, 78, 452], t: [0, 18, 150] },
      { id: 'close', label: '太和殿', labelEn: 'Hall', name: '太和殿', key: '4', p: [0, 48, 254], t: [0, 30, 148] },
      { id: 'detail', label: '细部', labelEn: 'Detail', name: '细部', p: [26, 26, 214], t: [0, 22, 152], hidden: true },
      { id: 'inner', label: '后三宫', labelEn: 'Inner Court', name: '后三宫', key: '5', p: [0, 96, -78], t: [0, 14, -242] },
      { id: 'garden', label: '御花园', labelEn: 'Garden', name: '御花园', key: '6', p: [0, 62, -276], t: [0, 10, -414] },
      { id: 'shenwu', label: '神武门', labelEn: 'North Gate', name: '神武门', key: '7', p: [150, 74, -252], t: [-6, 24, -452] },
      { id: 'corner', label: '东南角', labelEn: 'Corner', name: '东南角', key: '9', p: [556, 300, 622], t: [-30, 14, 116] },
      { id: 'top', label: '俯瞰', labelEn: 'Top', name: '俯瞰', key: '8', p: [0, 980, 150], t: [0, 0, 16] },
      /* v3.8：桥头机位。人眼偏上的斜角，五座金水桥的望柱、桥身券洞与分水尖
         都在中景，太和门作背景。不占数字键（0–9 已满），从按钮或 ?view=bridge 进入。 */
      { id: 'bridge', label: '金水桥', labelEn: 'Bridges', name: '金水桥', p: [28, 7, 378], t: [-4, 1, 340] },
    ]
  };

  /* ============================================================
     分档质量（v3.3 E14）
     唯一有效值入口：各模块不要直接读 CONFIG.quality 的字段，
     一律用 GG.quality.get(key)，否则低配预设会漏项。
     high 的默认值来自 CONFIG.quality / CONFIG.lod / true 开关，
     low 只覆盖 presets.low 里写出的项。
     ============================================================ */
  const C = GG.CONFIG;
  const Q = C.quality;
  const forced = GG.query && GG.query.get('quality');
  let preset = forced === 'low' || forced === 'high' ? forced : null;
  const defaults = {
    pixelRatioCap: Q.pixelRatioCap,
    shadowMapSize: Q.shadowMapSize,
    drs: Q.drs,
    lodNearAll: C.lod.nearAll,
    detailNearAll: C.detail.nearAll,
    weatherParticles: true,
    envBlend: true
  };
  GG.quality = {
    auto: !preset,
    get name() { return preset || 'high'; },
    isLow() { return preset === 'low'; },
    /** 显式指定档位（URL 或调试用） */
    setPreset(n) {
      if (n !== 'low' && n !== 'high') return;
      preset = n;
      this.auto = false;
    },
    /** Stage 拿到 GPU 名字后调用；URL 已指定时不覆盖 */
    autoDetect(software) {
      if (preset) return preset;
      preset = software ? 'low' : 'high';
      return preset;
    },
    get(k) {
      /* ?noblend=1 只关环境贴图混合，其余配置一律不动：
         E12 出「同一渲染配置下的硬切对照序列」时用它，
         避免拿低配档做对照被阴影 / 分辨率差异污染结论。 */
      if (k === 'envBlend' && GG.query.get('noblend') === '1') return false;
      const o = Q.presets[preset || 'high'] || {};
      return o[k] !== undefined ? o[k] : defaults[k];
    }
  };
})();
