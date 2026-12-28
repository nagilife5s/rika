'use strict';
/* 画面と操作。針の向きと磁力線は、すべて Field の計算から */
const $ = id => document.getElementById(id);
const R = 26;                                    // 方位磁針の半径
const START = { magnet:[[-70,-105]], wire:[[125,-55]], coil:[[215,-75]] };
const copy = o => JSON.parse(JSON.stringify(o));
const S = { mode:'magnet', dir:1, amp:1, lines:false, hand:false, touched:false, quiz:false, q:0, picked:{}, comps:copy(START), home:true, mis:null, turns:1, core:1 };
/* 星の記録（この端末の中だけ）。explored:しらべた画面、mission:できた・予想の当たり、quiz:正解した問題 */
const store = (() => {
  const d = { explored:{}, mission:[{},{},{},{}], quiz:[] };
  try { Object.assign(d, JSON.parse(localStorage.getItem('jikai.v1') || '{}')); } catch (e) {}
  return { d, save() { try { localStorage.setItem('jikai.v1', JSON.stringify(d)); } catch (e) {} } };
})();
let view = [-360,-240,720,480];

const mode = () => S.quiz ? Quiz.LIST[S.q].mode : S.mis ? Missions.LIST[S.mis.id].mode : S.mode;
const now = () => S.mis || S;                    // 電流の向きと大きさ。ミッションは、しらべると別に持つ
const cur = () => S.quiz ? Quiz.LIST[S.q].cur : mode() === 'magnet' ? 0 : now().dir*now().amp;
const comps = () => S.mis ? S.mis.comps : S.comps[S.mode];
const exploring = () => !S.quiz && !S.mis;
const boost = () => exploring() && mode() === 'coil' ? Field.boost(S.turns, S.core) : 1;   // 巻数・鉄しんは、しらべるのコイルだけ
const box = () => [view[0]-20, view[1]-20, view[0]+view[2]+20, view[1]+view[3]+20];
const t = (x, y, s, size=20, fill='#fff', extra='') => `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="${size}" font-weight="700" fill="${fill}" ${extra}>${s}</text>`;
const halo = 'paint-order="stroke" stroke="#123F3A" stroke-width="5"';
/* 図の中の字の大きさ。画面で12pxより小さくならないようにする */
const fs = size => { const w = $('desk').getBoundingClientRect().width; return w ? Math.max(size, Math.ceil(12.5*view[2]/w)) : size; };

/* ---------- 盤の大きさ（画面の形に合わせて、見える広さを決める） ---------- */
function fit() {
  const r = $('desk').getBoundingClientRect(); if (!r.width || !r.height) return;
  const a = r.width/r.height, tall = a < 1.1;
  const w = Math.max(tall ? (mode() === 'coil' ? 520 : 440) : 640, (tall ? 400 : 420)*a), h = w/a;
  view = [-w/2, -h/2, w, h];
  $('desk').setAttribute('viewBox', view.join(' '));
}

