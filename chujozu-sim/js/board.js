/* 柱状図の板（「そろえる」の画面）と、筒の絵。 */
(function (root) {
  'use strict';
  const G = root.Geo, Tex = root.Tex;
  const FONT = "'BIZ UDPGothic','BIZ UDPゴシック','Noto Sans JP','Hiragino Sans','Yu Gothic',sans-serif";
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const still = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // roundRect は Safari 16 より古いと無いので、代わりを用意する
  const P2D = root.CanvasRenderingContext2D && root.CanvasRenderingContext2D.prototype;
  if (P2D && !P2D.roundRect) P2D.roundRect = function (x, y, w, h, r) {
    const a = [].concat(r || 0), [tl, tr = tl, br = tl, bl = tr] = a;
    this.moveTo(x + tl, y); this.lineTo(x + w - tr, y); this.arcTo(x + w, y, x + w, y + tr, tr);
    this.lineTo(x + w, y + h - br); this.arcTo(x + w, y + h, x + w - br, y + h, br);
    this.lineTo(x + bl, y + h); this.arcTo(x, y + h, x, y + h - bl, bl);
    this.lineTo(x, y + tl); this.arcTo(x, y, x + tl, y, tl); this.closePath();
  };

  function fillLayer(ctx, kind, x, y, w, h, scale) {
    if (h <= 0) return;
    const pat = ctx.createPattern(Tex.layerTile(kind), 'repeat');
    pat.setTransform(new DOMMatrix().translate(x, y).scale(scale));
    ctx.fillStyle = pat; ctx.fillRect(x, y, w, h);
  }
  /* 丸い筒に見える影 */
  function cylinderShade(ctx, x, y, w, h) {
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, 'rgba(45,28,12,.42)'); g.addColorStop(0.16, 'rgba(45,28,12,.08)'); g.addColorStop(0.32, 'rgba(255,255,255,.26)');
    g.addColorStop(0.55, 'rgba(255,255,255,0)'); g.addColorStop(0.82, 'rgba(45,28,12,.14)'); g.addColorStop(1, 'rgba(45,28,12,.46)');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  }
  function capEllipse(ctx, x, y, w, color) {
    ctx.beginPath(); ctx.ellipse(x + w / 2, y, w / 2, Math.max(3, w * 0.11), 0, 0, 7);
    ctx.fillStyle = color; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fill();
    ctx.strokeStyle = '#4a3b2c'; ctx.lineWidth = 1.2; ctx.stroke();
  }
  /* 柱状図の形。rect＝長方形（教科書や問題の形）、tube＝とり出した筒の形。高さと横の位置はどちらも同じ */
  let shape = 'rect';
  const LINE = '#2b2015';

  function pill(ctx, text, cx, cy, size, maxW) {
    ctx.font = `700 ${size}px ${FONT}`;
    if (maxW) { const need = ctx.measureText(text).width + size * 0.7; if (need > maxW) { size = size * maxW / need; ctx.font = `700 ${size}px ${FONT}`; } }
    const w = ctx.measureText(text).width + size * 0.7, h = size * 1.45;
    ctx.fillStyle = 'rgba(255,252,243,.93)';
    ctx.beginPath(); ctx.roundRect(cx - w / 2, cy - h / 2, w, h, h / 2); ctx.fill();
    ctx.fillStyle = '#1f2a33'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, cx, cy + 0.5);
  }
  /* 筒1本。parts: {kind, y0, y1}（画面の上から下） */
  function drawTube(ctx, x, w, parts, opt) {
    const o = opt || {};
    if (!parts.length) return;
    const top = parts[0].y0, bot = parts[parts.length - 1].y1;
    if (shape === 'rect') { // まっすぐな四角。丸みのかげも、ふたもなし
      for (const p of parts) fillLayer(ctx, p.kind, x, p.y0, w, p.y1 - p.y0, o.scale || 0.42);
      ctx.strokeStyle = LINE; ctx.lineWidth = 1.8;
      for (const p of parts.slice(0, -1)) { ctx.beginPath(); ctx.moveTo(x, p.y1); ctx.lineTo(x + w, p.y1); ctx.stroke(); }
      ctx.lineWidth = 2.2; ctx.strokeRect(x, top, w, bot - top);
      // 名前の札は、上下の線が見える厚さがある層だけに出す
      if (o.names) for (const p of parts) if (p.y1 - p.y0 >= o.names * 1.45 + 7) pill(ctx, G.KINDS[p.kind].name, x + w / 2, (p.y0 + p.y1) / 2, o.names, w - 5);
      return;
    }
    ctx.save();
    const round = [2, 2, o.noFoot ? 0 : w * 0.14, o.noFoot ? 0 : w * 0.14];
    ctx.beginPath(); ctx.roundRect(x, top, w, bot - top, round); ctx.clip();
    for (const p of parts) fillLayer(ctx, p.kind, x, p.y0, w, p.y1 - p.y0 + 0.6, o.scale || 0.42);
    cylinderShade(ctx, x, top, w, bot - top);
    ctx.strokeStyle = '#4a3b2c'; ctx.lineWidth = 1.3;
    for (const p of parts) { ctx.beginPath(); ctx.moveTo(x, p.y1); ctx.lineTo(x + w, p.y1); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = '#4a3b2c'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(x, top, w, bot - top, round); ctx.stroke();
    if (!o.noCap) capEllipse(ctx, x, top, w, G.KINDS[parts[0].kind].color);
    if (o.names) for (const p of parts) if (p.y1 - p.y0 >= o.names * 1.55) pill(ctx, G.KINDS[p.kind].name, x + w / 2, (p.y0 + p.y1) / 2 + (p === parts[0] ? 1 : 0), o.names);
  }

  /* 深さで描いた小さな筒（カードや、飛んでくる筒） */
  function coreCanvas(core, w, h, names) {
    const d = Math.min(2, window.devicePixelRatio || 1), cap = Math.ceil(w * 0.14) + 2;
    const c = document.createElement('canvas');
    c.width = Math.round(w * d); c.height = Math.round((h + cap * 2) * d);
    c.style.width = w + 'px'; c.style.height = (h + cap * 2) + 'px';
    const ctx = c.getContext('2d'); ctx.scale(d, d);
    const y = depth => cap + depth / G.DEPTH * h;
    drawTube(ctx, 1.5, w - 3, core.segs.map(s => ({ kind: s.kind, y0: y(core.ground - s.top), y1: y(core.ground - s.bot) })), { scale: 0.26 * Math.max(1, (names || 10) / 14), names });
    return c;
  }

  /* となりの筒に、つなぐ帯か光る線が1つでも出るか */
  function linked(cores) {
    return cores.some((a, i) => {
      const b = cores[i + 1];
      return !!b && a.segs.some(sa => {
        const sb = b.segs.find(s => s.id === sa.id);
        if (!sb) return false;
        const botSeen = a.segs.some(s => s.id === sa.id + 1) && b.segs.some(s => s.id === sa.id + 1);
        return (sa.topSeen && sb.topSeen) || botSeen || Math.min(sa.top, sb.top) > Math.max(sa.bot, sb.bot);
      });
    });
  }

  /* つながりの帯の色。筒（本当のデータ）と区別できるように、もようのない、はっきりした色 */
  const BAND = { sand: '#e7c440', gravel: '#e9903f', mud: '#7894b4', ash: '#d65f50' };
  const seg01 = (p, a, b) => clamp((p - a) / (b - a), 0, 1);

  class Board {
    constructor(canvas) {
      this.cv = canvas; this.ctx = canvas.getContext('2d');
      this.holes = [];
      this.e = 0; this.r = 0;      // 標高そろえ／帯 の進み具合
      this.m = 0; this.u = 0;      // 重ねる動き（0〜1）／1本ずつにもどすとちゅう
      this.q = 1;                  // 断面から来る動き（1＝終わり）
      this.from = null;            // { m, sec }：もとの断面
      this.focus = null;           // 光らせる層の番号
      this.anim = null;
      canvas.addEventListener('pointerup', ev => this.tap(ev));
    }
    get busy() { return !!this.anim; }
    set(holes, state, note, from) {
      this.cancel();
      this.holes = holes;
      this.note = note || '';
      this.from = from || null;
      this.focus = null;
      this.e = state.align === 'elev' ? 1 : 0;
      this.m = state.merged ? 1 : 0;
      this.r = this.e; this.u = 0; this.q = 1;
      this.resize();
    }
    cancel() { if (this.anim) cancelAnimationFrame(this.anim.id); this.anim = null; }
    /* 動きはどれも update(0〜1) で表す。skip() で最後まで飛ばせる */
    run(dur, update, done) {
      this.cancel();
      const job = this.anim = { update, done };
      if (still()) return this.skip();
      const t0 = performance.now();
      update(0); this.draw();
      const step = now => {
        if (this.anim !== job) return;
        const p = clamp((now - t0) / dur, 0, 1);
        if (p >= 1) return this.skip();
        update(p); this.draw();
        job.id = requestAnimationFrame(step);
      };
      job.id = requestAnimationFrame(step);
    }
    skip() {
      const job = this.anim;
      if (!job) return;
      this.cancel(); job.update(1); this.draw();
      if (job.done) job.done();
    }
    /* 断面で立っていた場所から、標高を変えずに横へ動いてならぶ */
    intro(done) { this.run(2800, p => { this.q = p; this.r = seg01(p, 0.84, 1); }, done); }
    align(toElev, done, dur) {
      this.skip();
      const e0 = this.e, r0 = this.r, e1 = toElev ? 1 : 0;
      this.m = 0; this.u = 0;
      this.run(dur || 1500, p => {
        this.e = lerp(e0, e1, ease(seg01(p, 0, 0.62)));
        this.r = toElev ? lerp(r0, 1, seg01(p, 0.55, 1)) : lerp(r0, 0, seg01(p, 0, 0.2));
      }, done);
    }
    stackTimes() {
      const per = Math.min(1, 4 / this.holes.length);
      return { lane: 0.4, per, total: 0.4 + this.holes.length * per + 0.5 };
    }
    /* 高い所の筒から1本ずつ、横へ動かして重ねる */
    stack(done) {
      this.skip();
      this.focus = null;
      const go = () => this.run(this.stackTimes().total * 1000, p => { this.e = 1; this.r = 1; this.u = 0; this.m = p; }, done);
      this.m = 0; this.u = 0;
      if (this.e < 0.99) this.align(true, go, 1000); else go(); // 地表そろえから押しても、全部で6秒まで
    }
    unstack(done) {
      this.skip();
      this.e = 1; this.m = 0;
      this.run(1000, p => { this.u = 1 - ease(p); this.r = seg01(p, 0.75, 1); }, done);
    }
    resize() {
      const w = this.cv.clientWidth, h = this.cv.clientHeight, d = Math.min(2, window.devicePixelRatio || 1);
      if (!w || !h) return;
      this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d);
      this.d = d; this.W = w; this.H = h;
      this.draw();
    }
    range() {
      let zmax = Math.ceil(Math.max(...this.holes.map(h => h.core.ground)) + 1);
      let zmin = Math.floor(Math.min(...this.holes.map(h => h.core.ground)) - G.DEPTH - 1);
      while (zmax - zmin < 20) { zmin--; zmax++; }
      return { zmax, zmin };
    }
    /* 押した層（同じ層）だけを光らせる。動いている間は、最後まで飛ばす */
    tap(ev) {
      if (this.anim) { while (this.anim) this.skip(); return; } // 続きの動きがあっても、最後まで
      if (this.m > 0 || !this.geo) return;
      const r = this.cv.getBoundingClientRect(), px = ev.clientX - r.left, py = ev.clientY - r.top;
      const col = this.geo.find(g => Math.abs(px - (g.x + g.w / 2)) <= this.slot / 2);
      let id = null;
      if (col) {
        let best = 24;
        for (const p of col.parts) {
          const d = py < p.y0 ? p.y0 - py : py > p.y1 ? py - p.y1 : 0;
          if (d < best) { best = d; id = p.id; }
        }
      }
      this.focus = id === this.focus ? null : id;
      this.draw();
    }
    draw() {
      const { ctx, W, H } = this;
      if (!W) return;
      ctx.setTransform(this.d, 0, 0, this.d, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const n = this.holes.length;
      if (!n) return;
      const small = W < 520;
      const big = root.innerWidth >= 1600 && root.innerHeight >= 900; // 電子黒板
      const fs = small ? 13 : big ? 27 : clamp(H / 33, 16, 21);
      const px = small ? 4 : 10, py = small ? 6 : 8;
      const cardW = W - px * 2, cardH = H - py - 30;

      /* 断面から来る動き：zoom＝目もりを合わせる、move＝横へ動く */
      const q = this.from ? this.q : 1;
      const zoom = ease(seg01(q, 0.22, 0.45)), move = ease(seg01(q, 0.48, 0.84));

      ctx.fillStyle = '#e9e1cc'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fbf7ec';
      ctx.beginPath(); ctx.roundRect(px, py, cardW, cardH, 14); ctx.fill();
      ctx.strokeStyle = '#b99f70'; ctx.lineWidth = 1.5; ctx.stroke();

      const left = px + (small ? 34 : big ? 90 : 58), right = W - px - (small ? 4 : 16);
      const slot = (right - left) / n;
      const colW = Math.min(small ? 58 : big ? 190 : 136, slot * (small ? 0.76 : 0.64));
      this.slot = slot;
      const foot = fs * 1.9 + (this.note ? fs * 1.5 : 0); // 下：説明と「西 ← → 東」
      const head = Math.max(0, 64 - py - fs * 1.5); // 右上の「長方形／筒」のボタンの分
      const yTop = py + head + fs * 3.9 + Math.max(3, colW * 0.11) + 3, yBot = py + cardH - 8 - foot;
      const { zmax, zmin } = this.range();
      const yD = d => yTop + d / G.DEPTH * (yBot - yTop);
      let yZ = z => yTop + (zmax - z) / (zmax - zmin) * (yBot - yTop);
      let secL = null;
      if (q < 1) {
        secL = root.Section.layout(W, H);
        const to = yZ;
        yZ = z => lerp(secL.yZ(z), to(z), zoom);
        if (zoom < 1) { // もとの断面は、うすくなって消える
          root.Section.paintGround(ctx, { ...secL, yZ }, this.from.m, this.from.sec);
          ctx.fillStyle = `rgba(251,247,236,${0.3 * seg01(q, 0.08, 0.22) + 0.7 * zoom})`; ctx.fillRect(0, 0, W, H);
        }
      }
      const e = this.e;
      const yOf = (core, z) => lerp(yD(core.ground - z), yZ(z), e);
      const chrome = q < 1 ? zoom : 1; // 目もりの濃さ

      /* 目もり */
      ctx.textBaseline = 'middle'; ctx.lineWidth = 1;
      const axis = (alpha, ticks, yf, title) => {
        if (alpha < 0.02) return;
        ctx.globalAlpha = alpha;
        for (const t of ticks) {
          const y = yf(t.v);
          ctx.strokeStyle = t.major ? '#cbbd9c' : '#e5dcc5';
          ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
          if (t.major) { ctx.fillStyle = '#4a4436'; ctx.textAlign = 'right'; ctx.font = `700 ${fs * 0.9}px ${FONT}`; ctx.fillText(t.v, left - 5, y); }
        }
        ctx.fillStyle = '#4a4436'; ctx.textAlign = 'left'; ctx.font = `700 ${fs * 0.85}px ${FONT}`;
        ctx.fillText(title, px + (small ? 6 : 10), py + fs * 0.85);
        ctx.globalAlpha = 1;
      };
      const depthTicks = []; for (let v = 0; v <= 15; v++) depthTicks.push({ v, major: v % 5 === 0 });
      const elevTicks = []; const fine = (yBot - yTop) / (zmax - zmin) * 5 > fs * 1.2 ? 5 : 10;
      for (let v = Math.ceil(zmin / 5) * 5; v <= zmax; v += 5) elevTicks.push({ v, major: v % fine === 0 });
      axis((1 - clamp(e * 2, 0, 1)) * chrome, depthTicks, yD, '地表からの深さ(m)');
      axis(clamp(e * 2 - 1, 0, 1) * chrome, elevTicks, yZ, '標高(m)');

      /* 筒の位置。重ねるときに動くのは横だけ */
      const cx = (left + right) / 2, wm = Math.min(small ? 96 : big ? 230 : 170, (right - left) * 0.3);
      const xs = this.holes.map((_, i) => left + slot * (i + 0.5));
      const T = this.stackTimes(), t = this.m * T.total;
      const stacking = this.m > 0 && this.m < 1;
      const squeeze = stacking ? ease(seg01(t, 0, T.lane)) : 0; // 右に、重ねる場所をあける
      const laneW = Math.min(wm, (right - left) * 0.24);
      const lane = right - laneW / 2 - 6;
      const slotX = i => lerp(xs[i], left + (right - left - laneW - 16) / n * (i + 0.5), squeeze);
      const slotW = lerp(colW, Math.min(colW, (right - left - laneW - 16) / n * 0.78), squeeze);
      const order = this.holes.map((_, i) => i).sort((a, b) => this.holes[b].core.ground - this.holes[a].core.ground || a - b);
      const started = i => T.lane + order.indexOf(i) * T.per;
      const moved = i => stacking ? ease(seg01(t, started(i), started(i) + T.per * 0.62)) : 0;
      const geo = this.holes.map((h, i) => {
        let w = slotW, c = slotX(i);
        if (stacking) { const k = moved(i); c = lerp(c, lane, k); w = lerp(w, laneW, k); }
        if (this.u > 0) { c = lerp(c, cx, this.u); w = lerp(w, wm, this.u); }
        if (q < 1) {
          const s = root.Section.along(h, this.from.sec);
          c = lerp(secL.xS(s), c, move); w = lerp(secL.tw, w, move);
        }
        return { x: c - w / 2, w, parts: h.core.segs.map(s => ({ id: s.id, kind: s.kind, y0: yOf(h.core, s.top), y1: yOf(h.core, s.bot) })) };
      });
      this.geo = geo;

      const nameSize = small ? 12 : big ? 24 : clamp(fs * 0.95, 15, 20);
      const fuse = stacking ? ease(seg01(t, T.total - 0.5, T.total)) : 0;
      const done = this.m >= 1;

      /* 同じ層をつなぐ帯。境目の線は、両方の筒で見えている所だけ */
      const ra = this.r * (1 - seg01(t, 0, T.lane * 0.6)) * (1 - seg01(this.u, 0, 0.25));
      if (ra > 0.01 && !done) for (let i = 0; i < n - 1; i++) this.ribbons(geo[i], geo[i + 1], this.holes[i].core, this.holes[i + 1].core, yOf, ra);

      /* 筒。あとから動く筒ほど上にかく */
      const tube = (i, alpha) => {
        const g = geo[i];
        ctx.globalAlpha = alpha;
        drawTube(ctx, g.x, g.w, g.parts, { names: g.w > 34 ? nameSize : 0, scale: small ? 0.32 : 0.45 });
        ctx.globalAlpha = 1;
        if (this.focus === null || this.m > 0) return;
        for (const p of g.parts) {
          if (p.id !== this.focus) { ctx.fillStyle = 'rgba(251,247,236,.8)'; ctx.fillRect(g.x - 1.5, p.y0, g.w + 3, p.y1 - p.y0); }
        }
        for (const p of g.parts) {
          if (p.id !== this.focus) continue;
          const foot = shape === 'tube' && p === g.parts[g.parts.length - 1] ? g.w * 0.14 : 0;
          const frame = d => {
            ctx.beginPath();
            if (shape === 'rect') ctx.rect(g.x - d, p.y0 - d, g.w + d * 2, p.y1 - p.y0 + d * 2);
            else ctx.roundRect(g.x - d, p.y0 - d, g.w + d * 2, p.y1 - p.y0 + d * 2, [3 + d, 3 + d, foot + d, foot + d]);
            ctx.stroke();
          };
          ctx.save(); ctx.shadowColor = '#ffb000'; ctx.shadowBlur = 16; ctx.strokeStyle = '#ffb000'; ctx.lineWidth = 5;
          frame(1); ctx.restore();
          ctx.strokeStyle = '#3a2a10'; ctx.lineWidth = 1.5; frame(4);
        }
      };
      if (!done) {
        const moving = i => stacking && t >= started(i) && t < started(i) + T.per * 0.62;
        const waiting = i => stacking && t < started(i);
        if (!stacking) this.holes.forEach((_, i) => tube(i, 1));
        else {
          this.holes.forEach((_, i) => { if (waiting(i)) tube(i, 1 - 0.45 * squeeze); });
          // 着いた筒は、1本につながった形でかく
          const there = order.filter(i => !waiting(i) && !moving(i)).map(i => this.holes[i].core);
          if (there.length) this.merged(lane - laneW / 2, laneW, yZ, 1 - fuse, fs, nameSize, there, true);
          for (const i of order) if (moving(i)) tube(i, 1);
        }
        /* 着いたとき、同じ層が重なる所を短く光らせる */
        if (stacking) for (const i of order) {
          const age = (t - started(i) - T.per * 0.62) / (T.per * 0.6);
          if (age < 0 || age > 1) continue;
          const g = geo[i];
          for (const s of this.holes[i].core.segs) for (const j of order.slice(0, order.indexOf(i))) {
            const o = this.holes[j].core.segs.find(o => o.id === s.id);
            const hi = o && Math.min(s.top, o.top), lo = o && Math.max(s.bot, o.bot);
            if (!o || hi <= lo) continue;
            ctx.save(); ctx.globalAlpha = Math.sin(Math.PI * Math.min(1, age * 0.85 + 0.15));
            ctx.shadowColor = '#ffb000'; ctx.shadowBlur = 24; ctx.fillStyle = 'rgba(255,236,140,.6)';
            ctx.fillRect(g.x - 6, yZ(hi), g.w + 12, yZ(lo) - yZ(hi));
            ctx.strokeStyle = '#ffb000'; ctx.lineWidth = 4; ctx.strokeRect(g.x - 6, yZ(hi), g.w + 12, yZ(lo) - yZ(hi));
            ctx.restore();
          }
        }
      }

      /* 名前と地表の高さ */
      const ha = (1 - seg01(t, T.total - 0.5, T.total - 0.3)) * (1 - seg01(this.u, 0, 0.4)) * (q < 1 ? seg01(q, 0.7, 0.86) : 1);
      if (ha > 0.01 && !done) {
        ctx.globalAlpha = ha; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        this.holes.forEach((h, i) => {
          ctx.fillStyle = '#1f2a33'; ctx.font = `700 ${fs * 1.25}px ${FONT}`; ctx.fillText(h.label || h.name, slotX(i), py + head + fs * 2.15);
          ctx.fillStyle = '#4a4436'; ctx.font = `700 ${fs * 0.9}px ${FONT}`; ctx.fillText((small && n > 3 ? '' : '地表') + h.core.ground + 'm', slotX(i), py + head + fs * 3.35);
        });
        ctx.globalAlpha = 1;
      }
      /* 下の説明 */
      if (this.m === 0 && this.u === 0 && q >= 1) {
        ctx.textAlign = 'center';
        const y = yBot + fs * 1.35;
        if (this.focus === null) {
          ctx.fillStyle = '#6a5d40'; ctx.font = `700 ${fs * 0.9}px ${FONT}`; ctx.fillText((shape === 'rect' ? '柱状図' : '筒') + 'を押すと、同じ層だけが光ります', (left + right) / 2, y);
        } else {
          const count = this.holes.filter(h => h.core.segs.some(s => s.id === this.focus)).length;
          const name = G.KINDS[G.ORDER[this.focus]].name;
          pill(ctx, small ? `この${name}の層は、${n}本中${count}本` : `光っている${name}の層は、${n}本中${count}本に出ている`, W / 2, y, fs * 0.9);
        }
      }
      if (this.note && !done && !stacking) {
        ctx.textAlign = 'center'; ctx.fillStyle = '#1f2a33'; ctx.font = `700 ${fs}px ${FONT}`; ctx.globalAlpha = q < 1 ? move : 1;
        ctx.fillText(this.note, (left + right) / 2, py + cardH - fs * 0.95);
        ctx.globalAlpha = 1;
      }
      if (done) this.merged(cx - wm / 2, wm, yZ, 1, fs, nameSize);
      else if (fuse > 0) this.merged(lerp(lane - laneW / 2, cx - wm / 2, fuse), lerp(laneW, wm, fuse), yZ, fuse, fs, nameSize);
    }
    ribbons(a, b, ca, cb, yOf, alpha) {
      const ctx = this.ctx, x0 = a.x + a.w, x1 = b.x;
      if (x1 - x0 < 2) return;
      const has = (c, id) => c.segs.find(s => s.id === id);
      const grow = clamp(alpha * 1.25, 0, 1), xe = lerp(x0, x1, grow);
      const at = (p, q) => lerp(p, q, grow);
      const edges = [];
      for (let id = 0; id < G.ORDER.length; id++) {
        const sa = has(ca, id), sb = has(cb, id);
        if (!sa || !sb) continue;
        const topSeen = sa.topSeen && sb.topSeen;
        const botSeen = !!(has(ca, id + 1) && has(cb, id + 1));
        const lit = this.focus === id, dim = this.focus !== null && !lit;
        // 片方で見えていない境目は、両方にある高さの範囲でつなぐ
        const hi = Math.min(sa.top, sb.top), lo = Math.max(sa.bot, sb.bot);
        if ((topSeen && botSeen) || hi > lo) {
          const ta = topSeen ? sa.top : hi, tb = topSeen ? sb.top : hi, ba = botSeen ? sa.bot : lo, bb = botSeen ? sb.bot : lo;
          ctx.save(); ctx.globalAlpha = dim ? 0.14 : 1; ctx.fillStyle = BAND[G.ORDER[id]];
          ctx.beginPath(); ctx.moveTo(x0, yOf(ca, ta)); ctx.lineTo(xe, at(yOf(ca, ta), yOf(cb, tb)));
          ctx.lineTo(xe, at(yOf(ca, ba), yOf(cb, bb))); ctx.lineTo(x0, yOf(ca, ba)); ctx.closePath(); ctx.fill();
          if (lit) { ctx.shadowColor = '#ffb000'; ctx.shadowBlur = 16; ctx.strokeStyle = '#ffb000'; ctx.lineWidth = 5; }
          else { ctx.strokeStyle = G.KINDS[G.ORDER[id]].ink; ctx.lineWidth = 2; }
          ctx.stroke(); ctx.restore();
        }
        if (topSeen) edges.push([yOf(ca, sa.top), yOf(cb, sb.top), dim]);
        if (botSeen) edges.push([yOf(ca, sa.bot), yOf(cb, sb.bot), dim]);
      }
      for (const [ya, yb, dim] of edges) {
        ctx.save(); ctx.globalAlpha = dim ? 0.14 : 1; ctx.strokeStyle = '#2f2012'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(x0, ya); ctx.lineTo(xe, at(ya, yb)); ctx.stroke(); ctx.restore();
      }
    }
    merged(x, w, yZ, alpha, fs, nameSize, cores, quiet) {
      const ctx = this.ctx, col = G.merge(cores || this.holes.map(h => h.core));
      ctx.globalAlpha = alpha;
      // 続いている部分ごとに1本の筒として描く
      let run = [];
      const whole = { top: yZ(col[0].top), bot: yZ(col[col.length - 1].bot) };
      const flush = () => {
        if (run.length) drawTube(ctx, x, w, run, { scale: 0.45, names: nameSize + 1, noCap: run[0].y0 > whole.top + 0.5, noFoot: run[run.length - 1].y1 < whole.bot - 0.5 });
        run = [];
      };
      const notes = [], bad = []; // bad＝合わない所のまとまり
      for (const s of col) {
        const y0 = yZ(s.top), y1 = yZ(s.bot);
        if (s.gap) {
          flush();
          ctx.save(); ctx.beginPath(); ctx.rect(x, y0, w, y1 - y0); ctx.clip();
          ctx.fillStyle = '#ece6d6'; ctx.fillRect(x, y0, w, y1 - y0);
          ctx.strokeStyle = '#bdb298'; ctx.lineWidth = 2;
          for (let k = -w; k < y1 - y0 + w; k += 11) { ctx.beginPath(); ctx.moveTo(x, y0 + k + w); ctx.lineTo(x + w, y0 + k); ctx.stroke(); }
          ctx.restore();
          ctx.setLineDash([6, 4]); ctx.strokeStyle = '#8a7d60'; ctx.lineWidth = 1.6; ctx.strokeRect(x, y0, w, y1 - y0); ctx.setLineDash([]);
          notes.push({ y: (y0 + y1) / 2, parts: ['ここがまだ', '分からない'] });
        } else if (s.alt) {
          flush();
          const kinds = [...new Map(s.alt.map(a => [a.id, a.kind])).values()];
          kinds.forEach((k, i) => { fillLayer(ctx, k, x + w * i / kinds.length, y0, w / kinds.length + 0.5, y1 - y0, 0.4); });
          if (shape === 'rect') { // かげはつけず、ならべた層の間を線で分ける
            ctx.strokeStyle = LINE; ctx.lineWidth = 2;
            for (let i = 1; i < kinds.length; i++) { ctx.beginPath(); ctx.moveTo(x + w * i / kinds.length, y0); ctx.lineTo(x + w * i / kinds.length, y1); ctx.stroke(); }
            const last = bad[bad.length - 1];
            if (last && Math.abs(last.y1 - y0) < 0.5) last.y1 = y1; else bad.push({ y0, y1 });
          } else cylinderShade(ctx, x, y0, w, y1 - y0);
          ctx.setLineDash([5, 3]); ctx.strokeStyle = '#8c3b25'; ctx.lineWidth = 2; ctx.strokeRect(x, y0, w, y1 - y0); ctx.setLineDash([]);
          notes.push({ y: (y0 + y1) / 2, parts: shape === 'rect' ? ['柱状図が', '合わない'] : ['地層の筒が', '合わない'], alt: true });
        } else run.push({ kind: s.kind, y0, y1 });
      }
      flush();
      ctx.strokeStyle = '#b02a14'; ctx.lineWidth = 3.5;
      for (const b of bad) ctx.strokeRect(x, b.y0, w, b.y1 - b.y0);
      if (quiet) { ctx.globalAlpha = 1; return; } // 重ねているとちゅう：題や注意はまだ出さない
      ctx.textAlign = 'center'; ctx.fillStyle = '#1f2a33'; ctx.font = `700 ${fs * 1.1}px ${FONT}`;
      ctx.fillText('重ねた1本', x + w / 2, yZ(col[0].top) - fs * 1.9);
      // すき間・食い違いの説明（続いている所は1つにまとめる）
      const merged = [];
      for (const n of notes) {
        const last = merged.find(m => m.alt === n.alt && (n.alt || n.y - m.y1 < 40));
        if (last) last.y1 = n.y; else merged.push({ ...n, y0: n.y, y1: n.y });
      }
      for (const n of merged) {
        const y = (n.y0 + n.y1) / 2, tx = x + w + 12;
        const room = this.W - tx - 18;
        ctx.textAlign = 'left'; ctx.fillStyle = n.alt ? '#8c3b25' : '#6a5d40'; ctx.font = `700 ${fs}px ${FONT}`;
        const text = n.parts.join(''), two = ctx.measureText(text).width > room;
        ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + w + 2, y); ctx.lineTo(tx - 3, y); ctx.stroke();
        if (two) { ctx.fillText(n.parts[0], tx, y - fs * 0.65); ctx.fillText(n.parts[1], tx, y + fs * 0.65); }
        else ctx.fillText(text, tx, y);
      }
      ctx.globalAlpha = 1;
    }
  }

  Board.linked = linked;
  Object.defineProperty(Board, 'shape', { get: () => shape, set: v => { shape = v; } });
  root.Board = Board;
  root.coreCanvas = coreCanvas;
  root.fillLayer = fillLayer;
})(this);
