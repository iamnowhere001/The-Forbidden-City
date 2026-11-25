/* ============================================================
   天候预设
   ?weather=clear|snow|rain|autumn
   只改材质颜色、天空与雾参数，不动几何；雪 / 雨 / 落叶用粒子补足。
   粒子随机数走独立 LCG，不消耗 Math.random，避免破坏 ?seed=1 的可复现性。
   ============================================================ */
(function () {
  const GG = (window.GG = window.GG || {});

  /* 每套预设只描述"相对默认值的偏移"，颜色为 null 表示保持原样 */
  const PRESETS = {
    clear: {
      fogMul: 1, fogColor: null, cloudMul: 1, sunMul: 1,
      skyTop: null, skyBottom: null,
      tile: null, tileGreen: null, tileCap: null, wall: null, paving: null, leaf: null, leaf2: null,
      particle: null
    },
    snow: {
      fogMul: 2.6, fogColor: 0xc2cbd6, cloudMul: 1.35, sunMul: 0.52,
      skyTop: 0x7f8c9c, skyBottom: 0xc6d0da,
      /* 雪压屋顶：冷色抵消瓦贴图固有的黄褐，避免白雪仍像金色 */
      tile: 0xb8cde0, tileGreen: 0xa8c3c0, tileCap: 0xd7e2e8,
      wall: 0xa84a3c, paving: 0xc6cfd7,
      leaf: 0x40503f, leaf2: 0x4b5c48,
      particle: 'snow'
    },
    rain: {
      fogMul: 2.65, fogColor: 0x8d9aa6, cloudMul: 1.55, sunMul: 0.42,
      skyTop: 0x53626f, skyBottom: 0x8e9aa4,
      tile: 0x8f8a80, tileGreen: 0x6f8070, tileCap: 0x74827a,
      wall: 0x8a3628, paving: 0x767b80,
      leaf: 0x23381f, leaf2: 0x2b4325,
      particle: 'rain'
    },
    autumn: {
      fogMul: 1.05, fogColor: 0xd0bb9a, cloudMul: 0.92, sunMul: 0.96,
      skyTop: 0x4f6f9c, skyBottom: 0xe4cfae,
      tile: 0xc2a46e, tileGreen: 0x8a9a66, tileCap: 0x8f9a72,
      wall: 0xa5321f, paving: 0xb7a684,
      leaf: 0xb0722a, leaf2: 0xc78d34,
      particle: 'leaf'
    }
  };

  /* 默认材质色，首次 apply 时记录，用于切回 clear */
  let base = null;
  let current = 'clear';
  /* 粒子分两层：近层跟随相机 520 米，远层覆盖到 2.2 公里。
     远景（京师）看不到雪雨的问题（B15）出在单层域太小，
     不是粒子不够——单靠加数量会把近景密度一起抬高。 */
  const layers = [];
  let rs = 987654321;
  const rnd = () => {
    rs = (rs * 1664525 + 1013904223) >>> 0;
    return rs / 4294967296;
  };
  const _c = new THREE.Color();

  const tint = {
    fogMul: 1, cloudMul: 1, sunMul: 1,
    fogColor: null, skyTop: null, skyBottom: null
  };

  function ensureBase() {
    if (base) return;
    const M = GG.build && GG.build.MAT;
    if (!M) return;
    base = {};
    for (const k of ['tile', 'tileGreen', 'tileBlue', 'tileCap', 'tileCapYellow', 'tileGray', 'wall', 'stone', 'paving', 'column', 'leaf', 'leaf2']) {
      if (M[k] && M[k].color) base[k] = {
        color: M[k].color.clone(),
        roughness: M[k].roughness,
        metalness: M[k].metalness || 0,
        clearcoatRoughness: M[k].clearcoatRoughness
      };
    }
  }

  function applyMaterials(p) {
    ensureBase();
    const M = GG.build && GG.build.MAT;
    if (!M) return;
    for (const k of Object.keys(base)) {
      const hex = p[k];
      M[k].color.copy(hex == null ? base[k].color : _c.setHex(hex));
      M[k].roughness = base[k].roughness;
      M[k].metalness = base[k].metalness;
      if (base[k].clearcoatRoughness != null) M[k].clearcoatRoughness = base[k].clearcoatRoughness;
      if (M[k].userData.snowCover) M[k].userData.snowCover.value = p.particle === 'snow' ? 1 : 0;
    }
    const wet = {
      tile: [0.4, 0.09], tileGreen: [0.42, 0.08], tileBlue: [0.34, 0.12],
      tileCapYellow: [0.44, 0.07], tileGray: [0.66, 0.02],
      stone: [0.64, 0.01], paving: [0.6, 0.0], column: [0.45, 0.02]
    };
    /* 雪面 / 湿地：同时调粗糙度，避免"白色但还是釉面反光" */
    if (p.particle === 'snow') {
      for (const k of ['tile', 'tileGreen', 'tileCapYellow', 'tileGray']) M[k].roughness = 0.95;
      M.tileBlue.roughness = 0.84;
      M.stone.roughness = 0.98;
      M.paving.roughness = 0.96;
    } else if (p.particle === 'rain') {
      for (const k of Object.keys(wet)) {
        M[k].roughness = wet[k][0];
        M[k].metalness = Math.min(0.24, base[k].metalness + wet[k][1]);
        if (M[k].clearcoatRoughness != null) M[k].clearcoatRoughness = 0.08;
      }
    }
  }

  function disposeParticles(scene) {
    for (const L of layers) {
      scene.remove(L.points);
      L.points.geometry.dispose();
      L.points.material.dispose();
    }
    layers.length = 0;
  }

  const PARTICLE_VERT = `
    uniform float size;
    void main(){
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = size;
    }`;
  const PARTICLE_FRAG = `
    uniform vec3 color;
    uniform float opacity;
    uniform float kind;
    void main(){
      vec2 p = gl_PointCoord - 0.5;
      float a;
      if(kind < 0.5){
        float streak = exp(-p.x * p.x * 210.0) * smoothstep(-0.5, 0.22, p.y) * (1.0 - smoothstep(0.28, 0.5, p.y));
        a = streak * opacity;
      } else if(kind < 1.5){
        float d = length(p) * 2.0;
        a = pow(max(0.0, 1.0 - d), 1.45) * opacity;
        a += exp(-abs(p.x) * 70.0) * exp(-abs(p.y) * 8.0) * 0.08 * opacity;
      } else {
        vec2 q = mat2(0.8, -0.6, 0.6, 0.8) * p;
        float d = abs(q.x) * 1.5 + abs(q.y) * 0.85;
        a = (1.0 - smoothstep(0.28, 0.58, d)) * opacity;
      }
      if(a < 0.01) discard;
      gl_FragColor = vec4(color, a);
    }`;

  /** 建一层粒子：span 是水平域边长，follow 是跟随相机的取整步长 */
  function makeLayer(k, scene, o) {
    const isRain = k === 'rain';
    const isLeaf = k === 'leaf';
    const N = o.n;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (rnd() - 0.5) * o.span;
      pos[i * 3 + 1] = rnd() * o.height;
      pos[i * 3 + 2] = (rnd() - 0.5) * o.span;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.ShaderMaterial({
      uniforms: {
        color: { value: new THREE.Color(isRain ? 0xc1d2df : isLeaf ? 0xd19a42 : 0xffffff) },
        opacity: { value: o.opacity },
        kind: { value: isRain ? 0 : isLeaf ? 2 : 1 },
        size: { value: o.size }
      },
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: isLeaf ? THREE.NormalBlending : THREE.AdditiveBlending,
      fog: false,
      toneMapped: false
    });
    const p = new THREE.Points(g, m);
    p.frustumCulled = false;
    p.renderOrder = 5;
    p.userData.kind = k;
    scene.add(p);
    layers.push({ points: p, span: o.span, height: o.height, follow: o.follow });
  }

  function makeParticles(k, scene) {
    const isRain = k === 'rain';
    const isLeaf = k === 'leaf';
    /* 近层：与旧版同密度、同尺寸，近景观感不变 */
    makeLayer(k, scene, {
      n: isRain ? 900 : isLeaf ? 260 : 1500,
      span: 520, height: 160, follow: 40,
      size: isRain ? 12 : isLeaf ? 3.2 : 2.4,
      opacity: isRain ? 0.52 : isLeaf ? 0.82 : 0.92,
      attenuation: false
    });
    /* 远层：铺到 2.2 公里，粒子更大更淡。远处本来就看不清单颗雪，
       要的是中景那一层"下着"的氛围，所以压透明度、放大尺寸补偿。 */
    makeLayer(k, scene, {
      n: isRain ? 1600 : isLeaf ? 420 : 2600,
      span: 2200, height: 300, follow: 200,
      size: isRain ? 7 : isLeaf ? 2.1 : 1.9,
      opacity: isRain ? 0.22 : isLeaf ? 0.3 : 0.38,
      attenuation: false
    });
  }

  GG.weather = {
    presets: PRESETS,
    /* renderer.setSun 每帧读这个对象来叠雾 / 天空 / 日照偏移。
       之前只在模块内部改 tint、没有导出，四套天候的天空与雾其实一直没生效。 */
    tint,

    /** 切换天候。stage 用于挂粒子，可省略（只改材质与 tint） */
    apply(name, stage) {
      const key = PRESETS[name] ? name : 'clear';
      const p = PRESETS[key];
      current = key;

      applyMaterials(p);
      if (GG.water) GG.water.setRain(key === 'rain');

      tint.fogMul = p.fogMul;
      tint.cloudMul = p.cloudMul;
      tint.sunMul = p.sunMul;
      tint.fogColor = p.fogColor == null ? null : _c.setHex(p.fogColor).clone();
      tint.skyTop = p.skyTop == null ? null : _c.setHex(p.skyTop).clone();
      tint.skyBottom = p.skyBottom == null ? null : _c.setHex(p.skyBottom).clone();

      if (stage) {
        disposeParticles(stage.scene);
        /* v3.3 E14：低配档不建粒子层（两层共几万点，软渲染下是纯开销） */
        if (p.particle && GG.quality.get('weatherParticles')) {
          makeParticles(p.particle, stage.scene);
        }
      }
      return key;
    },

    get name() { return current; },

    /** 每帧推进粒子；STILL 模式下只跟随相机、不推进位置 */
    tick(dt, camera) {
      if (!layers.length) return;
      for (const L of layers) {
        const kind = L.points.userData.kind;
        const isRain = kind === 'rain';
        const isLeaf = kind === 'leaf';
        const fall = isRain ? 64 : isLeaf ? 1.5 : 2.4;
        const drift = isRain ? 7 : isLeaf ? 4.5 : 1.3;
        const arr = L.points.geometry.attributes.position.array;
        const n = arr.length / 3;
        for (let i = 0; i < n; i++) {
          arr[i * 3 + 1] -= fall * dt;
          arr[i * 3] += drift * dt;
          if (arr[i * 3 + 1] < 0) {
            arr[i * 3 + 1] = L.height;
            arr[i * 3] = (rnd() - 0.5) * L.span;
            arr[i * 3 + 2] = (rnd() - 0.5) * L.span;
          }
        }
        L.points.geometry.attributes.position.needsUpdate = true;
        /* 粒子域跟随相机：近层 40 米、远层 200 米取整，避免走动时抖动。
           相机高于粒子层时整层上抬到脚下，否则全景俯视只能看到空地面——
           雪点仍在层内 0..height 分布，近景不受影响。 */
        const yOff = Math.max(0, camera.position.y - L.height * 1.2);
        L.points.position.set(
          Math.round(camera.position.x / L.follow) * L.follow,
          yOff,
          Math.round(camera.position.z / L.follow) * L.follow
        );
      }
    }
  };
})();