/* ---------- 絵 ---------- */
const arrowHead = (x, y, a, color, size=8) => `<path d="M${size} 0L${-size*.8} ${size*.8}L${-size*.8} ${-size*.8}Z" fill="${color}" transform="translate(${x} ${y}) rotate(${a*180/Math.PI})"/>`;
function linesSVG() {
  return Field.lines(mode(), cur(), box(), boost()).map(l => {
    const p = l.pts, d = 'M' + p.map(q => q[0].toFixed(1)+' '+q[1].toFixed(1)).join('L');
    /* 矢じりは、画面に見えている部分のまん中に */
    const seen = [];
    for (let i = 0; i < p.length-1; i++) if (Math.abs(p[i][0]) < view[2]/2-12 && Math.abs(p[i][1]) < view[3]/2-12) seen.push(i);
    let head = '';
    if (seen.length > 8) { const i = seen[Math.floor(seen.length*(mode() === 'wire' ? .12 : .5))];
      head = arrowHead(p[i][0], p[i][1], Math.atan2(p[i+1][1]-p[i][1], p[i+1][0]-p[i][0]), '#FFE9A8'); }
    return `<path d="${d}" fill="none" stroke="#FFE9A8" stroke-width="2.4" opacity=".85"/>${head}`;
  }).join('');
}
function magnetSVG() {
  const { hw, hh } = Field.MAGNET;
  return `<rect x="${-hw+5}" y="${-hh+7}" width="${hw*2}" height="${hh*2}" rx="6" fill="#000" opacity=".25"/>
    <rect x="${-hw}" y="${-hh}" width="${hw}" height="${hh*2}" fill="#E5484D"/><rect x="0" y="${-hh}" width="${hw}" height="${hh*2}" fill="#3D6BE0"/>
    <rect x="${-hw}" y="${-hh}" width="${hw*2}" height="${hh*2}" rx="3" fill="none" stroke="#101733" stroke-width="3"/>
    ${t(-hw+32,1,'N',32)}${t(hw-32,1,'S',32)}`;
}
/* 導線の切り口。i>0 ● / i<0 × / 0 なにもなし / null ？ */
function cut(x, y, i, r) {
  const s = i === null ? t(x, y+1, '？', r*1.3, '#101733') : i > 0 ? `<circle cx="${x}" cy="${y}" r="${r*.38}" fill="#101733"/>`
    : i < 0 ? `<path d="M${x-r*.5} ${y-r*.5}L${x+r*.5} ${y+r*.5}M${x+r*.5} ${y-r*.5}L${x-r*.5} ${y+r*.5}" stroke="#101733" stroke-width="${r*.22}" stroke-linecap="round"/>` : '';
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="#F4B35E" stroke="#101733" stroke-width="3"/>${s}`;
}
function wireSVG(unknown) {
  const i = unknown ? null : cur(), name = i === null ? '電流の向きは？' : !i ? '電流 0' : i > 0 ? '● 電流は手前に来る' : '× 電流は奥へ行く';
  return cut(0, 0, i, 22) + t(0, 26+fs(17), '導線', fs(17), '#fff', halo) + t(0, view[1]+2+fs(20), name, fs(20), '#FFE08A', halo);
}
function coilSVG(unknown) {
  const c = unknown ? 0 : cur(), R0 = Field.COIL.R, many = exploring() && S.turns === 2, core = exploring() && S.core === 2;
  const w = many ? drawnWires(c, Field.TURNS[2]) : Field.wires('coil', c), r = many ? 11 : 13;
  const top = w.filter((_,k) => k%2 === 0), bot = w.filter((_,k) => k%2 === 1);
  const seg = (a, b) => `M${a.x} ${a.y}L${b.x} ${b.y}`;
  let h = `<rect x="${top[0].x-14}" y="${-R0}" width="${bot[bot.length-1].x-top[0].x+28}" height="${R0*2}" rx="14" fill="#fff" opacity=".07"/>`;
  h += bot.slice(0,-1).map((b,k) => `<path d="M${b.x} ${b.y}L${top[k+1].x} ${top[k+1].y}" stroke="#F4B35E" stroke-width="4" stroke-dasharray="7 9" opacity=".45"/>`).join('');
  if (core) h += `<rect class="core" x="-170" y="-22" width="340" height="44" rx="6" fill="#8D96AC" stroke="#E7ECFA" stroke-width="2" opacity=".8"/>` + t(0, R0+16+fs(17), '鉄しん', fs(17), '#fff', halo);
  h += top.map((a,k) => `<path d="${seg(a,bot[k])}" fill="none" stroke="#101733" stroke-width="11" stroke-linecap="round"/><path d="${seg(a,bot[k])}" fill="none" stroke="#F4B35E" stroke-width="6" stroke-linecap="round"/>`).join('');
  /* 手前の導線の電流の向き（上のはしが●なら、下向き） */
  if (c) h += top.map((a,k) => { const from = c > 0 ? a : bot[k], to = c > 0 ? bot[k] : a;
    const f = .24;                                    // 中に置いた方位磁針と重ならない高さ
    return arrowHead(a.x+(bot[k].x-a.x)*f, -R0+2*R0*f, Math.atan2(to.y-from.y, to.x-from.x), '#fff', (Math.abs(c) > 1 ? 15 : 12) - (many ? 4 : 0)); }).join('');
  h += w.map(p => cut(p.x, p.y, p.i, r)).join('');
  if (exploring()) h += powerSVG();
  return h + (unknown ? t(0, view[1]+2+fs(20), '手前の導線（実線）の電流の向きは？', fs(20), '#FFE08A', halo) : '');
}
/* 図にかくだけの導線（はばはそのままで、巻数をふやす） */
function drawnWires(i, turns) {
  const { R } = Field.COIL, pitch = 308/(turns-.5), list = [];
  for (let k = 0; k < turns; k++) list.push({ x:-154+k*pitch, y:-R, i }, { x:-154+k*pitch+pitch/2, y:R, i:-i });
  return list;
}
/* 中の磁界の強さ（大きい棒）。電流の大きさ・巻数・鉄しんを、くらべる */
const METER = 180;
function powerSVG() {
  const f = fs(17), y = view[1]+8, x = -METER/2 + f*2.6, len = METER*Field.coilPower(cur(), boost());
  return `<g id="meter">` + t(x-f*2.6-8, y+8, '中の強さ', f, '#FFE08A', halo)
    + `<rect x="${x-3}" y="${y}" width="${METER+6}" height="16" rx="8" fill="#08102B" opacity=".8"/><rect class="level" x="${x}" y="${y+3}" width="${len.toFixed(1)}" height="10" rx="3" fill="#FFD45C"/></g>`;
}
/* 右手の使い方の矢印。しらべる画面で「右手で確かめる」を押した時だけ（ミッション・もんだいには出さない） */
const handOn = () => exploring() && S.hand && mode() !== 'magnet';
const HANDC = '#7FF0FF';
/* 文の位置。方位磁針はここをよける（allowed） */
function handLabels() {
  const f = fs(18), m = mode(), h = Field.hand(m, cur());
  if (m === 'wire') return !h ? [{ y:-(30+f), s:'電流を流すと使える' }]
    : [{ y:-(30+f), s:'親指＝' + h.thumb }, { y:HAND_R+14+f, s:'4本の指＝磁界の向き' }];
  const top = -(Field.COIL.R+18+f);
  return !h ? [{ y:top, s:'電流を流すと使える' }]
    : [{ y:top, s:'親指＝中の磁界の向き' }, { y:Field.COIL.R+26+f*2.2, s:'4本の指＝電流の向き' }];
}
const HAND_R = 100;                              // 導線のまわりの、丸い矢印の半径
const thick = (d, w) => `<path d="${d}" fill="none" stroke="#101733" stroke-width="${w+5}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${HANDC}" stroke-width="${w}" stroke-linecap="round"/>`;
const bigHead = (x, y, a, size) => `<path d="M${size} 0L${-size*.7} ${size}L${-size*.7} ${-size}Z" fill="${HANDC}" stroke="#101733" stroke-width="2.5" stroke-linejoin="round" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(a*180/Math.PI).toFixed(1)})"/>`;
function handSVG() {
  const m = mode(), h = Field.hand(m, cur()), f = fs(18);
  let s = '';
  if (h && m === 'wire') for (let k = 0; k < 4; k++) {                // 4本の指：丸い矢印
    const mid = Math.PI/4 + k*Math.PI/2, a0 = mid - h.turn*.55, a1 = mid + h.turn*.5;
    const P = a => [HAND_R*Math.cos(a), HAND_R*Math.sin(a)], [x0, y0] = P(a0), [x1, y1] = P(a1);
    s += `<g class="finger" data-turn="${h.turn}">` + thick(`M${x0.toFixed(1)} ${y0.toFixed(1)}A${HAND_R} ${HAND_R} 0 0 ${h.turn > 0 ? 1 : 0} ${x1.toFixed(1)} ${y1.toFixed(1)}`, 8)
      + bigHead(x1, y1, a1 + h.turn*Math.PI/2, 13) + '</g>';
  }
  if (h && m === 'coil') {
    const w = S.turns === 2 ? drawnWires(cur(), Field.TURNS[2]) : Field.wires('coil', cur()), n = w.length/2, R0 = Field.COIL.R;
    for (let k = 0; k < 4; k++) {                                     // 4本の指：手前の導線（実線）にそって
      const i = Math.round((k+.5)*n/4-.5), a = w[2*i], b = w[2*i+1], at = f => [a.x+(b.x-a.x)*f, a.y+(b.y-a.y)*f];
      const [from, to] = h.fingers > 0 ? [at(.1), at(.56)] : [at(.56), at(.1)];
      s += `<g class="finger" data-dir="${h.fingers}">` + thick(`M${from[0].toFixed(1)} ${from[1].toFixed(1)}L${to[0].toFixed(1)} ${to[1].toFixed(1)}`, 7)
        + bigHead(to[0], to[1], Math.atan2(to[1]-from[1], to[0]-from[0]), 12) + '</g>';
    }
    const y = R0*.56, d = h.thumb;                                    // 親指：コイルの中を通る太い矢印
    s += `<g class="thumb" data-dir="${d}">` + thick(`M${-d*140} ${y}L${d*118} ${y}`, 15) + bigHead(d*130, y, d > 0 ? 0 : Math.PI, 22) + '</g>';
  }
  return s + handLabels().map(l => t(0, l.y, l.s, f, HANDC, `class="hand-label" ${halo}`)).join('');
}
/* コイルの両はしの N・S。磁力線を出した時だけ */
function polesSVG() {
  const p = Field.poles(cur()); if (!p) return '';
  return Object.entries(p).map(([k, [x, y]]) => `<g class="pole" data-pole="${k}"><circle cx="${x}" cy="${y}" r="19" fill="${k === 'N' ? '#E5484D' : '#3D6BE0'}" stroke="#fff" stroke-width="3"/>${t(x, y+1, k, fs(24))}</g>`).join('');
}
function compassSVG(id) {
  return `<g class="cmp" data-i="${id}"><circle r="${R+8}" fill="transparent"/><circle cx="3" cy="5" r="${R}" fill="#000" opacity=".25"/>
    <circle class="face" r="${R}" fill="#FFFDF6" stroke="#8A93B5" stroke-width="4"/>
    <g class="power" display="none"><rect class="track" x="${-Field.BAR/2-2}" y="${R+7}" width="${Field.BAR+4}" height="11" rx="5.5" fill="#08102B" opacity=".75"/><rect class="bar" x="${-Field.BAR/2}" y="${R+9}" width="0" height="7" rx="2" fill="#FFD45C"/></g>
    <g class="needle"><path class="n" d="M${R-4} 0L0 -7L0 7Z" fill="#E5484D"/><path d="M${-R+4} 0L0 -7L0 7Z" fill="#aab3c9" stroke="#4C5578" stroke-width="1"/></g><circle r="3.5" fill="#101733"/></g>`;
}

