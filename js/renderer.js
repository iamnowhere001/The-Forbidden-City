/* ============================================================
   渲染舞台
   负责 WebGLRenderer、场景、相机、光照、天空、雾与日照插值。
   不关心建筑怎么摆，也不关心 UI。
   ============================================================ */
(function () {
  const GG = (window.GG = window.GG || {});
  const V3 = THREE.Vector3;
  const DEG = Math.PI / 180;

  /* 光照强度补偿。r149 默认 useLegacyLights = true，WebGLLights 会
     给所有光源的 intensity 乘 π；r155 起该开关默认 false 并在后续版本
     被移除，强度按物理单位直接解释。CONFIG 里的每一个亮度值都是在
     legacy 语义下调出来的，所以这里统一乘回 π，画面才与旧基线一致。
     以后新调光照请按物理单位给数，再乘这个系数——别把它当魔法数字叠加。 */
  const LIGHT_SCALE = Math.PI;

  /* 色彩管理：hex 颜色按 sRGB 解释、内部转线性。
     r149 写的是 ColorManagement.legacyMode = false，该开关在 r152 被移除，
     语义并入 ColorManagement.enabled（且默认即为 true）。这里显式写死，
     将来默认值若再变，画面不会整体发灰发白。 */
  THREE.ColorManagement.enabled = true;

  /* 凹凸贴图语义补偿（r158）。r158 给 bump 着色器里的屏幕空间位置导数
     加了 normalize()，bumpScale 从此与纹理坐标尺度无关 —— 引擎侧是修正，
     对本项目却是破坏性变化：屋面 bumpScale 0.22~0.8 是按 r149 旧公式调的，
     换语义后瓦垄法线扰动强度整体改变，十机位回归的屋面上会多出成片条纹
     （结构 RMSE 2.335%；两版同时关掉 bump 则只有 0.775% 的底噪）。
     这里把旧公式补回 ShaderChunk，让 v3.0 基线继续可逐像素比对。
     ShaderChunk 是 three 导出的同一个对象引用，材质在首次渲染才编译，
     此刻改写来得及。官方 chunk 措辞若变，replace 会静默失效，所以显式
     检查命中，失配时告警而不是悄悄退化。 */
  (function restoreLegacyBumpScale() {
    const chunk = THREE.ShaderChunk && THREE.ShaderChunk.bumpmap_pars_fragment;
    if (!chunk) return;
    const fromX = 'vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );';
    const fromY = 'vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );';
    if (!chunk.includes(fromX) || !chunk.includes(fromY)) {
      console.warn('[r187] bumpmap chunk 变了，legacy bumpScale 补偿未生效');
      return;
    }
    THREE.ShaderChunk.bumpmap_pars_fragment = chunk
      .replace(fromX, 'vec3 vSigmaX = dFdx( surf_pos.xyz );')
      .replace(fromY, 'vec3 vSigmaY = dFdy( surf_pos.xyz );');
  })();

  function Stage(canvas) {
    const C = GG.CONFIG;
    const col = C.colors;

    const renderer = new THREE.WebGLRenderer({
      canvas, antialias: true, powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, GG.quality.get('pixelRatioCap')));
    renderer.setSize(window.innerWidth, window.innerHeight);
    /* r152 起 outputEncoding 由 outputColorSpace 取代，sRGBEncoding 常量
       改名为 SRGBColorSpace。默认值就是 sRGB，但显式写出来，不赌默认。 */
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    /* 阴影按需重绘：阴影视锥与太阳方向都不随相机变化，静止观察时
       每帧重渲一遍全场景投影是纯浪费。autoUpdate 关掉后，只有
       setSun（太阳移动）/ setShadowAnchor（锚点移动）时置 needsUpdate。 */
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    const gl = renderer.getContext();
    const dbgInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const gpuName = dbgInfo ? String(gl.getParameter(dbgInfo.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftware = /swiftshader|llvmpipe|software rasterizer/i.test(gpuName);
    const autoPreset = GG.quality.autoDetect(isSoftware);
    if (autoPreset === 'low') {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, GG.quality.get('pixelRatioCap')));
    }
    GG.debug.quality = GG.quality.name;
    GG.debug.software = isSoftware;
    GG.debug.gpu = gpuName;
    /* r187 移除了 PCFSoftShadowMap；统一使用 PCF，软渲染同样保持稳定。 */
    renderer.shadowMap.type = THREE.PCFShadowMap;
    GG.debug.shadow = 'pcf';

    const scene = new THREE.Scene();
    /* r163 起 scene.environment 的强度取自 scene.environmentIntensity，
       材质自己的 envMapIntensity 只有在显式挂了 material.envMap 时才生效。
       这里给个兜底值，供布局之后才新建、还没来得及挂 envMap 的材质使用。 */
    scene.environmentIntensity = 0.22;
    scene.fog = new THREE.FogExp2(C.fog.color, C.fog.density);

    /* 程序化环境贴图：晨初 / 晨 / 午 / 暮 / 暮末 / 夜六档，按 dayT 切换。
       四档时晨昏只各有一张，时间轴拖到切档点会看到反射突变；补两张
       中间档后每次跳变幅度减半，过渡仍在档位上硬切，但已不易察觉。
       注意：每次 PMREM 烘焙会消耗 4 次 Math.random（THREE 的 uuid）。
       昼 / 夜两张在构造器里烘，调用次数与 v2.3 一致，保证 ?seed=1
       的随机流在布局期逐位不变（树与散布的位置才不漂移）；
       其余四张在布局完成后由 bakeDawnEnvs 补烘（此后无随机依赖）。 */
    function makeEnv(top, bot, gnd) {
      try {
        const pmrem = new THREE.PMREMGenerator(renderer);
        pmrem.compileEquirectangularShader();
        const es = new THREE.Scene();
        es.add(new THREE.Mesh(
          new THREE.SphereGeometry(100, 48, 28),
          new THREE.ShaderMaterial({
            uniforms: {
              top: { value: new THREE.Color(top) },
              bot: { value: new THREE.Color(bot) },
              gnd: { value: new THREE.Color(gnd) }
            },
            vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
            fragmentShader: 'uniform vec3 top; uniform vec3 bot; uniform vec3 gnd; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h > 0.0 ? mix(bot, top, pow(h, 0.55)) : mix(bot, gnd, pow(-h, 0.4)); gl_FragColor = vec4(c, 1.0); }',
            side: THREE.BackSide
          })
        ));
        const tex = pmrem.fromScene(es, 0.03).texture;
        pmrem.dispose();
        return tex;
      } catch (e) { return null; }
    }
    const _ct = new THREE.Color();
    const envDay = makeEnv(col.envSky.top, col.envSky.bottom, col.envSky.ground);
    const envNight = makeEnv(0x0d1524, 0x18202f, 0x07090d);
    /* 六档：0 晨初 / 1 晨 / 2 午 / 3 暮 / 4 暮末 / 5 夜。
       其余四档初始指回昼档，bakeDawnEnvs 后替换。 */
    const ENV_LIST = [envDay, envDay, envDay, envDay, envDay, envNight];
    if (envDay) scene.environment = envDay;
    let envIdx = 2;
    this.bakeDawnEnvs = function () {
      if (!envDay) return 0;
      const mix = (topA, topB, topW, botA, botB, botW, gnd) => makeEnv(
        _ct.copy(topA).lerp(topB, topW).getHex(),
        _ct.copy(botA).lerp(botB, botW).getHex(),
        gnd
      );
      const topL = col.skyTopLow, topH = col.skyTopHigh;
      const botL = col.skyBottomLow, botH = col.skyBottomHigh;
      const set = [
        /* 晨初：天还没亮透，偏冷 */
        [0, mix(topL, topH, 0.3, botL, botH, 0.34, 0x4a4a46)],
        /* 晨：暖光刚起 */
        [1, mix(topL, topH, 0.12, botL, botH, 0.14, 0x5d5a50)],
        /* 暮：偏橙，地面反光更暖 */
        [3, mix(topL, topH, 0.08, botL, botH, 0.08, 0x4a4640)],
        /* 暮末：太阳已落，天光转冷紫 */
        [4, mix(topL, topH, 0.22, botL, botH, 0.26, 0x353432)]
      ];
      let n = 0;
      for (const [i, tex] of set) {
        if (tex) { ENV_LIST[i] = tex; n++; }
      }
      return n;
    };

    const camera = new THREE.PerspectiveCamera(
      C.camera.fov, window.innerWidth / window.innerHeight, C.camera.near, C.camera.far
    );
    camera.position.set(C.camera.start[0], C.camera.start[1], C.camera.start[2]);

    /* 天空：渐变 + 日轮 + 程序化云 + 地平线灰霾（单 pass，无额外几何） */
    const sunDirV = new V3(0.3, 0.9, 0.4);
    const sky = GG.createSky(C, sunDirV);
    scene.add(sky.mesh);

    /* 光照 */
    const amb = new THREE.AmbientLight(0xe6edf5, 0.22 * LIGHT_SCALE);
    scene.add(amb);
    const hemi = new THREE.HemisphereLight(0xdfeaf4, 0x8d8570, 0.42 * LIGHT_SCALE);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff4de, 2.4 * LIGHT_SCALE);
    sun.position.set(200, 660, 260);
    sun.castShadow = true;
    const shadowSize = GG.quality.get('shadowMapSize');
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    const sc = sun.shadow.camera;
    const SC = C.quality.shadowCamera;
    sc.left = SC.left; sc.right = SC.right; sc.top = SC.top; sc.bottom = SC.bottom;
    sc.near = SC.near; sc.far = SC.far;
    sc.updateProjectionMatrix();
    sun.shadow.bias = C.quality.shadowBias;
    sun.shadow.normalBias = C.quality.shadowNormalBias;
    scene.add(sun);
    scene.add(sun.target);

    /* 阴影视锥随视距缩放：8192 的阴影图铺满 ±760 m 时，
       一个像素约 0.19 m，屋脊与斗拱的投影边缘是糊的。
       镜头拉近时把视锥收到 ±150 m（`minExtent`），精度提高约五倍，
       近景的檐下阴影、栏杆投影才立得住；拉远再放开。
       只在跨过一档时重设投影并重绘阴影，不逐帧抖。 */
    this._shadowExt = 0;
    this._shadowDist = C.quality.shadowDistance;
    this.fitShadowFrustum = (viewDist) => {
      /* 1.35 倍视距：留出低太阳角下远景高楼的投影落点，
         视锥收得太紧会把 150 m 外的影子切掉 */
      const ext = Math.max(SC.minExtent, Math.min(SC.right, viewDist * 1.35));
      if (this._shadowExt && Math.abs(ext - this._shadowExt) < this._shadowExt * 0.2) return;
      this._shadowExt = ext;
      const ratio = SC.top / SC.right;
      const cam = sun.shadow.camera;
      cam.left = -ext;
      cam.right = ext;
      cam.top = ext * ratio;
      cam.bottom = -ext * ratio;
      const sd = Math.max(SC.minDistance, ext * 2.1);
      this._shadowDist = sd;
      cam.near = Math.max(12, sd - ext * 2.4);
      cam.far = sd + ext * 3.4;
      cam.updateProjectionMatrix();
      sun.position.copy(this._shadowAnchor).addScaledVector(lightDirV, sd);
      renderer.shadowMap.needsUpdate = true;
    };

    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.sun = sun;
    this.ambient = amb;
    this.hemi = hemi;
    this.skyMat = sky.material;
    this.skyDome = sky.mesh;
    /* 阴影锚点（注视点）与动态分辨率状态 */
    this._shadowAnchor = new V3(0, 4, 10);
    this._resBase = Math.min(window.devicePixelRatio || 1, GG.quality.get('pixelRatioCap'));
    this._resF = 1;

    /* 色彩常量预先建成 Color，避免每帧 new */
    const cSunLow = new THREE.Color(col.sunLow);
    const cSunHigh = new THREE.Color(col.sunHigh);
    const cSkyTopLow = new THREE.Color(col.skyTopLow);
    const cSkyTopHigh = new THREE.Color(col.skyTopHigh);
    const cSkyBotLow = new THREE.Color(col.skyBottomLow);
    const cSkyBotHigh = new THREE.Color(col.skyBottomHigh);
    const cAmbLow = new THREE.Color(col.ambientLow);
    const cAmbHigh = new THREE.Color(col.ambientHigh);
    const cFogTint = new THREE.Color(col.fogTint);
    const cHazeWhite = new THREE.Color(col.hazeWhite);
    /* 夜间常量 */
    const cNightTop = new THREE.Color(C.day.skyTop);
    const cNightBot = new THREE.Color(C.day.skyBottom);
    const cNightHaze = new THREE.Color(C.day.haze);
    const cNightAmb = new THREE.Color(C.day.ambient);
    const cNightHemi = new THREE.Color(C.day.hemiSky);
    const cMoon = new THREE.Color(C.day.moon);
    const moonDirV = new V3(-0.3, 0.5, -0.8);
    const lightDirV = new V3(0, 1, 0);
    const _c1 = new THREE.Color();
    const _c2 = new THREE.Color();
    const smoothstep = (x) => {
      const v = Math.max(0, Math.min(1, x));
      return v * v * (3 - 2 * v);
    };

    /* ============================================================
       v3.3 E12：环境贴图跨档混合
       六张 PMREM 保留。只在档位边界附近 ±BLEND_W/2 的窗口里，用一张
       与 PMREM 同尺寸的 RenderTarget 把相邻两张 CubeUV atlas 线性
       混合，再把它当 scene.environment；不注入任何材质 shader。
       窗口外与 v3.2 的离散档逐位一致，正午 dayT=0.5 落在档 2、
       权重 0，十机位基线逐像素不变。
       混合对象在首次进入窗口时才创建：构造期不新建 three 对象，
       布局期的 ?seed=1 随机流不受影响。低配 / 软渲染档直接退回硬切。
       ============================================================ */
    const NIGHT_BOUND = Math.asin(Math.min(0.9, C.day.nightFall / 2)) / Math.PI;
    const BLEND_W = 0.03;
    const ENV_BOUNDS = [
      { b: NIGHT_BOUND, from: 5, to: 0 },
      { b: 0.07, from: 0, to: 1 },
      { b: 0.18, from: 1, to: 2 },
      { b: 0.82, from: 2, to: 3 },
      { b: 0.93, from: 3, to: 4 },
      { b: 1 - NIGHT_BOUND, from: 4, to: 5 }
    ];
    const envRef = { tex: envDay, key: '', last: null };
    let blender = null;

    /** 懒创建混合 pass；返回 null 表示该档不做混合 */
    function ensureBlender() {
      if (blender || !envDay || !GG.quality.get('envBlend')) return blender;
      const src = envDay;
      const w = (src.image && src.image.width) || 768;
      const h = (src.image && src.image.height) || 1024;
      const rt = new THREE.WebGLRenderTarget(w, h, {
        type: src.type, format: src.format,
        minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
        generateMipmaps: false, depthBuffer: false, stencilBuffer: false
      });
      /* 与原 PMREM 贴图同一套标记：WebGLCubeUVMaps 见 CubeUVReflectionMapping
         会原样返回，不会把混合结果再烘一次。 */
      rt.texture.mapping = src.mapping;
      rt.texture.colorSpace = src.colorSpace;
      const mat = new THREE.ShaderMaterial({
        uniforms: { tA: { value: src }, tB: { value: src }, wgt: { value: 0 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: 'uniform sampler2D tA; uniform sampler2D tB; uniform float wgt; varying vec2 vUv;' +
          'void main(){ gl_FragColor = mix(texture2D(tA, vUv), texture2D(tB, vUv), wgt); }',
        depthTest: false, depthWrite: false
      });
      const sc = new THREE.Scene();
      sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
      blender = { rt: rt, mat: mat, sc: sc, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
      return blender;
    }

    /** 窗口内返回相邻两档与连续权重；窗口外（或低配档）走 v3.2 的离散档 */
    function resolveEnv(dayT, night, blendable) {
      if (blendable) {
        for (const e of ENV_BOUNDS) {
          const lo = e.b - BLEND_W / 2, hi = e.b + BLEND_W / 2;
          if (dayT >= lo && dayT <= hi) {
            return { a: e.from, b: e.to, w: smoothstep((dayT - lo) / BLEND_W) };
          }
        }
      }
      let i;
      if (night > 0.5) i = 5;
      else if (dayT < 0.07) i = 0;
      else if (dayT < 0.18) i = 1;
      else if (dayT < 0.82) i = 2;
      else if (dayT < 0.93) i = 3;
      else i = 4;
      return { a: i, b: i, w: 0 };
    }

    function drawBlend(a, b, w) {
      const B = blender;
      B.mat.uniforms.tA.value = ENV_LIST[a];
      B.mat.uniforms.tB.value = ENV_LIST[b];
      B.mat.uniforms.wgt.value = w;
      const prev = renderer.getRenderTarget();
      const shadow = renderer.shadowMap.needsUpdate;
      renderer.shadowMap.needsUpdate = false;   // 混合 pass 不重绘阴影
      renderer.setRenderTarget(B.rt);
      renderer.render(B.sc, B.cam);
      renderer.setRenderTarget(prev);
      renderer.shadowMap.needsUpdate = shadow;
    }

    function applyEnv(dayT, night) {
      const blendable = GG.quality.get('envBlend');
      const r = resolveEnv(dayT, night, blendable);
      let tex = ENV_LIST[r.a] || null;
      if (blendable && r.w > 0 && r.a !== r.b && ensureBlender()) {
        /* 5% 一桶：拖动时间轴时不必每帧重绘混合 pass */
        const qw = Math.round(r.w * 20) / 20;
        const key = r.a + ':' + r.b + ':' + qw;
        if (key !== envRef.key) { drawBlend(r.a, r.b, qw); envRef.key = key; }
        tex = blender.rt.texture;
      } else {
        envRef.key = '';
      }
      if (tex && tex !== envRef.tex) {
        envRef.tex = tex;
        scene.environment = tex;
        /* 材质持有自己的 envMap（见 normalizeEnvIntensity），换档时必须
           同步，否则只有 scene.environment 变了、材质还举着旧贴图。 */
        scene.traverse((o) => {
          if (!o.isMesh) return;
          const ms = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of ms) {
            if (m && m.isMeshStandardMaterial && m.envMap) m.envMap = tex;
          }
        });
      }
      envIdx = r.w > 0.5 ? r.b : r.a;
      envRef.last = { a: r.a, b: r.b, w: +r.w.toFixed(3), blended: tex === (blender && blender.rt.texture) };
      return envRef.last;
    }

    /** 探针 / 调试用：不参与渲染 */
    this.envState = () => ({
      enabled: !!GG.quality.get('envBlend'),
      preset: GG.quality.name,
      bounds: ENV_BOUNDS.map((e) => +e.b.toFixed(4)),
      width: BLEND_W,
      hasBlender: !!blender,
      index: envIdx,
      current: Object.assign({}, envRef.last)
    });

    /** t: 0 / 1 = 深夜，0.25 = 日出，0.5 = 正午，0.75 = 日落 */
    this.setSun = (t) => {
      const S = C.sun;
      const D = C.day;
      t = Math.max(0, Math.min(1, t));

      /* 白天进度：0 = 日出，1 = 日落；两端之外是夜 */
      const dayT = (t - D.sunrise) / (D.sunset - D.sunrise);
      const k = Math.sin(Math.max(0, Math.min(1, dayT)) * Math.PI);
      const night = Math.max(0, Math.min(1, (D.nightFall - k) / D.nightFall));

      const el = ((k * S.elevationGain + S.elevationBase) - night * 34) * DEG;
      const az = (S.azimuthStart + Math.max(0, Math.min(1, dayT)) * S.azimuthSweep) * DEG;
      sunDirV.set(
        Math.sin(az) * Math.cos(el),
        Math.sin(el),
        Math.cos(az) * Math.cos(el)
      ).normalize();

      /* 月亮：日落后从东南方升起，与太阳方位大致相对 */
      const moonEl = (16 + night * 38) * DEG;
      const moonAz = az + Math.PI * 0.86;
      moonDirV.set(
        Math.sin(moonAz) * Math.cos(moonEl),
        Math.sin(moonEl),
        Math.cos(moonAz) * Math.cos(moonEl)
      ).normalize();

      /* 平行光夜间切到月亮方向，用 night 加权避免日落瞬间跳变。
         阴影视锥以阴影锚点（注视点）为中心，锚点由主循环 setShadowAnchor
         维护——同样大的阴影图始终对准当前在看的地方。 */
      lightDirV.copy(sunDirV).lerp(moonDirV, smoothstep(night)).normalize();
      sun.target.position.copy(this._shadowAnchor);
      sun.position.copy(this._shadowAnchor).addScaledVector(lightDirV, this._shadowDist);
      renderer.shadowMap.needsUpdate = true;

      /* 天候：雪 / 雨 / 秋色的雾、云、日照与天空偏移 */
      const wx = GG.weather ? GG.weather.tint : null;
      const wxTop = wx && wx.skyTop;
      const wxBot = wx && wx.skyBottom;
      const wxFog = wx && wx.fogColor;
      const wxMul = wx ? wx.sunMul : 1;

      _c1.copy(cSunLow).lerp(cSunHigh, k);
      sun.color.copy(_c1).lerp(cMoon, night * 0.9);
      sun.intensity = LIGHT_SCALE * (((S.intensityBase + k * S.intensityGain) * wxMul *
        (1 - night * 0.94) * (GG.debug.sunMul || 1)) + D.moonI * night);

      const dayAmb = S.ambientBase + (1 - k) * S.ambientFall;
      amb.intensity = LIGHT_SCALE * (dayAmb * (1 - night) + D.ambientI * night);
      amb.color.copy(_c2.copy(cAmbLow).lerp(cAmbHigh, k)).lerp(cNightAmb, night);

      const dayHemi = S.hemiBase + (1 - k) * S.hemiFall;
      hemi.intensity = LIGHT_SCALE * (dayHemi * (1 - night) + D.hemiI * night);
      hemi.color.copy(_c1.copy(cSkyBotLow).lerp(cSkyBotHigh, k)).lerp(cNightHemi, night);

      const u = sky.material.uniforms;
      u.top.value.copy(_c1.copy(cSkyTopLow).lerp(cSkyTopHigh, k));
      if (wxTop) u.top.value.lerp(wxTop, 0.62 * (1 - night));
      u.top.value.lerp(cNightTop, night);

      u.bottom.value.copy(_c2.copy(cSkyBotLow).lerp(cSkyBotHigh, k));
      if (wxBot) u.bottom.value.lerp(wxBot, 0.62 * (1 - night));
      u.bottom.value.lerp(cNightBot, night);

      u.sunDir.value.copy(sunDirV);
      u.sunColor.value.copy(sun.color);
      u.moonDir.value.copy(moonDirV);
      u.moonColor.value.copy(cMoon);
      u.uNight.value = night;
      u.uCinema.value = GG.Cinematic && GG.Cinematic.enabled ? 1 : 0;
      u.cloudAmt.value = (S.cloudBase + k * S.cloudGain) *
        (wx ? wx.cloudMul : 1) * (1 - night * 0.45);

      scene.fog.color
        .copy(_c2.copy(cSkyBotLow).lerp(cSkyBotHigh, k))
        .lerp(cFogTint, col.fogTintAmount);
      if (wxFog) scene.fog.color.lerp(wxFog, 0.7 * (1 - night));
      scene.fog.color.lerp(cNightHaze, night);
      scene.fog.density = C.fog.density * (wx ? wx.fogMul : 1);
      u.haze.value.copy(scene.fog.color).lerp(cHazeWhite, col.hazeAmount * (1 - night));

      /* 水面：太阳方向、日色、天空上下色与雾色随时刻联动 */
      if (GG.water) {
        GG.water.sync(
          lightDirV, sun.color, u.bottom.value, u.top.value,
          scene.fog.color, scene.fog.density, night
        );
      }

      const dayExp = C.exposure.base + k * C.exposure.sunGain;
      renderer.toneMappingExposure =
        (dayExp * (1 - night) + D.exposure * night) * (GG.debug.exposure || 1);

      /* 环境贴图六档 + 跨档混合（v3.3 E12，见上面的 applyEnv） */
      applyEnv(dayT, night);

      /* 窗纸与宫灯：夜间自发光，白天归零。latticeDim 是次要殿宇，
         亮度压到 55%，整片宫城的窗光因此有了等级（B14） */
      const M = GG.build && GG.build.MAT;
      if (M) {
        if (M.lattice) M.lattice.emissiveIntensity = night * D.windowEmissive;
        if (M.latticeDim) M.latticeDim.emissiveIntensity = night * D.windowEmissive * 0.55;
        if (M.lantern) M.lantern.emissiveIntensity = night * D.lanternEmissive;
        /* 宫灯的灯晕：加法混合的点精灵，夜里才浮出来 */
        if (M.lanternGlow) M.lanternGlow.opacity = night * 0.62;
        /* 皇城外的万家灯火：只在夜里浮出来，白天全透明 */
        if (M.cityLamp) M.cityLamp.opacity = night * 0.85;
      }
    };
  }

  /** 每帧：云飘移、穹顶跟随相机、水面波纹推进 */
  Stage.prototype.tick = function (dt) {
    if (this.skyMat) {
      this.skyMat.uniforms.uTime.value += dt;
      if (this.skyDome) this.skyDome.position.copy(this.camera.position);
    }
    if (GG.water) GG.water.tick(dt);
  };

  /**
   * 阴影锚点：主循环每帧调用。先量化到 CONFIG.quality.shadowAnchorStep
   * 网格，再按 shadowAnchorEps 判重——只在跨格时重定向阴影视锥并标记
   * needsUpdate。不量化的话，平移 / 导览飞行 / 漫游期间锚点连续移动，
   * 每帧都会重渲整张阴影图；原地旋转仍不重绘阴影。
   */
  Stage.prototype.setShadowAnchor = function (x, y, z) {
    const Q = GG.CONFIG.quality;
    const step = Q.shadowAnchorStep || 64;
    const qx = Math.round(x / step) * step;
    const qy = Math.round(y / step) * step;
    const qz = Math.round(z / step) * step;
    const eps = Q.shadowAnchorEps;
    const a = this._shadowAnchor;
    const dx = qx - a.x, dy = qy - a.y, dz = qz - a.z;
    if (dx * dx + dy * dy + dz * dz < eps * eps) return;
    a.set(qx, qy, qz);
    if (this.sun) this.sun.target.position.copy(a);
    this.renderer.shadowMap.needsUpdate = true;
  };

  /** 每帧：按相机到注视点的距离调阴影精度（跨档才生效） */
  Stage.prototype.updateShadowFit = function () {
    if (!this.fitShadowFrustum) return;
    this.fitShadowFrustum(this.camera.position.distanceTo(this._shadowAnchor));
  };

  /** 动态分辨率：档位切换才重设 drawing buffer */
  Stage.prototype.setResolutionScale = function (f) {
    if (this._resF === f) return;
    this._resF = f;
    this.renderer.setPixelRatio(this._resBase * f);
  };

  Stage.prototype.resolutionScale = function () { return this._resF; };

  /** 动态分辨率结算：每秒一次，掉帧先降档、稳定两窗再升档。
      v3.5 C5：策略从 app.js 搬进 Stage——它只改 resolutionScale，
      和 setResolutionScale 放一起才能被 quality 探针单独断言。 */
  Stage.prototype.autoResolution = function (dt) {
    if (GG.query.get('still') === '1') return;
    if (!this._drs) this._drs = { i: 0, acc: 0, frames: 0, good: 0 };
    const drs = this._drs;
    drs.acc += dt;
    drs.frames++;
    if (drs.acc < 1) return;
    const fps = drs.frames / drs.acc;
    drs.acc = 0;
    drs.frames = 0;
    const DRS = GG.quality.get('drs');
    const n = DRS.scales.length;
    /* 档位切换会让 scales 变短，索引先夹回合法范围再取值 */
    drs.i = Math.min(drs.i, n - 1);
    if (fps < DRS.downFps && drs.i < n - 1) {
      drs.i++;
      drs.good = 0;
      this.setResolutionScale(DRS.scales[drs.i]);
    } else if (fps >= DRS.upFps && drs.i > 0) {
      drs.good++;
      if (drs.good >= DRS.needGood) {
        drs.i--;
        drs.good = 0;
        this.setResolutionScale(DRS.scales[drs.i]);
      }
    } else {
      drs.good = 0;
    }
  };

  /**
   * 布局完成后统一压低未显式设置的材质的环境反射强度。
   * 否则 envMapIntensity 默认 1.0 会把地面 / 假山 / 铺装整片打白。
   */
  Stage.prototype.normalizeEnvIntensity = function (value) {
    const v = value == null ? 0.22 : value;
    this.scene.traverse((o) => {
      if (!o.isMesh) return;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of list) {
        if (m && m.isMeshStandardMaterial) {
          if (m.envMapIntensity === 1) m.envMapIntensity = v;
          /* r152 之前 scene.environment 会读材质自己的 envMapIntensity；
             r187 改读 scene.environmentIntensity（全局），会把本项目按材质
             调好的反射强度（金瓦 0.75 / 青铜 0.8 / 铺装 0.15 …）全部抹平。
             显式挂上 envMap 后，r187 才回到逐材质的语义。换档同步见 setSun。 */
          m.envMap = this.scene.environment;
        }
      }
    });
  };

  Stage.prototype.resize = function () {
    const w = window.innerWidth, h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    /* 窗口尺寸变化后重放当前分辨率倍率（setSize 会按 pixelRatio 重建缓冲） */
    this.renderer.setPixelRatio(this._resBase * this._resF);
  };

  Stage.prototype.render = function () {
    if (GG.Cinematic && GG.Cinematic.enabled && GG.Cinematic.render) {
      GG.Cinematic.render();
      return;
    }
    this.renderer.render(this.scene, this.camera);
  };

  GG.Stage = Stage;
})();
