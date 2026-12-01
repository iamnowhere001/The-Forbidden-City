/* ============================================================
   电影画境
   HDR 泛光 / 屏幕空间光束 / 景深 / 胶片调色 / 尘埃与飞鸟。
   资源在布局完成后懒创建，避免消耗布局期 Math.random。
   ============================================================ */
(function () {
  const GG = (window.GG = window.GG || {});
  const V2 = THREE.Vector2;
  const V3 = THREE.Vector3;
  const _size = new V2();
  const _light = new V3();
  const _forward = new V3();

  const VERT = `
    varying vec2 vUv;
    void main(){
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }`;

  const PREFILTER = `
    uniform sampler2D tInput;
    uniform float threshold;
    varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tInput, vUv).rgb;
      float br = max(c.r, max(c.g, c.b));
      float knee = threshold * 0.55 + 0.0001;
      float soft = clamp(br - knee, 0.0, knee * 2.0);
      soft = soft * soft / (knee * 4.0 + 0.0001);
      float weight = max(br - threshold, soft) / max(br, 0.0001);
      gl_FragColor = vec4(c * weight, 1.0);
    }`;

  const BLUR = `
    uniform sampler2D tInput;
    uniform vec2 step;
    varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tInput, vUv).rgb * 0.227027;
      c += texture2D(tInput, vUv + step * 1.384615).rgb * 0.316216;
      c += texture2D(tInput, vUv - step * 1.384615).rgb * 0.316216;
      c += texture2D(tInput, vUv + step * 3.230769).rgb * 0.070270;
      c += texture2D(tInput, vUv - step * 3.230769).rgb * 0.070270;
      gl_FragColor = vec4(c, 1.0);
    }`;

  const BOKEH = `
    uniform sampler2D tInput;
    uniform sampler2D tDepth;
    uniform vec2 texel;
    uniform float near;
    uniform float far;
    uniform float focus;
    uniform float amount;
    varying vec2 vUv;
    float viewZ(float d){
      return near * far / (far - d * (far - near));
    }
    void main(){
      float z = viewZ(texture2D(tDepth, vUv).x);
      float coc = smoothstep(0.035, 0.32, abs(z - focus) / max(focus, 1.0)) * amount;
      vec3 c = texture2D(tInput, vUv).rgb * 0.2;
      float total = 0.2;
      for(int i = 0; i < 16; i++){
        float f = float(i) + 0.5;
        float a = f * 2.399963;
        float r = sqrt(f / 16.0) * 11.0 * coc;
        vec2 o = vec2(cos(a), sin(a)) * texel * r;
        float w = 1.0 - length(o) / (length(texel) * 12.0);
        c += texture2D(tInput, vUv + o).rgb * w;
        total += w;
      }
      gl_FragColor = vec4(c / total, 1.0);
    }`;

  const RAYS = `
    uniform sampler2D tDepth;
    uniform vec2 sunUv;
    uniform vec3 sunColor;
    uniform float strength;
    uniform float visible;
    uniform vec2 texel;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 delta = sunUv - vUv;
      float dist = length(delta);
      float openness = 0.0;
      float weightSum = 0.0;
      float jitter = hash(floor(vUv / texel)) * 0.035;
      for(int i = 0; i < 24; i++){
        float u = (float(i) + jitter) / 24.0;
        vec2 p = vUv + delta * u * 0.86;
        float d = texture2D(tDepth, p).x;
        float sky = smoothstep(0.99996, 1.0, d);
        float w = pow(1.0 - u, 1.4);
        openness += sky * w;
        weightSum += w;
      }
      float radial = exp(-dist * 2.5) * (1.0 - smoothstep(0.08, 1.1, dist));
      float a = openness / max(weightSum, 0.001);
      float shaft = pow(a, 3.0) * radial * strength * visible;
      gl_FragColor = vec4(sunColor * shaft, shaft);
    }`;

  const COMPOSITE = `
    uniform sampler2D tScene;
    uniform sampler2D tBloom;
    uniform sampler2D tBokeh;
    uniform sampler2D tRays;
    uniform sampler2D tDepth;
    uniform vec2 resolution;
    uniform vec2 sunUv;
    uniform vec3 sunColor;
    uniform float time;
    uniform float night;
    uniform float bloom;
    uniform float rays;
    uniform float dof;
    uniform float focus;
    uniform float near;
    uniform float far;
    uniform float sunVisible;
    varying vec2 vUv;

    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
    float viewZ(float d){ return near * far / (far - d * (far - near)); }
    vec3 aces(vec3 x){
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }

    void main(){
      vec2 q = vUv - 0.5;
      float r2 = dot(q, q);
      vec2 uv = 0.5 + q * (1.0 + r2 * 0.026);
      float z = viewZ(texture2D(tDepth, uv).x);
      float coc = smoothstep(0.035, 0.32, abs(z - focus) / max(focus, 1.0)) * dof;
      float ca = r2 * 0.0018;
      vec3 c;
      c.r = texture2D(tScene, uv + q * ca).r;
      c.g = texture2D(tScene, uv).g;
      c.b = texture2D(tScene, uv - q * ca).b;
      c = mix(c, texture2D(tBokeh, uv).rgb, coc * 0.82);
      c += texture2D(tBloom, uv).rgb * bloom;
      c += texture2D(tRays, uv).rgb * rays;

      vec2 sunDelta = uv - sunUv;
      float axis = dot(sunDelta, normalize(vec2(0.72, -0.34)));
      float across = abs(dot(sunDelta, normalize(vec2(0.34, 0.72))));
      for(int i = 0; i < 3; i++){
        float f = float(i) + 1.0;
        float at = f * 0.29;
        float ghost = exp(-pow((axis - at) / 0.018, 2.0) - pow(across / (0.012 + f * 0.009), 2.0));
        vec3 tint = i == 0 ? vec3(0.18, 0.55, 0.48) : i == 1 ? vec3(0.65, 0.42, 0.16) : vec3(0.26, 0.38, 0.62);
        c += tint * ghost * 0.11 * sunVisible;
      }

      float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
      float shadow = 1.0 - smoothstep(0.08, 0.7, luma);
      c *= mix(vec3(0.96, 0.99, 1.045), vec3(1.0), shadow);
      c += vec3(0.010, 0.012, 0.016) * shadow * (1.0 - night * 0.72);
      c = mix(vec3(luma), c, 1.04 - night * 0.05);
      c *= 1.08;
      float vig = smoothstep(0.16, 0.72, length(q * vec2(0.92, 1.28)));
      c *= 1.0 - vig * 0.30;
      float grain = hash(gl_FragCoord.xy + floor(time * 24.0) * vec2(37.0, 17.0)) - 0.5;
      c += grain * mix(0.018, 0.007, smoothstep(0.08, 0.8, luma));

      gl_FragColor = vec4(max(c, 0.0), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;

  const DUST_VERT = `
    attribute float phase;
    attribute float size;
    uniform float time;
    varying float vAlpha;
    void main(){
      vec3 p = position;
      p.x += sin(time * 0.17 + phase) * 1.8;
      p.y += sin(time * 0.23 + phase * 1.7) * 0.8;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp(size * (180.0 / max(-mv.z, 1.0)), 1.0, 4.5);
      vAlpha = 0.35 + 0.65 * sin(time * 0.8 + phase) * sin(time * 0.8 + phase);
    }`;
  const DUST_FRAG = `
    uniform vec3 color;
    uniform float opacity;
    varying float vAlpha;
    void main(){
      float d = length(gl_PointCoord - 0.5) * 2.0;
      float a = pow(max(0.0, 1.0 - d), 2.4) * opacity * vAlpha;
      gl_FragColor = vec4(color, a);
    }`;

  const BIRD_VERT = `
    attribute float phase;
    attribute float angle;
    attribute float radius;
    attribute float height;
    attribute float scale;
    uniform float time;
    varying float vFade;
    void main(){
      vec3 p = position;
      float flap = sin(time * 2.35 + phase);
      p.y += abs(p.x) * flap * 0.42;
      p.z += abs(p.x) * (1.0 - flap) * 0.14;
      float a = angle + time * 0.022;
      vec3 center = vec3(cos(a) * radius, height + sin(time * 0.37 + phase) * 2.5, sin(a) * radius - 620.0);
      vec3 world = center + p * scale;
      vec4 mv = modelViewMatrix * vec4(world, 1.0);
      gl_Position = projectionMatrix * mv;
      vFade = 1.0 - smoothstep(700.0, 2100.0, -mv.z);
    }`;
  const BIRD_FRAG = `
    uniform float opacity;
    varying float vFade;
    void main(){ gl_FragColor = vec4(0.075, 0.065, 0.052, opacity * vFade); }`;

  let stage = null;
  let resources = null;
  let atmosphere = null;
  let elapsed = 0;
  let failed = false;
  let ready = false;

  const cinema = {
    enabled: false,
    requested() {
      const q = GG.query.get('cinema');
      if (q === '0') return false;
      if (q === '1') return !GG.quality.isLow();
      return GG.query.get('still') !== '1' && !GG.quality.isLow() &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    },
    init(s) {
      stage = s;
      this.enabled = this.requested();
      this.syncUI();
      return this.enabled;
    },
    ready() { ready = true; },
    set(on) {
      this.enabled = !!on && !GG.quality.isLow();
      if (this.enabled && !failed) {
        ensure();
        /* ensure 失败时 catch 已把 enabled 置回 false，别再升材质 */
        if (this.enabled && GG.build && GG.build.upgradeCinematic) GG.build.upgradeCinematic(stage.scene);
      }
      if (atmosphere) atmosphere.visible = this.enabled;
      if (stage && stage.skyMat) stage.skyMat.uniforms.uCinema.value = this.enabled ? 1 : 0;
      if (stage) {
        stage.renderer.info.autoReset = !this.enabled;
        if (!this.enabled) stage.renderer.info.reset();
      }
      this.syncUI();
      return this.enabled;
    },
    toggle() { return this.set(!this.enabled); },
    syncUI() {
      const b = document.getElementById('btn-cinema');
      if (!b) return;
      b.classList.toggle('active', this.enabled);
      b.setAttribute('aria-pressed', String(this.enabled));
      b.hidden = GG.query.get('still') === '1';
      document.body.classList.toggle('cinema-on', this.enabled);
    },
    tick(dt) {
      if (!this.enabled || !atmosphere) return;
      elapsed += dt;
      atmosphere.dust.material.uniforms.time.value = elapsed;
      atmosphere.dust.material.uniforms.opacity.value =
        (0.24 + (1 - stage.skyMat.uniforms.uNight.value) * 0.2) *
        (GG.weather && GG.weather.name === 'rain' ? 0.15 : 1);
      atmosphere.dust.material.uniforms.color.value.copy(stage.sun.color);
      atmosphere.dust.position.set(stage.camera.position.x, 0, stage.camera.position.z);
      atmosphere.birds.material.uniforms.time.value = elapsed;
      atmosphere.birds.material.uniforms.opacity.value = 1 - stage.skyMat.uniforms.uNight.value;
    }
  };

  function target(w, h, depth) {
    const rt = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: !!depth,
      stencilBuffer: false,
      generateMipmaps: false
    });
    if (depth) {
      rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
      rt.depthTexture.format = THREE.DepthFormat;
    }
    return rt;
  }

  function shader(fragment, uniforms) {
    return new THREE.ShaderMaterial({
      uniforms,
      vertexShader: VERT,
      fragmentShader: fragment,
      depthTest: false,
      depthWrite: false,
      toneMapped: false
    });
  }

  function createAtmosphere(scene) {
    let seed = 73129;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const count = 620;
    const pos = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    const size = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (random() - 0.5) * 180;
      pos[i * 3 + 1] = random() * 42 - 4;
      pos[i * 3 + 2] = (random() - 0.5) * 180;
      phase[i] = random() * Math.PI * 2;
      size[i] = 0.45 + random() * 1.25;
    }
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    dg.setAttribute('phase', new THREE.BufferAttribute(phase, 1));
    dg.setAttribute('size', new THREE.BufferAttribute(size, 1));
    const dm = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, color: { value: new THREE.Color(0xffd9a0) }, opacity: { value: 0.4 } },
      vertexShader: DUST_VERT,
      fragmentShader: DUST_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false
    });
    const dust = new THREE.Points(dg, dm);
    dust.frustumCulled = false;
    dust.renderOrder = 4;

    const bg = new THREE.InstancedBufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0, 0.18, -0.82, 0, 0.16, -1.8, 0, -0.12,
      0, 0, 0.18, 1.8, 0, -0.12, 0.82, 0, 0.16,
      -0.82, 0, 0.16, -1.8, 0, -0.12, -0.12, 0, 0.38,
      0.82, 0, 0.16, 0.12, 0, 0.38, 1.8, 0, -0.12
    ], 3));
    const n = 9;
    const attrs = { phase: 1, angle: 1, radius: 1, height: 1, scale: 1 };
    for (const key of Object.keys(attrs)) {
      const arr = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        arr[i] = key === 'phase' ? random() * 6.28
          : key === 'angle' ? random() * 6.28
            : key === 'radius' ? 150 + random() * 180
              : key === 'height' ? 105 + random() * 55 : 1.3 + random() * 0.85;
      }
      bg.setAttribute(key, new THREE.InstancedBufferAttribute(arr, 1));
    }
    bg.instanceCount = n;
    const bm = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, opacity: { value: 0.7 } },
      vertexShader: BIRD_VERT,
      fragmentShader: BIRD_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false
    });
    const birds = new THREE.Mesh(bg, bm);
    birds.frustumCulled = false;
    birds.renderOrder = 3;
    const group = new THREE.Group();
    group.add(dust, birds);
    group.visible = cinema.enabled;
    scene.add(group);
    return { group, dust, birds };
  }

  function ensure() {
    if (!ready || resources || failed || !stage) return !!resources;
    try {
      const renderer = stage.renderer;
      if (!renderer.extensions.has('EXT_color_buffer_float')) throw new Error('HDR target unavailable');
      const w = 1, h = 1;
      const sceneRT = target(w, h, true);
      const bw = 1, bh = 1, sw = 1, sh = 1;
      const bloomA = target(bw, bh, false);
      const bloomB = target(bw, bh, false);
      const bokeh = target(sw, sh, false);
      const raysRT = target(sw, sh, false);
      const preMat = shader(PREFILTER, {
        tInput: { value: sceneRT.texture }, threshold: { value: 1.05 }
      });
      const blurHMat = shader(BLUR, {
        tInput: { value: bloomA.texture }, step: { value: new V2() }
      });
      const blurVMat = shader(BLUR, {
        tInput: { value: bloomB.texture }, step: { value: new V2() }
      });
      const bokehMat = shader(BOKEH, {
        tInput: { value: sceneRT.texture }, tDepth: { value: sceneRT.depthTexture },
        texel: { value: new V2() }, near: { value: stage.camera.near }, far: { value: stage.camera.far },
        focus: { value: 100 }, amount: { value: 0.65 }
      });
      const raysMat = shader(RAYS, {
        tDepth: { value: sceneRT.depthTexture }, sunUv: { value: new V2(0.5, 0.8) },
        sunColor: { value: new THREE.Color(0xffbd78) }, strength: { value: 0.85 },
        visible: { value: 0 }, texel: { value: new V2() }
      });
      const compMat = shader(COMPOSITE, {
        tScene: { value: sceneRT.texture }, tBloom: { value: bloomB.texture },
        tBokeh: { value: bokeh.texture }, tRays: { value: raysRT.texture },
        tDepth: { value: sceneRT.depthTexture }, resolution: { value: new V2() },
        sunUv: { value: new V2(0.5, 0.8) }, sunColor: { value: new THREE.Color(0xffbd78) },
        time: { value: 0 }, night: { value: 0 }, bloom: { value: 0.19 }, rays: { value: 0.5 },
        dof: { value: 0.65 }, focus: { value: 100 }, near: { value: stage.camera.near },
        far: { value: stage.camera.far }, sunVisible: { value: 0 }
      });
      compMat.toneMapped = true;
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), preMat);
      quad.frustumCulled = false;
      const passScene = new THREE.Scene();
      passScene.add(quad);
      const passCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      resources = { sceneRT, bloomA, bloomB, bokeh, raysRT, preMat, blurHMat, blurVMat, bokehMat, raysMat, compMat, quad, passScene, passCam };
      renderer.info.autoReset = false;
      stage.resize = (function (resize) {
        return function () { resize.call(stage); cinema.resize(); };
      })(stage.resize);
      cinema.resize();
      atmosphere = createAtmosphere(stage.scene);
      return true;
    } catch (e) {
      failed = true;
      /* ensure() 是普通函数、裸调用，这里不能用 this（会指向 window），
         否则回退路径自己先抛 TypeError，错误浮层遮屏。 */
      cinema.enabled = false;
      cinema.syncUI();
      console.warn('[cinema] 后期画境不可用，已回退原生渲染：' + e.message);
      return false;
    }
  }

  cinema.resize = function () {
    if (!resources) return;
    const R = resources;
    stage.renderer.getDrawingBufferSize(_size);
    const w = Math.max(1, _size.x), h = Math.max(1, _size.y);
    const bw = Math.max(1, Math.floor(w / 4)), bh = Math.max(1, Math.floor(h / 4));
    const sw = Math.max(1, Math.floor(w / 2)), sh = Math.max(1, Math.floor(h / 2));
    R.sceneRT.setSize(w, h);
    R.bloomA.setSize(bw, bh);
    R.bloomB.setSize(bw, bh);
    R.bokeh.setSize(sw, sh);
    R.raysRT.setSize(sw, sh);
    R.compMat.uniforms.resolution.value.set(w, h);
    R.bokehMat.uniforms.texel.value.set(1 / sw, 1 / sh);
    R.raysMat.uniforms.texel.value.set(1 / sw, 1 / sh);
    R.width = w;
    R.height = h;
  };

  function pass(mat, rt) {
    const R = resources;
    R.quad.material = mat;
    stage.renderer.setRenderTarget(rt);
    stage.renderer.render(R.passScene, R.passCam);
  }

  cinema.render = function () {
    if (!ensure()) {
      stage.renderer.render(stage.scene, stage.camera);
      return;
    }
    const R = resources;
    const renderer = stage.renderer;
    renderer.getDrawingBufferSize(_size);
    if (_size.x !== R.width || _size.y !== R.height) cinema.resize();
    renderer.info.reset();
    renderer.setRenderTarget(R.sceneRT);
    renderer.render(stage.scene, stage.camera);

    pass(R.preMat, R.bloomA);
    R.blurHMat.uniforms.step.value.set(1.85 / R.bloomA.width, 0);
    pass(R.blurHMat, R.bloomB);
    R.blurVMat.uniforms.step.value.set(0, 1.85 / R.bloomB.height);
    pass(R.blurVMat, R.bloomA);

    const focus = stage.cinematicFocusDist || stage.camera.position.distanceTo(stage._shadowAnchor);
    R.compMat.uniforms.focus.value = focus;
    R.bokehMat.uniforms.focus.value = focus;
    const nearView = focus < 420;
    const dof = nearView ? 0.82 : focus < 1200 ? 0.48 : 0.12;
    R.compMat.uniforms.dof.value = dof;
    R.bokehMat.uniforms.amount.value = dof;
    pass(R.bokehMat, R.bokeh);

    stage.camera.updateMatrixWorld();
    _light.copy(stage.skyMat.uniforms.sunDir.value).multiplyScalar(5000).add(stage.camera.position).project(stage.camera);
    const sx = _light.x * 0.5 + 0.5, sy = _light.y * 0.5 + 0.5;
    const forward = stage.camera.getWorldDirection(_forward);
    const facing = forward.dot(stage.skyMat.uniforms.sunDir.value);
    const night = stage.skyMat.uniforms.uNight.value;
    const altitude = stage.skyMat.uniforms.sunDir.value.y;
    const weather = GG.weather ? GG.weather.name : 'clear';
    const sunVis = Math.max(0, Math.min(1, (facing - 0.12) * 2.2)) *
      (1 - night) * Math.max(0, Math.min(1, (altitude - 0.035) * 5)) *
      (_light.z < 1 && sx > -0.2 && sx < 1.2 && sy > -0.2 && sy < 1.2 ? 1 : 0) *
      (weather === 'rain' ? 0.15 : weather === 'snow' ? 0.4 : 1);
    const sunColor = stage.skyMat.uniforms.sunColor.value;
    /* 太阳不在画面里（夜间 / 背光 / 低角度）时 sunVis≈0：跳过 24-tap
       光束 pass，合成端的 rays 权重同步归零，画面与原来等价。 */
    const raysOn = sunVis > 0.002;
    if (raysOn) {
      R.raysMat.uniforms.sunUv.value.set(sx, sy);
      R.raysMat.uniforms.sunColor.value.copy(sunColor);
      R.raysMat.uniforms.visible.value = sunVis;
      pass(R.raysMat, R.raysRT);
    }

    R.compMat.uniforms.tBloom.value = R.bloomA.texture;
    R.compMat.uniforms.sunUv.value.set(sx, sy);
    R.compMat.uniforms.sunColor.value.copy(sunColor);
    R.compMat.uniforms.sunVisible.value = sunVis;
    R.compMat.uniforms.night.value = night;
    R.compMat.uniforms.time.value = elapsed;
    R.compMat.uniforms.bloom.value = night > 0.5 ? 0.20 : 0.13;
    R.compMat.uniforms.rays.value = raysOn ? 0.56 : 0;
    renderer.setRenderTarget(null);
    pass(R.compMat, null);
  };

  GG.Cinematic = cinema;
})();
