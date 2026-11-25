/* ============================================================
   宫内各区的建筑布置（palace.js 的 palaces() 段）

   v3.5 C8：从 palace.js 的 GG.layout 里原样搬出，纯代码位移。
   这一段原本是 layout 内部的一个闭包函数，324 行，不引用任何只有
   layout 才知道的中间量（M / HILL / hillY 一律 0 次），所以能整体搬走。

   为什么要拆：GG.layout 单函数曾约 2730 行，改「御花园的某一座楼」要在
   一个 2700 行的函数里靠搜索定位。拆出来后本段自成一个文件，段边界
   即文件边界。environs()（约 790 行、引用 M 43 次）不搬，它真的耦合。

   **改动这一段的铁律**：这里是布局期的几何创建序列。每 new 一个
   BufferGeometry 都会消耗 Math.random，`?seed=1` 的随机流对着
   `window.__rng` 计数走。增删或调换任何一个 new，树位与程序化贴图
   会整体错位，十机位 RMSE 立刻跳几个百分点。改完必须跑
   `node tools/rng-check.js`（对 tools/baseline/rng-v4.0.json）：
   14 个 __mark 检查点的 __rng 必须逐位相同。

   ctx 由 palace.js 的 palaces() 组装，全部是布局期已有的辅助函数：
     scene   THREE.Scene
     REG     建筑索引数组（push 进去才有标签与拾取）
     INFO    GG.INFO，词条表
     HALL    (o) => hall(scene, o)，带匾额与词条的殿宇
     add     把已建好的 Group 落位并进 REG
     courtyard / wallBox / yardPave / lawn / bed / pool / path / rockery
     gardenZ { z } —— 本段写入御花园中轴 z，调用方读回后给
             environs() 与 scatterLayer() 用（跨段共享量只有这一个）
   ============================================================ */
