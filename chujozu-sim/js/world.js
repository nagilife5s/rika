/* 立体の山（three.js）。1ます＝10m、たては1.8倍。
   X＝東、Y＝上、Z＝南（y が北なので Z = -y/10）。 */
(function (root) {
  'use strict';
  const G = root.Geo, Tex = root.Tex, THREE = root.THREE;
  const VE = 1.8, K = VE / 10;
  const Y = elev => (elev - G.BASE) * K;
  const elevOf = Yw => Yw / K + G.BASE;
  const toW = (x, y, elev) => new THREE.Vector3(x / 10, Y(elev), -y / 10);
  const H = G.HALF / 10; // 15
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const back = t => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);
  const lerp = (a, b, t) => a + (b - a) * t;
  const C = hex => new THREE.Color(hex);

  const SEASON = {
    m1: { grass: ['#5f8f3e', '#76a548', '#90b352', '#4f7c3c'], dry: '#b3ad66', conifer: ['#2f5e3c', '#3a6b40', '#28503a'], leaf: ['#4d8540', '#6a9c45', '#3f7440'], tuft: ['#7ba94a', '#98bb58'], sky: ['#7fa9c9', '#c3d9e2', '#eee9da'], haze: '#d3dfdf', far: ['#8ca9ab', '#a6bec0', '#bed0d2'], meadow: ['#8fa36a', '#a4b074', '#7e9660', '#b3ab78', '#6f8a58'] },
    m2: { grass: ['#8d9440', '#a89d45', '#77883c', '#b08f43'], dry: '#c2a066', conifer: ['#3f5d38', '#54683a', '#34503a'], leaf: ['#c57b33', '#d39b39', '#a9522f', '#b5a03e', '#6d8540'], tuft: ['#b9a24e', '#98994a'], sky: ['#8aa3c4', '#d8d6d6', '#f3e4cf'], haze: '#e4dccf', far: ['#a4978f', '#bbafa6', '#d0c6bc'], meadow: ['#ad9d66', '#bda96d', '#94915a', '#b88d58', '#8b8a54'] },
  };

  function canvasTex(c, repeat) {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  }

  /* 頂点色つきの部品を1つにまとめる */
  function mergeGeo(parts) {
    const pos = [], nor = [], col = [];
    for (const [geo, color] of parts) {
      const g = geo.index ? geo.toNonIndexed() : geo;
      const p = g.attributes.position, n = g.attributes.normal, c = C(color);
      for (let i = 0; i < p.count; i++) {
        pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.r, c.g, c.b);
      }
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return out;
  }
  function lumpy(radius, detail, amp, seed) {
    const g = new THREE.IcosahedronGeometry(radius, detail);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 1 + amp * (G.vnoise(x * 9 / radius / 3 + seed, (y + z * 1.7) * 9 / radius / 3, 71) - 0.5) * 2;
      p.setXYZ(i, x * k, y * k, z * k);
    }
    g.computeVertexNormals();
    return g;
  }

  /* 使い終わった形・材質・絵を片づける。keep＝使い回す材質、own＝写しとして作った絵 */
  function disposeTree(obj) {
    obj.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      for (const m of [].concat(o.material || [])) {
        if (m.userData.keep) continue;
        if (m.map && m.map.userData.own) m.map.dispose();
        m.dispose();
      }
    });
  }
  const emptyGroup = g => { disposeTree(g); g.clear(); };

  class World {
    constructor(stage, labelLayer) {
      this.stage = stage; this.labelLayer = labelLayer;
      const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.localClippingEnabled = true;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.shadowMap.autoUpdate = false;
      this.renderer = renderer;
      stage.prepend(renderer.domElement);
      renderer.domElement.id = 'gl';

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(32, 1, 1, 2000);
      this.cam = { theta: -0.55, phi: 1.19, fov: 34, zoom: 1, tx: 0, ty: 4.6, tz: 0, sh: 0.06, R: 17.2, home: 1 };
      this.tweens = new Map();
      this.dirty = true; this.raf = 0;
      this.labels = [];
      this.view = 'oblique';
      this.mode = 'view';
      this.holes = [];

      this.scene.add(new THREE.HemisphereLight(0xdcecff, 0x6b6248, 1.55));
      const sun = new THREE.DirectionalLight(0xfff0d4, 2.35);
      sun.position.set(-28, 34, 16);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      const s = sun.shadow.camera; s.left = s.bottom = -27; s.right = s.top = 27; s.near = 5; s.far = 90;
      sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06;
      this.scene.add(sun);
      this.sun = sun;

      this.scene.fog = new THREE.Fog(0xd3dfdf, 60, 400);
      this.uniforms = { uMap: { value: 0 }, uContour: { value: 0 }, uGhost: { value: 0 }, uHint: { value: 0 }, uHintLo: { value: 0 }, uHintHi: { value: 0 } };
      this.hint = null; this.quality = 0; this._times = [];
      this.planeBack = new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e5);
      this.planeFront = new THREE.Plane(new THREE.Vector3(0, 0, 1), -1e5);
      this.cutState = { axis: 'ew', pos: 0, t: 0, done: false };

      this.detailTex = canvasTex(Tex.groundDetail(), true);
      this.woodTex = canvasTex(Tex.wood(), true);
      this.layerTex = {};
      for (const k of Object.keys(G.KINDS)) this.layerTex[k] = canvasTex(Tex.layerTile(k), true);

      this.mountains = {};
      this.env = {};
      this.overlay = new THREE.Group(); this.scene.add(this.overlay); // 切る面など
      this.holeGroup = new THREE.Group(); this.scene.add(this.holeGroup);
      this.underGroup = new THREE.Group(); this.scene.add(this.underGroup);
      this.compareGroup = new THREE.Group(); this.scene.add(this.compareGroup);
      this.drillGroup = new THREE.Group(); this.scene.add(this.drillGroup);
      this.markGroup = new THREE.Group(); this.scene.add(this.markGroup);
      this.raycaster = new THREE.Raycaster();
      this._bindInput();
      // 16 画面の絵が一度消えてもどったときは、影を作り直して描く
      renderer.domElement.addEventListener('webglcontextrestored', () => {
        const redraw = () => {
          if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
          this.shadows();
        };
        setTimeout(redraw, 0); setTimeout(redraw, 300);
      });
    }

    /* ================= 描くのは、動いたときだけ ================= */
    invalidate() { this.dirty = true; if (!this.raf) this.raf = requestAnimationFrame(t => this._frame(t)); }
    tween(key, dur, update, done, easing) {
      this.tweens.set(key, { t0: performance.now(), dur: Math.max(1, dur), update, done, easing: easing || ease });
      this.invalidate();
    }
    cancel(key) { this.tweens.delete(key); }
    _frame(now) {
      this.raf = 0;
      // 動いている間の1こまの時間を見て、がたつくようなら軽くする
      if (this.tweens.size && this.lastFrame && now - this.lastFrame < 2500 && this.quality < 3) {
        const t = this._times;
        t.push(now - this.lastFrame);
        if (t.length >= 4) {
          const mid = t.slice().sort((a, b) => a - b)[t.length >> 1];
          const step = mid > 150 ? 3 : mid > 70 && t.length >= 6 ? 2 : mid > 30 && t.length >= 16 ? 1 : 0;
          if (step) this.setQuality(Math.min(3, this.quality + step));
          if (step || t.length >= 16) this._times = [];
        }
      }
      this.lastFrame = this.tweens.size ? now : 0;
      for (const [key, tw] of [...this.tweens]) {
        if (this.tweens.get(key) !== tw) continue;
        const p = clamp((now - tw.t0) / tw.dur, 0, 1);
        tw.update(tw.easing(p), p);
        if (p >= 1 && this.tweens.get(key) === tw) { this.tweens.delete(key); if (tw.done) tw.done(); }
        this.dirty = true;
      }
      if (this.dirty) { this.dirty = false; this._render(); }
      if (this.tweens.size) this.invalidate();
    }
    _render() {
      const c = this.cam, cam = this.camera;
      const vf = c.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * cam.aspect);
      // たて長の画面でも横がはみ出さない距離（真上は地図の四角がちょうど入る距離）
      const mapT = this.uniforms.uMap.value;
      // 回しても大きさが変わらないように、山を丸くかこむ点が全部入る距離にする
      const th = Math.tan(hf / 2), tv = Math.tan(vf / 2), sn = Math.sin(c.phi), cs = Math.cos(c.phi);
      let distObl = 1;
      const fit = (x, y, z, wide) => {
        const rel = y - 4.6, toward = z * sn + rel * cs, up = rel * sn - z * cs;
        distObl = Math.max(distObl, wide ? toward + Math.abs(x) / th : Math.max(toward + up / (tv * (1 + 2 * c.sh)), toward - up / (tv * (1 - 2 * c.sh))));
      };
      for (let i = 0; i < 32; i++) {
        const a = i / 32 * Math.PI * 2;
        fit(Math.cos(a) * c.R, 1.5, Math.sin(a) * c.R, true);        // 横
        fit(Math.cos(a) * c.R * 0.8, 1.5, Math.sin(a) * c.R * 0.8);  // たて（台の角は少し切れてもよい）
      }
      fit(0, 14.5, 0);
      // 山を見る・ほるとき：台の角まで全部おさまる距離（回している間は大きさを変えない）
      let distHome = 1;
      const t0 = -0.55, fitAll = (x, y, z) => {
        const rel = y - c.ty, side = x * Math.cos(t0) - z * Math.sin(t0), flat = x * Math.sin(t0) + z * Math.cos(t0);
        const toward = flat * sn + rel * cs, up = rel * sn - flat * cs;
        distHome = Math.max(distHome, toward + Math.abs(side) / th, toward + up / (tv * (1 + 2 * c.sh)), toward - up / (tv * (1 - 2 * c.sh)));
      };
      for (const x of [-16.4, 16.4]) for (const z of [-16.4, 16.4]) { fitAll(x, 0, z); fitAll(x, -0.95, z); }
      fitAll(0, 14.5, 0);
      const distTop = 16.9 / Math.tan(Math.min(vf, hf) / 2);
      const dist = lerp(lerp(distObl, distHome * 0.99, c.home), distTop, mapT) * c.zoom;
      cam.position.set(c.tx + dist * Math.sin(c.phi) * Math.sin(c.theta), c.ty + dist * Math.cos(c.phi), c.tz + dist * Math.sin(c.phi) * Math.cos(c.theta));
      cam.up.set(0, 1, 0);
      if (c.phi < 0.02) cam.up.set(-Math.sin(c.theta), 0, -Math.cos(c.theta));
      cam.lookAt(c.tx, c.ty, c.tz);
      cam.fov = c.fov; cam.near = Math.max(1, dist - 60); cam.far = dist + 700;
      const W = this.stage.clientWidth, H_ = this.stage.clientHeight, sh = c.sh * (1 - mapT);
      cam.setViewOffset(W, H_, 0, -sh * H_, W, H_); cam.updateProjectionMatrix();
      this.scene.fog.near = this.studio ? 1e6 : dist * 0.98 + 4; this.scene.fog.far = this.studio ? 2e6 : dist + 330;
      this.renderer.render(this.scene, cam);
      this._placeLabels();
      if (this.onRender) this.onRender();
    }
    /* 0＝ふつう　1＝画素を減らす　2＝さらに影を粗く、木と草を減らす　3＝影を止める */
    setQuality(q) {
      this.quality = q;
      const dpr = window.devicePixelRatio || 1;
      this.renderer.setPixelRatio(Math.min(dpr, [1.75, 1.25, 1, 0.8][q]));
      if (q >= 2 && this.sun.shadow.mapSize.x > 1024) { this.sun.shadow.mapSize.set(1024, 1024); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } this.renderer.shadowMap.needsUpdate = true; }
      this.sun.castShadow = q < 3;
      this.resize();
      if (this.cur) { this.layoutVegetation(); this.setVegOpacity(this.vegOpacity === undefined ? 1 : this.vegOpacity); }
    }
    resize() {
      const w = this.stage.clientWidth, h = this.stage.clientHeight;
      if (!w || !h) return;
      this.renderer.setSize(w, h);
      this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
      this.invalidate();
    }

    /* ================= 山をつくる ================= */
    build(id) {
      const m = G.MOUNTAINS[id], season = SEASON[id];
      const group = new THREE.Group(), backG = new THREE.Group(), frontG = new THREE.Group();
      group.add(backG, frontG);
      const N = 200, pos = [], col = [], uv = [], idx = [], heights = new Float32Array((N + 1) * (N + 1));
      for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) heights[j * (N + 1) + i] = m.height(-150 + i * 300 / N, 150 - j * 300 / N);
      const grass = season.grass.map(C), dry = C(season.dry), rock = C('#8d8577'), soil = C('#9b7d55'), tmp = new THREE.Color();
      const at = (i, j) => heights[clamp(j, 0, N) * (N + 1) + clamp(i, 0, N)];
      for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
        const x = -150 + i * 300 / N, y = 150 - j * 300 / N, h = at(i, j);
        pos.push(x / 10, Y(h), -y / 10); uv.push(x / 34, y / 34);
        const slope = Math.hypot(at(i + 1, j) - at(i - 1, j), at(i, j + 1) - at(i, j - 1)) / (600 / N);
        const n1 = G.fbm(x / 34, y / 34, 101) + 0.5, n2 = G.fbm(x / 9, y / 9, 131, 3) + 0.5, n3 = G.fbm(x / 62, y / 62, 151) + 0.5;
        tmp.copy(grass[0]).lerp(grass[1], G.smooth(0.34, 0.62, n1)).lerp(grass[2], G.smooth(0.5, 0.72, n2)).lerp(grass[3], G.smooth(0.55, 0.72, n3));
        tmp.lerp(dry, G.smooth(0.58, 0.74, G.fbm(x / 26, y / 26, 171) + 0.5) * 0.8);
        tmp.lerp(soil, G.smooth(0.68, 0.8, G.fbm(x / 13, y / 13, 191) + 0.5) * 0.7);
        tmp.lerp(rock, G.smooth(0.56, 0.82, slope + (n2 - 0.5) * 0.35));
        // 谷はすこし暗く、尾根は明るく
        const curve = (at(i + 4, j) + at(i - 4, j) + at(i, j + 4) + at(i, j - 4)) / 4 - h;
        const shade = clamp(1 - curve * 0.085, 0.78, 1.14) * (0.93 + n2 * 0.14);
        col.push(tmp.r * shade, tmp.g * shade, tmp.b * shade);
      }
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx); geo.computeVertexNormals();

      const wallGeo = this._walls(m);
      const mk = (plane) => {
        const terr = new THREE.MeshStandardMaterial({ vertexColors: true, map: this.detailTex, roughness: 0.95, bumpMap: this.detailTex, bumpScale: 1.4, clippingPlanes: [plane], clipShadows: true, side: THREE.DoubleSide });
        this._contourShader(terr);
        const wall = new THREE.MeshStandardMaterial({ map: this.woodTex, roughness: 0.62, clippingPlanes: [plane], clipShadows: true, side: THREE.DoubleSide });
        return { terr, wall };
      };
      const mats = { back: mk(this.planeBack), front: mk(this.planeFront) };
      const meshes = {};
      for (const [key, g, mm] of [['back', backG, mats.back], ['front', frontG, mats.front]]) {
        const t = new THREE.Mesh(geo, mm.terr); t.receiveShadow = true; t.castShadow = true;
        const w = new THREE.Mesh(wallGeo.walls, mm.wall); w.receiveShadow = true;
        const trimM = new THREE.MeshStandardMaterial({ color: '#c6a15f', metalness: 0.55, roughness: 0.35, clippingPlanes: mm.wall.clippingPlanes });
        const trim = new THREE.Mesh(wallGeo.trim, trimM);
        g.add(t, w, trim); meshes[key] = { terr: t, wall: w, trim };
        mm.trim = trimM;
      }

      const veg = this._vegetation(m, season, mats);
      backG.add(...veg.back.map(v => v.mesh)); frontG.add(...veg.front.map(v => v.mesh));
      frontG.visible = false;
      this.scene.add(group);
      const env = this._environment(season);
      this.scene.add(env.group);
      return (this.mountains[id] = { m, season, group, backG, frontG, mats, meshes, veg, env, geo });
    }

    /* 台の横（地層は見せない。木の台にする） */
    _walls(m) {
      const pos = [], nor = [], uv = [], idx = [], tpos = [], tidx = [], N = 200;
      const sides = [ // 始点→終点、外向き
        [-150, -150, 150, -150, 0, 0, 1], [150, -150, 150, 150, 1, 0, 0],
        [150, 150, -150, 150, 0, 0, -1], [-150, 150, -150, -150, -1, 0, 0]];
      for (const [x0, y0, x1, y1, nx, ny, nz] of sides) {
        const base = pos.length / 3;
        for (let i = 0; i <= N; i++) {
          const x = lerp(x0, x1, i / N), y = lerp(y0, y1, i / N), h = Y(m.height(x, y));
          pos.push(x / 10, 0, -y / 10, x / 10, h, -y / 10); nor.push(nx, ny, nz, nx, ny, nz);
          uv.push(i / N * 3, 0, i / N * 3, h / 7);
          if (i < N) { const a = base + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
        }
        // 下のふち（真ちゅう色の帯）
        const tb = tpos.length / 3, e = 0.06;
        for (const [x, y] of [[x0, y0], [x1, y1]]) {
          const X = x / 10 + nx * e, Z = -y / 10 + nz * e;
          tpos.push(X, 0.02, Z, X, 0.42, Z);
        }
        tidx.push(tb, tb + 2, tb + 1, tb + 1, tb + 2, tb + 3);
      }
      const walls = new THREE.BufferGeometry();
      walls.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      walls.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      walls.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      walls.setIndex(idx);
      const trim = new THREE.BufferGeometry();
      trim.setAttribute('position', new THREE.Float32BufferAttribute(tpos, 3));
      trim.setIndex(tidx); trim.computeVertexNormals();
      return { walls, trim };
    }

    /* 等高線。山の表面にそのまま線を引き、真上では紙の地図の色にする */
    _contourShader(mat) {
      const u = this.uniforms;
      mat.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, u);
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying float vElev; varying vec3 vObjN;')
          .replace('#include <begin_vertex>', `#include <begin_vertex>\nvElev = position.y / ${K.toFixed(4)} + ${G.BASE.toFixed(1)}; vObjN = objectNormal;`);
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vElev; varying vec3 vObjN; uniform float uMap; uniform float uContour; uniform float uGhost; uniform float uHint; uniform float uHintLo; uniform float uHintHi;')
          .replace('#include <dithering_fragment>', `#include <dithering_fragment>
            {
              float e = vElev;
              float aa = max(fwidth(e), 0.0001);
              float d = abs(fract(e / 10.0 + 0.5) - 0.5) * 10.0;
              float thick = step(abs(e - 50.0), 4.0) + step(abs(e - 100.0), 4.0);
              float w = mix(1.0, 2.1, thick);
              float line = 1.0 - smoothstep(w * aa * 0.6, (w * 0.6 + 1.0) * aa, d);
              line *= step(45.0, e) * step(e, 99.0);
              float front = 40.0 + 62.0 * uContour;
              float shown = step(e, front) * step(0.001, uContour);
              float glow = smoothstep(5.0, 0.0, abs(e - front)) * step(0.001, uContour) * step(uContour, 0.999);
              vec3 paper = mix(vec3(0.945, 0.925, 0.855), vec3(0.905, 0.855, 0.735), clamp((e - 40.0) / 60.0, 0.0, 1.0));
              paper = mix(paper, vec3(0.86, 0.905, 0.8), 1.0 - smoothstep(41.0, 52.0, e));
              vec3 n = normalize(vObjN);
              paper *= 0.9 + 0.16 * clamp(dot(n, normalize(vec3(-0.6, 0.7, -0.35))), 0.0, 1.0);
              gl_FragColor.rgb = mix(gl_FragColor.rgb, paper, uMap);
              vec3 lineCol = mix(vec3(1.0, 0.97, 0.82), vec3(0.45, 0.31, 0.18), uMap);
              gl_FragColor.rgb = mix(gl_FragColor.rgb, lineCol, line * shown * mix(0.85, 1.0, uMap));
              gl_FragColor.rgb += vec3(1.0, 0.86, 0.45) * glow * 0.5;
              if (uHint > 0.0) { // ほるとよい高さの帯
                float lo = uHintLo - 0.5, hi = uHintHi + 0.5;
                float band = step(lo, e) * step(e, hi);
                float stripe = step(0.5, fract((gl_FragCoord.x + gl_FragCoord.y) / 16.0));
                gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0, 0.8, 0.22), band * uHint * (0.52 + 0.2 * stripe));
                float rim = 1.0 - smoothstep(aa, 2.6 * aa, min(abs(e - lo), abs(e - hi)));
                gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.62, 0.28, 0.05), rim * uHint);
              }
              if (uGhost > 0.0) {
                float gl = (1.0 - smoothstep(0.5 * aa, 1.8 * aa, d)) * step(45.0, e) * step(e, 99.0);
                gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(vec3(0.56, 0.66, 0.62), vec3(0.2, 0.36, 0.36), gl), uGhost);
                gl_FragColor.a = mix(1.0, 0.07 + gl * 0.36, uGhost);
              }
            }`);
      };
      mat.customProgramCacheKey = () => 'contour';
    }

    /* 木・岩・草（まとめて描く） */
    _vegetation(m, season, mats) {
      const trunk = '#6b4a30';
      const cone = (r, h, y) => { const g = new THREE.ConeGeometry(r, h, 8, 1); g.translate(0, y, 0); return g; };
      const cyl = (r0, r1, h, y) => { const g = new THREE.CylinderGeometry(r0, r1, h, 6); g.translate(0, y, 0); return g; };
      const ball = (r, x, y, z, s) => { const g = lumpy(r, 1, 0.22, s); g.translate(x, y, z); return g; };
      const conifer = mergeGeo([[cyl(0.035, 0.055, 0.25, 0.1), trunk], [cone(0.27, 0.46, 0.38), '#d8d8d8'], [cone(0.215, 0.4, 0.6), '#eeeeee'], [cone(0.145, 0.34, 0.82), '#ffffff']]);
      const broad = mergeGeo([[cyl(0.035, 0.06, 0.36, 0.14), trunk], [ball(0.27, 0, 0.5, 0, 1), '#e6e6e6'], [ball(0.19, 0.17, 0.4, 0.05, 2), '#cccccc'], [ball(0.18, -0.13, 0.45, -0.1, 3), '#f4f4f4'], [ball(0.17, -0.02, 0.69, 0.04, 4), '#ffffff']]);
      const rockG = mergeGeo([[lumpy(0.22, 0, 0.35, 9), '#ffffff']]);
      const tuftParts = [];
      for (let k = 0; k < 6; k++) {
        const g = new THREE.ConeGeometry(0.022, 0.2 + (k % 3) * 0.05, 3, 1, true);
        g.translate(0, 0.1, 0); g.rotateZ((k - 2.5) * 0.17); g.rotateY(k * 1.1); g.translate(Math.cos(k) * 0.05, 0, Math.sin(k) * 0.05);
        tuftParts.push([g, '#ffffff']);
      }
      const tuft = mergeGeo(tuftParts);

      const R = Tex.rng(m.id === 'm1' ? 7 : 99);
      const kinds = { conifer: [], broad: [], rock: [], tuft: [] };
      const slopeAt = (x, y) => Math.hypot(m.height(x + 2, y) - m.height(x - 2, y), m.height(x, y + 2) - m.height(x, y - 2)) / 4;
      const nearMark = (x, y) => m.id === 'm2' && G.MARKS.some(p => Math.hypot(x - p.x, y - p.y) < 13);
      const make = (x, y, s, color, sy) => ({ x, y, h: m.height(x, y), s, sy: sy || 1, rot: R() * 6.28, color: C(color) });
      const pick = a => a[(R() * a.length) | 0];
      for (let gx = -146; gx <= 146; gx += 6.2) for (let gy = -146; gy <= 146; gy += 6.2) {
        const x = gx + (R() - 0.5) * 5.6, y = gy + (R() - 0.5) * 5.6;
        const forest = G.fbm(x / 47, y / 47, m.id === 'm1' ? 211 : 317) + 0.5;
        const h = m.height(x, y);
        if (nearMark(x, y) || slopeAt(x, y) > 0.72) continue;
        const dense = forest > 0.53, lone = R() < 0.045;
        if ((dense && R() < 0.82) || lone) {
          const pine = G.fbm(x / 70, y / 70, 401) + (h - 70) / 160 > 0.02;
          const s = (0.66 + R() * 0.55) * (h > 94 ? 0.6 : 1);
          (pine ? kinds.conifer : kinds.broad).push(make(x, y, s, pick(pine ? season.conifer : season.leaf)));
        }
      }
      for (let i = 0; i < 2600; i++) {
        const x = R() * 292 - 146, y = R() * 292 - 146;
        if (nearMark(x, y)) continue;
        kinds.tuft.push(make(x, y, 0.55 + R() * 0.8, pick(season.tuft)));
      }
      for (let i = 0; i < 700 && kinds.rock.length < 190; i++) {
        const x = R() * 290 - 145, y = R() * 290 - 145;
        if (nearMark(x, y) || (slopeAt(x, y) < 0.42 && R() > 0.08)) continue;
        kinds.rock.push(make(x, y, 0.3 + R() * R() * 1.3, pick(['#a39d8f', '#8f887b', '#b5ae9e']), 0.62));
      }

      const out = { back: [], front: [] };
      for (const side of ['back', 'front']) {
        for (const [name, geo] of [['conifer', conifer], ['broad', broad], ['rock', rockG], ['tuft', tuft]]) {
          const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: name === 'rock' });
          const mesh = new THREE.InstancedMesh(geo, mat, kinds[name].length);
          mesh.castShadow = name !== 'tuft'; mesh.receiveShadow = true; mesh.frustumCulled = false;
          out[side].push({ mesh, mat, list: kinds[name], name });
        }
      }
      return out;
    }

    /* 木の並べ直し：切る位置の前後に分け、ボーリングした所はあける */
    layoutVegetation() {
      const mt = this.cur, cs = this.cutState, dummy = new THREE.Object3D();
      const cutting = cs.done;
      for (const side of ['back', 'front']) for (const v of mt.veg[side]) {
        let n = 0, i = 0;
        for (const it of v.list) {
          i++;
          if (this.quality >= 2 && (v.name === 'tuft' || i % 3 === 0)) continue;
          const front = cutting && (cs.axis === 'ew' ? it.y < cs.pos : it.x > cs.pos);
          if ((side === 'front') !== front) continue;
          if (this.holes.some(h => Math.hypot(h.x - it.x, h.y - it.y) < (v.name === 'tuft' ? 5 : 13))) continue;
          dummy.position.set(it.x / 10, Y(it.h) - 0.03, -it.y / 10);
          dummy.rotation.set(0, it.rot, 0);
          dummy.scale.set(it.s, it.s * it.sy * (v.name === 'rock' ? 1 : 1.18), it.s);
          dummy.updateMatrix();
          v.mesh.setMatrixAt(n, dummy.matrix); v.mesh.setColorAt(n, it.color); n++;
        }
        v.mesh.count = n;
        v.mesh.instanceMatrix.needsUpdate = true;
        if (v.mesh.instanceColor) v.mesh.instanceColor.needsUpdate = true;
      }
      this.shadows();
    }
    setVegOpacity(o) {
      this.vegOpacity = o;
      const dim = 1 - 0.7 * this.uniforms.uHint.value; // 帯を見せるときは木をうすく
      for (const side of ['back', 'front']) for (const v of this.cur.veg[side]) {
        const k = (side === 'front' ? o * (1 - this.cutState.t) : o) * dim;
        v.mesh.visible = k > 0.01;
        const tr = k < 0.995;
        if (v.mat.transparent !== tr) { v.mat.transparent = tr; v.mat.needsUpdate = true; }
        v.mat.opacity = k;
      }
      this.invalidate();
    }

    /* 空・遠くの山・まわりの野原 */
    _environment(season) {
      const group = new THREE.Group();
      const sky = Tex.canvas(4, 512), g = sky.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 512);
      gr.addColorStop(0, season.sky[0]); gr.addColorStop(0.55, season.sky[1]); gr.addColorStop(1, season.sky[2]);
      g.fillStyle = gr; g.fillRect(0, 0, 4, 512);
      const skyTex = canvasTex(sky);
      const floorTex = canvasTex(Tex.meadow(season.meadow), true); floorTex.repeat.set(7, 7);
      const floor = new THREE.Mesh(new THREE.CircleGeometry(520, 64), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 1 }));
      floor.rotation.x = -Math.PI / 2; floor.position.y = -0.95; floor.receiveShadow = true;
      group.add(floor);
      // 模型の台座（切っても残る）
      const top = this.woodTex.clone(); top.repeat.set(2, 3); top.needsUpdate = true;
      const woodM = new THREE.MeshStandardMaterial({ map: top, color: '#ffffff', emissive: '#4a3420', roughness: 0.6 });
      const board = new THREE.Mesh(new THREE.BoxGeometry(32.4, 0.9, 32.4), woodM);
      board.position.y = -0.48; board.castShadow = board.receiveShadow = true; group.add(board);
      const brass = new THREE.MeshStandardMaterial({ color: '#c6a15f', metalness: 0.55, roughness: 0.35 });
      const rim = new THREE.Mesh(new THREE.BoxGeometry(32.6, 0.14, 32.6), brass); rim.position.y = -0.86; group.add(rim);
      // 台の影（やわらかい接地の影）
      const sh = Tex.canvas(256), sg = sh.getContext('2d');
      sg.fillStyle = 'rgba(20,28,20,.033)';
      for (let k = 0; k < 15; k++) sg.fillRect(22 + 2 * k, 22 + 2 * k, 212 - 4 * k, 212 - 4 * k);
      const blob = new THREE.Mesh(new THREE.PlaneGeometry(42, 42), new THREE.MeshBasicMaterial({ map: canvasTex(sh), transparent: true, depthWrite: false }));
      blob.rotation.x = -Math.PI / 2; blob.position.set(1.2, -0.93, -1); group.add(blob);
      // 遠くの山なみ
      [[190, 17, 0], [270, 31, 1], [380, 52, 2]].forEach(([rad, hgt, k]) => {
        const n = 240, pos = [], idx = [];
        for (let i = 0; i <= n; i++) {
          const a = i / n * Math.PI * 2, x = Math.cos(a), z = Math.sin(a);
          const top = hgt * (0.45 + 1.5 * Math.max(0, G.fbm(x * 3.1 + k * 7, z * 3.1, 500 + k) + 0.28) + 0.25 * G.fbm(x * 13, z * 13, 600 + k));
          pos.push(x * rad, -1, z * rad, x * rad, top, z * rad);
          if (i < n) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
        group.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: season.far[k], side: THREE.DoubleSide, fog: false })));
      });
      return { group, skyTex };
    }

    setMountain(id) {
      this.finishDrill();
      if (!this.mountains[id]) this.build(id);
      if (this.cur && (this.underOn || this.uniforms.uGhost.value > 0)) { this.clearUnder(); this._ghost(0, true); }
      for (const [k, v] of Object.entries(this.mountains)) v.group.visible = v.env.group.visible = k === id;
      this.cur = this.mountains[id];
      this.scene.background = this.cur.env.skyTex;
      this.scene.fog.color.set(this.cur.season.haze);
      this.resetCut();
      this.clearUnder(); this.clearCompare();
      this.holes = [];
      this.layoutVegetation();
      this.shadows();
    }
    shadows() { this.renderer.shadowMap.needsUpdate = true; this.invalidate(); }

    setHint(range) {
      const key = range ? range.join() : null;
      if (key === this.hint) return;
      this.hint = key;
      const u = this.uniforms, from = u.uHint.value;
      if (range) { u.uHintLo.value = range[0]; u.uHintHi.value = range[1]; }
      this.tween('hint', 700, e => { u.uHint.value = lerp(from, range ? 1 : 0, e); this.setVegOpacity(this.vegOpacity === undefined ? 1 : this.vegOpacity); });
    }

    /* ================= カメラ ================= */
    flyTo(to, dur, done) {
      const from = { ...this.cam };
      if (to.theta !== undefined) { // 近いほうへ回る
        let d = (to.theta - from.theta) % (Math.PI * 2);
        if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
        to = { ...to, theta: from.theta + d };
      }
      this.tween('cam', dur, e => { for (const k in to) this.cam[k] = lerp(from[k], to[k], e); }, done);
    }
    stopCam() { this.cancel('cam'); }

    /* 真上との行き来がとちゅうなら、その場で終わらせる（ほかの動きと同時に走らせない） */
    finishView() {
      const t = this.tweens.get('view');
      if (!t) return;
      this.tweens.delete('view');
      t.update(1, 1);
      this.shadows();
    }
    setTopView(on, instant) {
      const u = this.uniforms;
      if (on === (this.view === 'top')) return;
      this.cancel('view');
      if (this.tweens.has('ghost')) this._ghost(this.ghostTo, true);
      this.view = on ? 'top' : 'oblique';
      const m0 = u.uMap.value, c0 = u.uContour.value;
      if (on) {
        this.oblique = { theta: this.cam.theta, phi: this.cam.phi, zoom: this.cam.zoom };
        const from = { ...this.cam }, veg0 = this.vegOpacity === undefined ? 1 : this.vegOpacity;
        let dth = -from.theta % (Math.PI * 2); if (dth > Math.PI) dth -= 2 * Math.PI; if (dth < -Math.PI) dth += 2 * Math.PI;
        this.cancel('cam');
        const step = (_, p) => {
          const a = ease(clamp(p / 0.4, 0, 1)), b = ease(clamp((p - 0.34) / 0.66, 0, 1));
          u.uContour.value = lerp(c0, 1, a);
          this.setVegOpacity(b > 0 ? 0.18 * (1 - b) : lerp(veg0, 0.18, a)); // 木をうすくして、線を見せる
          this.cam.theta = from.theta + dth * b;
          this.cam.phi = lerp(from.phi, 0.0001, b);
          this.cam.fov = lerp(from.fov, 11, b);
          this.cam.zoom = lerp(from.zoom, 1, b);
          this.cam.tx = lerp(from.tx, 0, b); this.cam.ty = lerp(from.ty, 3, b); this.cam.tz = lerp(from.tz, 0, b);
          this.cam.home = lerp(from.home, 1, b);
          u.uMap.value = lerp(m0, 1, b);
        };
        this.tween('view', 2500, step, () => { this.shadows(); }, t => t);
        if (instant) this.finishView();
      } else {
        const from = { ...this.cam }, o = this.oblique || { theta: -0.55, phi: 1.19, zoom: 1 };
        this.cancel('cam');
        const step = (_, p) => {
          const b = ease(clamp(p / 0.75, 0, 1)), a = ease(clamp((p - 0.55) / 0.45, 0, 1));
          this.cam.theta = lerp(from.theta, o.theta, b);
          this.cam.phi = lerp(from.phi, o.phi, b);
          this.cam.fov = lerp(from.fov, 34, b);
          this.cam.zoom = lerp(from.zoom, o.zoom, b);
          this.cam.ty = lerp(from.ty, 4.6, b); this.cam.sh = lerp(from.sh, 0.06, b);
          this.cam.tx = lerp(from.tx, 0, b); this.cam.tz = lerp(from.tz, 0, b); this.cam.home = lerp(from.home, 1, b);
          u.uMap.value = lerp(m0, 0, b);
          u.uContour.value = lerp(c0, 0, a);
          this.setVegOpacity(a);
        };
        this.tween('view', 1700, step, () => { this.shadows(); }, t => t);
        if (instant) this.finishView();
      }
    }

    /* 画面の切りかえに合わせて、見える物をそろえる */
    setMode(mode) {
      this.finishDrill();
      const prev = this.mode; this.mode = mode;
      // 地図で見たままでよい画面のほかは、すぐに「ななめ」へ。とちゅうの動きも終わらせてから次へ
      if (mode !== 'view' && mode !== 'dig' && mode !== 'quiz' && this.view === 'top') this.setTopView(false, true);
      else if (this.view !== 'top') this.finishView();
      if (prev === 'cut' && mode !== 'cut') { this.resetCut(); this.clearCompare(); }
      if (mode !== 'under' && prev === 'under') this.clearUnder();
      if (mode === 'cut') {
        this.showCutGuide();
        this.flyTo({ theta: this.cutState.axis === 'ew' ? -0.22 : Math.PI / 2 - 0.22, phi: 1.14, zoom: 1, tx: 0, ty: 4.6, tz: 0, sh: 0.05, fov: 34, home: 0 }, 900);
      } else if (this.view !== 'top') {
        this.flyTo(mode === 'under' ? { phi: 1.2, theta: -0.42, zoom: 0.84, tx: 0, ty: 5.8, tz: 0, sh: 0.02, fov: 34, home: 0 } : { phi: 1.19, theta: -0.55, zoom: 1, tx: 0, ty: 4.6, tz: 0, sh: 0.06, fov: 34, home: 1 }, 900);
      }
      this.invalidate();
    }

    /* ================= 切る ================= */
    setCutPos(pos) {
      const cs = this.cutState;
      cs.pos = clamp(Math.round(pos), -90, 90);
      if (cs.done) { this._applyPlanes(); this._buildSection(); this.layoutVegetation(); this.setVegOpacity(1); }
      else this.showCutGuide();
      this.shadows();
      if (this.onCutChange) this.onCutChange();
    }
    setCutAxis(axis) {
      if (this.cutState.axis === axis) return;
      const was = this.cutState.done;
      this.resetCut(); this.clearCompare();
      this.cutState.axis = axis;
      this.showCutGuide();
      this.flyTo({ theta: axis === 'ew' ? -0.22 : Math.PI / 2 - 0.22, phi: 1.16, zoom: 1, tx: 0, ty: 4.6, tz: 0, sh: 0.05, fov: 34, home: 0 }, 900);
      if (was && this.onCutChange) this.onCutChange();
    }
    _zc() { const cs = this.cutState; return cs.axis === 'ew' ? -cs.pos / 10 : cs.pos / 10; }
    _applyPlanes() {
      const cs = this.cutState, c = this._zc(), d = cs.t * 17;
      const front = this.cur.frontG;
      if (!cs.done) {
        this.planeBack.constant = 1e5; this.planeFront.constant = -1e5; front.visible = false; front.position.set(0, 0, 0); this._hideRemoved(); return;
      }
      if (cs.axis === 'ew') {
        this.planeBack.normal.set(0, 0, -1); this.planeBack.constant = c;
        this.planeFront.normal.set(0, 0, 1); this.planeFront.constant = -(c + d);
        front.position.set(0, -cs.t * cs.t * 3, d);
      } else {
        this.planeBack.normal.set(-1, 0, 0); this.planeBack.constant = c;
        this.planeFront.normal.set(1, 0, 0); this.planeFront.constant = -(c + d);
        front.position.set(d, -cs.t * cs.t * 3, 0);
      }
      this._hideRemoved();
      const o = 1 - G.smooth(0.3, 0.95, cs.t);
      front.visible = o > 0.01;
      const fm = this.cur.mats.front;
      for (const mat of [fm.terr, fm.wall, fm.trim]) {
        if (mat.transparent !== (o < 0.995)) { mat.transparent = o < 0.995; mat.needsUpdate = true; }
        mat.opacity = o;
      }
      if (this.frontSection) { this.frontSection.visible = o > 0.01; }
    }
    _hideRemoved() {
      const cs = this.cutState;
      for (const g of this.holeGroup.children) g.visible = !(cs.done && (cs.axis === 'ew' ? g.userData.y < cs.pos : g.userData.x > cs.pos));
    }
    showCutGuide() {
      emptyGroup(this.overlay);
      const cs = this.cutState;
      if (this.mode !== 'cut' || cs.done) { this.invalidate(); return; }
      const c = this._zc(), ew = cs.axis === 'ew';
      const P = (s, yw) => ew ? new THREE.Vector3(s, yw, c) : new THREE.Vector3(c, yw, s);
      const quad = new THREE.BufferGeometry().setFromPoints([P(-16.2, 0), P(16.2, 0), P(16.2, 15.4), P(-16.2, 0), P(16.2, 15.4), P(-16.2, 15.4)]);
      const glass = new THREE.Mesh(quad, new THREE.MeshBasicMaterial({ color: '#fff3cf', transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, fog: false }));
      this.cutQuad = glass;
      const frame = new THREE.Line(new THREE.BufferGeometry().setFromPoints([P(-16.2, 0), P(16.2, 0), P(16.2, 15.4), P(-16.2, 15.4), P(-16.2, 0)]), new THREE.LineBasicMaterial({ color: '#fff0bd', fog: false }));
      // 切り口が地表を通る線
      const pts = [];
      for (let i = 0; i <= 150; i++) {
        const s = -150 + i * 2, h = G.sectionColumn(this.cur.m, cs.axis, cs.pos, s).surface;
        pts.push(P(ew ? s / 10 : -s / 10, Y(h) + 0.16));
      }
      const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0);
      const line = new THREE.Mesh(new THREE.TubeGeometry(curve, 300, 0.11, 6), new THREE.MeshBasicMaterial({ color: '#ffd35e', fog: false }));
      this.overlay.add(glass, frame, line);
      this.invalidate();
    }
    cut(done) {
      const cs = this.cutState;
      if (cs.done) return;
      cs.done = true; cs.t = 0;
      emptyGroup(this.overlay);
      this._applyPlanes(); this._buildSection(); this.layoutVegetation(); this.setVegOpacity(1);
      this.flyTo({ theta: cs.axis === 'ew' ? -0.06 : Math.PI / 2 - 0.06, phi: 1.43, zoom: 0.98, tx: 0, ty: 5.2, tz: 0, sh: 0.02, fov: 34, home: 0 }, 1300);
      this.tween('cut', 1400, e => { cs.t = e; this._applyPlanes(); this.setVegOpacity(1); this.shadows(); }, done);
    }
    uncut(done) {
      const cs = this.cutState;
      if (!cs.done) return;
      this.clearCompare();
      const t0 = cs.t;
      this.flyTo({ theta: cs.axis === 'ew' ? -0.22 : Math.PI / 2 - 0.22, phi: 1.16, zoom: 1, tx: 0, ty: 4.6, tz: 0, sh: 0.05, fov: 34, home: 0 }, 1100);
      this.tween('cut', 1100, e => { cs.t = t0 * (1 - e); this._applyPlanes(); this.setVegOpacity(1); this.shadows(); }, () => {
        this.resetCut(); this.showCutGuide(); if (done) done();
      });
    }
    resetCut() {
      this.cancel('cut');
      const cs = this.cutState; cs.done = false; cs.t = 0;
      emptyGroup(this.overlay);
      if (this.backSection) { this.backSection.parent && this.backSection.parent.remove(this.backSection); this.frontSection.parent && this.frontSection.parent.remove(this.frontSection); disposeTree(this.backSection); this.backSection = this.frontSection = null; }
      if (this.cur) { this._applyPlanes(); this.layoutVegetation(); this.setVegOpacity(this.view === 'top' ? 0 : 1); }
    }
    /* 断面：データ（Geo.sectionColumn）からそのまま面を作る */
    _buildSection() {
      const cs = this.cutState, m = this.cur.m, ew = cs.axis === 'ew';
      if (this.backSection) { this.backSection.parent.remove(this.backSection); this.frontSection.parent.remove(this.frontSection); disposeTree(this.backSection); }
      const c = this._zc(), S = 300;
      const cols = [];
      for (let i = 0; i <= S; i++) cols.push(G.sectionColumn(m, cs.axis, cs.pos, -150 + i));
      const P = (s, yw, off) => ew ? [s / 10, yw, c + off] : [c + off, yw, -s / 10];
      const group = new THREE.Group();
      if (!this.sectionMats) {
        this.sectionMats = {};
        for (const k of Object.keys(G.KINDS)) { const mt = new THREE.MeshBasicMaterial({ map: this.layerTex[k], vertexColors: true, side: THREE.DoubleSide, fog: false }); mt.userData.keep = true; this.sectionMats[k] = mt; }
      }
      const strip = (topF, botF, mat, off, shade) => {
        const pos = [], uv = [], col = [], idx = [];
        for (let i = 0; i <= S; i++) {
          const s = -150 + i, col_ = cols[i];
          let top = topF(col_), bot = botF(col_); if (top < bot) top = bot;
          pos.push(...P(s, Y(bot), off), ...P(s, Y(top), off));
          uv.push(s / 30, bot * VE / 30, s / 30, top * VE / 30);
          for (const z of [bot, top]) {
            const k = shade ? 1 - 0.2 * G.smooth(25, 0, z - G.BASE) - 0.1 * G.smooth(3, 0, col_.surface - z) : 1;
            col.push(k, k, k);
          }
          if (i < S && (topF(col_) > botF(col_) || topF(cols[i + 1]) > botF(cols[i + 1]))) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        geo.setIndex(idx);
        group.add(new THREE.Mesh(geo, mat));
      };
      const lineMat = new THREE.MeshBasicMaterial({ color: '#4a3b2c', side: THREE.DoubleSide, fog: false });
      const soilMat = new THREE.MeshBasicMaterial({ color: '#4f6b33', side: THREE.DoubleSide, fog: false });
      for (let id = 0; id < G.ORDER.length; id++) {
        const tf = cl => Math.min(cl.surface, G.bound(m, id, cl.x)), bf = cl => Math.max(G.BASE, G.bound(m, id + 1, cl.x));
        strip(tf, bf, this.sectionMats[G.ORDER[id]], 0.004, true);
        // 境目の線
        strip(cl => tf(cl) > bf(cl) && G.bound(m, id, cl.x) < cl.surface ? G.bound(m, id, cl.x) + 0.3 : -99,
          cl => tf(cl) > bf(cl) && G.bound(m, id, cl.x) < cl.surface ? G.bound(m, id, cl.x) - 0.3 : -99, lineMat, 0.009, false);
      }
      strip(cl => cl.surface + 0.25, cl => cl.surface - 0.7, soilMat, 0.012, false);
      this.backSection = group;
      this.frontSection = group.clone();
      this.cur.backG.add(group);
      this.cur.frontG.add(this.frontSection);
      this.sectionCols = cols;
    }
    /* 切り口の目もりや、層の名前を置く場所 */
    sectionAnchors() {
      const cs = this.cutState, m = this.cur.m, ew = cs.axis === 'ew', c = this._zc();
      const P = (s, elev) => ew ? new THREE.Vector3(s / 10, Y(elev), c) : new THREE.Vector3(c, Y(elev), -s / 10);
      const names = [];
      for (let id = 0; id < G.ORDER.length; id++) {
        let best = null;
        for (let i = 24; i <= 276; i += 4) {
          const col = this.sectionCols[i], seg = col.segs.find(s => s.id === id);
          if (!seg) continue;
          // 名前はまん中あたりを優先する
          const score = (seg.top - seg.bot) - Math.abs(i - 150 - ((id % 3) - 1) * 30) * 0.008;
          if (!best || score > best.score) best = { score, s: i - 150, elev: (seg.top + seg.bot) / 2, h: seg.top - seg.bot };
        }
        if (best && best.h >= 2.5) names.push({ kind: G.ORDER[id], pos: P(best.s, best.elev) });
      }
      const ticks = [40, 60, 80, 100].map(e => ({ text: e + 'm', pos: P(154, e) }));
      const ends = [{ text: ew ? '西' : '南', pos: P(-150, 108) }, { text: ew ? '東' : '北', pos: P(150, 108) }];
      return { names, ticks, ends };
    }

    /* ================= ボーリング ================= */
    pickGround(cx, cy) {
      const r = this.renderer.domElement.getBoundingClientRect();
      this.raycaster.setFromCamera({ x: (cx - r.left) / r.width * 2 - 1, y: -(cy - r.top) / r.height * 2 + 1 }, this.camera);
      const hit = this.raycaster.intersectObject(this.cur.meshes.back.terr, false)[0];
      if (!hit) return null;
      return { x: clamp(Math.round(hit.point.x * 10), -140, 140), y: clamp(Math.round(-hit.point.z * 10), -140, 140) };
    }
    groundPos(x, y, lift) { return toW(x, y, this.cur.m.height(x, y)).add(new THREE.Vector3(0, lift || 0, 0)); }
    screenOf(v) {
      const p = v.clone().project(this.camera), r = this.renderer.domElement.getBoundingClientRect();
      return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height, front: p.z < 1 };
    }

    setHoles(holes, hidden) {
      this.holes = holes.slice();
      emptyGroup(this.holeGroup);
      const ringM = new THREE.MeshBasicMaterial({ color: '#fff4d2' }), darkM = new THREE.MeshBasicMaterial({ color: '#2d2117' }),
        postM = new THREE.MeshStandardMaterial({ color: '#8a5a33', roughness: 0.8 }), capM = new THREE.MeshStandardMaterial({ color: '#d8793f', roughness: 0.6 });
      for (const h of holes) {
        if (h.name === hidden) continue;
        const g = new THREE.Group(); g.position.copy(this.groundPos(h.x, h.y, 0.05)); g.userData = { x: h.x, y: h.y };
        const disc = new THREE.Mesh(new THREE.CircleGeometry(0.44, 24), darkM); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.06;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.09, 8, 32), ringM); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.09;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 8), postM); post.position.set(0.5, 0.5, 0);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), capM); cap.position.set(0.5, 1.05, 0);
        post.castShadow = cap.castShadow = true;
        g.add(disc, ring, post, cap);
        this.holeGroup.add(g);
      }
      if (this.cur) { this._hideRemoved(); this.layoutVegetation(); }
    }

    setMarks(show) { this.setFlags(show ? G.MARKS : []); }
    setFlags(points) {
      const key = points.length ? this.cur.m.id + points.map(p => p.x + ',' + p.y).join(';') : '';
      if (key === this.flagKey) return;
      this.flagKey = key;
      emptyGroup(this.markGroup);
      for (const p of points) {
        const g = new THREE.Group(); g.position.copy(this.groundPos(p.x, p.y, 0.02));
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.9, 8), new THREE.MeshStandardMaterial({ color: '#f2ead8' }));
        pole.position.y = 0.95; pole.castShadow = true;
        const flag = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 1.9, 0), new THREE.Vector3(0.95, 1.62, 0), new THREE.Vector3(0, 1.34, 0)]), new THREE.MeshBasicMaterial({ color: '#c9643d', side: THREE.DoubleSide }));
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.075, 8, 36), new THREE.MeshBasicMaterial({ color: '#ffd35e' }));
        ring.rotation.x = -Math.PI / 2; ring.position.y = 0.12;
        g.add(pole, flag, ring);
        this.markGroup.add(g);
      }
      this.invalidate();
    }

    _derrick() {
      const g = new THREE.Group();
      const steel = new THREE.MeshStandardMaterial({ color: '#c8773c', roughness: 0.45, metalness: 0.35 });
      const dark = new THREE.MeshStandardMaterial({ color: '#4d4a47', roughness: 0.4, metalness: 0.7 });
      const wood = new THREE.MeshStandardMaterial({ map: this.woodTex, color: '#e8c79a', roughness: 0.8 });
      const bar = (a, b, r, mat) => {
        const d = b.clone().sub(a), mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 6), mat);
        mesh.position.copy(a).addScaledVector(d, 0.5);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
        mesh.castShadow = true; return mesh;
      };
      const V = (x, y, z) => new THREE.Vector3(x, y, z);
      const H0 = 3.5, b = 1.0, t = 0.28;
      const legs = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
      legs.forEach(([x, z], i) => {
        const [nx, nz] = legs[(i + 1) % 4];
        g.add(bar(V(x * b, 0, z * b), V(x * t, H0, z * t), 0.07, steel));
        for (const [lo, hi] of [[0.08, 0.38], [0.38, 0.66], [0.66, 0.92]]) {
          const at = (sx, sz, f) => V(sx * lerp(b, t, f), H0 * f, sz * lerp(b, t, f));
          g.add(bar(at(x, z, lo), at(nx, nz, hi), 0.028, steel));
          g.add(bar(at(x, z, hi), at(nx, nz, hi), 0.035, steel));
        }
      });
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.14, 0.8), dark); top.position.y = H0; g.add(top);
      const pulley = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 8, 20), dark); pulley.position.y = H0 + 0.3; g.add(pulley);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 2.4), wood); deck.position.y = 0.02; deck.receiveShadow = true; g.add(deck);
      // ドリル
      const drill = new THREE.Group();
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 3.0, 10), dark); rod.position.y = 1.5; drill.add(rod);
      const spiral = [];
      for (let i = 0; i <= 140; i++) { const a = i / 140 * Math.PI * 12; spiral.push(V(Math.cos(a) * 0.19, i / 140 * 2.0 + 0.1, Math.sin(a) * 0.19)); }
      drill.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spiral), 220, 0.045, 6), dark));
      const motor = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.55), steel); motor.position.y = 2.75; motor.castShadow = true; drill.add(motor);
      g.add(drill);
      return { g, drill };
    }
    /* 土の筒（地表を上にした、長さ15mの円柱） */
    coreMesh(core, radius, soft) {
      const g = new THREE.Group();
      for (const s of core.segs) {
        const h = (s.top - s.bot) * K;
        const tex = this.layerTex[s.kind].clone(); tex.userData = { own: true }; tex.needsUpdate = true;
        const around = Math.max(1, Math.round(2 * Math.PI * radius / 3));
        tex.repeat.set(around, h / 3);
        tex.offset.set(0, (s.bot * VE / 30) % 1);
        const side = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: soft ? 0.34 : 0.22 });
        const capM = new THREE.MeshStandardMaterial({ color: G.KINDS[s.kind].color, roughness: 0.9 });
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, h, 28), [side, capM, capM]);
        mesh.position.y = (s.bot - core.ground) * K + h / 2;
        mesh.castShadow = true;
        const edge = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.005, radius * 0.045, 6, 32), new THREE.MeshBasicMaterial({ color: '#4a3b2c' }));
        edge.rotation.x = Math.PI / 2; edge.position.y = (s.top - core.ground) * K;
        g.add(mesh, edge);
      }
      return g; // 原点＝地表
    }

    drill(hole, core, cb) {
      this.finishDrill();
      const base = this.groundPos(hole.x, hole.y, 0);
      const d = this._derrick(); d.g.position.copy(base); d.g.rotation.y = 0.5;
      const tube = this.coreMesh(core, 0.42); tube.position.copy(base); tube.visible = false;
      const dirtM = new THREE.MeshStandardMaterial({ color: '#9a7750', roughness: 1 });
      const bits = [], R = Tex.rng(Math.abs(hole.x * 31 + hole.y) + 3);
      for (let i = 0; i < 46; i++) {
        const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05 + R() * 0.09, 0), dirtM);
        b.userData = { a: R() * 6.28, r: 0.5 + R() * 1.3, up: 0.6 + R() * 1.5, ph: R() };
        b.visible = false; bits.push(b); this.drillGroup.add(b);
      }
      this.drillGroup.add(d.g, tube);
      let flew = false;
      const finish = () => {
        this.cancel('drill');
        emptyGroup(this.drillGroup); this.drillJob = null; this.shadows();
        cb.depth(null);
      };
      const handoff = () => {
        if (flew) return; flew = true;
        const top = this.screenOf(tube.position.clone()), bottom = this.screenOf(tube.position.clone().add(new THREE.Vector3(0, -G.DEPTH * K, 0)));
        finish();
        cb.done({ x: top.x, y: top.y, h: Math.max(60, bottom.y - top.y) });
      };
      this.drillJob = { skip: handoff, name: hole.name };
      this.tween('drill', 2700, (_, p) => {
        const T = p * 2.7;
        const pop = clamp(T / 0.35, 0, 1);
        d.g.scale.setScalar(Math.max(0.001, back(pop) * 1.3));
        const dig = ease(clamp((T - 0.35) / 1.35, 0, 1));
        d.drill.position.y = -dig * 1.9 + 0.5 * (1 - dig);
        d.drill.rotation.y = dig * 42;
        const digging = T > 0.35 && T < 1.75;
        for (const b of bits) {
          const q = (T * 2.3 + b.userData.ph) % 1;
          b.visible = digging;
          b.position.set(base.x + Math.cos(b.userData.a) * b.userData.r * q, base.y + 0.15 + Math.sin(q * Math.PI) * b.userData.up, base.z + Math.sin(b.userData.a) * b.userData.r * q);
        }
        cb.depth(T >= 0.35 && T < 2.35 ? Math.round(dig * G.DEPTH) : null, base.clone().add(new THREE.Vector3(0, 5.8, 0)));
        const rise = easeOut(clamp((T - 1.75) / 0.75, 0, 1));
        if (T > 1.75) {
          tube.visible = true;
          tube.position.y = base.y + rise * (G.DEPTH * K + 1.3);
          tube.rotation.y = rise * 5;
          d.g.scale.setScalar(Math.max(0.001, 1.3 * (1 - ease(clamp((T - 1.9) / 0.5, 0, 1)))));
        }
        this.shadows();
      }, handoff, t => t);
    }
    finishDrill() { if (this.drillJob) this.drillJob.skip(); }

    /* ================= 地面の中に立てて見る ================= */
    showUnder(holes, cores, plane) {
      this.clearUnder();
      this.underOn = true;
      this.setStudio(true);
      cores.forEach((core, i) => {
        const g = this.coreMesh(core, 0.8, true);
        g.position.copy(toW(holes[i].x, holes[i].y, core.ground));
        // 地上からの目じるし
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.3, 6), new THREE.MeshBasicMaterial({ color: '#2d3b45' }));
        stem.position.y = 0.65; g.add(stem);
        this.underGroup.add(g);
      });
      if (plane) this._ashPlane(plane);
      // 真横から見るときの目の高さ（火山灰の高さ。面がないときは筒のまん中あたり）
      const pts = plane ? plane.pts.map(p => p.z) : cores.map(c => c.ground - 7);
      this.sideEye = Y(pts.reduce((a, z) => a + z, 0) / pts.length);
      this._ghost(1);
      this.invalidate();
    }
    /* 遠くから望遠で見ると、水平な面は水平な1本の線に見える */
    lookSide() { this.flyTo({ theta: 0, phi: Math.PI / 2, fov: 2.6, zoom: 0.8, ty: this.sideEye, sh: 0, home: 0 }, 1100); }
    lookSlant() { this.flyTo({ theta: -0.42, phi: 1.2, fov: 34, zoom: 0.84, ty: 5.8, sh: 0.02, home: 0 }, 1000); }

    setStudio(on) {
      if (!!this.studio === on) return;
      this.studio = on;
      if (!this.studioTex) {
        const c = Tex.canvas(4, 256), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
        gr.addColorStop(0, '#e3f0f6'); gr.addColorStop(0.65, '#fbfaf4'); gr.addColorStop(1, '#f1eadb');
        g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
        this.studioTex = canvasTex(c);
        this.gridGroup = new THREE.Group(); this.scene.add(this.gridGroup);
        const thin = new THREE.MeshBasicMaterial({ color: '#c3d2d3', fog: false }), bold = new THREE.MeshBasicMaterial({ color: '#7f999c', fog: false });
        const bar = (w, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); this.gridGroup.add(b); };
        for (let e = 50; e <= 100; e += 5) {
          const major = e % 10 === 0, t = major ? 0.07 : 0.035;
          bar(30, t, 0.02, 0, Y(e), -15.4, major ? bold : thin);      // 奥のかべ
          bar(0.02, t, 30.8, 15.4, Y(e), 0, major ? bold : thin);     // 東のかべ
        }
        for (const x of [-15, 15.4]) bar(0.07, Y(100) - Y(50), 0.02, x, (Y(100) + Y(50)) / 2, -15.4, bold);
      }
      const env = this.cur.env;
      this.scene.background = on ? this.studioTex : env.skyTex;
      env.group.visible = !on; this.gridGroup.visible = on;
      for (const k of ['wall', 'trim']) this.cur.meshes.back[k].visible = !on;
      this.invalidate();
    }
    gridAnchors() {
      const out = [];
      for (let e = 50; e <= 100; e += 10) out.push({ text: e + 'm', pos: new THREE.Vector3(-16.6, Y(e), -15.4) });
      return out;
    }
    _ghost(to, instant) {
      const from = this.uniforms.uGhost.value;
      const apply = v => {
        this.uniforms.uGhost.value = v;
        const fm = this.cur.mats.back;
        for (const mat of [fm.terr, fm.wall, fm.trim]) {
          const tr = v > 0.001;
          if (mat.transparent !== tr) { mat.transparent = tr; mat.depthWrite = !tr; mat.needsUpdate = true; }
          if (mat !== fm.terr) mat.opacity = 1 - 0.82 * v;
        }
        this.cur.meshes.back.terr.renderOrder = v > 0.001 ? 3 : 0;
        this.cur.meshes.back.terr.castShadow = v < 0.5;
        this.setVegOpacity(1 - v);
      };
      this.ghostTo = to;
      if (instant) { this.cancel('ghost'); apply(to); this.shadows(); return; }
      this.tween('ghost', 900, e => { apply(lerp(from, to, e)); this.shadows(); });
    }
    _ashPlane(res) {
      const { pts, plane } = res;
      // 3本の位置をかこむ形を、少し広げる
      const s = pts.slice().sort((a, b) => a.x - b.x || a.y - b.y);
      const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
      const half = list => { const h = []; for (const p of list) { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
      const hull = half(s).concat(half(s.slice().reverse()));
      const cx = hull.reduce((a, p) => a + p.x, 0) / hull.length, cy = hull.reduce((a, p) => a + p.y, 0) / hull.length;
      const out = hull.map(p => {
        const dx = p.x - cx, dy = p.y - cy, L = Math.hypot(dx, dy) || 1, k = 1 + 34 / L;
        return { x: clamp(cx + dx * k, -148, 148), y: clamp(cy + dy * k, -148, 148) };
      });
      const zAt = (x, y) => plane.a * x + plane.b * y + plane.c;
      const centre = new THREE.Vector3(cx / 10, Y(zAt(cx, cy)), -cy / 10);
      const local = p => toW(p.x, p.y, zAt(p.x, p.y)).sub(centre);
      const tri = [], uv = [];
      for (let i = 0; i < out.length; i++) {
        for (const p of [{ x: cx, y: cy }, out[i], out[(i + 1) % out.length]]) { tri.push(local(p)); uv.push(p.x / 40, p.y / 40); }
      }
      const geo = new THREE.BufferGeometry().setFromPoints(tri);
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.layerTex.ash, transparent: true, opacity: 0.74, side: THREE.DoubleSide, depthWrite: false, fog: false }));
      mesh.renderOrder = 2;
      const rim = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(out.map(local), true, 'catmullrom', 0), out.length * 24, 0.08, 6, true), new THREE.MeshBasicMaterial({ color: '#8f2f22', fog: false }));
      // 西はしと東はしの高さ（水平か傾いているかが、数字でも分かる）
      const west = out.reduce((a, p) => p.x < a.x ? p : a), east = out.reduce((a, p) => p.x > a.x ? p : a);
      this.planeEnds = [['西はし', west, 'right'], ['東はし', east, 'left']].map(([t, p, side]) => ({ text: `${t} ${Math.round(zAt(p.x, p.y))}m`, pos: toW(p.x, p.y, zAt(p.x, p.y)), side }));
      const g = new THREE.Group(); g.position.copy(centre); g.add(mesh, rim);
      g.scale.setScalar(0.001);
      this.underGroup.add(g);
      this.ashGroup = g;
      this.tween('ash', 1900, (_, p) => g.scale.setScalar(Math.max(0.001, easeOut(clamp((p - 0.45) / 0.55, 0, 1)))), () => { this.ashDone = true; this.invalidate(); }, t => t);
    }
    clearUnder() {
      this.cancel('ash');
      emptyGroup(this.underGroup); this.ashGroup = null; this.planeEnds = null; this.ashDone = false;
      if (this.studio) { this.setStudio(false); this.cam.fov = 34; }
      if (this.underOn) { this.underOn = false; this._ghost(0); }
    }

    /* １の山：重ねた1本を、断面の横に立てる */
    showCompare(column) {
      this.clearCompare();
      const g = this.compareGroup, x = -19.8, z = this._zc();
      const lineM = new THREE.LineDashedMaterial({ color: '#2b3a46', dashSize: 0.3, gapSize: 0.2, fog: false });
      const lowest = Math.min(...column.map(s => s.bot));
      for (const s of column) {
        if (s.gap) continue;
        const one = this.coreMesh({ ground: s.top, segs: [s] }, 1.7, true);
        one.position.set(x, Y(s.top), z); g.add(one);
        for (const e of [s.top, s.bot]) {
          const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x + 1.75, Y(e), z), new THREE.Vector3(-15, Y(e), z)]), lineM);
          line.computeLineDistances(); g.add(line);
        }
      }
      const post = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.2, 0.4, 32), new THREE.MeshStandardMaterial({ color: '#7a5538', roughness: 0.7 }));
      post.position.set(x, -0.75, z); g.add(post);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, Y(lowest) + 0.6, 8), post.material);
      stem.position.set(x, (Y(lowest) - 0.6) / 2, z); g.add(stem);
      this.compareTop = new THREE.Vector3(x, Y(Math.max(...column.map(s => s.top))) + 0.9, z);
      this.flyTo({ theta: -0.02, phi: 1.42, tx: -3.8, ty: 5, zoom: this.camera.aspect < 1.25 ? 1.22 : 1.1, home: 0 }, 1100);
      this.tween('compare', 900, e => { g.position.x = -12 * (1 - e); g.visible = true; this.shadows(); }, null, easeOut);
    }
    clearCompare() {
      this.cancel('compare');
      emptyGroup(this.compareGroup); this.compareTop = null;
      this.invalidate();
    }

    /* ================= 画面の札 ================= */
    setLabels(list) {
      this.labelLayer.textContent = '';
      this.labels = list.map(l => {
        const el = document.createElement('div');
        el.className = 'tag3d ' + (l.cls || '');
        el.innerHTML = l.html;
        if (l.click) { el.addEventListener('click', l.click); el.classList.add('tappable'); }
        this.labelLayer.appendChild(el);
        return { ...l, el };
      });
      this.invalidate();
    }
    /* その点が、カメラから見て山のかげになっているか */
    hiddenByMountain(pos) {
      const c = this.camera.position, m = this.cur.m;
      for (let i = 1; i <= 90; i++) {
        const t = i / 90 * 0.7;
        const x = pos.x + (c.x - pos.x) * t, y = pos.y + (c.y - pos.y) * t, z = pos.z + (c.z - pos.z) * t;
        if (Math.abs(x) <= 15 && Math.abs(z) <= 15 && y < Y(m.height(x * 10, -z * 10))) return true;
      }
      return false;
    }
    _placeLabels() {
      const w = this.stage.clientWidth, h = this.stage.clientHeight, v = new THREE.Vector3(), used = [];
      for (const l of this.labels) {
        v.copy(typeof l.pos === 'function' ? l.pos() : l.pos).project(this.camera);
        const x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h;
        const vis = v.z < 1 && (l.cls === 'grid' || (x > -10 && x < w + 10)) && y > -10 && y < h + 10 && (!l.when || l.when());
        l.el.style.visibility = vis ? 'visible' : 'hidden';
        if (!vis) continue;
        const lw = l.el.offsetWidth, lh = l.el.offsetHeight;
        // anchor：bottom＝点の上、left＝点の右、right＝点の左
        let px = clamp(x, lw / 2 + 2, w - lw / 2 - 2), tx = '-50%';
        if (l.anchor === 'left') { px = clamp(x + 7, 2, w - lw - 2); tx = '0px'; }
        if (l.anchor === 'right') { px = clamp(x - 7, lw + 2, w - 2); tx = '-100%'; }
        const centre = l.anchor === 'left' ? lw / 2 : l.anchor === 'right' ? -lw / 2 : 0;
        let py = y - (l.lead || 0);
        const shift = l.anchor === 'bottom' ? lh / 2 : 0; // 重なりは札のまん中の高さで調べる
        if (/^(hole|mark|end)/.test(l.cls)) {
          const hit = () => used.find(u => Math.abs(u.x - (px + centre)) < (u.w + lw) / 2 + 1 && Math.abs(u.y - (py - shift)) < lh + 1);
          for (let o = hit(), n = 0; o && n < 6; o = hit(), n++) py = o.y - lh - 2 + shift;
          used.push({ x: px + centre, y: py - shift, w: lw });
        }
        if (l.lead) l.el.style.setProperty('--lead', Math.max(0, Math.round(y - py)) + 'px');
        l.el.style.transform = `translate(${Math.round(px)}px,${Math.round(py)}px) translate(${tx},${l.anchor === 'bottom' ? '-100%' : '-50%'})`;
      }
    }

    /* ================= 指の操作 ================= */
    _bindInput() {
      const el = this.renderer.domElement, pts = new Map();
      let start = null, pinch = 0, dragCut = null, vel = null;
      const planeHit = (e) => {
        const r = el.getBoundingClientRect();
        this.raycaster.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: -(e.clientY - r.top) / r.height * 2 + 1 }, this.camera);
      };
      el.addEventListener('pointerdown', e => {
        el.setPointerCapture(e.pointerId);
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        this.cancel('spin');
        if (pts.size === 1) {
          start = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
          vel = 0; dragCut = null;
          if (this.mode === 'cut' && !this.cutState.done && this.cutQuad && this.overlay.children.length) {
            planeHit(e);
            const hit = this.raycaster.intersectObject(this.cutQuad)[0];
            if (hit) dragCut = { pos: this.cutState.pos };
          }
        } else { start && (start.moved = true); pinch = 0; dragCut = null; }
      });
      el.addEventListener('pointermove', e => {
        const p = pts.get(e.pointerId);
        if (!p) return;
        const dx = e.clientX - p.x, dy = e.clientY - p.y;
        p.x = e.clientX; p.y = e.clientY;
        if (this.tweens.has('view')) return;
        if (pts.size >= 2) {
          const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
          if (pinch) { this.stopCam(); this.cam.zoom = clamp(this.cam.zoom * pinch / d, 0.45, 1.5); this.invalidate(); }
          pinch = d; return;
        }
        if (!start) return;
        if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) start.moved = true;
        if (!start.moved) return;
        if (dragCut) {
          // 上へ動かすと奥へ。指の動いた分だけ、ゆっくり進む
          const k = 260 / el.clientHeight;
          const d = start.y - e.clientY;
          this.setCutPos(dragCut.pos + d * k);
          return;
        }
        this.stopCam();
        if (this.view === 'top') { // 地図は回すだけ
          this.cam.tx = clamp(this.cam.tx - dx * 0.04 * this.cam.zoom * (this.cam.zoom < 0.98 ? 1 : 0), -12, 12);
          this.cam.tz = clamp(this.cam.tz - dy * 0.04 * this.cam.zoom * (this.cam.zoom < 0.98 ? 1 : 0), -12, 12);
        } else {
          this.cam.theta -= dx * 0.0085; vel = -dx * 0.0085;
          this.cam.phi = clamp(this.cam.phi - dy * 0.006, 0.38, 1.5);
        }
        this.invalidate();
      });
      const up = e => {
        if (!pts.delete(e.pointerId)) return;
        pinch = 0;
        if (pts.size === 0 && start) {
          const tap = !start.moved && performance.now() - start.t < 600 && e.type === 'pointerup';
          if (tap && this.onTap) this.onTap(e.clientX, e.clientY);
          else if (start.moved && !dragCut && this.view !== 'top' && Math.abs(vel) > 0.02 && !this.tweens.has('view')) {
            const v0 = clamp(vel, -0.12, 0.12); let last = 0;
            this.tween('spin', 700, x => { this.cam.theta += v0 * 14 * (x - last); last = x; }, null, easeOut);
          }
          start = null; dragCut = null;
        }
      };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('wheel', e => {
        e.preventDefault();
        if (this.tweens.has('view')) return;
        this.stopCam(); this.cam.zoom = clamp(this.cam.zoom * Math.exp(e.deltaY * 0.0012), 0.45, 1.5); this.invalidate();
      }, { passive: false });
    }
  }

  root.World = World;
  root.WorldUtil = { disposeTree, Y, K, VE, toW, elevOf, ease, easeOut, clamp, lerp };
})(this);