const linesOn = () => S.quiz ? S.picked[S.q] !== undefined && S.lines : S.mis ? S.mis.done && S.mis.id !== 3 : S.lines;

/* ---------- 盤を描く ---------- */
function setNeedle(el, a) {
  const n = el.querySelector('.needle'), zero = a === null;
  let deg = zero ? -90 : a*180/Math.PI;
  if (n.dataset.deg !== undefined) { const old = +n.dataset.deg; deg = old + ((deg-old)%360 + 540)%360 - 180; }   // 近いほうへ回る
  n.dataset.deg = deg; n.style.transform = `rotate(${deg}deg)`;
  el.querySelector('.n').setAttribute('fill', zero ? '#8A93B5' : '#E5484D');
  el.querySelector('.face').setAttribute('stroke-dasharray', zero ? '5 5' : '');
}
/* 「磁界の強さ」の棒。導線・コイルで、磁力線をかくしている時だけ */
const showPower = () => !S.quiz && (S.mis ? S.mis.id === 3 : S.mode !== 'magnet' && !S.lines);
function setPower(el, [x, y]) {
  const g = el.querySelector('.power'), on = showPower();
  g.setAttribute('display', on ? 'inline' : 'none');
  if (!on) return;
  g.querySelector('.bar').setAttribute('width', Field.barLength(mode(), cur(), x, y, boost()).toFixed(1));
  const below = y + R + 20 <= view[1] + view[3];        // 下にはみ出す時は、針の上に出す
  g.setAttribute('transform', below ? '' : `translate(0 ${-2*R-25})`);
}
function placeComps() {
  const list = comps(), layer = $('cmps');
  list.forEach((saved, i) => {
    const p = allowed(saved);          // せまい画面では、画面の中へ寄せて見せる
    let el = layer.querySelector(`[data-i="${i}"]`);
    if (!el) { layer.insertAdjacentHTML('beforeend', compassSVG(i)); el = layer.lastElementChild; }
    el.setAttribute('transform', `translate(${p[0]} ${p[1]})`);
    setNeedle(el, Field.angle(mode(), cur(), p[0], p[1]));
    setPower(el, p);
  });
  [...layer.children].forEach(el => { if (+el.dataset.i >= list.length) el.remove(); });
}
let drawnKey = '';
function draw() {
  const m = mode(), q = S.quiz ? Quiz.LIST[S.q] : null, done = !!q && S.picked[S.q] !== undefined;
  const unknown = !!q && q.type === 'current' && !done;
  const showLines = linesOn();
  const key = q ? 'q'+S.q : S.mis ? 'm'+S.mis.id : m;
  if (drawnKey !== key) { fit(); $('desk').innerHTML = '<g id="lines" pointer-events="none"></g><g id="body" pointer-events="none"></g><g id="hand" pointer-events="none"></g><g id="cmps"></g>'; drawnKey = key; }
  $('lines').innerHTML = showLines ? linesSVG() : '';
  $('body').innerHTML = m === 'magnet' ? magnetSVG() : m === 'wire' ? wireSVG(unknown) : coilSVG(unknown) + (showLines ? polesSVG() : '');
  $('hand').innerHTML = handOn() ? handSVG() : '';
  if (!q) return placeComps();
  const [x, y] = q.at, layer = $('cmps');
  if (q.type === 'needle' && !done) { layer.innerHTML = `<g transform="translate(${x} ${y})"><circle r="${R}" fill="#FFD45C" stroke="#fff" stroke-width="4"/>${t(0,2,'？',30,'#101733')}</g>`; return; }
  if (!layer.querySelector('.cmp')) layer.innerHTML = compassSVG(0);
  const el = layer.querySelector('.cmp'); el.setAttribute('transform', `translate(${x} ${y})`); setNeedle(el, Field.angle(q.mode, q.cur, x, y));
}

