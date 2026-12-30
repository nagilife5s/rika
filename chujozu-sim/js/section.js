/* 平面でほる画面。断面を真正面から見た図（遠近なし）。
   地層の形は data.js の計算（Geo.sectionColumn）、色ともようは「切る」の断面と同じ。 */
(function (root) {
  'use strict';
  const G = root.Geo, Tex = root.Tex;
  const FONT = "'BIZ UDPGothic','BIZ UDPゴシック','Noto Sans JP','Hiragino Sans','Yu Gothic',sans-serif";
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const ZMAX = 116, ZMIN = G.BASE;
  const SKY = { m1: ['#a9c8dc', '#d8e7e9', '#f2eee0'], m2: ['#aebdd3', '#e2dedb', '#f6e9d6'] };
  const big = () => root.innerWidth >= 1600 && root.innerHeight >= 900;
  const still = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* 断面の上にある場所か。along＝切り口にそった位置 */
  const onSection = (p, sec) => Math.abs((sec.axis === 'ew' ? p.y : p.x) - sec.pos) < 0.5;
  const along = (p, sec) => sec.axis === 'ew' ? p.x : p.y;
  const point = (sec, s) => sec.axis === 'ew' ? { x: s, y: sec.pos } : { x: sec.pos, y: s };

  function layout(W, H) {
    const small = W < 520, b = big();
    const fs = small ? 12 : b ? 22 : clamp(H / 42, 13, 17);
    const left = small ? 36 : b ? 84 : 56, right = W - (small ? 8 : 20);
    const top = small ? 82 : b ? 104 : 90, bottom = H - (small ? 30 : b ? 48 : 34);
    const sx = (right - left) / 300, sy = (bottom - top) / (ZMAX - ZMIN);
    return {
      W, H, fs, small, big: b, left, right, top, bottom, sx, sy,
      tw: clamp(10 * sx, small ? 12 : 18, b ? 44 : 32),
      xS: s => left + (s + 150) * sx,
      yZ: z => top + (ZMAX - z) * sy,
    };
  }

  function pill(ctx, text, cx, cy, size, bg, ink) {
    ctx.font = `700 ${size}px ${FONT}`;
    const w = ctx.measureText(text).width + size * 0.8, h = size * 1.45;
    ctx.fillStyle = bg || 'rgba(251,247,236,.94)';
    ctx.beginPath(); ctx.roundRect(cx - w / 2, cy - h / 2, w, h, h / 2); ctx.fill();
    ctx.fillStyle = ink || '#1f2a33'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, cx, cy + 0.5);
  }

  const cache = new Map();
  function columns(m, sec) {
    const key = m.id + sec.axis + sec.pos;
    if (!cache.has(key)) {
      const cols = [];
      for (let s = -150; s <= 150; s++) cols.push(G.sectionColumn(m, sec.axis, sec.pos, s));
      cache.set(key, cols);
    }
    return cache.get(key);
  }

  /* 断面の地面（空・目もり・地層・地表）。穴や札はふくまない */
  function paintGround(ctx, L, m, sec) {
    const { xS, yZ } = L, cols = columns(m, sec);
    const gr = ctx.createLinearGradient(0, 0, 0, L.H);
    SKY[m.id].forEach((c, i) => gr.addColorStop(i / 2, c));
    ctx.fillStyle = gr; ctx.fillRect(0, 0, L.W, L.H);
    ctx.lineWidth = 1; ctx.textBaseline = 'middle';
    for (let z = 30; z <= 110; z += 10) {
      const y = yZ(z);
      ctx.strokeStyle = 'rgba(70,90,90,.22)'; ctx.beginPath(); ctx.moveTo(L.left - 4, y); ctx.lineTo(L.right, y); ctx.stroke();
      ctx.fillStyle = '#26333a'; ctx.textAlign = 'right'; ctx.font = `700 ${L.fs}px ${FONT}`; ctx.fillText(z, L.left - 7, y);
    }
    ctx.textAlign = 'left'; ctx.fillStyle = '#26333a'; ctx.font = `700 ${L.fs}px ${FONT}`;
    ctx.fillText('標高(m)', 6, yZ(ZMAX) - L.fs * 0.6);

    const ground = () => {
      ctx.beginPath(); ctx.moveTo(xS(-150), yZ(ZMIN));
      cols.forEach((c, i) => ctx.lineTo(xS(i - 150), yZ(c.surface)));
      ctx.lineTo(xS(150), yZ(ZMIN)); ctx.closePath();
    };
    ctx.save(); ground(); ctx.clip();
    const scale = clamp(30 * L.sx / 256, 0.2, 0.55);
    for (let id = 0; id < G.ORDER.length; id++) {
      const pat = ctx.createPattern(Tex.layerTile(G.ORDER[id]), 'repeat');
      pat.setTransform(new DOMMatrix().translate(L.left, yZ(100)).scale(scale));
      ctx.fillStyle = pat;
      ctx.beginPath();
      cols.forEach((c, i) => ctx.lineTo(xS(i - 150), yZ(G.bound(m, id, c.x))));
      for (let i = cols.length - 1; i >= 0; i--) ctx.lineTo(xS(i - 150), yZ(Math.max(ZMIN, G.bound(m, id + 1, cols[i].x))));
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = '#4a3b2c'; ctx.lineWidth = Math.max(1.5, 0.6 * L.sy);
    for (let id = 1; id < G.ORDER.length; id++) {
      ctx.beginPath(); cols.forEach((c, i) => ctx.lineTo(xS(i - 150), yZ(G.bound(m, id, c.x)))); ctx.stroke();
    }
    const dark = ctx.createLinearGradient(0, yZ(52), 0, yZ(ZMIN));
    dark.addColorStop(0, 'rgba(30,18,6,0)'); dark.addColorStop(1, 'rgba(30,18,6,.22)');
    ctx.fillStyle = dark; ctx.fillRect(L.left, yZ(52), L.right - L.left, yZ(ZMIN) - yZ(52));
    ctx.restore();
    /* 地表の土と草 */
    ctx.strokeStyle = '#4f6b33'; ctx.lineWidth = Math.max(3, 0.95 * L.sy); ctx.lineJoin = 'round';
    ctx.beginPath(); cols.forEach((c, i) => ctx.lineTo(xS(i - 150), yZ(c.surface - 0.2))); ctx.stroke();
    ctx.fillStyle = '#94694a'; ctx.fillRect(L.left - 3, yZ(ZMIN), L.right - L.left + 6, 7);
  }

  function paintNames(ctx, L, m, sec, avoid) {
    const cols = columns(m, sec);
    for (let id = 0; id < G.ORDER.length; id++) {
      let best = null;
      for (let i = 24; i <= 276; i += 4) {
        const seg = cols[i].segs.find(s => s.id === id);
        if (!seg || avoid.some(a => Math.abs(L.xS(i - 150) - L.xS(a)) < L.tw / 2 + L.fs * 2)) continue;
        const score = (seg.top - seg.bot) - Math.abs(i - 150 - ((id % 3) - 1) * 30) * 0.008;
        if (!best || score > best.score) best = { score, s: i - 150, z: (seg.top + seg.bot) / 2, h: seg.top - seg.bot };
      }
      if (best && best.h * L.sy >= L.fs * 1.25) pill(ctx, G.KINDS[G.ORDER[id]].name, L.xS(best.s), L.yZ(best.z), L.fs * 0.92);
    }
  }

  /* 筒の中身（本当の標高のまま）。top＝筒の上のはしの画面の高さ */
  function paintTube(ctx, x, w, core, yZ, top) {
    const y0 = top === undefined ? yZ(core.ground) : top, shift = y0 - yZ(core.ground);
    ctx.save(); ctx.beginPath(); ctx.rect(x - w / 2, y0, w, yZ(core.ground - G.DEPTH) - yZ(core.ground)); ctx.clip();
    for (const s of core.segs) root.fillLayer(ctx, s.kind, x - w / 2, yZ(s.top) + shift, w, yZ(s.bot) - yZ(s.top) + 0.6, 0.26);
    ctx.restore();
    ctx.strokeStyle = '#4a3b2c'; ctx.lineWidth = 1.4;
    ctx.strokeRect(x - w / 2, y0, w, yZ(core.ground - G.DEPTH) - yZ(core.ground));
  }

  /* ぬけた穴 */
  function paintShaft(ctx, L, s, ground, depth) {
    const x = L.xS(s) - L.tw / 2, y0 = L.yZ(ground), h = depth * L.sy;
    if (h <= 0) return;
    const g = ctx.createLinearGradient(x, 0, x + L.tw, 0);
    g.addColorStop(0, '#1c130b'); g.addColorStop(0.5, '#4d3a27'); g.addColorStop(1, '#1c130b');
    ctx.fillStyle = g; ctx.fillRect(x, y0, L.tw, h);
    ctx.strokeStyle = '#fff4d2'; ctx.lineWidth = 2; ctx.strokeRect(x, y0, L.tw, h);
  }

  class Section {
    /* model() → { m, sec, holes, drilling, hint, marks } */
    constructor(canvas, model) {
      this.cv = canvas; this.ctx = canvas.getContext('2d'); this.model = model;
      this.hover = null; this.job = null; this.raf = 0;
      this.onDig = null;
      this._bind();
    }
    resize() {
      const w = this.cv.clientWidth, h = this.cv.clientHeight, d = Math.min(2, root.devicePixelRatio || 1);
      if (!w || !h) return;
      this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d);
      this.d = d; this.L = layout(w, h);
      this.draw();
    }
    /* 画面の点を、切り口にそった位置にする。図の外なら null */
    sAt(cx, cy) {
      const L = this.L, r = this.cv.getBoundingClientRect();
      const px = cx - r.left, py = cy - r.top;
      if (!L || px < L.left - 10 || px > L.right + 10 || py < L.top - 30 || py > L.bottom + 10) return null;
      let s = Math.round(clamp((px - L.left) / L.sx - 150, -140, 140));
      const { marks, sec } = this.model();
      const reach = Math.max(11, 22 / L.sx);
      for (const mk of marks) if (onSection(mk, sec) && Math.abs(along(mk, sec) - s) < reach) s = along(mk, sec);
      return s;
    }
    _bind() {
      const el = this.cv;
      let down = null;
      const show = e => { const s = this.sAt(e.clientX, e.clientY); if (s !== this.hover) { this.hover = s; this.draw(); } };
      el.addEventListener('pointerdown', e => {
        if (down !== null) return;
        down = e.pointerId; el.setPointerCapture(e.pointerId); show(e);
      });
      el.addEventListener('pointermove', e => { if (down === e.pointerId || (down === null && e.pointerType === 'mouse')) show(e); });
      el.addEventListener('pointerup', e => {
        if (down !== e.pointerId) return;
        down = null;
        const s = this.sAt(e.clientX, e.clientY);
        this.hover = null; // ほったあとの札にかぶらないように消す（マウスは動かすとまた出る）
        this.draw();
        if (s !== null && this.onDig) this.onDig(point(this.model().sec, s));
      });
      el.addEventListener('pointercancel', e => { if (down === e.pointerId) { down = null; this.hover = null; this.draw(); } });
      el.addEventListener('pointerleave', () => { if (down === null && this.hover !== null) { this.hover = null; this.draw(); } });
    }

    /* ほる動き。done には、ぬけた筒の画面での位置を渡す */
    drill(hole, cb) {
      this.cancel();
      const job = this.job = { hole, t: 0 };
      const finish = () => {
        if (this.job !== job) return;
        this.cancel(); cb.depth(null);
        const L = this.L, r = this.cv.getBoundingClientRect(), s = along(hole, this.model().sec);
        this.draw();
        cb.done({ x: r.left + L.xS(s), y: r.top + L.yZ(hole.core.ground + 17), h: Math.max(60, G.DEPTH * L.sy) });
      };
      const t0 = performance.now();
      const step = now => {
        if (this.job !== job) return;
        job.t = (now - t0) / 1000;
        if (job.t >= 2.35) return finish();
        const dig = ease(clamp((job.t - 0.25) / 1.35, 0, 1)), L = this.L;
        const s = along(hole, this.model().sec);
        cb.depth(job.t >= 0.25 && job.t < 2.05 ? Math.round(dig * G.DEPTH) : null,
          { x: clamp(L.xS(s) + L.tw / 2 + 46, 40, L.W - 40), y: L.yZ(hole.core.ground) - 24 });
        this.draw();
        this.raf = requestAnimationFrame(step);
      };
      this.raf = requestAnimationFrame(step);
      if (still()) { setTimeout(finish, 0); }
      return finish;
    }
    cancel() { if (this.raf) cancelAnimationFrame(this.raf); this.raf = 0; this.job = null; }

    draw() {
      const L = this.L, ctx = this.ctx;
      if (!L || this.cv.hidden) return;
      const { m, sec, holes, drilling, hint, marks } = this.model();
      ctx.setTransform(this.d, 0, 0, this.d, 0, 0);
      ctx.clearRect(0, 0, L.W, L.H);
      paintGround(ctx, L, m, sec);
      const cols = columns(m, sec);
      const here = holes.filter(o => onSection(o, sec));
      paintNames(ctx, L, m, sec, here.map(o => along(o, sec)).concat(marks.filter(k => onSection(k, sec)).map(k => along(k, sec))));

      /* 東西・南北と、切っている場所 */
      const ends = sec.axis === 'ew' ? ['西', '東'] : ['南', '北'];
      pill(ctx, ends[0], L.xS(-150) + L.fs * 1.2, L.yZ(104), L.fs * 1.1, 'rgba(30,59,64,.86)', '#f6f0df');
      pill(ctx, ends[1], L.xS(150) - L.fs * 1.2, L.yZ(104), L.fs * 1.1, 'rgba(30,59,64,.86)', '#f6f0df');
      const side = sec.axis === 'ew' ? (sec.pos > 0 ? '北' : '南') : (sec.pos > 0 ? '東' : '西');
      const title = (sec.axis === 'ew' ? '東西の断面' : '南北の断面') + (sec.pos ? `（山頂より${side}${Math.abs(sec.pos)}m）` : '（山頂を通る）');
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#26333a'; ctx.font = `700 ${L.fs}px ${FONT}`;
      ctx.fillText(title, L.right, L.top - L.fs * 1.1);

      /* ほるとよい高さ */
      if (hint) {
        const [lo, hi] = hint;
        ctx.fillStyle = 'rgba(255,204,56,.34)'; ctx.fillRect(L.left, L.yZ(hi), L.right - L.left, (hi - lo) * L.sy);
        ctx.strokeStyle = '#ffc21f'; ctx.lineWidth = 8; ctx.lineCap = 'round';
        ctx.beginPath();
        let on = false;
        cols.forEach((c, i) => {
          const inside = c.surface >= lo - 0.5 && c.surface <= hi + 0.5;
          if (inside) ctx[on ? 'lineTo' : 'moveTo'](L.xS(i - 150), L.yZ(c.surface));
          on = inside;
        });
        ctx.stroke(); ctx.lineCap = 'butt';
        pill(ctx, `地表${lo}〜${hi}m`, L.right - L.fs * 4, L.yZ(hi) - L.fs * 0.9, L.fs, '#ffefb8');
      }

      /* 穴と名前 */
      const used = [];
      const tag = (s, ground, name) => {
        const size = L.fs, text = (L.small ? '' : '地表') + ground + 'm';
        ctx.font = `700 ${size}px ${FONT}`;
        const w = Math.max(size * 1.7, ctx.measureText(text).width + size * 0.6), h = size * 3;
        const x = clamp(L.xS(s), w / 2 + 2, L.W - w / 2 - 2);
        let y = L.yZ(ground) - h - 6;
        const hit = () => used.find(u => Math.abs(u.x - x) < (u.w + w) / 2 + 1 && Math.abs(u.y - y) < h + 2);
        for (let o = hit(), n = 0; o && n < 6; o = hit(), n++) y = o.y - h - 3;
        // 上の切りかえボタンにかかるときは、穴の下に出す
        const below = y < 62;
        if (below) {
          y = L.yZ(ground - G.DEPTH) + 6;
          for (let o = hit(), n = 0; o && n < 6; o = hit(), n++) y = o.y + h + 3;
        }
        used.push({ x, y, w });
        ctx.strokeStyle = '#1f2a33'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x, below ? y + 2 : y + h - 2); ctx.lineTo(L.xS(s), L.yZ(below ? ground - G.DEPTH : ground)); ctx.stroke();
        ctx.fillStyle = '#1e3b40'; ctx.beginPath(); ctx.arc(x, y + size * 0.85, size * 0.85, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(name, x, y + size * 0.85 + 0.5);
        pill(ctx, text, x, y + size * 2.4, size * 0.95);
      };
      const busy = this.job && this.job.hole.name;
      for (const o of here) if (o.name !== busy && o.name !== drilling) paintShaft(ctx, L, along(o, sec), o.core.ground, G.DEPTH);

      /* ２の山の目じるし */
      for (const mk of marks) {
        if (!onSection(mk, sec) || holes.some(o => o.x === mk.x && o.y === mk.y)) continue;
        const x = L.xS(along(mk, sec)), y = L.yZ(G.core(m, mk.x, mk.y).ground), h = Math.max(30, L.fs * 2.4);
        ctx.strokeStyle = '#7a3018'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.stroke();
        ctx.fillStyle = '#ffd35e'; ctx.beginPath(); ctx.ellipse(x, y, 7, 3.5, 0, 0, 7); ctx.fill();
        pill(ctx, mk.label, x, y - h - L.fs * 0.5, L.fs * 1.1, '#c9643d', '#fff');
      }
      for (const o of here) if (o.name !== busy && o.name !== drilling) tag(along(o, sec), o.core.ground, o.name);

      if (this.job) this._drawJob(ctx, L, sec);
      else if (this.hover !== null) this._drawPreview(ctx, L, m, sec, this.hover);
    }
    /* 押す前の目安：地表の高さと、15mの深さ */
    _drawPreview(ctx, L, m, sec, s) {
      const p = point(sec, s), ground = G.core(m, p.x, p.y).ground;
      const x = L.xS(s), y0 = L.yZ(ground), y1 = L.yZ(ground - G.DEPTH);
      ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(x - L.tw / 2, y0, L.tw, y1 - y0);
      ctx.setLineDash([7, 4]); ctx.lineWidth = 4; ctx.strokeStyle = '#1f2a33'; ctx.strokeRect(x - L.tw / 2, y0, L.tw, y1 - y0);
      ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.strokeRect(x - L.tw / 2, y0, L.tw, y1 - y0); ctx.setLineDash([]);
      const side = x > L.W - 90 ? -1 : 1;
      pill(ctx, '深さ15m', clamp(x + side * (L.tw / 2 + L.fs * 2.8), 30, L.W - 30), y1 - L.fs * 0.6, L.fs, '#1e3b40', '#ffe29a');
      pill(ctx, `地表${ground}m`, clamp(x, L.fs * 4, L.W - L.fs * 4), y0 - L.fs * 1.5, L.fs * 1.25, '#1e3b40', '#fff');
    }
    _drawJob(ctx, L, sec) {
      const { hole, t } = this.job, core = hole.core, s = along(hole, sec);
      const x = L.xS(s), y0 = L.yZ(core.ground);
      const pop = ease(clamp(t / 0.25, 0, 1)), dig = ease(clamp((t - 0.25) / 1.35, 0, 1));
      const rise = ease(clamp((t - 1.6) / 0.6, 0, 1));
      paintShaft(ctx, L, s, core.ground, dig * G.DEPTH);
      const H = Math.max(38, 13 * L.sy) * pop, b = L.tw * 0.95;
      /* やぐら */
      ctx.globalAlpha = 1 - rise;
      ctx.strokeStyle = '#a9602c'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(x - b, y0); ctx.lineTo(x - b * 0.28, y0 - H); ctx.lineTo(x + b * 0.28, y0 - H); ctx.lineTo(x + b, y0);
      ctx.moveTo(x - b * 0.75, y0 - H * 0.35); ctx.lineTo(x + b * 0.45, y0 - H * 0.72);
      ctx.moveTo(x + b * 0.75, y0 - H * 0.35); ctx.lineTo(x - b * 0.45, y0 - H * 0.72);
      ctx.stroke();
      ctx.fillStyle = '#4d4a47'; ctx.fillRect(x - b * 0.4, y0 - H - 5, b * 0.8, 6);
      if (t > 0.25 && t < 1.65) {
        /* ドリル：回っているように、ねじ山を動かす */
        const tip = y0 + dig * G.DEPTH * L.sy, w = L.tw * 0.62;
        ctx.fillStyle = '#4d4a47'; ctx.fillRect(x - 2.5, y0 - H, 5, tip - y0 + H - 4);
        ctx.strokeStyle = '#c9c6c0'; ctx.lineWidth = 2.5;
        for (let y = tip - 8 - ((t * 60) % 9); y > y0; y -= 9) { ctx.beginPath(); ctx.moveTo(x - w / 2, y + 4); ctx.lineTo(x + w / 2, y - 3); ctx.stroke(); }
        ctx.fillStyle = '#e8e4da'; ctx.beginPath(); ctx.moveTo(x - w / 2, tip - 8); ctx.lineTo(x + w / 2, tip - 8); ctx.lineTo(x, tip); ctx.fill();
        ctx.fillStyle = '#9a7750';
        for (let i = 0; i < 14; i++) {
          const q = (t * 2.3 + i * 0.137) % 1, dir = i % 2 ? 1 : -1;
          ctx.beginPath(); ctx.arc(x + dir * (6 + q * (18 + i)), y0 - Math.sin(q * Math.PI) * (14 + (i % 5) * 5), 2 + (i % 3), 0, 7); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      if (t > 1.6) paintTube(ctx, x, L.tw, core, L.yZ, y0 - rise * 17 * L.sy);
    }
  }

  Section.layout = layout;
  Section.paintGround = paintGround;
  Section.paintShaft = paintShaft;
  Section.onSection = onSection;
  Section.along = along;
  Section.still = still;
  root.Section = Section;
})(this);
