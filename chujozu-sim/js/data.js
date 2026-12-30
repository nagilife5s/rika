/* 数字の元はこのファイルだけ。断面・筒・重ねた1本・答えの面は全部ここから計算する。
   座標：x＝東が正、y＝北が正（どちらもm、山頂が原点あたり）。高さは標高(m)。 */
(function (root) {
  'use strict';

  const HALF = 150;      // 山は 300m×300m
  const BASE = 25;       // 地面の下は標高25mまで作る
  const DEPTH = 15;      // ボーリング1本の長さ
  const KINDS = {
    sand:   { name: '砂',     color: '#f4e3a1', ink: '#7d6412' },
    gravel: { name: 'れき',   color: '#f2c692', ink: '#8a4f16' },
    mud:    { name: '泥',     color: '#c6d0da', ink: '#56687c' },
    ash:    { name: '火山灰', color: '#e9a49b', ink: '#7e2318' },
  };
  const ORDER = ['sand', 'gravel', 'mud', 'ash', 'sand', 'mud', 'gravel', 'sand', 'mud'];

  /* ---------- なめらかな乱れ（いつも同じ形になる） ---------- */
  function hash(i, j, s) {
    let n = (i * 374761393 + j * 668265263 + s * 1442695041) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }
  const sm = t => t * t * (3 - 2 * t);
  function vnoise(x, y, s) {
    const i = Math.floor(x), j = Math.floor(y), fx = sm(x - i), fy = sm(y - j);
    const a = hash(i, j, s), b = hash(i + 1, j, s), c = hash(i, j + 1, s), d = hash(i + 1, j + 1, s);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  function fbm(x, y, s, oct) {
    let v = 0, a = 0.5, f = 1;
    for (let k = 0; k < (oct || 4); k++) { v += a * (vnoise(x * f, y * f, s + k * 17) - 0.5); a *= 0.5; f *= 2.03; }
    return v; // およそ -0.5〜0.5
  }
  const smooth = (a, b, x) => sm(Math.min(1, Math.max(0, (x - a) / (b - a))));

  /* ---------- 山の形 ---------- */
  const P = 1.15;
  const profile = u => 0.5 * (1 + Math.cos(Math.PI * Math.pow(Math.min(1, u), P)));
  // ２の山の目印（地表がちょうど90m）
  const MARKS = [
    { key: 'west', label: '西', x: -50, y: 0 },
    { key: 'north', label: '北', x: 0, y: 50 },
    { key: 'east', label: '東', x: 50, y: 0 },
  ];
  const R2 = 50 / Math.pow(Math.acos(2 / 3) / Math.PI, 1 / P);

  function height1(x, y) {
    const r = Math.hypot(x, y), t = Math.atan2(y, x);
    const R = 150 * (1 + 0.17 * Math.sin(3 * t + 0.7) + 0.08 * Math.sin(5 * t + 2.1) + 0.04 * Math.sin(9 * t));
    const p = profile(r / R);
    const amp = smooth(8, 50, r) * (0.3 + 2.8 * p * (1 - p));
    let h = 40 + 60 * p + amp * (fbm(x / 58, y / 58, 3) * 13 + fbm(x / 19, y / 19, 9, 3) * 3.6);
    return Math.max(40, Math.min(100 - 1.2 * smooth(0, 30, r), h));
  }
  function height2(x, y) {
    const r = Math.hypot(x, y), t = Math.atan2(y, x);
    const s = Math.max(0, -Math.sin(t));
    // sin(2t), sin(4t), sin(6t) は真東・真北・真西で0 → 目印の3点は90mのまま
    const R = R2 * (1 + 0.15 * Math.sin(2 * t) + 0.07 * Math.sin(6 * t) - 0.04 * Math.sin(4 * t) + 0.24 * s * s * s * s);
    const p = profile(r / R);
    let keep = 1;
    for (const m of MARKS) keep *= smooth(5, 34, Math.hypot(x - m.x, y - m.y));
    const amp = smooth(8, 45, r) * (0.3 + 2.6 * p * (1 - p)) * keep;
    let h = 40 + 60 * p + amp * (fbm(x / 50, y / 50, 41) * 14 + fbm(x / 17, y / 17, 57, 3) * 3.4);
    return Math.max(40, Math.min(100 - 1.2 * smooth(0, 30, r), h));
  }

  const MOUNTAINS = {
    m1: { id: 'm1', name: '１の山', height: height1, tops: [100, 92, 83, 76, 73, 62, 53, 40, 30, 20], tilt: 0 },
    m2: { id: 'm2', name: '２の山', height: height2, tops: [130, 98, 90, 82, 79, 68, 58, 45, 30, 10], tilt: 0.06 },
  };

  /* i番目の境目の標高（x の場所で） */
  const bound = (m, i, x) => m.tops[i] - m.tilt * x;
  const round2 = v => Math.round(v * 100) / 100;

  /* 場所(x,y)で、標高 hi から lo までに出てくる層 */
  function layersBetween(m, x, hi, lo) {
    const out = [];
    for (let i = 0; i < ORDER.length; i++) {
      const top = Math.min(hi, bound(m, i, x)), bot = Math.max(lo, bound(m, i + 1, x));
      if (top - bot > 1e-6) out.push({ id: i, kind: ORDER[i], top: round2(top), bot: round2(bot) });
    }
    return out;
  }

  /* ボーリング1本。地表の標高は1m単位に丸め、その値で計算する */
  function core(m, x, y) {
    const ground = Math.round(m.height(x, y));
    const segs = layersBetween(m, x, ground, ground - DEPTH);
    // topSeen：その層の「上の面」が筒の中にある
    segs.forEach(s => { s.topSeen = bound(m, s.id, x) <= ground + 1e-6; });
    return { x, y, ground, segs };
  }

  /* 何本かの筒を標高で重ねる。gap＝だれもほっていない／alt＝筒どうしで違う */
  function merge(cores) {
    if (!cores.length) return [];
    const cuts = new Set();
    cores.forEach(c => c.segs.forEach(s => { cuts.add(s.top); cuts.add(s.bot); }));
    const zs = [...cuts].sort((a, b) => b - a);
    const out = [];
    for (let k = 0; k < zs.length - 1; k++) {
      const top = zs[k], bot = zs[k + 1], mid = (top + bot) / 2, found = [];
      cores.forEach((c, ci) => {
        const s = c.segs.find(s => s.bot < mid && mid < s.top);
        if (s) found.push({ core: ci, id: s.id, kind: s.kind });
      });
      let seg;
      if (!found.length) seg = { top, bot, gap: true };
      else if (found.every(f => f.id === found[0].id)) seg = { top, bot, id: found[0].id, kind: found[0].kind };
      else seg = { top, bot, alt: found };
      const last = out[out.length - 1];
      const key = s => s.gap ? 'g' : s.alt ? 'a' + s.alt.map(a => a.core + ':' + a.id).join() : 'i' + s.id;
      if (last && key(last) === key(seg)) last.bot = bot; else out.push(seg);
    }
    return out;
  }

  /* 火山灰の上の面の点を通る平面 z = a*x + b*y + c。決まらないときは null */
  function ashPlane(cores) {
    const pts = [];
    cores.forEach(c => {
      const s = c.segs.find(s => s.kind === 'ash');
      // 上の面まで見えている筒だけを使う（地表でけずれて、層の途中から始まる筒は除く）
      if (s && s.topSeen) pts.push({ x: c.x, y: c.y, z: s.top });
    });
    if (pts.length < 3) return { pts, plane: null };
    const n = pts.length, mean = k => pts.reduce((a, p) => a + p[k], 0) / n;
    const mx = mean('x'), my = mean('y'), mz = mean('z');
    let xx = 0, xy = 0, yy = 0, xz = 0, yz = 0;
    for (const p of pts) {
      const dx = p.x - mx, dy = p.y - my, dz = p.z - mz;
      xx += dx * dx; xy += dx * dy; yy += dy * dy; xz += dx * dz; yz += dy * dz;
    }
    const det = xx * yy - xy * xy;
    if (det < 0.01 * (xx + yy) * (xx + yy) || det <= 0) return { pts, plane: null }; // ほぼ一直線
    const a = (xz * yy - yz * xy) / det, b = (yz * xx - xz * xy) / det;
    return { pts, plane: { a, b, c: mz - a * mx - b * my } };
  }

  /* 断面：axis 'ew'＝東西に切る(y=pos)、'ns'＝南北に切る(x=pos)。s は切り口に沿った位置 */
  function sectionColumn(m, axis, pos, s) {
    const x = axis === 'ew' ? s : pos, y = axis === 'ew' ? pos : s;
    const surface = m.height(x, y);
    return { x, y, surface, segs: layersBetween(m, x, surface, BASE) };
  }

  /* ---------- 手がかりが足りないときに、ほるとよい高さ ----------
     この高さ（地表の標高）なら、どこをほっても火山灰の上の面が筒に入る */
  const HINT = { m1: [78, 88], m2: [86, 90] };
  const hasAshTop = c => c.segs.some(s => s.kind === 'ash' && s.topSeen);
  const ashDepth = c => { const s = c.segs.find(s => s.kind === 'ash' && s.topSeen); return s ? round2(c.ground - s.top) : null; };

  /* ---------- 地表がその標高になる地点を、山の形から探す ---------- */
  function solve(m, at, elev) {       // at(t)→[x,y]。t を0から外へ進め、高さが elev になる所
    for (let t = 0.25; t <= HALF; t += 0.25) {
      const [x, y] = at(t);
      if (m.height(x, y) > elev) continue;
      let lo = t - 0.25, hi = t;
      for (let k = 0; k < 40; k++) { const md = (lo + hi) / 2, p = at(md); if (m.height(p[0], p[1]) > elev) lo = md; else hi = md; }
      const p = at(hi);
      return Math.abs(m.height(p[0], p[1]) - elev) < 0.05 ? { x: p[0], y: p[1] } : null;
    }
    return null;
  }
  const onRay = deg => t => [t * Math.cos(deg * Math.PI / 180), t * Math.sin(deg * Math.PI / 180)];
  const onX = (x, dir) => t => [x, dir * t];

  /* 問題モード「予想してほる」。答えは書かない（筒の計算から出す） */
  let quizCache = null;
  function quiz() {
    if (quizCache) return quizCache;
    const a = MOUNTAINS.m1, b = MOUNTAINS.m2;
    const spot = (m, name, ground, at) => { const p = solve(m, at, ground); return p && { name, x: p.x, y: p.y, ground }; };
    const c1 = [spot(a, '手がかり', 90, onRay(-125))];
    const c2 = [{ name: '西', x: -50, y: 0, ground: 90 }, { name: '北', x: 0, y: 50, ground: 90 }];
    return (quizCache = [
      { mountain: 'm1', clues: c1, target: spot(a, 'ここ', 83, onRay(-75)) },
      { mountain: 'm1', clues: c1, target: spot(a, 'ここ', 79, onRay(-150)) },
      { mountain: 'm2', clues: c2, target: spot(b, '東', 88, onX(50, -1)) },
      { mountain: 'm2', clues: c2, target: spot(b, '南', 86, onX(0, -1)) },
    ]);
  }
  const quizAnswer = q => ashDepth(core(MOUNTAINS[q.mountain], q.target.x, q.target.y));

  const api = { HINT, hasAshTop, ashDepth, quiz, quizAnswer, HALF, BASE, DEPTH, KINDS, ORDER, MOUNTAINS, MARKS, bound, core, merge, ashPlane, sectionColumn, layersBetween, fbm, vnoise, hash, smooth };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Geo = api;
})(this);