/* 強さを変えた時、針がふるえて止まる。磁界が強いほど、速くふるえる（止まる向きは同じ） */
function shake() {
  if (mode() !== 'coil' || !cur() || window.matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const period = 900/Math.sqrt(Math.abs(cur())*boost()), swing = [30,-22,15,-9,4,0];
  document.querySelectorAll('#cmps .needle').forEach(n => {
    const deg = +n.dataset.deg;
    n.getAnimations().forEach(a => a.cancel());
    n.animate(swing.map(d => ({ transform:`rotate(${deg+d}deg)` })), { duration:period*(swing.length-1)/2, easing:'ease-in-out', id:'shake' });
  });
}

/* ---------- 文とキャラ（骨格の表のせりふ） ---------- */
const CHARA = {
  nagira:['nagira-kangei','なぎら'], point:['nagira-yubisashi','なぎら'], mage:['mage-b-kangaeru','魔法使いB'], fire:['fire-houijishin','火の精霊'], clip:['clip','なぎらと魔法使いB'], jishakun:['jishakun','ジシャクン'], ok:['nagira-ok','なぎら'],
};
let talking = '';
function say(who, text) {
  const key = who.join()+text; if (key === talking) return; talking = key;
  $('chara').innerHTML = `<div class="imgs">${who.map(w => { const [f, alt] = CHARA[w]; return `<span class="ch"><img class="${f}" src="chara/${f}.webp" alt="${alt}"></span>`; }).join('')}</div><p class="say">${text}</p>`;
}
function talk() {
  if (S.mis) return S.mis.done ? say(['ok'], 'できた！') : S.mis.pred === null ? say(['mage'], 'どうなると思う？') : say(['fire'], '針の向きを見て！');
  if (S.quiz) return Quiz.LIST[S.q].mode !== 'magnet' ? say(['point'], '右手を当ててみよう') : say(['point'], '磁石のN極とS極を見て');
  if (S.lines && S.mode !== 'wire' && (S.mode === 'magnet' || S.amp)) return say(['jishakun'], S.mode === 'coil' ? '外はNからSへ。中はSからNへ、ぐるっと1周' : 'N極から出て、S極に入るよ');
  if (S.touched) return say(['fire'], '針の向きを見て！');
  if (S.mode === 'magnet') return say(['clip'], 'ふれてないのに動いた？');
  say(['mage'], '魔法じゃないのに、なぜ動く？');
}
const TIP = {
  magnet:'磁石のまわりで、方位磁針の向きを調べよう',
  wire:'導線を真上から見ている。電流のまわりに、磁界はできる？',
  coil:'コイルを真上から見ている。中と外で、針の向きを調べよう',
};
const HAND = {
  wire:'右手の親指を電流の向きに合わせる（●は手前、×は奥）。にぎった4本の指の向きが、磁界の向き。これを右ねじの法則という',
  coil:'右手の4本の指を、手前の導線（実線）の矢印の向きに巻きつける。のばした親指の向きが、コイルの中の磁界の向き',
};
function note() {
  const m = mode(), showLines = linesOn(), coil = m === 'coil', free = exploring();
  const h = [];
  if (!S.quiz && m !== 'magnet' && !now().amp) h.push('<b>電流0：磁界はない</b>（実物の針は地球の磁界で北をさす。この画面では省いている）');
  else if (showLines || !(free && coil)) h.push('<b>磁力線は目に見えない、考えるための線</b>　地球の磁界は入れていない');
  if (showLines && (m === 'magnet' || cur() !== 0)) h.push('線の間がせまい所ほど、磁界が強い');
  if (showPower() && now().amp) h.push(free && coil ? '棒は磁界の強さ。強いほど、針は速くふるえて止まる' : '針の下の棒は、磁界の強さ。長さは目安で、実物の値ではない');
  if (coil) h.push('コイルを平らにかいた図。実線は手前、点線は向こう側');
  if (coil && free) h.push('強さは目安で、実物とは大きさがちがう');
  if (free) h.push('<span class="star-how">★は磁石・導線・コイルで、針や電流を動かすと付く</span>');
  $('note').innerHTML = h.join('<br>');
}
function render() {
  document.body.classList.toggle('home', S.home); $('home').hidden = !S.home;
  if (S.home) renderHome();
  const q = S.quiz ? Quiz.LIST[S.q] : null;
  document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', !S.quiz && b.dataset.mode === S.mode));
  $('quizBtn').textContent = S.quiz ? '調べるへ' : '問題へ';
  $('lab').hidden = S.quiz || !!S.mis; $('quiz').hidden = !S.quiz; $('mission').hidden = !S.mis; document.querySelector('.tools').hidden = S.quiz || !!S.mis;
  document.querySelector('.tabs').style.visibility = $('quizBtn').style.visibility = S.mis ? 'hidden' : '';
  $('curCard').hidden = S.mode === 'magnet'; $('coilCard').hidden = S.mode !== 'coil';
  document.querySelectorAll('[data-turns]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.turns === S.turns));
  document.querySelectorAll('[data-core]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.core === S.core));
  document.querySelectorAll('[data-amp]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.amp === S.amp));
  $('flipBtn').disabled = !S.amp;
  $('linesBtn').setAttribute('aria-pressed', S.lines); $('linesBtn').textContent = S.lines ? '磁力線をかくす' : '磁力線を見る';
  $('handBtn').hidden = S.mode === 'magnet'; $('handBtn').setAttribute('aria-pressed', S.hand);
  $('tip').textContent = q ? q.text : S.mis ? 'めあて：' + Missions.LIST[S.mis.id].goal : S.hand && S.mode !== 'magnet' ? HAND[S.mode] : TIP[S.mode];
  if (q) renderQuiz(q);
  document.body.classList.toggle('mission', !!S.mis);
  if (S.mis) renderMission(); else document.body.classList.remove('cleared');
  document.body.classList.toggle('answered', !!q && S.picked[S.q] !== undefined);
  note(); talk(); draw();
}
function renderQuiz(q) {
  const picked = S.picked[S.q], ans = Quiz.answer(q), done = picked !== undefined;
  $('qNo').textContent = `問題 ${S.q+1}／${Quiz.LIST.length}`;
  $('qNums').innerHTML = Quiz.LIST.map((x, i) => `<button data-qn="${i}" aria-pressed="${i === S.q}" aria-label="問題${i+1}${store.d.quiz[i] ? ' 星あり' : ''}">${i+1}<i class="${store.d.quiz[i] ? 'on' : ''}">${store.d.quiz[i] ? '★' : '☆'}</i></button>`).join('');
  const opts = q.type === 'needle' ? [['上','↑','上'],['下','↓','下'],['左','←','左'],['右','→','右']]
    : q.mode === 'coil' ? [['下向き','↓','下向き'],['上向き','↑','上向き']] : [['手前','●','手前に来る'],['奥','×','奥へ行く']];
  $('choices').className = 'choices' + (q.type === 'current' ? ' two' : '');
  $('choices').innerHTML = opts.map(([v, icon, label]) => `<button data-pick="${v}" ${done ? 'disabled' : ''} class="${done && v === ans ? 'ok' : done && v === picked ? 'ng' : ''}"><i>${icon}</i>${label}</button>`).join('');
  const right = Quiz.LIST.filter((x, i) => S.picked[i] === Quiz.answer(x)).length;
  $('result').innerHTML = !done ? '' : `<p class="verdict">${picked === ans ? '⭕ 正解！' : '✕ おしい。緑が正しい答え'}${S.q === Quiz.LIST.length-1 ? `<br>${Quiz.LIST.length}問中 ${right}問 正解` : ''}</p><p>${q.why}</p>
    <div class="after">${picked === ans ? '' : '<button class="act again" id="qAgain">もう一度</button>'}<button class="act" id="qLines">${S.lines ? '磁力線をかくす' : '磁力線で確かめる'}</button>
    <button class="act" id="qNext">${S.q < Quiz.LIST.length-1 ? '次の問題 ▶' : 'はじめから'}</button></div>`;
}

/* ---------- 方位磁針を置く・動かす ---------- */
function allowed([x, y]) {
  x = Math.max(view[0]+R+2, Math.min(view[0]+view[2]-R-2, x)); y = Math.max(view[1]+R+2, Math.min(view[1]+view[3]-R-2, y));
  const { hw, hh } = Field.MAGNET;
  if (mode() === 'magnet' && Field.inMagnet(x, y, R)) {      // 磁石の上には置かない（いちばん近い外へ）
    if (hw+R-Math.abs(x) < hh+R-Math.abs(y)) x = (x < 0 ? -1 : 1)*(hw+R); else y = (y < 0 ? -1 : 1)*(hh+R);
  }
  if (mode() === 'coil') for (const px of [-Field.COIL.end, Field.COIL.end]) {   // N・Sを書く所はあけておく
    const d = Math.hypot(x-px, y), min = 19 + R;
    if (d < min) { const a = d ? Math.atan2(y, x-px) : -Math.PI/2; x = px+Math.cos(a)*min; y = Math.sin(a)*min; }
  }
  const top = mode() === 'wire' ? { y:view[1]+6+fs(20)*1.5, half:fs(20)*6 }          // 「電流は手前に来る」の字
    : mode() === 'coil' && exploring() ? { y:view[1]+30, half:METER/2+fs(17)*3 } : null;   // 中の強さの棒
  if (top && Math.abs(x) < top.half+R && y-R < top.y) y = top.y+R;
  if (handOn()) for (const l of handLabels()) {                // 右手の説明の字は、横へよける
    const half = fs(18)*l.s.length/2;
    if (Math.abs(x) < half+R && Math.abs(y-l.y) < fs(18)/2+R) x = (x < 0 ? -1 : 1)*(half+R);
  }
  for (const w of Field.wires(mode(), 1)) {                   // 導線の上には置かない
    const d = Math.hypot(x-w.x, y-w.y), min = (mode() === 'wire' ? 22 : 13) + R;
    if (d < min) { const a = d ? Math.atan2(y-w.y, x-w.x) : -Math.PI/2; x = w.x+Math.cos(a)*min; y = w.y+Math.sin(a)*min; }
  }
  return [Math.round(x), Math.round(y)];
}
const toWorld = e => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform($('desk').getScreenCTM().inverse()); return [p.x, p.y]; };
let drag = null, down = null;
let fullTimer = null;
function notFull() { clearTimeout(fullTimer); $('addBtn').textContent = '1つ置く'; }
function full() {
  notFull(); $('addBtn').textContent = 'もう置けないよ'; Sound.play('ng');
  fullTimer = setTimeout(notFull, 2000);
}
function add(p) {
  const list = comps(); if (list.length >= 30) return full();
  list.push(allowed(p)); touch(); Sound.play('place'); talk(); placeComps(); judge();
}
/* 指で動かした・電流を変えた。しらべる画面なら、その画面の星 */
function touch() {
  S.touched = true;
  if (exploring() && !S.home && !store.d.explored[S.mode]) gain(() => { store.d.explored[S.mode] = true; });
}
const locked = () => S.quiz || S.home || (!!S.mis && S.mis.pred === null);   // ミッションは、予想してから動かす
$('desk').addEventListener('pointerdown', e => {
  if (locked()) return;
  const el = e.target.closest('.cmp');
  if (el) { drag = +el.dataset.i; $('desk').setPointerCapture(e.pointerId); e.preventDefault(); }
  else down = [e.clientX, e.clientY];
});
$('desk').addEventListener('pointermove', e => { if (drag === null) return; comps()[drag] = allowed(toWorld(e)); touch(); talk(); placeComps(); });
$('desk').addEventListener('pointerup', e => {
  if (drag !== null) { drag = null; Sound.play('snap'); judge(); return; }
  if (down && !locked() && Math.hypot(e.clientX-down[0], e.clientY-down[1]) < 12) add(toWorld(e));
  down = null;
});
$('desk').addEventListener('pointercancel', () => { drag = down = null; });
$('addBtn').addEventListener('click', () => {
  /* あいている所を順にさがす */
  const spots = [...(S.mode === 'coil' ? [[0,0],[-56,0],[56,0]] : []), [0,-150],[0,150],[-200,0],[200,0],[-200,-120],[200,120],[200,-120],[-200,120],[-100,-150],[100,150],[100,-150],[-100,150]];
  const free = spots.map(allowed).find(s => S.comps[S.mode].every(p => Math.hypot(p[0]-s[0], p[1]-s[1]) > R*2));
  if (free) add(free); else full();
});

/* ---------- ボタン ---------- */
document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { notFull(); cancelClear(); S.quiz = false; S.mode = b.dataset.mode; S.mis = null; S.touched = false; S.lines = false; drawnKey = ''; Sound.play('tap'); render(); }));
$('quizBtn').addEventListener('click', () => { cancelClear(); S.quiz = !S.quiz; if (S.quiz) toNoStar(); S.lines = false; drawnKey = ''; Sound.play('tap'); render(); });
$('linesBtn').addEventListener('click', () => { S.lines = !S.lines; Sound.play('tap'); render(); });
$('handBtn').addEventListener('click', () => { S.hand = !S.hand; Sound.play('tap'); render(); });
$('clearBtn').addEventListener('click', () => { S.comps[S.mode] = []; notFull(); Sound.play('undo'); placeComps(); });
$('flipBtn').addEventListener('click', () => { S.dir = -S.dir; touch(); Sound.play('sw'); render(); });
document.querySelectorAll('[data-amp]').forEach(b => b.addEventListener('click', () => { S.amp = +b.dataset.amp; touch(); Sound.play('sw'); render(); shake(); }));
document.querySelectorAll('[data-turns],[data-core]').forEach(b => b.addEventListener('click', () => {
  if (b.dataset.turns) S.turns = +b.dataset.turns; else S.core = +b.dataset.core;
  touch(); Sound.play('sw'); render(); shake();
}));
$('quiz').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.qn) { cancelClear(); S.q = +b.dataset.qn; S.lines = false; Sound.play('tap'); }
  else if (b.dataset.pick) {
    S.picked[S.q] = b.dataset.pick;
    const right = b.dataset.pick === Quiz.answer(Quiz.LIST[S.q]); Sound.play(right ? 'ok' : 'ng');
    if (right && !store.d.quiz[S.q]) { confetti(); gain(() => { store.d.quiz[S.q] = true; }); }
  }
  else if (b.id === 'qAgain') { delete S.picked[S.q]; S.lines = false; Sound.play('undo'); }
  else if (b.id === 'qLines') S.lines = !S.lines;
  else if (b.id === 'qNext') { cancelClear(); if (S.q < Quiz.LIST.length-1) S.q++; else { S.q = 0; S.picked = {}; } S.lines = false; }
  render();
});
const soundLabel = () => { document.querySelectorAll('[data-sound]').forEach(b => { b.textContent = Sound.on ? '🔊 音あり' : '🔇 音なし'; }); };
document.querySelectorAll('[data-sound]').forEach(b => b.addEventListener('click', () => { Sound.toggle(); soundLabel(); })); soundLabel();
new ResizeObserver(() => { fit(); draw(); }).observe(document.querySelector('.deskwrap'));

