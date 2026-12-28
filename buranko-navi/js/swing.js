'use strict';
/* 電気ブランコをななめから見た絵。実験ナビでも使う（ナビには写し）。
   矢印の向きは Force の計算から出し、3次元の点を1つの式で画面に写す。
   3次元：x＝磁石の腕（右＝曲がった方）、y＝上、z＝コイルの下の辺（＋は手前） */
const Swing = (() => {
  const F = typeof module !== 'undefined' ? require('./force.js') : Force;
  const INK = '#101733', PIVOT = 280, ZC = 75, TOP = 150;
  const project = ([x, y, z]) => [x + 0.5*z, -y + 0.32*z];
  /* つり下げたコイルを θ ふった位置（θ＞0 はア） */
  const swung = ([x, y, z], th) => { const r = PIVOT - y; return [x + r*Math.sin(th), PIVOT - r*Math.cos(th), z]; };
  const P = (p, th = 0) => project(swung(p, th));
  const fmt = a => a[0].toFixed(1) + ' ' + a[1].toFixed(1);
  const poly = (pts, attr) => `<path d="M${pts.map(p => fmt(project(p))).join('L')}Z" ${attr}/>`;
  const line = (pts, attr) => `<path d="M${pts.map(fmt).join('L')}" fill="none" ${attr}/>`;
  const t = (x, y, s, size = 18, color = '#fff', extra = '') => `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="${size}" font-weight="700" fill="${color}" ${extra}>${s}</text>`;
  const halo = 'paint-order="stroke" stroke="#123F3A" stroke-width="5"';
  /* 3次元の向き d の矢印を、画面の点 a から長さ len でかく */
  function arrow(name, a, b, color, width = 7, head = 14, dash = '') {
    const da = dash ? ` stroke-dasharray="${dash}"` : '';
    const ang = Math.atan2(b[1]-a[1], b[0]-a[0]);
    const tip = `M${head} 0L${-head*.5} ${head*.75}L${-head*.5} ${-head*.75}Z`;
    return `<g data-arrow="${name}" data-from="${fmt(a)}" data-to="${fmt(b)}">${line([a, [b[0]-Math.cos(ang)*head*.4, b[1]-Math.sin(ang)*head*.4]], `stroke="${INK}" stroke-width="${width+(dash ? 3 : 4)}" stroke-linecap="${dash ? 'butt' : 'round'}"${da}`)}
      ${line([a, [b[0]-Math.cos(ang)*head*.4, b[1]-Math.sin(ang)*head*.4]], `stroke="${color}" stroke-width="${width}" stroke-linecap="${dash ? 'butt' : 'round'}"${da}`)}
      <path d="${tip}" fill="${color}" stroke="${INK}" stroke-width="2.5" transform="translate(${fmt([b[0]-Math.cos(ang)*head*.5, b[1]-Math.sin(ang)*head*.5])}) rotate(${(ang*180/Math.PI).toFixed(1)})"/></g>`;
  }

  /* 画面に写した矢印の始点と終点（テストでも使う） */
  function geometry(cur, mag, th = 0) {
    const s = F.swing(cur, mag), dir = v => { const m = Math.hypot(...v) || 1; return v.map(a => a/m); };
    const add = (p, v, k) => p.map((a, i) => a + v[i]*k);
    /* 磁界：N極の面から S極の面へ（口のすぐ外。力の矢印がとどかない所） */
    const bFrom = [-192, mag*32, 0], B = [project(bFrom), project(add(bFrom, dir(s.B), 64))];
    /* 力：下の辺のまん中の少し外から（電流の矢印に重ねない） */
    const mid = swung([0, 0, 0], th);
    const Fa = cur ? [project(add(mid, dir(s.F), 30)), project(add(mid, dir(s.F), 96))] : null;
    /* 電流：手前の導線（下の辺の電流が手前→奥なら、手前の導線は下向き）と、下の辺 */
    const d = Math.sign(cur);
    const lead = cur ? [P([0, 222 + 30*d, ZC], th), P([0, 222 - 30*d, ZC], th)] : null;
    const bottom = cur ? [P([0, 0, 34*d], th), P([0, 0, -34*d], th)] : null;
    const N = project([-78, mag*46, 45]), S = project([-78, -mag*46, 45]);
    return { s, B, F:Fa, lead, bottom, N, S };
  }

  /* 磁石の板（上から見える面、手前の面、口の面） */
  function plate(y0, y1, color, dark) {
    const x0 = -90, x1 = 122, z = 45, st = `stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"`;
    return poly([[x0,y1,-z],[x1,y1,-z],[x1,y1,z],[x0,y1,z]], `fill="${color}" ${st}`)
      + poly([[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]], `fill="${dark}" ${st}`)
      + poly([[x0,y0,-z],[x0,y0,z],[x0,y1,z],[x0,y1,-z]], `fill="${color}" ${st}`);
  }
  const yoke = () => { const st = `stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"`;
    return poly([[122,55,-45],[148,55,-45],[148,55,45],[122,55,45]], `fill="#C9D2E2" ${st}`) + poly([[122,-55,45],[148,-55,45],[148,55,45],[122,55,45]], `fill="#8A93B5" ${st}`); };

  /* o: { cur, mag, th, force:力の矢印, dots:電流の点, labels:ア・イ, current:電流の矢印 } */
  function svg(o) {
    const { cur, mag, th = 0 } = o, g = geometry(cur, mag, th);
    const k = o.big === true ? 1.45 : o.big, z = n => o.big ? Math.round(n*k) : n, gapY = o.big ? Math.round(9*k) : 10;   // 縦画面は、図の中の字を大きく
    const RED = ['#F4696E', '#C9353B'], BLUE = ['#5C86EE', '#2C4FB8'];
    const upper = mag > 0 ? RED : BLUE, lower = mag > 0 ? BLUE : RED;
    const wire = (pts, w = 9) => line(pts, `stroke="${INK}" stroke-width="${w+4}" stroke-linecap="round" stroke-linejoin="round"`) + line(pts, `stroke="#F4B35E" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`);
    const dots = pts => o.dots && cur ? line(cur > 0 ? pts : pts.slice().reverse(), `class="dots${Math.abs(cur) > 1 ? ' big' : ''}" stroke="#FFF36B" stroke-width="6" stroke-linecap="round" stroke-dasharray="0.1 ${Math.abs(cur) > 1 ? 17.9 : 35.9}"`) : '';
    const c = [[0,TOP,ZC],[0,0,ZC],[0,0,-ZC],[0,TOP,-ZC]].map(p => P(p, th));   // 手前上→手前下→奥下→奥上
    const front = [P([0,PIVOT,ZC]), c[0]], back = [c[3], P([0,PIVOT,-ZC])];
    let h = '';
    /* スタンド */
    h += line([project([175,-95,-100]), project([175,PIVOT,-100]), project([0,PIVOT,-100]), project([0,PIVOT,100])], `stroke="#AEB8C9" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"`);
    h += poly([[140,-95,-120],[220,-95,-120],[220,-95,-60],[140,-95,-60]], `fill="#5C6478" stroke="${INK}" stroke-width="2.5"`);
    const words = o.big ? ['電源装置・', 'スイッチ・', '抵抗器・', '電流計へ'] : ['電源装置・スイッチ・', '抵抗器・電流計へ'];
    const wx = -150, wy = o.big ? -312 : -292, step = z(o.big ? 17 : 20), edge = wx + z(15)*words[0].length/2 + 6;
    /* コイルの上の2つのはしから、字まで導線を引く */
    const lead = (end, to, bend) => `<path data-lead="${fmt(end)}" d="M${fmt(end)}Q${fmt(bend)} ${fmt(to)}" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M${fmt(end)}Q${fmt(bend)} ${fmt(to)}" fill="none" stroke="#CDEBFF" stroke-width="3.5" stroke-linecap="round"/>`;
    const ends = [P([0, PIVOT, -ZC]), P([0, PIVOT, ZC])];
    h += lead(ends[0], [edge, wy], [(edge + ends[0][0])/2, ends[0][1] - 8]) + lead(ends[1], [edge, wy + step*(o.big ? 2 : 1)], [edge + 40, -236]);
    h += words.map((s, i) => t(wx, wy + i*step, s, z(15), '#CDEBFF', halo)).join('');
    /* 奥の辺 → 磁石の曲がった所 → 下の板 → 下の辺 → 上の板 → 手前の辺 */
    h += wire([c[2], c[3]]) + wire(back, 5) + wire([c[3], c[0]]);
    h += yoke() + plate(-55, -35, lower[0], lower[1]);
    h += wire([c[1], c[2]], 11);
    h += plate(35, 55, upper[0], upper[1]);
    h += wire([c[0], c[1]]) + wire(front, 5);
    h += dots([front[0], c[0], c[1], c[2], c[3], back[1]]) + dots([c[3], c[0]]);
    h += arrow('B', g.B[0], g.B[1], '#8FF0C8', 6, 13) + t(g.B[0][0]-(o.big ? 34 : 30), (g.B[0][1]+g.B[1][1])/2, '磁界', z(17), '#8FF0C8', halo);
    h += `<g data-pole="N">${t(g.N[0], g.N[1], 'N', z(22), '#fff', 'paint-order="stroke" stroke="#101733" stroke-width="4"')}</g><g data-pole="S">${t(g.S[0], g.S[1], 'S', z(22), '#fff', 'paint-order="stroke" stroke="#101733" stroke-width="4"')}</g>`;
    if (cur && o.current !== false) {
      const off = p => [p[0]+20, p[1]];
      /* o.off（電源が切れている）：点線の白っぽい矢印で「流す向き」だけ見せる */
      const c2 = o.off ? '#E3E9FA' : '#FFF36B', dash = o.off ? '8 5' : '', x = off(g.lead[0])[0], y = (g.lead[0][1]+g.lead[1][1])/2;
      h += `<g data-flow="${o.off ? 'plan' : 'on'}">` + arrow('lead', off(g.lead[0]), off(g.lead[1]), c2, 5, 12, dash)
        + (o.off ? t(x+31, y-gapY, '流す', z(16), c2, halo) + t(x+31, y+gapY, '向き', z(16), c2, halo) : t(x+34, y, '電流', z(17), c2, halo))
        + arrow('bottom', g.bottom[0], g.bottom[1], c2, 4, 12, dash) + '</g>';
    }
    if (o.force && g.F) h += arrow('F', g.F[0], g.F[1], '#FF9D3C', 10, 20) + t(g.F[1][0], g.F[1][1]+28, '力', z(21), '#FFD45C', halo);
    if (o.labels !== false) h += `<g data-ab="1">${arrow('ア', [40, 108], [120, 108], '#fff', 6, 13)}${arrow('イ', [-40, 108], [-120, 108], '#fff', 6, 13)}
      ${t(150, 108, 'ア', z(27), '#FFD45C', halo)}${t(-150, 108, 'イ', z(27), '#FFD45C', halo)}${t(92, o.big ? 140 : 134, '磁石の曲がった方', z(15), '#fff', halo)}${t(-92, o.big ? 140 : 134, '磁石の口の方', z(15), '#fff', halo)}</g>`;
    return h;
  }
  const VIEW = '-262 -340 492 500';
  return { project, swung, geometry, svg, VIEW, PIVOT };
})();
if (typeof module !== 'undefined') module.exports = Swing;
