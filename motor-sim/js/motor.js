'use strict';
/* モーターを軸の正面から見た絵。力の矢印は Force の計算から */
const Motor = (() => {
  const F = typeof module !== 'undefined' ? require('./force.js') : Force;
  const INK = '#101733', R = 108, VIEW = '-300 -262 600 480';
  const t = (x, y, s, size = 22, color = '#fff', extra = '') => `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="${size}" font-weight="700" fill="${color}" ${extra}>${s}</text>`;
  const halo = 'paint-order="stroke" stroke="#123F3A" stroke-width="5"';
  const f = v => v.toFixed(1);
  const at = (r, a) => [r*Math.cos(a), -r*Math.sin(a)];           // 数学の角度（左回りが＋）を画面へ
  function arrow(name, x1, y1, x2, y2, color, width = 10, head = 18) {
    const a = Math.atan2(y2-y1, x2-x1), bx = x2-Math.cos(a)*head*.7, by = y2-Math.sin(a)*head*.7;
    return `<g data-arrow="${name}" data-from="${f(x1)} ${f(y1)}" data-to="${f(x2)} ${f(y2)}"><path d="M${f(x1)} ${f(y1)}L${f(bx)} ${f(by)}" stroke="${INK}" stroke-width="${width+4}" stroke-linecap="round"/><path d="M${f(x1)} ${f(y1)}L${f(bx)} ${f(by)}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>
      <path d="M${head*.5} 0L${-head*.7} ${head*.7}L${-head*.7} ${-head*.7}Z" fill="${color}" stroke="${INK}" stroke-width="2.5" transform="translate(${f(bx)} ${f(by)}) rotate(${f(a*180/Math.PI)})"/></g>`;
  }
  /* 磁石と磁界（動かない部分） */
  function magnets(mag, big) {
    const z = n => big ? Math.round(n*(big === true ? 1.3 : big)) : n;
    const block = (side, n) => { const x = side*240, color = n ? '#E5484D' : '#3D6BE0';
      return `<path d="M${side*298} -150H${side*214}Q${side*176} -75 ${side*176} 0T${side*214} 150H${side*298}Z" fill="${color}" stroke="${INK}" stroke-width="3" data-pole="${n ? 'N' : 'S'}" data-x="${x}"/>${t(x, 0, n ? 'N' : 'S', 46)}`; };
    const rows = [-128, 128].map(y => [-170, 170].map(x => arrow('B', x - mag*30, y, x + mag*30, y, '#8FF0C8', 5, 13)).join('')).join('');
    return block(-1, mag > 0) + block(1, mag < 0) + rows + t(-170, 154, '磁界', z(18), '#8FF0C8', halo) + t(170, 154, '磁界', z(18), '#8FF0C8', halo);
  }
  /* 断面の記号。i>0 ●、i<0 ×、0 なし */
  function mark(x, y, i) {
    return i > 0 ? `<circle cx="${f(x)}" cy="${f(y)}" r="9" fill="${INK}"/>`
      : i < 0 ? `<path d="M${f(x-11)} ${f(y-11)}l22 22M${f(x+11)} ${f(y-11)}l-22 22" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>` : '';
  }
  /* ブラシの＋−［右，左］。整流子はコイルの手前にあるので、＋から入った電流は辺を奥へ（×）進む。
     cur＞0 の時、右のブラシにつながる辺は●（手前に来る）なので、右が−、左が＋ */
  const brushSigns = cur => cur > 0 ? ['−', '＋'] : cur < 0 ? ['＋', '−'] : ['', ''];
  const COLORS = ['#F4B35E', '#B9E36B'];                           // 辺A、辺B
  const arc = (r, a0, a1, color, w) => { const p = at(r, a0), q = at(r, a1); return `<path d="M${f(p[0])} ${f(p[1])}A${r} ${r} 0 0 0 ${f(q[0])} ${f(q[1])}" fill="none" stroke="${color}" stroke-width="${w}"/>`; };
  /* 回る部分。o: { phi, cur, mag, commutator, force } */
  function rotor(o) {
    const { phi, cur, mag, commutator } = o, m = F.motor(phi, cur, mag, commutator), gap = Math.asin(F.GAP);
    const p = m.sides.map(s => at(R, Math.atan2(s.pos[1], s.pos[0])));
    const lead = (x1, y1, x2, y2) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#fff" stroke-width="2" stroke-dasharray="5 4" opacity=".75"/>`;
    let h = (commutator ? lead(-128, 176, -30, 34) : '') + lead(128, 176, 64, 14)
      + `<path d="M${f(p[0][0])} ${f(p[0][1])}L0 0" stroke="${COLORS[0]}" stroke-width="9"/><path d="M${f(p[1][0])} ${f(p[1][1])}L0 0" stroke="${COLORS[1]}" stroke-width="9"/>`;
    const brush = (x, label) => `<rect data-brush="${x > 0 ? 'right' : 'left'}" data-sign="${label}" x="${x-13}" y="-11" width="26" height="22" rx="4" fill="#5C6478" stroke="${INK}" stroke-width="3"/>${label ? t(x, -29, label, z(22), '#FFE08A', halo) : ''}`;
    const plus = brushSigns(cur), z = n => o.big ? Math.round(n*(o.big === true ? 1.3 : o.big)) : n;
    if (commutator) {
      /* 半分ずつに分かれたリング。辺Aの半分は辺Aといっしょに回る。ブラシは左右で、動かない */
      h += `<circle r="38" fill="#123F3A"/>` + arc(38, phi-Math.PI/2+gap, phi+Math.PI/2-gap, COLORS[0], 14) + arc(38, phi+Math.PI/2+gap, phi+Math.PI*1.5-gap, COLORS[1], 14);
      h += brush(58, plus[0]) + brush(-58, plus[1]);
    } else {
      /* 分かれていないリング2本。辺Aは内側、辺Bは外側につながったまま */
      h += `<circle r="44" fill="#123F3A"/><circle r="40" fill="none" stroke="${COLORS[1]}" stroke-width="7"/><circle r="22" fill="none" stroke="${COLORS[0]}" stroke-width="7"/>`;
      h += `<path d="M22 0H60" stroke="#C9D2E2" stroke-width="6"/>` + brush(58, plus[0]) + brush(-58, plus[1]);
    }
    h += `<circle r="9" fill="#C9D2E2" stroke="${INK}" stroke-width="3"/>`;
    h += (commutator ? t(-132, 190, '整流子', z(19), '#fff', halo) : '') + t(132, 190, 'ブラシ', z(19), '#fff', halo);
    m.sides.forEach((s, k) => {
      const [x, y] = p[k];
      h += `<g data-side="${'AB'[k]}" data-x="${f(x)}" data-y="${f(y)}" data-i="${s.current}"><circle cx="${f(x)}" cy="${f(y)}" r="26" fill="${COLORS[k]}" stroke="${INK}" stroke-width="4"/>${mark(x, y, s.current)}${o.force && s.current ? t(x + (x > -1 ? 44 : -44), y, 'AB'[k], z(20), COLORS[k], halo) : t(x*1.42, y*1.42, 'AB'[k], z(20), COLORS[k], halo)}</g>`;
    });
    if (o.force) m.sides.forEach((s, k) => {
      if (!s.current) return;
      const [x, y] = p[k], dy = -Math.sign(s.F[1])*(Math.abs(s.current) > 1 ? 64 : 46);
      h += arrow('F'+'AB'[k], x, y + Math.sign(dy)*28, x, y + Math.sign(dy)*28 + dy, '#FF9D3C') + t(x + 26, y + Math.sign(dy)*28 + dy*.6, '力', z(20), '#FFD45C', halo);
    });
    if (o.force && !o.stopped && Math.abs(m.torque) > 0.05) {          // 力が回そうとする向き
      const ccw = m.torque > 0, a0 = ccw ? 62 : 118, a1 = ccw ? 118 : 62, p0 = at(218, a0*Math.PI/180), p1 = at(218, a1*Math.PI/180), ang = Math.atan2(p1[1]-p0[1], p1[0]-p0[0]) + (ccw ? -.35 : .35);
      h += `<g data-turn="${ccw ? 'ccw' : 'cw'}"><path d="M${f(p0[0])} ${f(p0[1])}A218 218 0 0 ${ccw ? 0 : 1} ${f(p1[0])} ${f(p1[1])}" fill="none" stroke="#FF9D3C" stroke-width="7" stroke-linecap="round"/><path d="M14 0L-9 11L-9 -11Z" fill="#FF9D3C" transform="translate(${f(p1[0])} ${f(p1[1])}) rotate(${f(ang*180/Math.PI)})"/></g>` + t(0, -244, '力が回そうとする向き', z(18), '#FFD45C', halo);
    } else if (o.force) {
      const lines = commutator && !m.sides[0].current && cur ? (o.big ? ['切りかわり：力がない瞬間。', '勢いで通りすぎる'] : ['切りかわり：力がない瞬間。勢いで通りすぎる']) : [cur ? '回そうとする力は0' : '力はない'];
      h += lines.map((s, i) => t(0, -232 + i*z(20), s, z(18), '#FFD45C', halo)).join('');
    }
    return h;
  }
  return { magnets, rotor, brushSigns, VIEW };
})();
if (typeof module !== 'undefined') module.exports = Motor;