/* ---------- 入口 ---------- */
const count = () => ({
  free:['magnet','wire','coil'].filter(m => store.d.explored[m]).length,
  mission:store.d.mission.reduce((s, m) => s + !!m.done + !!m.hit, 0),
  quiz:quizStars(),
});
const quizStars = () => Quiz.LIST.filter((_, i) => store.d.quiz[i]).length;
const TOTAL = () => ({ free:3, mission:Missions.LIST.length*2, quiz:Quiz.LIST.length });
function renderHome() {
  const c = count();
  Object.entries(TOTAL()).forEach(([k, n]) => document.querySelector(`[data-stars="${k}"]`).innerHTML = Array.from({length:n}, (_, i) => i < c[k] ? '★' : '<i>☆</i>').join(''));
}
function goHome() { closeOverlay(); askWipe(false); notFull(); S.home = true; S.quiz = false; S.mis = null; S.lines = false; drawnKey = ''; render(); }
function openFrom(k) {
  cancelClear(); askWipe(false);
  S.home = false; S.quiz = k === 'quiz'; S.lines = false; S.touched = false; drawnKey = '';
  S.mis = k === 'mission' ? Missions.start(Math.max(0, store.d.mission.findIndex(m => !m.done))) : null;
  if (k === 'quiz') toNoStar();
  render();
}

