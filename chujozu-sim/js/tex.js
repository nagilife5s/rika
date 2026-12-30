/* 模様はすべてその場で描く（file:// でも動くように、画像ファイルは使わない）。
   砂・れき・泥・火山灰の色と記号は、紙のワークシートと同じ。 */
(function (root) {
  'use strict';
  const G = root.Geo;

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; };
  /* はしがつながるように、9か所に描く */
  const wrap = (S, x, y, r, fn) => {
    for (let dx = -S; dx <= S; dx += S) for (let dy = -S; dy <= S; dy += S)
      if (x + dx > -r && x + dx < S + r && y + dy > -r && y + dy < S + r) fn(x + dx, y + dy);
  };
  function speck(g, S, R, n, colors, r0, r1, alpha) {
    for (let i = 0; i < n; i++) {
      const x = R() * S, y = R() * S, r = r0 + R() * (r1 - r0), c = colors[(R() * colors.length) | 0];
      g.globalAlpha = alpha * (0.5 + R() * 0.5);
      g.fillStyle = c;
      wrap(S, x, y, r, (px, py) => { g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); });
    }
    g.globalAlpha = 1;
  }

  const speck1 = (g, S, x, y, r, c) => wrap(S, x, y, r, (px, py) => { g.fillStyle = c; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); });
  const cache = {};
  function layerTile(kind) {
    if (cache[kind]) return cache[kind];
    const S = 256, c = canvas(S), g = c.getContext('2d'), k = G.KINDS[kind];
    const R = rng(kind.length * 977 + kind.charCodeAt(0));
    g.fillStyle = k.color; g.fillRect(0, 0, S, S);
    if (kind === 'sand') {
      speck(g, S, R, 2600, ['#b89442', '#fff6cf', '#cfae58', '#8d7426'], 0.8, 2.1, 0.75);   // 細かいつぶ
      for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) {                            // 紙と同じ点の記号
        const x = (i + (j % 2) * 0.5 + 0.25) * S / 5 + (R() - 0.5) * 9, y = (j + 0.5) * S / 5 + (R() - 0.5) * 9;
        wrap(S, x, y, 8, (px, py) => {
          g.fillStyle = k.ink; g.beginPath(); g.arc(px, py, 6.2, 0, 7); g.fill();
          g.fillStyle = 'rgba(255,240,190,.55)'; g.beginPath(); g.arc(px - 1.8, py - 2, 2.2, 0, 7); g.fill();
        });
      }
    } else if (kind === 'gravel') {
      speck(g, S, R, 900, ['#c99a62', '#ffe6c4', '#a9743e'], 1, 3, 0.7);
      const stones = [];
      for (let t = 0; t < 900 && stones.length < 30; t++) {
        const s = { x: R() * S, y: R() * S, r: 11 + R() * R() * 22 };
        const near = stones.some(o => { const dx = Math.min(Math.abs(o.x - s.x), S - Math.abs(o.x - s.x)), dy = Math.min(Math.abs(o.y - s.y), S - Math.abs(o.y - s.y)); return Math.hypot(dx, dy) < o.r + s.r + 2; });
        if (!near) stones.push(s);
      }
      const fills = ['#fff6ea', '#f1e0cb', '#fbe9d2', '#e6d3bd', '#fff1de'];
      stones.forEach(s => {
        const sq = 0.72 + R() * 0.25, rot = R() * 3, fill = fills[(R() * fills.length) | 0];
        wrap(S, s.x, s.y, s.r + 6, (px, py) => {
          g.save(); g.translate(px, py); g.rotate(rot);
          g.fillStyle = 'rgba(90,50,10,.28)'; g.beginPath(); g.ellipse(2, 3.5, s.r, s.r * sq, 0, 0, 7); g.fill();
          g.fillStyle = fill; g.strokeStyle = k.ink; g.lineWidth = 3.2;
          g.beginPath(); g.ellipse(0, 0, s.r, s.r * sq, 0, 0, 7); g.fill(); g.stroke();
          g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(-s.r * 0.3, -s.r * 0.3 * sq, s.r * 0.3, s.r * 0.17, -0.5, 0, 7); g.fill();
          g.restore();
        });
      });
    } else if (kind === 'mud') {
      speck(g, S, R, 5000, ['#aab7c4', '#dbe3ea', '#97a6b5'], 0.5, 1.1, 0.7);            // とても細かい
      g.strokeStyle = 'rgba(120,136,154,.22)'; g.lineWidth = 2;
      for (let y = 10; y < S; y += 21) { g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= S; x += 16) g.lineTo(x, y + Math.sin(x / S * Math.PI * 4 + y) * 2); g.stroke(); }
      g.strokeStyle = k.ink; g.lineWidth = 4.4; g.lineCap = 'round';
      for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) {
        const x = (i + (j % 2) * 0.5) * S / 4 + 8, y = (j + 0.5) * S / 5;
        wrap(S, x, y, 30, (px, py) => { g.beginPath(); g.moveTo(px, py); g.lineTo(px + 25, py); g.stroke(); });
      }
    } else {
      speck(g, S, R, 2200, ['#c9776c', '#fbd3cc', '#a95a50', '#fff0ea'], 0.6, 2.4, 0.75);
      for (let i = 0; i < 140; i++) {                                                     // 角ばったかけら
        const x = R() * S, y = R() * S, r = 2.5 + R() * 5, a = R() * 7, col = R() < 0.5 ? 'rgba(255,236,230,.8)' : 'rgba(150,70,60,.45)';
        wrap(S, x, y, r, (px, py) => { g.fillStyle = col; g.beginPath(); for (let n = 0; n < 3; n++) g.lineTo(px + Math.cos(a + n * 2.2) * r, py + Math.sin(a + n * 2.2) * r); g.fill(); });
      }
      g.strokeStyle = k.ink; g.lineWidth = 4.6; g.lineCap = 'round'; g.lineJoin = 'round';
      for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) {
        const x = (i + (j % 2) * 0.5 + 0.2) * S / 5, y = (j + 0.5) * S / 5 - 8;
        wrap(S, x, y, 24, (px, py) => { g.beginPath(); g.moveTo(px, py); g.lineTo(px + 9, py + 15); g.lineTo(px + 18, py); g.stroke(); });
      }
    }
    return (cache[kind] = c);
  }

  /* 草や土の細かいむら（白っぽい灰色。頂点の色にかけ合わせる） */
  function groundDetail() {
    const S = 512, c = canvas(S), g = c.getContext('2d'), R = rng(5);
    g.fillStyle = '#e4e4e0'; g.fillRect(0, 0, S, S);
    speck(g, S, R, 500, ['#ffffff', '#c9c9bc', '#f3f3e6'], 6, 20, 0.35);
    g.lineCap = 'round';
    for (let i = 0; i < 9000; i++) {
      const x = R() * S, y = R() * S, l = 3 + R() * 6, a = -Math.PI / 2 + (R() - 0.5) * 1.3;
      g.strokeStyle = R() < 0.5 ? 'rgba(255,255,250,.7)' : 'rgba(120,125,95,.45)'; g.lineWidth = 0.8 + R();
      wrap(S, x, y, 10, (px, py) => { g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); g.stroke(); });
    }
    return c;
  }

  function wood() {
    const W = 1024, H = 256, c = canvas(W, H), g = c.getContext('2d'), R = rng(11);
    g.fillStyle = '#94694a'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) {
      const y = R() * H, a = 2 + R() * 5, ph = R() * 7;
      g.strokeStyle = R() < 0.55 ? 'rgba(50,28,14,.3)' : 'rgba(190,142,98,.22)'; g.lineWidth = 0.6 + R() * 2.4;
      g.beginPath(); for (let x = 0; x <= W; x += 24) g.lineTo(x, y + Math.sin(x / W * Math.PI * 4 + ph) * a); g.stroke();
    }
    return c;
  }

  /* まわりの野原。遠くは空の色にとける */
  function meadow(tint) {
    const S = 1024, c = canvas(S), g = c.getContext('2d'), R = rng(23);
    g.fillStyle = tint[0]; g.fillRect(0, 0, S, S);
    // やわらかい色のむらと、遠くの林
    for (let i = 0; i < 420; i++) {
      const x = R() * S, y = R() * S, r = 30 + R() * 90, col = tint[1 + ((R() * (tint.length - 1)) | 0)];
      wrap(S, x, y, r, (px, py) => {
        const gr = g.createRadialGradient(px, py, 0, px, py, r);
        gr.addColorStop(0, col + 'b0'); gr.addColorStop(1, col + '00');
        g.fillStyle = gr; g.fillRect(px - r, py - r, r * 2, r * 2);
      });
    }
    for (let i = 0; i < 70; i++) {
      const x = R() * S, y = R() * S;
      for (let k = 0; k < 40; k++) speck1(g, S, x + (R() - 0.5) * 60 * R(), y + (R() - 0.5) * 36, 2 + R() * 3, R() < 0.5 ? '#56714a' : '#6c8452');
    }
    speck(g, S, R, 7000, ['#7c925c', '#b9bd8a', '#6a8253'], 0.6, 1.8, 0.5);
    return c;
  }

  root.Tex = { layerTile, groundDetail, wood, meadow, rng, canvas };
})(this);
