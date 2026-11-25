/* ============================================================
   园林点缀 —— 垂柳 / 竹 / 荷叶 / 菖蒲 / 水草
   ------------------------------------------------------------
   v3.7。旧版宫苑只有松、柏两种锥体树，水面是空的。这里补四类
   柔质植物，让金水河、御花园水池、慈宁宫花园、太液池岸有层次。

   硬约束（与 cinematic.js 同一条）：
   - 所有几何在 first-frame-done 之后由 decorate() 懒创建，
     绝不参与布局期，?seed=1 的 14 个 __mark 检查点逐位不变。
   - 随机数走独立 LCG，不调用 Math.random。
   - 只 add 到 scene，不进 REG、不挂 userData.info/isBuilding，
     因此拾取、标签、LOD、清单一律看不见它们（纯装饰）。
   - InstancedMesh 合批，四类各 1~2 draw call。
   ============================================================ */
(function () {
  const GG = (window.GG = window.GG || {});

  let rs = 0x7f1a2c39;
  const rnd = () => {
    rs = (rs * 1664525 + 1013904223) >>> 0;
    return rs / 4294967296;
  };
  const between = (a, b) => a + rnd() * (b - a);

  let done = false;
  let groups = [];
  let hidden = false;
  const GZ = -410;                       // 御花园中轴 z（与 plan-palaces 一致）
  const CNG = { x: -318, z: -128 };      // 慈宁宫花园水池中心

  /* 垂柳：主干 + 三股下垂枝。枝条用细锥向四周垂落，嫩绿色，
     与深绿的松柏拉开明度差；临水种植时枝条压到水面上方。 */
  function willowGeometry() {
    const parts = [];
    parts.push(GG.geo.xform(new THREE.CylinderGeometry(0.22, 0.42, 4.6, 6), { y: 2.3 }));
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + 0.3;
      const r = 1.5 + (k % 3) * 0.28;
      const h = 4.2 - (k % 2) * 0.7;
      parts.push(GG.geo.xform(new THREE.CylinderGeometry(0.07, 0.16, h, 5), {
        x: Math.cos(a) * r, y: 5.9 - h / 2, z: Math.sin(a) * r,
        rx: Math.cos(a) * 0.16, rz: -Math.sin(a) * 0.16
      }));
      /* 枝梢一簇细叶，用扁锥示意，不做逐叶几何 */
      parts.push(GG.geo.xform(new THREE.ConeGeometry(0.42, 1.5, 5), {
        x: Math.cos(a) * (r + 0.25), y: 5.9 - h + 0.1, z: Math.sin(a) * (r + 0.25),
        rx: Math.PI
      }));
    }
    return GG.geo.merge(parts);
  }

  /* 竹：三竿一丛，竿有轻微倾侧，顶部几片斜叶。杆用浅竹绿，
     叶用深一档，靠 InstancedMesh 的顶点色分两档。 */
  function bambooGeometry() {
    const parts = [];
    const cols = [];
    const cStem = [0.52, 0.66, 0.36];
    const cLeaf = [0.24, 0.48, 0.22];
    const push = (g, c) => {
      const n = g.attributes.position.count;
      const arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        arr[i * 3] = c[0]; arr[i * 3 + 1] = c[1]; arr[i * 3 + 2] = c[2];
      }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      parts.push(g);
    };
    for (let k = 0; k < 3; k++) {
      const x = (k - 1) * 0.85;
      const h = 6.4 + k * 0.7;
      push(GG.geo.xform(new THREE.CylinderGeometry(0.11, 0.16, h, 5), {
        x, y: h / 2, rz: (k - 1) * 0.045
      }), cStem);
      for (let j = 0; j < 3; j++) {
        const a = j * 2.1 + k;
        push(GG.geo.xform(new THREE.ConeGeometry(0.3, 2.1, 4), {
          x: x + Math.cos(a) * 0.5, y: h - 0.5 - j * 0.5, z: Math.sin(a) * 0.5,
          rx: Math.PI * 0.42, ry: a
        }), cLeaf);
      }
    }
    return GG.geo.merge(parts);
  }

  /* 荷叶：圆盘微凹，中心略低；浮在水面上方 4 cm。
     顶点色分深浅两档，远看是一片，近看有层叠。 */
  function lilyGeometry() {
    const parts = [];
    const g = new THREE.CylinderGeometry(1.15, 1.05, 0.07, 12);
    parts.push(GG.geo.xform(g, { y: 0 }));
    return GG.geo.merge(parts);
  }

  /* 菖蒲 / 水草：一丛细直叶，贴岸而生，比垂柳矮一个量级 */
  function reedGeometry() {
    const parts = [];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.2;
      const r = 0.14 + (k % 2) * 0.16;
      const h = 1.3 + (k % 3) * 0.36;
      parts.push(GG.geo.xform(new THREE.ConeGeometry(0.075, h, 4), {
        x: Math.cos(a) * r, y: h / 2, z: Math.sin(a) * r,
        rx: Math.cos(a) * 0.18, rz: -Math.sin(a) * 0.18
      }));
    }
    return GG.geo.merge(parts);
  }

  /** 批量实例化：一份几何、固定坐标、零 Math.random */
  function instanced(scene, geo, mat, spots, opt) {
    if (!spots.length) return null;
    const o = opt || {};
    const im = new THREE.InstancedMesh(geo, mat, spots.length);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    spots.forEach((p, i) => {
      dummy.position.set(p[0], p[1], p[2]);
      const s = p[3] || 1;
      dummy.scale.set(s, s * (o.sy || 1), s);
      dummy.rotation.y = p[4] || 0;
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      if (o.tint) {
        const v = between(0.82, 1.18);
        col.setRGB(v, v * between(0.94, 1.06), v * between(0.86, 1.02));
        im.setColorAt(i, col);
      }
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.castShadow = !!o.shadow;
    im.receiveShadow = false;
    im.frustumCulled = false;
    scene.add(im);
    return im;
  }

  /* 垂柳位：内金水河两岸（避开五座金水桥的 x 中心 ±5 m）、
     御花园水池东西两侧、慈宁宫花园水池、太液池北岸、护城河内岸。 */
  function willowSpots() {
    const s = [];
    /* 内金水河两岸不种树：太和殿广场按史实施 cleared，且河段是折线，
       法线随段变化，固定 z 偏移会把树插进水里。 */
    for (const sx of [-1, 1]) {
      s.push([sx * 37, 0, GZ - 24 + between(-4, 4), 0.78, between(0, 6.28)]);
      s.push([sx * 38, 0, GZ - 34, 0.72, between(0, 6.28)]);
      s.push([CNG.x + sx * 16, 0, CNG.z + between(-14, 14), 0.7, between(0, 6.28)]);
    }
    /* 太液池北岸：沿湖岸线取几个安全点，压在岸上不进水 */
    for (let x = -960; x <= -460; x += 62) {
      s.push([x + between(-8, 8), 0, -1580 + between(-10, 10), between(0.8, 1.05), between(0, 6.28)]);
    }
    /* 护城河内岸（南段），避开门洞中轴 */
    for (let x = -330; x <= 330; x += 55) {
      if (Math.abs(x) < 24) continue;
      s.push([x, 0, 592, between(0.78, 1.02), between(0, 6.28)]);
    }
    return s;
  }

  function bambooSpots() {
    const s = [];
    /* 宁寿宫 / 乾隆花园一带 */
    for (let i = 0; i < 14; i++) {
      const x = 250 + between(-30, 30), z = -378 + between(-52, 34);
      s.push([x, 0, z, between(0.85, 1.15), between(0, 6.28)]);
    }
    /* 慈宁宫花园角落 */
    for (let i = 0; i < 8; i++) {
      s.push([CNG.x + between(-38, -20), 0, CNG.z + between(-60, 50),
        between(0.8, 1.1), between(0, 6.28)]);
    }
    return s;
  }

  function lilySpots() {
    const s = [];
    /* 御花园水池 60×14，中心 (0, GZ-24)：水面 y=0.1，叶浮 0.14 */
    for (let i = 0; i < 26; i++) {
      const x = between(-27, 27), z = GZ - 24 + between(-5.5, 5.5);
      s.push([x, 0.145, z, between(0.5, 0.95), between(0, 6.28)]);
    }
    /* 慈宁宫花园水池 22×34 */
    for (let i = 0; i < 12; i++) {
      s.push([CNG.x + between(-9, 9), 0.145, CNG.z + between(-14, 14),
        between(0.48, 0.82), between(0, 6.28)]);
    }
    /* 中海南岸浅水：沿 z≈400 的湖湾，取一小片 */
    for (let i = 0; i < 20; i++) {
      s.push([-720 + between(-70, 55), 0.2, 330 + between(-40, 40),
        between(0.5, 0.85), between(0, 6.28)]);
    }
    return s;
  }

  function reedSpots() {
    const s = [];
    /* 内金水河是折线，岸的法线随段变化，固定 z 偏移会插进水里；
       太和殿广场也按史实施 cleared。芦苇只留太液池南岸。 */
    for (let i = 0; i < 18; i++) {
      s.push([-720 + between(-60, 40), 0.2, 350 + between(-36, 36),
        between(0.8, 1.3), between(0, 6.28)]);
    }
    return s;
  }

  /* ============================================================
     v3.7.1：桥的近景细节
     ------------------------------------------------------------
     内金水五桥原本只有一块 0.6 m 厚的桥面 + 细栏杆，凑近看是
     「白板浮在水上」；护城河四桥的栏杆更是两根实心长条。
     这里在首帧之后补桥身侧墙、透空券脸、分水尖与望柱栏板，
     全部独立 LCG、固定坐标，完全不碰布局期随机流。
     ============================================================ */
  function bridgeDetails(scene, M) {
    const out = [];

    /* 内金水河五桥：河心 z 按折线插值，与 palace.js 的 riverZAt 同口径 */
    const riverZAt = (x) => {
      const pts = [[-112,355],[-100,352],[-52,339],[52,339],[100,352],[112,355]];
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0,z0] = pts[i], [x1,z1] = pts[i+1];
        if (Math.abs(x1-x0) > 0.001 && x >= x0 - 0.01 && x <= x1 + 0.01) {
          return z0 + ((x - x0) / (x1 - x0)) * (z1 - z0);
        }
      }
      return 348;
    };
    const innerBridges = [
      { x: -72, w: 7 }, { x: -36, w: 9.5 }, { x: 0, w: 13 },
      { x: 36, w: 9.5 }, { x: 72, w: 7 }
    ];
    const body = [], arch = [], cutwater = [], seams = [];
    for (const b of innerBridges) {
      const cz = riverZAt(b.x), bw = b.w, len = 17;
      /* 桥身侧墙（v3.7.1）：用方石拼出带孔立面，不用 Shape.holes。
         实测坑：① Shape 挖孔在这版 three 里被河帮遮住、近景看不出；
         ② 桥身若从 y=0 起，会被 0.62 m 高的条石驳岸挡掉大半。
         改成 y=0.62…1.15（驳岸顶到桥面底）：4 根实墙墩 + 三道孔，
         孔间留实墙，孔上方一道压梁。孔是真的空——只在孔位不放几何，
         前后两侧都拼，视线穿过去能看到对岸。 */
      const wallY0 = 0.62, wallY1 = 1.15, wallH = wallY1 - wallY0;
      const holeW = 2.6;
      const holeCenters = [-5.2, 0, 5.2];
      const edges = [-len / 2];
      for (const hz of holeCenters) {
        edges.push(hz - holeW / 2, hz + holeW / 2);
      }
      edges.push(len / 2);
      for (const sx of [-1, 1]) {
        const rx = b.x + sx * (bw / 2 - 0.12);
        /* 相邻孔之间的实墙墩 */
        for (let i = 0; i < edges.length; i += 2) {
          const a = edges[i], z2 = edges[i + 1];
          if (z2 <= a) continue;
          body.push(GG.geo.box(0.24, wallH, z2 - a, {
            x: rx, y: (wallY0 + wallY1) / 2, z: cz + (a + z2) / 2
          }));
        }
        /* 孔上方的压梁，把三个孔连成一道券带 */
        body.push(GG.geo.box(0.26, 0.12, len, { x: rx, y: wallY1 - 0.06, z: cz }));
        /* 孔顶暗色压条：紧贴桥面底，给方孔一道檐口阴影。
           旧版用 RingGeometry 半环券脸，半径 1.4 m 会超过桥面高度
           1.15 m，弧顶浮在栏杆上方——近景明显穿帮，故改为压条。 */
        for (const hz of holeCenters) {
          arch.push(GG.geo.box(0.28, 0.05, holeW, {
            x: rx + sx * 0.02, y: wallY1 - 0.13, z: cz + hz
          }));
        }
      }
      /* 分水尖：桥南北两端，三棱柱迎水分水 */
      for (const sz of [-1, 1]) {
        const tip = new THREE.ConeGeometry(0.9, 2.4, 3);
        cutwater.push(GG.geo.xform(tip, {
          x: b.x, y: 0.42, z: cz + sz * (len / 2 + 0.6),
          rx: Math.PI / 2, ry: sz > 0 ? 0 : Math.PI
        }));
      }
      /* 桥面石缝：细而暗，只压在桥面两侧边缘，不铺满整幅桥面。
         旧版铺满时桥面被石缝材质整体提亮，近景成一块白板。 */
      for (let i = -2; i <= 2; i++) {
        for (const sx of [-1, 1]) {
          seams.push(GG.geo.box(0.18, 0.012, 0.05, {
            x: b.x + sx * (bw / 2 - 0.7), y: 1.462, z: cz + i * 2.8
          }));
        }
      }
    }
    const addMesh = (geos, mat, shadow) => {
      if (!geos.length) return;
      const m = new THREE.Mesh(GG.geo.merge(geos), mat);
      m.castShadow = !!shadow;
      m.receiveShadow = true;
      scene.add(m);
      out.push(m);
    };
    addMesh(body, M.marble, true);
    addMesh(arch, M.darkStone, false);
    addMesh(cutwater, M.marble, true);
    addMesh(seams, M.stone, false);

    /* 护城河四桥：望柱 + 栏板，替换原来的两根实心长条 */
    const moatBridges = [
      { x: 414, z: 196, along: 'x' }, { x: -414, z: 196, along: 'x' },
      { x: 0, z: 600, along: 'z' }, { x: 0, z: -518, along: 'z' }
    ];
    const posts = [], panels = [], foot = [];
    for (const b of moatBridges) {
      const span = 52, wide = 14, n = 12;
      for (const s of [-1, 1]) {
        const off = s * (wide / 2 - 0.35);
        for (let i = 0; i <= n; i++) {
          const t = -span / 2 + (span * i) / n;
          const px = b.along === 'x' ? b.x + t : b.x + off;
          const pz = b.along === 'x' ? b.z + off : b.z + t;
          posts.push(GG.geo.box(0.46, 1.05, 0.46, { x: px, y: 1.95, z: pz }));
          posts.push(GG.geo.xform(new THREE.CylinderGeometry(0.16, 0.24, 0.28, 4), {
            x: px, y: 2.6, z: pz, ry: Math.PI / 4
          }));
          if (i < n) {
            const seg = span / n - 0.5;
            const mt = t + span / (2 * n);
            const mx = b.along === 'x' ? b.x + mt : b.x + off;
            const mz = b.along === 'x' ? b.z + off : b.z + mt;
            panels.push(b.along === 'x'
              ? GG.geo.box(seg, 0.6, 0.18, { x: mx, y: 1.95, z: mz })
              : GG.geo.box(0.18, 0.6, seg, { x: mx, y: 1.95, z: mz }));
          }
        }
      }
      /* 桥端分水尖 */
      for (const s of [-1, 1]) {
        foot.push(GG.geo.xform(new THREE.ConeGeometry(1.2, 3.0, 3), {
          x: b.along === 'x' ? b.x + s * (span / 2 + 0.6) : b.x,
          y: 0.4,
          z: b.along === 'x' ? b.z : b.z + s * (span / 2 + 0.6),
          rx: Math.PI / 2, ry: b.along === 'x' ? (s > 0 ? Math.PI / 2 : -Math.PI / 2) : (s > 0 ? 0 : Math.PI)
        }));
      }
    }
    addMesh(posts, M.marble, true);
    addMesh(panels, M.marble, true);
    addMesh(foot, M.marble, true);
    return out;
  }

  /** 由 app.js 在 first-frame-done 之后调用，返回本次新增的实例数 */
  GG.flora = {
    decorate(scene) {
      if (done) return 0;
      done = true;
      const M = GG.build && GG.build.MAT;
      if (!M) return 0;
      const willowMat = new THREE.MeshStandardMaterial({ color: 0x6d8a45, roughness: 0.92 });
      const bambooMat = new THREE.MeshStandardMaterial({
        color: 0xffffff, vertexColors: true, roughness: 0.88
      });
      const lilyMat = new THREE.MeshStandardMaterial({
        color: 0x3f7138, roughness: 0.78, side: THREE.DoubleSide
      });
      const reedMat = new THREE.MeshStandardMaterial({ color: 0x547235, roughness: 0.94 });

      let n = 0;
      const add = (geo, mat, spots, opt) => {
        const im = instanced(scene, geo, mat, spots, opt);
        if (im) n += spots.length;
      };
      const items = [
        [willowGeometry(), willowMat, willowSpots(), { shadow: true, tint: true, sy: 1 }],
        [bambooGeometry(), bambooMat, bambooSpots(), { shadow: true, sy: 1 }],
        [lilyGeometry(), lilyMat, lilySpots(), { tint: true, sy: 1 }],
        [reedGeometry(), reedMat, reedSpots(), { tint: true, sy: 1 }]
      ];
      for (const [geo, mat, spots, opt] of items) {
        const im = instanced(scene, geo, mat, spots, opt);
        if (im) { groups.push(im); n += spots.length; }
      }
      /* 桥的近景细节与草木同批：首帧后创建，随 LOD 一起隐藏 */
      for (const m of bridgeDetails(scene, M)) groups.push(m);
      return n;
    },

    /** 远景 LOD 接管时隐藏点缀：6 km 外草木只有几像素，留着只会
        白耗 7 个 draw call 与约 2.8 万三角形，还会顶破 E11 的性能闸门。 */
    syncLOD(dist) {
      if (!done || !groups.length) return;
      const want = dist > (GG.CONFIG.lod.nearAll || 3200);
      if (want === hidden) return;
      hidden = want;
      for (const g of groups) g.visible = !want;
    },
    get applied() { return done; },
    get hidden() { return hidden; }
  };
})();
