'use strict';
/* 磁界の計算。方位磁針の針も磁力線も、ここの field() だけから出す。
   座標は画面と同じ（右が +x、下が +y、手前が画面の外）。強さの単位は相対値。
   地球の磁界は入れていない。
   磁石：両はしの面に磁極を並べた棒磁石（N極が左）。
   導線：画面に垂直な、まっすぐで長い導線。
   コイル：真上から見た断面の電流を足し合わせる（画面に垂直な電流の列としての近似）。 */
const Field = (() => {
  const MAGNET = { hw:120, hh:30, pole:112 };          // 半分の長さ、半分のはば、磁極の位置
  const COIL = { R:80, turns:6, pitch:56, end:180 };   // end は N・S を書く位置

  /* 電流が画面に垂直に流れる所。i>0 は手前向き（●）。cur は ±1, ±2, 0 */
  function wires(mode, cur) {
    if (mode === 'wire') return [{ x:0, y:0, i:cur }];
    if (mode === 'free') return cur;                        // 好きな場所の導線の列 [{x,y,i}]（挑戦）
    if (mode !== 'coil') return [];
    const list = [], { R, turns, pitch } = COIL, x0 = -(turns-1)*pitch/2 - pitch/4;
    for (let k = 0; k < turns; k++) {
      list.push({ x:x0+k*pitch, y:-R, i:cur });               // 上のはし
      list.push({ x:x0+k*pitch+pitch/2, y:R, i:-cur });       // 下のはし
    }
    return list;
  }

  function magnetField(x, y) {
    let bx = 0, by = 0;
    for (const [px, q] of [[-MAGNET.pole, 1], [MAGNET.pole, -1]]) {
      for (let k = 0; k < 9; k++) {
        const dx = x - px, dy = y - (-22 + 5.5*k), r2 = Math.max(dx*dx + dy*dy, 16), f = q/(r2*Math.sqrt(r2));
        bx += dx*f; by += dy*f;
      }
    }
    return [bx*1000, by*1000];
  }

  function field(mode, cur, x, y) {
    if (mode === 'magnet') return magnetField(x, y);
    let bx = 0, by = 0;
    for (const w of wires(mode, cur)) {
      const dx = x - w.x, dy = y - w.y, r2 = Math.max(dx*dx + dy*dy, 4);
      bx += w.i*dy/r2; by += -w.i*dx/r2;      // 右ねじ（画面は下が +y）
    }
    return [bx, by];
  }

  /* 「磁界の強さ」の棒の長さ。計算した強さに比例させる（実物の値ではない、目安）。
     置ける中でいちばん強い所（導線・コイルのすぐそば、電流「大」）が、ほぼ BAR になる。 */
  const BAR = 48, BAR_K = { wire:1152, coil:72 };    // コイルは、巻数・鉄しん・電流「大」を全部入れても切れない目盛り   // 48：中に並べた針（56あき）の棒どうしがつながらない長さ
  const barLength = (mode, cur, x, y, boost=1) => !cur || !BAR_K[mode] ? 0 : Math.min(BAR, BAR_K[mode]*boost*Math.hypot(...field(mode, cur, x, y)));

  /* コイルの「巻数（少ない・多い）」と「鉄しん（なし・あり）」。向きは変えず、強さだけを倍にする（倍率は目安）。
     turns・core は 1（少ない・なし）か 2（多い・あり） */
  const TURNS = { 1:6, 2:12 };                                   // 図にかく巻数
  const boost = (turns, core) => turns*core;
  /* 中の磁界の強さを 0〜1 で。電流「大」・巻数「多い」・鉄しん「あり」が 1 */
  const coilPower = (cur, b=1) => !cur ? 0 : Math.hypot(...field('coil', cur, 0, 0))*b / (Math.hypot(...field('coil', 2, 0, 0))*4);
  /* コイルの磁力線の数。電流の大きさ×巻数×鉄しん が 2倍になるごとにふえる */
  const lineCount = (cur, b=1) => [5,9,13,17][Math.round(Math.log2(Math.abs(cur)*b))];

  /* 針のN極がさす向き（ラジアン。0=右、+は時計回り）。磁界がなければ null */
  function angle(mode, cur, x, y) {
    if (mode !== 'magnet' && !cur) return null;
    const [bx, by] = field(mode, cur, x, y);
    return Math.hypot(bx, by) < 1e-9 ? null : Math.atan2(by, bx);
  }

  /* コイルの両はしの極。中の磁界の向き（計算）で決める。磁力線が出ていくはしがN極。磁界がなければ null */
  function poles(cur) {
    if (!cur) return null;
    const n = field('coil', cur, 0, 0)[0] > 0 ? 1 : -1;
    return { N:[n*COIL.end, 0], S:[-n*COIL.end, 0] };
  }

  /* 右手の使い方の矢印の向き。磁界の計算の値から決める。磁界がなければ null。
     導線：turn は磁界が回る向き（1=画面で時計回り）。親指は、4本の指が左回りなら手前、右回りなら奥。
     コイル：thumb は中の磁界の左右（1=右）。fingers は手前の導線の上下（1=下向き）。 */
  function hand(mode, cur) {
    if (!cur || mode === 'magnet') return null;
    if (mode === 'wire') { const turn = Math.sign(field('wire', cur, 100, 0)[1]); return { turn, thumb:turn < 0 ? '手前' : '奥' }; }
    const n = Math.sign(field('coil', cur, 0, 0)[0]);
    return { thumb:n, fingers:n };          // 親指を右にすると、にぎった指は手前側で下へ向かう
  }

  const inMagnet = (x, y, pad=0) => Math.abs(x) < MAGNET.hw+pad && Math.abs(y) < MAGNET.hh+pad;

  /* 磁界の向きにそって1本たどる。sign=-1 は逆向き */
  function trace(mode, cur, x, y, sign, box) {
    const h = 3, pts = [[x, y]], x0 = x, y0 = y;
    const dir = (px, py) => { const [bx, by] = field(mode, cur, px, py), m = Math.hypot(bx, by) || 1; return [sign*bx/m, sign*by/m]; };
    for (let n = 0; n < 3000; n++) {
      const a = dir(x, y), b = dir(x + a[0]*h/2, y + a[1]*h/2), c = dir(x + b[0]*h/2, y + b[1]*h/2), d = dir(x + c[0]*h, y + c[1]*h);
      x += h*(a[0] + 2*b[0] + 2*c[0] + d[0])/6; y += h*(a[1] + 2*b[1] + 2*c[1] + d[1])/6;
      pts.push([x, y]);
      if (n > 10 && Math.hypot(x-x0, y-y0) < h*0.8) { pts.push([x0, y0]); return { pts, end:'closed' }; }
      if (mode === 'magnet' && inMagnet(x, y)) return { pts, end:'magnet' };
      if (x < box[0] || x > box[2] || y < box[1] || y > box[3]) return { pts, end:'out' };
    }
    return { pts, end:'long' };
  }

  /* 等しい磁束ごとに始点を置く。強い所ほど線がこみ合う */
  function split(samples, count) {       // samples: [点, 重み]
    const total = samples.reduce((s, a) => s + a[1], 0), out = [];
    let sum = 0, k = 0;
    for (const [p, w] of samples) { sum += w; while (k < count && sum >= (k+0.5)*total/count) { out.push(p); k++; } }
    return out;
  }

  function magnetSeeds() {
    const X = MAGNET.hw+1, Y = MAGNET.hh+1, s = [];
    const side = (from, to, n) => {
      const len = Math.hypot(to[0]-from[0], to[1]-from[1]), m = Math.round(len);
      for (let i = 0; i < m; i++) {
        const t = (i+0.5)/m, p = [from[0]+(to[0]-from[0])*t, from[1]+(to[1]-from[1])*t], b = magnetField(p[0], p[1]);
        s.push([p, Math.max(0, b[0]*n[0] + b[1]*n[1])*len/m]);
      }
    };
    side([0,-Y], [-X,-Y], [0,-1]); side([-X,-Y], [-X,Y], [-1,0]); side([-X,Y], [0,Y], [0,1]);
    return split(s, 17);           // 奇数にして、まん中のまっすぐな線も入れる
  }

  /* 磁力線の一覧。各線は磁界の向きに並んだ点の列。box=[左,上,右,下] */
  function lines(mode, cur, box, b=1) {
    if (mode !== 'magnet' && !cur) return [];
    const out = [];
    if (mode === 'magnet') {
      const far = [box[0]-600, box[1]-600, box[2]+600, box[3]+600];  // 画面の外を回ってもどる線も、たどる
      box = far;
      for (const [x, y] of magnetSeeds()) {
        const f = trace(mode, cur, x, y, 1, box); out.push(f);
        const b = trace(mode, cur, -x, y, -1, box);          // 画面の外から S極に入る線
        if (b.end === 'out') out.push({ pts:b.pts.reverse(), end:'in' });
      }
      return out;
    }
    if (mode === 'wire') {
      const radii = Math.abs(cur) > 1 ? [36,48,64,85,114,152,203,270] : [45,80,142,252];
      return radii.map(r => trace(mode, cur, r, 0, 1, [-999,-999,999,999]));
    }
    if (mode === 'free') {                                 // 導線ごとに、まわりを回る線をたどる
      const radii = cur.length > 1 ? [34,62] : [40,70,110,165], seeds = [];
      for (const w of cur) for (const r of radii) seeds.push([w.x+r, w.y]);
      if (cur.length > 1) seeds.push([(cur[0].x+cur[1].x)/2 + 220, (cur[0].y+cur[1].y)/2]);
      for (const [x, y] of seeds) {
        const f = trace(mode, cur, x, y, 1, box);
        if (f.end === 'closed') { out.push(f); continue; }
        const g = trace(mode, cur, x, y, -1, box);
        out.push({ pts:g.pts.reverse().concat(f.pts.slice(1)), end:'out' });
      }
      return out;
    }
    const s = [];
    for (let y = -COIL.R+24; y <= COIL.R-24; y++)   // 導線のすぐそばは、線がうねるので始点にしない
      s.push([[0, y], Math.abs(field(mode, cur, 0, y)[0])]);
    for (const [x, y] of split(s, lineCount(cur, b))) {
      const f = trace(mode, cur, x, y, 1, box);
      if (f.end === 'closed') { out.push(f); continue; }
      const b = trace(mode, cur, x, y, -1, box);
      out.push({ pts:b.pts.reverse().concat(f.pts.slice(1)), end:'out' });
    }
    return out;
  }

  return { MAGNET, COIL, wires, field, angle, trace, lines, inMagnet, poles, hand, BAR, BAR_K, barLength, TURNS, boost, coilPower, lineCount };
})();
if (typeof module !== 'undefined') module.exports = Field;