/* もんだいを開いた時は、星のない問題の、いちばん前から（前のまちがった答えは消す） */
function toNoStar() {
  const i = Quiz.LIST.findIndex((_, i) => !store.d.quiz[i]);
  S.q = Math.max(0, i); if (i >= 0) delete S.picked[i];
}

/* ---------- 星を消す（聞いてから） ---------- */
function askWipe(on) { $('wipeBtn').hidden = on; $('wipeAsk').hidden = !on; }
$('wipeBtn').addEventListener('click', () => { Sound.play('tap'); askWipe(true); $('wipeAsk').scrollIntoView({ block:'nearest' }); });
$('wipeNo').addEventListener('click', () => { Sound.play('tap'); askWipe(false); });
$('wipeYes').addEventListener('click', () => {
  cancelClear(); Object.assign(store.d, { explored:{}, mission:[{},{},{},{}], quiz:[] }); store.save();
  S.picked = {}; S.q = 0; Sound.play('undo'); askWipe(false); renderHome();
});

/* ---------- ミッション：予想 → 動かす → できた ---------- */
const starPair = m => `${m.done ? '★' : '☆'}${m.hit ? '★' : '☆'}`;
function renderMission() {
  const M = S.mis, def = Missions.LIST[M.id], label = v => def.opts.find(o => o[0] === v)[1], hit = M.pred === def.answer();
  $('mNums').innerHTML = Missions.LIST.map((x, i) => `<button data-mn="${i}" aria-pressed="${i === M.id}" aria-label="ミッション${i+1} ${x.name}">${i+1} ${x.name}<i>${starPair(store.d.mission[i])}</i></button>`).join('');
  $('mAsk').hidden = M.pred !== null; $('mDo').hidden = M.pred === null;
  document.body.classList.toggle('cleared', M.done);
  $('mAsk').innerHTML = `<h2>予想しよう</h2><p class="q">${def.ask}</p>` + def.opts.map(([v, s]) => `<button class="opt" data-pred="${v}">${s}</button>`).join('');
  if (M.pred === null) return;
  $('mPred').innerHTML = `予想：<b>${label(M.pred)}</b>`;
  $('mCur').hidden = def.mode === 'magnet';
  $('mCur').querySelectorAll('[data-mamp]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.mamp === M.amp));
  $('mFlip').disabled = !M.amp;
  $('mHow').hidden = M.done; $('mHow').textContent = def.mode === 'magnet' ? '図をタッチして針を置く。指で動かせる。' : '針は、指で動かせる。';
  $('mDone').hidden = !M.done;
  $('mDone').innerHTML = !M.done ? '' : `<p class="verdict">★ できた！${hit ? '<br>★ 予想も当たり！' : ''}</p><p class="why">${hit ? '' : '予想はちがったけれど、たしかめて分かった。'}${def.why()}</p>`;
  $('mClear').hidden = def.mode !== 'magnet' || M.done;
  $('mNext').hidden = !M.done; $('mNext').textContent = M.id < Missions.LIST.length-1 ? '次のミッション ▶' : 'ホームへ';
  $('mission').classList.toggle('done', M.done);
}
/* 全部できた時の窓は、最後の答えの3秒後。その前に別の画面や番号へ移ったら、出さない */
let timer = null;
const cancelClear = () => clearTimeout(timer);
const fullFlags = () => { const c = count(), n = TOTAL(); return { mission:store.d.mission.every(m => m.done), quiz:c.quiz === n.quiz, all:Object.keys(n).every(k => c[k] === n[k]) }; };
function gain(change) {
  const before = fullFlags(); change(); store.save(); const after = fullFlags();
  const k = ['all','mission','quiz'].find(k => after[k] && !before[k]);
  if (k) { cancelClear(); timer = setTimeout(() => showClear(k), 3000); }
}
function judge() {
  const M = S.mis; if (!M || M.done || M.pred === null) return;
  const def = Missions.LIST[M.id];
  if (!def.check({ dir:M.dir, amp:M.amp, comps:M.comps.map(allowed) })) return;
  M.done = true;
  const rec = store.d.mission[M.id];
  gain(() => { rec.done = true; rec.hit = rec.hit || M.pred === def.answer(); });
  Sound.play('ok'); confetti(); render();
  $('mDone').scrollIntoView({ block:'nearest' });
}
function startMission(i) { cancelClear(); S.mis = Missions.start(i); notFull(); drawnKey = ''; render(); $('mission').scrollTop = 0; }
$('mission').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset, M = S.mis;
  if (d.mn) { Sound.play('tap'); startMission(+d.mn); }
  else if (d.pred) { M.pred = d.pred; Sound.play('snap'); render(); judge(); }
  else if (b.id === 'mFlip') { M.dir = -M.dir; Sound.play('sw'); render(); judge(); }
  else if (d.mamp !== undefined) { M.amp = +d.mamp; Sound.play('sw'); render(); judge(); }
  else if (b.id === 'mClear') { M.comps = []; Sound.play('undo'); placeComps(); }
  else if (b.id === 'mRetry') { Sound.play('undo'); startMission(M.id); }
  else if (b.id === 'mNext') { Sound.play('tap'); if (M.id < Missions.LIST.length-1) startMission(M.id+1); else goHome(); }
});

