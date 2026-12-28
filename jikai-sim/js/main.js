'use strict';
/* 画面と操作。針の向きと磁力線は、すべて Field の計算から */
const $ = id => document.getElementById(id);
const R = 26;                                    // 方位磁針の半径
const START = { magnet:[[-70,-105]], wire:[[125,-55]], coil:[[215,-75]] };
const copy = o => JSON.parse(JSON.stringify(o));
const S = { mode:'magnet', dir:1, amp:1, lines:false, hand:false, touched:false, quiz:false, q:0, picked:{}, comps:copy(START) };
let view = [-360,-240,720,480];

const cur = () => S.quiz ? Quiz.LIST[S.q].cur : S.mode === 'magnet' ? 0 : S.dir*S.amp;
const mode = () => S.quiz ? Quiz.LIST[S.q].mode : S.mode;
const box = () => [view[0]-20, view[1]-20, view[0]+view[2]+20, view[1]+view[3]+20];
const t = (x, y, s, size=20, fill='#fff', extra='') => `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="${size}" font-weight="700" fill="${fill}" ${extra}>${s}</text>`;
const halo = 'paint-order="stroke" stroke="#123F3A" stroke-width="5"';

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
  return Field.lines(mode(), cur(), box()).map(l => {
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
  return cut(0, 0, i, 22) + t(0, 44, '導線', 17, '#fff', halo) + t(0, view[1]+22, name, 20, '#FFE08A', halo);
}
function coilSVG(unknown) {
  const c = unknown ? 0 : cur(), w = Field.wires('coil', c), R0 = Field.COIL.R;
  const top = w.filter((_,k) => k%2 === 0), bot = w.filter((_,k) => k%2 === 1);
  const seg = (a, b) => `M${a.x} ${a.y}L${b.x} ${b.y}`;
  let h = `<rect x="${top[0].x-14}" y="${-R0}" width="${bot[bot.length-1].x-top[0].x+28}" height="${R0*2}" rx="14" fill="#fff" opacity=".07"/>`;
  h += bot.slice(0,-1).map((b,k) => `<path d="M${b.x} ${b.y}L${top[k+1].x} ${top[k+1].y}" stroke="#F4B35E" stroke-width="4" stroke-dasharray="7 9" opacity=".45"/>`).join('');
  h += top.map((a,k) => `<path d="${seg(a,bot[k])}" fill="none" stroke="#101733" stroke-width="11" stroke-linecap="round"/><path d="${seg(a,bot[k])}" fill="none" stroke="#F4B35E" stroke-width="6" stroke-linecap="round"/>`).join('');
  /* 手前の導線の電流の向き（上のはしが●なら、下向き） */
  if (c) h += top.map((a,k) => { const from = c > 0 ? a : bot[k], to = c > 0 ? bot[k] : a;
    const f = .24;                                    // 中に置いた方位磁針と重ならない高さ
    return arrowHead(a.x+(bot[k].x-a.x)*f, -R0+2*R0*f, Math.atan2(to.y-from.y, to.x-from.x), '#fff', Math.abs(c) > 1 ? 15 : 12); }).join('');
  h += w.map(p => cut(p.x, p.y, p.i, 13)).join('');
  return h + (unknown ? t(0, view[1]+22, '手前の導線（実線）の電流の向きは？', 20, '#FFE08A', halo) : '');
}
/* コイルの両はしの N・S。磁力線を出した時だけ */
function polesSVG() {
  const p = Field.poles(cur()); if (!p) return '';
  return Object.entries(p).map(([k, [x, y]]) => `<g class="pole" data-pole="${k}"><circle cx="${x}" cy="${y}" r="19" fill="${k === 'N' ? '#E5484D' : '#3D6BE0'}" stroke="#fff" stroke-width="3"/>${t(x, y+1, k, 24)}</g>`).join('');
}
function compassSVG(id) {
  return `<g class="cmp" data-i="${id}"><circle r="${R+8}" fill="transparent"/><circle cx="3" cy="5" r="${R}" fill="#000" opacity=".25"/>
    <circle class="face" r="${R}" fill="#FFFDF6" stroke="#8A93B5" stroke-width="4"/>
    <g class="power" display="none"><rect class="track" x="${-Field.BAR/2-2}" y="${R+7}" width="${Field.BAR+4}" height="11" rx="5.5" fill="#08102B" opacity=".75"/><rect class="bar" x="${-Field.BAR/2}" y="${R+9}" width="0" height="7" rx="2" fill="#FFD45C"/></g>
    <g class="needle"><path class="n" d="M${R-4} 0L0 -7L0 7Z" fill="#E5484D"/><path d="M${-R+4} 0L0 -7L0 7Z" fill="#aab3c9" stroke="#4C5578" stroke-width="1"/></g><circle r="3.5" fill="#101733"/></g>`;
}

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
const showPower = () => !S.quiz && S.mode !== 'magnet' && !S.lines;
function setPower(el, [x, y]) {
  const g = el.querySelector('.power'), on = showPower();
  g.setAttribute('display', on ? 'inline' : 'none');
  if (!on) return;
  g.querySelector('.bar').setAttribute('width', Field.barLength(mode(), cur(), x, y).toFixed(1));
  const below = y + R + 20 <= view[1] + view[3];        // 下にはみ出す時は、針の上に出す
  g.setAttribute('transform', below ? '' : `translate(0 ${-2*R-25})`);
}
function placeComps() {
  const list = S.comps[S.mode], layer = $('cmps');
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
  const showLines = q ? done && S.lines : S.lines;
  const key = q ? 'q'+S.q : m;
  if (drawnKey !== key) { fit(); $('desk').innerHTML = '<g id="lines" pointer-events="none"></g><g id="body" pointer-events="none"></g><g id="cmps"></g>'; drawnKey = key; }
  $('lines').innerHTML = showLines ? linesSVG() : '';
  $('body').innerHTML = m === 'magnet' ? magnetSVG() : m === 'wire' ? wireSVG(unknown) : coilSVG(unknown) + (showLines ? polesSVG() : '');
  if (!q) return placeComps();
  const [x, y] = q.at, layer = $('cmps');
  if (q.type === 'needle' && !done) { layer.innerHTML = `<g transform="translate(${x} ${y})"><circle r="${R}" fill="#FFD45C" stroke="#fff" stroke-width="4"/>${t(0,2,'？',30,'#101733')}</g>`; return; }
  if (!layer.querySelector('.cmp')) layer.innerHTML = compassSVG(0);
  const el = layer.querySelector('.cmp'); el.setAttribute('transform', `translate(${x} ${y})`); setNeedle(el, Field.angle(q.mode, q.cur, x, y));
}

/* ---------- 文とキャラ（骨格の表のせりふ） ---------- */
const CHARA = {
  nagira:['nagira-kangei','なぎら'], point:['nagira-yubisashi','なぎら'], mage:['mage-b-kangaeru','魔法使いB'], fire:['fire-houijishin','火の精霊'], clip:['clip','なぎらと魔法使いB'], jishakun:['jishakun','ジシャクン'],
};
let talking = '';
function say(who, text) {
  const key = who.join()+text; if (key === talking) return; talking = key;
  $('chara').innerHTML = `<div class="imgs">${who.map(w => { const [f, alt] = CHARA[w]; return `<span class="ch"><img class="${f}" src="chara/${f}.webp" alt="${alt}"></span>`; }).join('')}</div><p class="say">${text}</p>`;
}
function talk() {
  if (S.quiz) return Quiz.LIST[S.q].mode !== 'magnet' ? say(['point'], '右手を当ててみよう') : say(['point'], '磁石のN極とS極を見て');
  if (S.lines && S.mode !== 'wire' && (S.mode === 'magnet' || S.amp)) return say(['jishakun'], 'N極から出て、S極に入るよ');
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
  wire:'右手の親指を電流の向きに合わせる（●は手前、×は奥）。にぎった4本の指の向きが、磁界の向き',
  coil:'右手の4本の指を、手前の導線（実線）の矢印の向きに巻きつける。のばした親指の向きが、コイルの中の磁界の向き',
};
function note() {
  const m = mode(), showLines = S.quiz ? S.picked[S.q] !== undefined && S.lines : S.lines;
  let h = '<b>磁力線は目に見えない、考えるための線</b>　地球の磁界は入れていない';
  if (!S.quiz && m !== 'magnet' && !S.amp) h = '<b>電流0：磁界はない</b>（実物の針は地球の磁界で北をさす。この画面では省いている）';
  if (showLines && cur() !== 0 || showLines && m === 'magnet') h += '<br>線の間がせまい所ほど、磁界が強い';
  if (showPower() && S.amp) h += '<br>針の下の棒は、磁界の強さ。長さは目安で、実物の値ではない';
  if (m === 'coil') h += '<br>コイルを平らにかいた図。実線は手前、点線は向こう側';
  $('note').innerHTML = h;
}
function render() {
  const q = S.quiz ? Quiz.LIST[S.q] : null;
  document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', !S.quiz && b.dataset.mode === S.mode));
  $('quizBtn').textContent = S.quiz ? '調べるへ' : '問題へ';
  $('lab').hidden = S.quiz; $('quiz').hidden = !S.quiz; document.querySelector('.tools').hidden = S.quiz;
  $('curCard').hidden = S.mode === 'magnet';
  document.querySelectorAll('[data-amp]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.amp === S.amp));
  $('flipBtn').disabled = !S.amp;
  $('linesBtn').setAttribute('aria-pressed', S.lines); $('linesBtn').textContent = S.lines ? '磁力線をかくす' : '磁力線を見る';
  $('handBtn').hidden = S.mode === 'magnet'; $('handBtn').setAttribute('aria-pressed', S.hand);
  $('tip').textContent = q ? q.text : S.hand && S.mode !== 'magnet' ? HAND[S.mode] : TIP[S.mode];
  if (q) renderQuiz(q);
  note(); talk(); draw();
}
function renderQuiz(q) {
  const picked = S.picked[S.q], ans = Quiz.answer(q), done = picked !== undefined;
  $('qNo').textContent = `問題 ${S.q+1}／${Quiz.LIST.length}`;
  const opts = q.type === 'needle' ? [['上','↑','上'],['下','↓','下'],['左','←','左'],['右','→','右']]
    : q.mode === 'coil' ? [['下向き','↓','下向き'],['上向き','↑','上向き']] : [['手前','●','手前に来る'],['奥','×','奥へ行く']];
  $('choices').className = 'choices' + (q.type === 'current' ? ' two' : '');
  $('choices').innerHTML = opts.map(([v, icon, label]) => `<button data-pick="${v}" ${done ? 'disabled' : ''} class="${done && v === ans ? 'ok' : done && v === picked ? 'ng' : ''}"><i>${icon}</i>${label}</button>`).join('');
  const right = Quiz.LIST.filter((x, i) => S.picked[i] === Quiz.answer(x)).length;
  $('result').innerHTML = !done ? '' : `<p class="verdict">${picked === ans ? '⭕ 正解！' : '✕ おしい。緑が正しい答え'}${S.q === Quiz.LIST.length-1 ? `<br>${Quiz.LIST.length}問中 ${right}問 正解` : ''}</p><p>${q.why}</p>
    <div class="after"><button class="act" id="qLines">${S.lines ? '磁力線をかくす' : '磁力線で確かめる'}</button>
    <button class="act" id="qNext">${S.q < Quiz.LIST.length-1 ? '次の問題 ▶' : 'はじめから'}</button></div>`;
}

/* ---------- 方位磁針を置く・動かす ---------- */
function allowed([x, y]) {
  x = Math.max(view[0]+R+2, Math.min(view[0]+view[2]-R-2, x)); y = Math.max(view[1]+R+2, Math.min(view[1]+view[3]-R-2, y));
  const { hw, hh } = Field.MAGNET;
  if (S.mode === 'magnet' && Field.inMagnet(x, y, R)) {      // 磁石の上には置かない（いちばん近い外へ）
    if (hw+R-Math.abs(x) < hh+R-Math.abs(y)) x = (x < 0 ? -1 : 1)*(hw+R); else y = (y < 0 ? -1 : 1)*(hh+R);
  }
  if (S.mode === 'coil') for (const px of [-Field.COIL.end, Field.COIL.end]) {   // N・Sを書く所はあけておく
    const d = Math.hypot(x-px, y), min = 19 + R;
    if (d < min) { const a = d ? Math.atan2(y, x-px) : -Math.PI/2; x = px+Math.cos(a)*min; y = Math.sin(a)*min; }
  }
  for (const w of Field.wires(S.mode, 1)) {                   // 導線の上には置かない
    const d = Math.hypot(x-w.x, y-w.y), min = (S.mode === 'wire' ? 22 : 13) + R;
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
  const list = S.comps[S.mode]; if (list.length >= 30) return full();
  list.push(allowed(p)); S.touched = true; Sound.play('place'); talk(); placeComps();
}
$('desk').addEventListener('pointerdown', e => {
  if (S.quiz) return;
  const el = e.target.closest('.cmp');
  if (el) { drag = +el.dataset.i; $('desk').setPointerCapture(e.pointerId); e.preventDefault(); }
  else down = [e.clientX, e.clientY];
});
$('desk').addEventListener('pointermove', e => { if (drag === null) return; S.comps[S.mode][drag] = allowed(toWorld(e)); S.touched = true; talk(); placeComps(); });
$('desk').addEventListener('pointerup', e => {
  if (drag !== null) { drag = null; Sound.play('snap'); return; }
  if (down && !S.quiz && Math.hypot(e.clientX-down[0], e.clientY-down[1]) < 12) add(toWorld(e));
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
document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { notFull(); S.quiz = false; S.mode = b.dataset.mode; S.touched = false; S.lines = false; drawnKey = ''; Sound.play('tap'); render(); }));
$('quizBtn').addEventListener('click', () => { S.quiz = !S.quiz; S.lines = false; drawnKey = ''; Sound.play('tap'); render(); });
$('linesBtn').addEventListener('click', () => { S.lines = !S.lines; Sound.play('tap'); render(); });
$('handBtn').addEventListener('click', () => { S.hand = !S.hand; Sound.play('tap'); render(); });
$('clearBtn').addEventListener('click', () => { S.comps[S.mode] = []; notFull(); Sound.play('undo'); placeComps(); });
$('flipBtn').addEventListener('click', () => { S.dir = -S.dir; S.touched = true; Sound.play('sw'); render(); });
document.querySelectorAll('[data-amp]').forEach(b => b.addEventListener('click', () => { S.amp = +b.dataset.amp; S.touched = true; Sound.play('sw'); render(); }));
$('quiz').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.pick) { S.picked[S.q] = b.dataset.pick; Sound.play(b.dataset.pick === Quiz.answer(Quiz.LIST[S.q]) ? 'ok' : 'ng'); }
  else if (b.id === 'qLines') S.lines = !S.lines;
  else if (b.id === 'qNext') { if (S.q < Quiz.LIST.length-1) S.q++; else { S.q = 0; S.picked = {}; } S.lines = false; }
  render();
});
const soundLabel = () => { $('soundBtn').textContent = Sound.on ? '🔊 音あり' : '🔇 音なし'; };
$('soundBtn').addEventListener('click', () => { Sound.toggle(); soundLabel(); }); soundLabel();
new ResizeObserver(() => { fit(); draw(); }).observe(document.querySelector('.deskwrap'));

/* 確認用：#m=coil&lines=1&amp=2&dir=-1、#quiz=2&pick=上 */
{ const h = new URLSearchParams(location.hash.slice(1));
  if (h.get('m')) S.mode = h.get('m');
  if (h.get('lines')) S.lines = true;
  if (h.get('amp') !== null) S.amp = +h.get('amp');
  if (h.get('dir')) S.dir = +h.get('dir');
  if (h.get('quiz')) { S.quiz = true; S.q = +h.get('quiz')-1; if (h.get('pick')) S.picked[S.q] = h.get('pick'); }
}
render(); fit(); draw();