(function () {
  const GG = (window.GG = window.GG || {});

  GG.planPalaces = function (ctx) {
    const {
      scene, REG, INFO, HALL, add,
      courtyard, wallBox, yardPave, lawn, bed, pool, path, rockery
    } = ctx;
    /* 御花园中轴 z：本段写入，palace.js 读回。用对象而非返回值，
       是因为段内要边写边读（先定 z，再摆园内建筑）。 */
    const GZ = ctx.gardenZ;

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
      /* v3.9：门洞在城台局部 +Z 面，ry 要让它朝城外 —— 东华门朝 +X 用 +π/2，
         西华门朝 -X 用 -π/2。旧版两侧都写 +π/2，西华门门洞朝宫内。 */
      g.rotation.y = sx * Math.PI / 2;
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
    /* 英华殿在寿安宫以北、近西墙；v4.0 第 2 期把整组外西路按
       「慈宁宫 → 寿安宫 → 英华殿」的南北次序归位。 */
    HALL({
      x: -300, z: -240, info: INFO.yinghuadian, plaque: '英华殿',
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
      x: -286, z: -150, info: INFO.shouangong, plaque: '寿安宫',
      w: 26, d: 16, h: 8.5, roofH: 6.5, style: 'xieshan', double: false,
      tiers: 1, tierH: 1.6, eave: 2.0
    });
    /* 慈宁宫花园：慈宁宫以南，南北 132 m、东西 52 m。
       旧版放在慈宁宫以北并把长宽写反，俯瞰时整组外西路的次序是倒的。 */
    const CNG = { x: -245, z: 35, w: 52, d: 132 };
    yardPave(scene, CNG.w - 6, CNG.d - 6, CNG.x, CNG.z);
    wallBox(scene, CNG.x, CNG.z, CNG.w, CNG.d, 5.5, 18);
    HALL({
      x: CNG.x, z: -15, info: null, plaque: '咸若馆',
      w: 20, d: 12, h: 8, roofH: 6, style: 'xieshan',
      tiers: 1, tierH: 1.4, eave: 1.8
    });
    const lxt = GG.build.createPavilion({
      w: 9, h: 4.6, roofH: 5, tiers: 1, info: INFO.linxiting
    });
    add(scene, lxt, { x: CNG.x, z: 30 });
    HALL({
      x: CNG.x, z: 75, info: null, plaque: '含清斋',
      w: 22, d: 13, h: 8, roofH: 6, style: 'xieshan',
      tiers: 1, tierH: 1.4, eave: 1.8
    });
    pool(scene, 22, 34, CNG.x, 30);
    lawn(scene, CNG.w - 14, 32, CNG.x, 30);
    bed(scene, CNG.x - 18, 75, 2.6);
    bed(scene, CNG.x + 18, 75, 2.6);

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
    // 乐寿堂：后寝中路，养性殿以北
    HALL({
      x: 236, z: -460, info: INFO.leshoutang, plaque: '乐寿堂',
      w: 36, d: 23, h: 8.5, roofH: 7.5, style: 'xieshan',
      tiers: 1, tierH: 1.4, eave: 1.8
    });
    /* 畅音阁：三层大戏台（福台 / 禄台 / 寿台），每层各有一圈腰檐。
       旧版只有一重屋身加三层台基，看上去是个普通殿。 */
    HALL({
      x: 282, z: -430, info: INFO.changyinge, plaque: '畅音阁',
      w: 20, d: 13, h: 5.6, roofH: 5.2, style: 'xieshan', storeys: 3,
      tiers: 1, tierH: 1.6, eave: 1.9
    });
    // 倦勤斋：乾隆花园西北角
    HALL({
      x: 136, z: -465, info: INFO.juanqinzhai, plaque: '倦勤斋',
      w: 18, d: 12, h: 7, roofH: 5.5, style: 'gable',
      tiers: 1, tierH: 1.2, eave: 1.5
    });
    lawn(scene, NS.w - 26, 30, NS.x, -400);

    /* 乾隆花园：宁寿宫后区**西路**、西北角，南北 160 m、东西 37 m。
       v4.0 第 2 期把花园从宁寿宫东侧挪回西侧，并把符望阁放回北端。 */
    const QLG = { x: 150, z: -398, w: 48, d: 160 };
    yardPave(scene, QLG.w - 6, QLG.d - 6, QLG.x, QLG.z);
    wallBox(scene, QLG.x, QLG.z, QLG.w, QLG.d, 4.6, 14);
    /* 符望阁：方形二层楼阁，重檐攒尖顶（旧版只有单檐 + 两层台基） */
    HALL({
      x: 152, z: -450, info: INFO.fuwangge, plaque: '符望阁',
      w: 14, d: 14, h: 9, roofH: 6.0, style: 'pyramid', double: true,
      tiers: 2, tierH: 1.6, eave: 2.0, green: true
    });
    const ghx = GG.build.createPavilion({
      w: 10, h: 4.6, roofH: 4.4, tiers: 2, info: null, green: true
    });
    add(scene, ghx, { x: 150, z: -350 });
    const xst = GG.build.createPavilion({
      w: 7, h: 4, roofH: 4, tiers: 1, info: null, green: true
    });
    add(scene, xst, { x: 166, z: -398 });
    rockery(scene, QLG.x, -414, 8, 12, 2);
    lawn(scene, QLG.w - 16, 34, QLG.x, -366);
    bed(scene, 130, -396, 2.2);

    /* ================= 御花园 ================= */
    GZ.z = -410;
    // 钦安殿：紫禁城现存唯一的盝顶殿，重檐（上檐盝顶、下檐腰檐）
    HALL({
      x: 0, z: GZ.z + 12, info: INFO.qinandian, plaque: '钦安殿',
      w: 20, d: 14, h: 8, roofH: 5.0, style: 'lu', double: true,
      tiers: 2, tierH: 1.2, eave: 2.0
    });
    /* 万春亭 / 千秋亭：上圆下方、四面各出抱厦，是御花园里唯一的
       「上圆下方」式亭。旧版与普通方亭同源，形制看不出来。 */
    const wc = GG.build.createCrossPavilion({
      w: 11, h: 5.4, roofH: 5.8, info: INFO.wanchunting
    });
    add(scene, wc, { x: 40, z: GZ.z - 4 });
    const qq = GG.build.createCrossPavilion({
      w: 11, h: 5.4, roofH: 5.8, info: INFO.qianqiuting
    });
    add(scene, qq, { x: -40, z: GZ.z - 4 });
    // 浮碧亭 / 澄瑞亭
    for (const sx of [-1, 1]) {
      const p = GG.build.createPavilion({ w: 8, h: 4.4, roofH: 5, tiers: 1, info: null });
      add(scene, p, { x: sx * 40, z: GZ.z - 44 });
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
    rockMesh.position.set(52, 0, GZ.z - 58);
    rockMesh.castShadow = true;
    rockMesh.receiveShadow = true;
    scene.add(rockMesh);
    const yjt = GG.build.createPavilion({ w: 7, h: 4, roofH: 4.2, tiers: 1, info: INFO.duixiushan });
    add(scene, yjt, { x: 52, y: 10, z: GZ.z - 58 });

    /* ---------- 御花园的地面：草坪 / 甬路 / 水池 / 花坛 / 井亭 ---------- */
    // 整园铺草，殿宇台基从草里长出来
    lawn(scene, 158, 112, 0, GZ.z - 10);
    // 万春亭—千秋亭前的一方水池，把中轴甬路分成南北两段
    pool(scene, 60, 14, 0, GZ.z - 24);
    // 中轴甬路：坤宁门 → 水池 → 神武门
    path(scene, 11, 52, 0, GZ.z - 10);
    path(scene, 11, 29, 0, GZ.z - 45);
    // 东西向甬路：万春亭—千秋亭一线与南端一路
    path(scene, 116, 8, 0, GZ.z - 4);
    path(scene, 96, 7, 0, GZ.z - 50);
    // 花坛若干（避开殿宇台基、水池与神武门）
    for (const [bx, bz] of [
      [0, GZ.z - 30], [-62, GZ.z + 6], [62, GZ.z + 6],
      [-58, GZ.z - 56], [34, GZ.z + 26], [-34, GZ.z + 26]
    ]) {
      bed(scene, bx, bz, 3.0);
    }
    /* 井亭：v3.4 从园北半部 (±66, -442/-460) 让到东西两侧偏南，
       把北端腾给依墙楼阁与堆秀山。只改坐标，几何数量不变。 */
    for (const sx of [-1, 1]) {
      for (const zoff of [20, 0]) {
        const jt = GG.build.createPavilion({ w: 5, h: 3.2, roofH: 3.0, tiers: 1, info: null, green: true });
        add(scene, jt, { x: sx * 72, z: GZ.z + zoff });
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
  };
})();
