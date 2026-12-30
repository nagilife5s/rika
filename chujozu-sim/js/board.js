/* 柱状図の板（「そろえる」の画面）と、筒の絵。 */
(function (root) {
  'use strict';
  const G = root.Geo, Tex = root.Tex;
  const FONT = "'BIZ UDPGothic','BIZ UDPゴシック','Noto Sans JP','Hiragino Sans','Yu Gothic',sans-serif";
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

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
  function pill(ctx, text, cx, cy, size) {
    ctx.font = `700 ${size}px ${FONT}`;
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

  class Board {
    constructor(canvas) {
      this.cv = canvas; this.ctx = canvas.getContext('2d');
      this.holes = [];
      this.e = 0; this.m = 0; this.r = 0; // 標高そろえ／重ねる／帯 の進み具合
      this.anim = null;
    }
    set(holes, state, note) {
      this.holes = holes;
      this.note = note || '';
      this.cancel();
      this.e = state.align === 'elev' ? 1 : 0;
      this.m = state.merged ? 1 : 0;
      this.r = this.e;
      this.resize();
    }
    cancel() { if (this.anim) cancelAnimationFrame(this.anim.id); this.anim = null; }
    animate(to, dur, done) {
      this.cancel();
      const from = { e: this.e, m: this.m, r: this.r }, t0 = performance.now(), job = this.anim = {};
      const step = now => {
        const p = clamp((now - t0) / dur, 0, 1);
        if (to.e !== undefined) this.e = lerp(from.e, to.e, ease(clamp(p / 0.62, 0, 1)));
        if (to.r !== undefined) this.r = to.r > from.r ? lerp(from.r, to.r, clamp((p - 0.55) / 0.45, 0, 1)) : lerp(from.r, to.r, clamp(p / 0.2, 0, 1));
        if (to.m !== undefined) this.m = lerp(from.m, to.m, p);
        this.draw();
        if (p < 1) job.id = requestAnimationFrame(step);
        else { this.anim = null; if (done) done(); }
      };
      job.id = requestAnimationFrame(step);
    }
    resize() {
      const w = this.cv.clientWidth, h = this.cv.clientHeight, d = Math.min(2, window.devicePixelRatio || 1);
      if (!w || !h) return;
      this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d);
      this.d = d; this.W = w; this.H = h;
      this.draw();
    }
    range() {
      const hi = Math.max(...this.holes.map(h => h.core.ground)), lo = Math.min(...this.holes.map(h => h.core.ground)) - G.DEPTH;
      let zmax = Math.ceil((hi + 1) / 5) * 5, zmin = Math.floor((lo - 1) / 5) * 5;
      while (zmax - zmin < 30) { zmin -= 5; if (zmax - zmin < 30) zmax += 5; }
      return { zmax, zmin };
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
      const fs = small ? 12 : big ? 25 : clamp(H / 40, 14, 20);
      const px = small ? 6 : 16, py = 10;
      const cardW = W - px * 2, cardH = H - py - 34;
      ctx.fillStyle = 'rgba(251,247,236,.96)';
      ctx.beginPath(); ctx.roundRect(px, py, cardW, cardH, 14); ctx.fill();
      ctx.strokeStyle = '#b99f70'; ctx.lineWidth = 1.5; ctx.stroke();

      const left = px + (small ? 40 : big ? 96 : 66), right = W - px - (small ? 6 : 20);
      const colW = Math.min(small ? 52 : big ? 130 : 100, (right - left) / n * (small ? 0.74 : 0.56));
      // 筒のふたが、地表の高さの字にかぶらない位置から
      const yTop = py + fs * 4.1 + Math.max(3, colW * 0.11) + 3, yBot = py + cardH - 16 - (this.note ? fs * 1.6 : 0);
      const { zmax, zmin } = this.range();
      const yD = d => yTop + d / G.DEPTH * (yBot - yTop);
      const yZ = z => yTop + (zmax - z) / (zmax - zmin) * (yBot - yTop);
      const e = this.e;
      const yOf = (core, z) => lerp(yD(core.ground - z), yZ(z), e);

      /* 目もり */
      ctx.textBaseline = 'middle'; ctx.lineWidth = 1;
      const axis = (alpha, ticks, yf, title) => {
        if (alpha < 0.02) return;
        ctx.globalAlpha = alpha;
        for (const t of ticks) {
          const y = yf(t.v);
          ctx.strokeStyle = t.major ? '#cbbd9c' : '#e5dcc5';
          ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
          if (t.major) { ctx.fillStyle = '#4a4436'; ctx.textAlign = 'right'; ctx.font = `700 ${fs * 0.9}px ${FONT}`; ctx.fillText(t.v, left - 6, y); }
        }
        ctx.fillStyle = '#4a4436'; ctx.textAlign = 'left'; ctx.font = `700 ${fs * 0.9}px ${FONT}`;
        ctx.fillText(title, px + (small ? 7 : 12), py + fs * 1.1);
        ctx.globalAlpha = 1;
      };
      const depthTicks = []; for (let v = 0; v <= 15; v++) depthTicks.push({ v, major: v % 5 === 0 });
      const elevTicks = []; const fine = (yBot - yTop) / (zmax - zmin) > 9 ? 5 : 10;
      for (let v = zmin; v <= zmax; v += 5) elevTicks.push({ v, major: v % fine === 0 });
      axis(1 - clamp(e * 2, 0, 1), depthTicks, yD, '地表からの深さ(m)');
      axis(clamp(e * 2 - 1, 0, 1), elevTicks, yZ, '標高(m)');

      /* 筒の位置 */
      const slot = (right - left) / n, w = colW;
      const cx = (left + right) / 2, wm = Math.min(small ? 90 : 150, (right - left) * 0.3);
      const mv = ease(clamp(this.m / 0.62, 0, 1)), fuse = ease(clamp((this.m - 0.58) / 0.42, 0, 1));
      const xs = this.holes.map((_, i) => left + slot * (i + 0.5));
      const geo = this.holes.map((h, i) => ({
        x: lerp(xs[i] - w / 2, cx - wm / 2, mv), w: lerp(w, wm, mv),
        parts: h.core.segs.map(s => ({ kind: s.kind, y0: yOf(h.core, s.top), y1: yOf(h.core, s.bot) })),
      }));

      /* 同じ層をつなぐ帯。光る線は、両方の筒で見えている境目だけ */
      const ra = this.r * clamp(1 - this.m * 4, 0, 1);
      if (ra > 0.01) for (let i = 0; i < n - 1; i++) this.ribbons(geo[i], geo[i + 1], this.holes[i].core, this.holes[i + 1].core, yOf, ra);

      /* 筒と名前 */
      const nameSize = small ? 11 : big ? 20 : clamp(fs * 0.85, 12, 16);
      if (fuse < 1) {
        ctx.globalAlpha = 1 - fuse;
        geo.forEach(g => drawTube(ctx, g.x, g.w, g.parts, { names: g.w > 34 ? nameSize : 0, scale: small ? 0.32 : 0.45 }));
        ctx.globalAlpha = 1;
      }
      const ha = 1 - clamp(this.m * 2.4, 0, 1);
      if (ha > 0.01) {
        ctx.globalAlpha = ha; ctx.textAlign = 'center';
        this.holes.forEach((h, i) => {
          ctx.fillStyle = '#1f2a33'; ctx.font = `700 ${fs * 1.2}px ${FONT}`; ctx.fillText(h.label || h.name, xs[i], py + fs * 2.35);
          ctx.fillStyle = '#5c5443'; ctx.font = `${fs * 0.82}px ${FONT}`; ctx.fillText((small ? '' : '地表') + h.core.ground + 'm', xs[i], py + fs * 3.45);
        });
        if (this.note) {
          ctx.fillStyle = '#1f2a33'; ctx.font = `700 ${fs}px ${FONT}`;
          ctx.fillText(this.note, (left + right) / 2, py + cardH - fs * 0.95);
        }
        ctx.globalAlpha = 1;
      }
      if (fuse > 0) this.merged(cx - wm / 2, wm, yZ, fuse, fs, nameSize);
    }
    ribbons(a, b, ca, cb, yOf, alpha) {
      const ctx = this.ctx, x0 = a.x + a.w, x1 = b.x;
      const has = (c, id) => c.segs.find(s => s.id === id);
      const grow = clamp(alpha * 1.25, 0, 1), xe = lerp(x0, x1, grow);
      const at = (p, q, k) => lerp(p, q, k);
      for (let id = 0; id < G.ORDER.length; id++) {
        const sa = has(ca, id), sb = has(cb, id);
        if (!sa || !sb) continue;
        const topSeen = sa.topSeen && sb.topSeen;
        const below = c => has(c, id + 1);
        const botSeen = !!(below(ca) && below(cb));
        const color = G.KINDS[G.ORDER[id]].color, ink = G.KINDS[G.ORDER[id]].ink;
        const edge = (za, zb) => {
          ctx.save();
          ctx.strokeStyle = '#ffcf4a'; ctx.lineWidth = 6; ctx.globalAlpha = 0.65; ctx.shadowColor = '#ffb81f'; ctx.shadowBlur = 12;
          ctx.beginPath(); ctx.moveTo(x0, yOf(ca, za)); ctx.lineTo(xe, at(yOf(ca, za), yOf(cb, zb), grow)); ctx.stroke();
          ctx.shadowBlur = 0; ctx.globalAlpha = 1; ctx.strokeStyle = ink; ctx.lineWidth = 1.6; ctx.stroke();
          ctx.restore();
        };
        // 片方で見えていない境目は、両方にある高さの範囲でつなぐ
        const hi = Math.min(sa.top, sb.top), lo = Math.max(sa.bot, sb.bot);
        if ((topSeen && botSeen) || hi > lo) {
          const ta = topSeen ? sa.top : hi, tb = topSeen ? sb.top : hi, ba = botSeen ? sa.bot : lo, bb = botSeen ? sb.bot : lo;
          ctx.save(); ctx.globalAlpha = 0.72; ctx.fillStyle = color;
          ctx.beginPath(); ctx.moveTo(x0, yOf(ca, ta)); ctx.lineTo(xe, at(yOf(ca, ta), yOf(cb, tb), grow));
          ctx.lineTo(xe, at(yOf(ca, ba), yOf(cb, bb), grow)); ctx.lineTo(x0, yOf(ca, ba)); ctx.fill(); ctx.restore();
        }
        if (topSeen) edge(sa.top, sb.top);
        if (botSeen) edge(sa.bot, sb.bot);
      }
    }
    merged(x, w, yZ, alpha, fs, nameSize) {
      const ctx = this.ctx, col = G.merge(this.holes.map(h => h.core));
      ctx.globalAlpha = alpha;
      // 続いている部分ごとに1本の筒として描く
      let run = [];
      const whole = { top: yZ(col[0].top), bot: yZ(col[col.length - 1].bot) };
      const flush = () => {
        if (run.length) drawTube(ctx, x, w, run, { scale: 0.45, names: nameSize + 1, noCap: run[0].y0 > whole.top + 0.5, noFoot: run[run.length - 1].y1 < whole.bot - 0.5 });
        run = [];
      };
      const notes = [];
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
          notes.push({ y: (y0 + y1) / 2, text: 'ここがまだ分からない' });
        } else if (s.alt) {
          flush();
          const kinds = [...new Map(s.alt.map(a => [a.id, a.kind])).values()];
          kinds.forEach((k, i) => { fillLayer(ctx, k, x + w * i / kinds.length, y0, w / kinds.length + 0.5, y1 - y0, 0.4); });
          cylinderShade(ctx, x, y0, w, y1 - y0);
          ctx.setLineDash([5, 3]); ctx.strokeStyle = '#8c3b25'; ctx.lineWidth = 2; ctx.strokeRect(x, y0, w, y1 - y0); ctx.setLineDash([]);
          notes.push({ y: (y0 + y1) / 2, text: '地層の筒が合わない', alt: true });
        } else run.push({ kind: s.kind, y0, y1 });
      }
      flush();
      ctx.textAlign = 'center'; ctx.fillStyle = '#1f2a33'; ctx.font = `700 ${fs * 1.1}px ${FONT}`;
      ctx.fillText('重ねた1本', x + w / 2, yZ(col[0].top) - fs * 1.9);
      // すき間・食い違いの説明（続いている所は1つにまとめる）
      const merged = [];
      for (const n of notes) {
        const last = merged.find(m => m.text === n.text && (n.alt || n.y - m.y1 < 40));
        if (last) last.y1 = n.y; else merged.push({ ...n, y0: n.y, y1: n.y });
      }
      for (const n of merged) {
        const y = (n.y0 + n.y1) / 2, tx = x + w + 12;
        const room = this.W - tx - 18;
        ctx.textAlign = 'left'; ctx.fillStyle = n.alt ? '#8c3b25' : '#6a5d40'; ctx.font = `700 ${fs}px ${FONT}`;
        const two = ctx.measureText(n.text).width > room;
        const cut = 5;
        ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + w + 2, y); ctx.lineTo(tx - 3, y); ctx.stroke();
        if (two) { ctx.fillText(n.text.slice(0, cut), tx, y - fs * 0.65); ctx.fillText(n.text.slice(cut), tx, y + fs * 0.65); }
        else ctx.fillText(n.text, tx, y);
      }
      ctx.globalAlpha = 1;
    }
  }

  Board.linked = linked;
  root.Board = Board;
  root.coreCanvas = coreCanvas;
  root.fillLayer = fillLayer;
})(this);