/* ---------- クリアの画面と紙ふぶき（オームラボと同じ見せ方） ---------- */
function showClear(k) {
  Sound.play('clear'); confetti(2);
  $('overlay').innerHTML = `<div class="win" role="dialog" aria-modal="true"><div class="medal">🏅</div><h2>${k === 'all' ? '磁界ラボ 完全クリア！' : k === 'mission' ? 'ミッション クリア！' : '問題マスター！'}</h2>
    <div class="party"><img src="chara/mage-b.webp" alt="魔法使いB"><img src="chara/nagira-ok.webp" alt="なぎら"></div>
    <button class="go" data-close="home">ホームへ</button><button class="go" data-close="">このまま見る</button></div>`;
  $('overlay').hidden = false;
}
function closeOverlay() { cancelClear(); $('overlay').hidden = true; }
$('overlay').addEventListener('click', e => {
  const b = e.target.closest('[data-close]');
  if (b) { closeOverlay(); if (b.dataset.close === 'home') goHome(); } else if (e.target === $('overlay')) closeOverlay();
});
function confetti(rounds=1) {
  if (window.matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const cv = $('confetti'), g = cv.getContext('2d'), w = cv.width = innerWidth, h = cv.height = innerHeight;
  const bits = Array.from({length:100*rounds}, () => ({ x:w/2+(Math.random()-.5)*200, y:h*0.45, vx:(Math.random()-.5)*16, vy:-Math.random()*16-4, r:Math.random()*7+5, c:['#FFD45C','#5B7CFA','#2FD39A','#FF5A6E','#fff'][Math.random()*5|0], a:Math.random()*6 }));
  const t0 = performance.now();
  (function step(now) {
    g.clearRect(0,0,w,h); if (now-t0 > 2000) return;
    bits.forEach(b => { b.vy += 0.45; b.vx *= 0.98; b.x += b.vx; b.y += b.vy; b.a += 0.2; g.save(); g.translate(b.x,b.y); g.rotate(b.a); g.fillStyle = b.c; g.fillRect(-b.r/2,-b.r/4,b.r,b.r/2); g.restore(); });
    requestAnimationFrame(step);
  })(t0);
}
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { Sound.play('tap'); openFrom(b.dataset.go); }));
$('homeBtn').addEventListener('click', () => { Sound.play('tap'); goHome(); });

/* 確認用：#m=coil&lines=1&amp=2&dir=-1、#quiz=2&pick=上、#mission=3。何もなければ入口 */
{ const h = new URLSearchParams(location.hash.slice(1));
  S.home = !(h.get('m') || h.get('quiz') || h.get('mission'));
  if (h.get('mission')) S.mis = Missions.start(+h.get('mission')-1);
  if (h.get('m')) S.mode = h.get('m');
  if (h.get('lines')) S.lines = true;
  if (h.get('amp') !== null) S.amp = +h.get('amp');
  if (h.get('dir')) S.dir = +h.get('dir');
  if (h.get('quiz')) { S.quiz = true; S.q = +h.get('quiz')-1; if (h.get('pick')) S.picked[S.q] = h.get('pick'); }
}
render(); fit(); draw();
