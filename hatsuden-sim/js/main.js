'use strict';
/* 画面と操作。針・波形・発光ダイオード・矢印は、すべて Physics の起電力から */
const $ = id => document.getElementById(id);
const P = Physics, R = P.COIL.R, H = P.COIL.H, ML = P.MAGNET.L, MW = P.MAGNET.W;
const INK = '#101733';
/* スマホ縦は図がせまいので、小さい字を大きくする（どれも12px以上で出る） */
const PHONE = matchMedia('(max-width:600px) and (orientation:portrait)');
const fz = (n, min=24) => PHONE.matches ? Math.max(n, min) : n;
const t = (x, y, s, size=20, fill='#fff', extra='') => `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="${size}" font-weight="700" fill="${fill}" ${extra}>${s}</text>`;
const halo = 'paint-order="stroke" stroke="#123F3A" stroke-width="5"';
const head = (x, y, deg, color='#FFE066', s=11) => `<path d="M${s} 0L${-s*.8} ${s*.8}L${-s*.8} ${-s*.8}Z" fill="${color}" stroke="${INK}" stroke-width="2" transform="translate(${x} ${y}) rotate(${deg})"/>`;

/* 学校のコイルは、巻き方やつなぎ方で針の向きが変わる（第28時ナビと同じ言葉） */
const REAL_NOTE = '実物では、針の向きが逆になることがある。自分の結果と比べよう';
const S = { mode:'coil', pole:'N', turns:250, y:P.TRAVEL.top, speed:0, theta:0, quiz:false, q:0, picked:{}, moved:false,
  swung:false, induced:false, spun:0, stepping:false, back:null, mission:null, chal:false };   // swung/induced＝磁石を動かし終わったか、spun＝回した角度
let auto = null;                       // { T, t }
let play = null;                       // 問題の答えの動き { from, to, t }
let prevY = S.y, e = 0, shownDeg = 0, hi = 0, lo = 0, dragging = null, last = null, clock = 0;
let hist = [];                         // 波形 [時刻, 交流, 直流]
let waveStart = 0;                     // いまの波形をかき始めた時刻（左はしになる）

/* ---------- 検流計 ---------- */
function meterSVG(x, y, fs=16) {
  const ticks = [-60,-45,-30,-15,0,15,30,45,60].map(a => `<path d="M0 -78V${a ? -68 : -64}" stroke="${INK}" stroke-width="${a ? 2 : 4}" transform="rotate(${a})"/>`).join('');
  return `<g transform="translate(${x} ${y})">
    <rect x="-92" y="-108" width="184" height="178" rx="14" fill="#000" opacity=".25" transform="translate(5 7)"/>
    <rect x="-92" y="-108" width="184" height="178" rx="14" fill="#2B3557" stroke="#fff" stroke-width="3"/>
    <path d="M-80 16V-62Q0 -124 80 -62V16Z" fill="#FFFDF6"/>
    <g transform="translate(0 6)">${ticks}
      <path id="prevR" d="M0 -82L-6 -94L6 -94Z" fill="#C23B77" fill-opacity=".3" stroke="#C23B77" stroke-width="1.5" opacity="0"/><path id="prevL" d="M0 -82L-6 -94L6 -94Z" fill="#C23B77" fill-opacity=".3" stroke="#C23B77" stroke-width="1.5" opacity="0"/>
      <path id="peakR" d="M0 -82L-6 -94L6 -94Z" fill="#C23B77" opacity="0"/><path id="peakL" d="M0 -82L-6 -94L6 -94Z" fill="#C23B77" opacity="0"/>
      <g id="goal"></g>
      <path id="ghost" d="M-3 0L0 -74L3 0Z" fill="#D8334A" stroke="#D8334A" stroke-width="3" opacity="0"/>
      <path id="needle" d="M-3 0L0 -74L3 0Z" fill="#D8334A" stroke="#D8334A" stroke-width="2"/><circle r="6" fill="${INK}"/>
      <text id="qmark" x="0" y="-32" text-anchor="middle" font-size="34" font-weight="900" fill="${INK}"></text>
    </g>
    ${t(-54,-4,'左',fz(fs),INK)}${t(54,-4,'右',fz(fs),INK)}${t(0,-82,'0',fz(fs > 16 ? 20 : 16, fs > 16 ? 27 : 24),INK)}${t(0,34,'検流計',fs > 16 ? 26 : fz(19, 22))}
    <text id="ghostText" x="0" y="-126" text-anchor="middle" dominant-baseline="central" font-size="24" font-weight="900" fill="#FFB8C8" ${halo}></text>
    <circle cx="-36" cy="56" r="9" fill="#101733" stroke="#fff" stroke-width="3"/><circle cx="36" cy="56" r="9" fill="#E5484D" stroke="#fff" stroke-width="3"/>
    ${t(-60,55,'−',fz(24, 27))}${t(60,55,'＋',fz(24, 27))}</g>`;
}
function setNeedle(deg, hidden) {
  const n = $('needle'); if (!n) return;
  n.setAttribute('transform', `rotate(${deg.toFixed(2)})`); n.style.display = hidden ? 'none' : '';
  $('qmark').textContent = hidden ? '？' : '';
  /* 向きの問題は、答えた後、ふれた向きをうすい針と文で残す */
  const q = S.quiz ? Quiz.LIST[S.q] : null, show = !!q && q.type === 'dir' && !hidden, dir = show ? Quiz.answer(q) : '';
  $('ghost').setAttribute('transform', `rotate(${show ? ((dir === '右' ? 1 : -1)*Math.abs(Quiz.peakDeg(250, 'fast'))).toFixed(1) : 0})`);
  $('ghost').setAttribute('opacity', show ? .38 : 0);
  $('ghostText').textContent = show ? `${dir}にふれた` : S.chal ? ChalUI.resultText() : '';
  /* うすい▼＝前回のふれ（しらべる画面だけ） */
  for (const [id, v] of [['prevR', prevHi], ['prevL', prevLo]]) { const el = $(id); el.setAttribute('transform', `rotate(${v.toFixed(1)})`); el.setAttribute('opacity', !S.quiz && !S.chal && S.mission === null && S.mode === 'coil' && Math.abs(v) > 2 ? 1 : 0); }
  for (const [id, v] of [['peakR', hi], ['peakL', lo]]) { const el = $(id); el.setAttribute('transform', `rotate(${v.toFixed(1)})`); el.setAttribute('opacity', !hidden && S.mode === 'coil' && Math.abs(v) > 2 ? 1 : 0); }
}

/* ---------- 画面1：磁石とコイル（横から） ---------- */
function helix(turns) {                 // 手前の面は右→左へ下がる線、後ろの面は点線
  const n = turns === 500 ? 9 : 5, p = H/n, front = [], back = [];
  for (let k = 0; k < n; k++) {
    const y = -H/2 + k*p;
    front.push([[R, y], [-R, y+p/2]]);
    back.push([[-R, y+p/2], [R, y+p]]);
  }
  return { front, back };
}
const bend = a => a[0] > 0 ? 22 : -22;   // 手前はふくらんで下へ、後ろは上へ
const seg = ([a, b]) => `M${a[0]} ${a[1]}Q${(a[0]+b[0])/2} ${(a[1]+b[1])/2 + bend(a)} ${b[0]} ${b[1]}`;
const copper = (d, w=8) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w+4}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#F4B35E" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
function coilScene() {
  const { front, back } = helix(S.turns);
  /* A（上のはし）→ −端子、B（下のはし）→ ＋端子 */
  const leadA = `M${R} ${-H/2}H150V140H225V96`, leadB = `M${R} ${H/2}H130V166H297V96`;
  return `<g>${back.map(s => `<path d="${seg(s)}" fill="none" stroke="#B9813F" stroke-width="4" stroke-dasharray="9 7" opacity=".8"/>`).join('')}</g>
    ${copper(leadA, 6)}${copper(leadB, 6)}
    <g id="magnet"></g>
    <g>${front.map(s => copper(seg(s), S.turns === 500 ? 5 : 7)).join('')}</g>
    <g id="poles" style="pointer-events:none"></g>
    ${meterSVG(261, 40)}
    <g id="flow"></g>
    ${t(0, H/2+52, `コイル${S.turns}回`, 21, '#fff', halo)}`;
}
function magnetSVG() {
  const low = S.pole, up = low === 'N' ? 'S' : 'N', col = p => p === 'N' ? '#E5484D' : '#3D6BE0';
  return `<g transform="translate(0 ${S.y.toFixed(1)})">
    <rect x="${-MW/2}" y="${-ML/2}" width="${MW}" height="${ML/2}" fill="${col(up)}"/><rect x="${-MW/2}" y="0" width="${MW}" height="${ML/2}" fill="${col(low)}"/>
    <rect x="${-MW/2}" y="${-ML/2}" width="${MW}" height="${ML}" rx="4" fill="none" stroke="${INK}" stroke-width="3"/></g>`;
}
function poleSVG() {
  const low = S.pole, up = low === 'N' ? 'S' : 'N', edge = `paint-order="stroke" stroke="${INK}" stroke-width="6"`;
  return `<g transform="translate(0 ${S.y.toFixed(1)})">${t(0,-ML/2+28,up,30,'#fff',edge)}${t(0,ML/2-26,low,30,'#fff',edge)}</g>`;
}
function flowCoil() {
  const d = P.frontDir(e, 'vertical'); if (!d || Math.abs(shownDeg) < 1.5) return '';
  const { front } = helix(S.turns), a = d === 'left' ? 180 : 0, s = 7 + Math.min(8, Math.abs(shownDeg)/5);
  const mid = front.filter((_, i) => i % 2 === 0).map(([p, q]) => head(0, (p[1]+q[1])/2 + 11, a, '#FFE066', s)).join('');
  /* 外の導線。e>0 は、B（下）から＋端子へ入り、−端子から A（上）へもどる */
  const f = e > 0;
  return mid + head(214, 166, f ? 0 : 180) + head(150, 0, f ? -90 : 90);
}
function drawCoilStatic() {
  $('desk').setAttribute('viewBox', PHONE.matches ? '-126 -303 486 482' : '-130 -305 495 490');
  $('desk').setAttribute('aria-label', 'コイルと棒磁石と検流計を横から見た図。磁石は指で上下に動かせる');
  $('desk').innerHTML = coilScene();
  $('desk').classList.toggle('drag', !S.quiz && !S.chal);
  if (S.chal) ChalUI.goalMarks();
}

/* 問題「大きさ」の図：4つの条件を並べる。針は、答えた後に見せる */
function sizeScene(done) {
  return Quiz.CONDS.map(([label, turns, speed], i) => {
    const x = (i % 2)*250, y = Math.floor(i/2)*230, deg = Quiz.peakDeg(turns, speed), n = turns === 500 ? 9 : 5;
    const coil = Array.from({ length:n }, (_, k) => { const cy = 112 + k*60/(n-1); return copper(`M20 ${cy}Q62 ${cy+18} 104 ${cy}`, n > 5 ? 3 : 5); }).join('');
    const fast = speed === 'fast';
    return `<g transform="translate(${x-108} ${y-292})">
      <rect x="0" y="0" width="236" height="218" rx="14" fill="#fff" opacity=".07"/>
      ${t(118, 24, 'アイウエ'[i] + '　' + label, 21, '#FFE08A', halo)}
      <rect x="44" y="44" width="36" height="32" fill="#3D6BE0"/><rect x="44" y="76" width="36" height="32" fill="#E5484D"/><rect x="44" y="44" width="36" height="64" rx="3" fill="none" stroke="${INK}" stroke-width="3"/>${t(62, 93, 'N', 20)}
      <path d="M24 ${fast ? 40 : 66}V96" stroke="#FFE066" stroke-width="7" fill="none" stroke-linecap="round"/>${head(24, 100, 90, '#FFE066', 12)}
      ${coil}
      <g transform="translate(174 138)"><path d="M-50 12V-30Q0 -80 50 -30V12Z" fill="#FFFDF6" stroke="${INK}" stroke-width="3"/><path d="M0 -50V-42" stroke="${INK}" stroke-width="3"/>
        ${done ? `<path d="M-2.5 0L0 -46L2.5 0Z" fill="#D8334A" stroke="#D8334A" stroke-width="2" transform="rotate(${deg.toFixed(1)})"/><circle r="4" fill="${INK}"/>` : t(0, -18, '？', 30, INK)}
        ${t(0, 34, '検流計', fz(17, 21), '#fff', halo)}</g>
    </g>`;
  }).join('');
}
/* 問題「波形」の図：ア・イの2つ */
function waveQuizScene() {
  return Quiz.WAVES.map(([name, kind], i) => {
    const y = -185 + i*215;
    const d = Quiz.series(kind).map((v, k) => (k ? 'L' : 'M') + (-40 + k*2.3).toFixed(1) + ' ' + (y - v*70).toFixed(1)).join('');
    return `${t(-90, y, name, 40, '#FFE08A', halo)}<path d="M-40 ${y}H336M-40 ${y-85}V${y+85}" stroke="#fff" stroke-width="2" opacity=".6"/>
      ${t(-55, y-75, '＋', 22)}${t(-55, y+75, '−', 26)}${t(362, y, '時間', fz(18, 22), '#CFE8E2')}
      <path d="${d}" fill="none" stroke="#FFE066" stroke-width="6" stroke-linejoin="round"/>`;
  }).join('');
}
/* 問題「発光ダイオード」の図：①と②を逆向きに並べて、電源は「？」 */
function ledScene(done) {
  const led = (x, n) => `<g transform="translate(${x} 0)"><circle r="30" fill="${done ? (n === 1 ? '#FF6B5E' : '#41D98A') : '#33415F'}" stroke="#fff" stroke-width="3"/>
    <g transform="rotate(${n === 1 ? 90 : -90})" fill="none" stroke="#fff" stroke-width="4"><path d="M-22 0H-10M11 0H22"/><path d="M-10 -12L10 0L-10 12Z" fill="#fff"/><path d="M11 -13V13"/></g>
    ${t(48, 0, n === 1 ? '①' : '②', 28, '#fff', halo)}</g>`;
  return `${copper('M-80 -34V-80H110V80H-80V34', 6)}${copper('M20 -80V80', 6)}
    <rect x="-125" y="-34" width="90" height="68" rx="10" fill="#2B3557" stroke="#fff" stroke-width="3"/>${t(-80, -10, '電源', 24)}${t(-80, 18, '？', 26, '#FFD45C')}
    ${led(20, 1)}${led(110, 2)}${t(20, 112, '①②は逆向き', 22, '#fff', halo)}`;
}
/* 問題「周波数」の図：コンセント。数は答えた後に出す */
function hzScene(done) {
  return `${t(0, -100, '東日本のコンセント', 26, '#FFE08A', halo)}
    <rect x="-66" y="-66" width="132" height="132" rx="22" fill="#FFFDF6" stroke="${INK}" stroke-width="5"/>
    <rect x="-30" y="-28" width="12" height="56" rx="4" fill="${INK}"/><rect x="18" y="-22" width="12" height="44" rx="4" fill="${INK}"/>
    ${t(0, 104, done ? P.MAINS.east + 'Hz' : '？Hz', 40, '#fff', halo)}`;
}
const FIG = {
  size:{ box:'-118 -302 500 468', label:'4つの条件。コイルの巻数と、磁石を入れる速さ', draw:sizeScene },
  wave:{ box:'-130 -305 520 450', label:'2つの波形アとイ', draw:waveQuizScene },
  led:{ box:'-140 -125 320 260', label:'逆向きの発光ダイオード①②と、何かわからない電源', draw:ledScene },
  hz:{ box:'-140 -130 280 265', label:'東日本のコンセント', draw:hzScene },
};
function drawQuizFigure(q, done) {
  const f = FIG[q.type];
  $('desk').setAttribute('viewBox', f.box);
  $('desk').setAttribute('aria-label', f.label);
  $('desk').innerHTML = f.draw(done);
  $('desk').classList.remove('drag');
}
const still = () => S.quiz && Quiz.LIST[S.q].type in FIG;   // 図が動かない問題

/* ---------- 画面2：発電機と波形 ---------- */
const GEN = { n:6, x0:-40, p:30, r:66 };
function genScene() {
  const { n, x0, p, r } = GEN, front = [], back = [];
  for (let k = 0; k < n; k++) {         // 手前の面は上→下へ右下がり。A（左）→ −、B（右）→ ＋
    front.push(`M${x0+k*p} ${-r}L${x0+k*p+p/2} ${r}`);
    back.push(`M${x0+k*p+p/2} ${r}L${x0+(k+1)*p} ${-r}`);
  }
  const xe = x0 + n*p;
  return `${back.map(d => `<path d="${d}" fill="none" stroke="#E0A862" stroke-width="7" stroke-dasharray="12 6"/>`).join('')}
    ${copper(`M${x0} ${-r}H${x0-20}V112H254V86`, 6)}${copper(`M${xe} ${-r}H${xe+24}V-112H394V104H326V86`, 6)}
    ${front.map(d => copper(d, 7)).join('')}
    ${meterSVG(290, 30, 27)}
    <circle cx="-160" cy="0" r="70" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="6 8" opacity=".5"/>
    <g id="rotor"></g><g id="flow"></g>
    ${t(-160, 98, '回る磁石', fz(25, 26), '#fff', halo)}${t(50, 94, 'コイル', fz(25, 26), '#fff', halo)}
    <text id="stepMsg" x="40" y="-140" text-anchor="middle" dominant-baseline="central" font-size="27" font-weight="900" fill="#FFD45C" ${halo}></text>`;
}
function rotorSVG() {
  const a = S.theta*180/Math.PI;
  const lx = Math.cos(S.theta)*40, ly = Math.sin(S.theta)*40;
  return `<g transform="translate(-160 0)"><g transform="rotate(${a.toFixed(1)})">
      <rect x="0" y="-19" width="62" height="38" fill="#E5484D"/><rect x="-62" y="-19" width="62" height="38" fill="#3D6BE0"/><rect x="-62" y="-19" width="124" height="38" rx="4" fill="none" stroke="${INK}" stroke-width="3"/></g>
    ${t(lx, ly, 'N', fz(24, 27))}${t(-lx, -ly, 'S', fz(24, 27))}<circle r="6" fill="#fff" stroke="${INK}" stroke-width="3"/></g>`;
}
function flowGen() {
  const d = P.frontDir(e, 'horizontal'); if (!d || Math.abs(shownDeg) < 1.5) return '';
  const a = d === 'down' ? 90 : -90, s = 7 + Math.min(8, Math.abs(shownDeg)/5), f = e > 0;
  const { x0, p } = GEN;
  return [0, 2, 4].map(k => head(x0 + k*p + p/4, 0, a, '#FFE066', s)).join('') + head(130, 112, f ? 180 : 0) + head(394, 0, f ? 90 : -90);
}
function drawGenStatic() {
  $('desk').setAttribute('viewBox', '-240 -158 645 283');
  $('desk').setAttribute('aria-label', '回る磁石とコイルと検流計');
  $('desk').innerHTML = genScene();
  $('desk').classList.remove('drag');
  drawWaveStatic();
}

/* 波形の盤。大きさは画面の形に合わせる */
let W = { w:800, h:300 };
const WIN = 8;                          // 画面に出す秒数
function drawWaveStatic() {
  const r = $('wavewrap').getBoundingClientRect(); if (!r.width || !r.height) return;
  const h = 300, w = Math.max(520, h*r.width/r.height); W = { w, h };
  $('wave').setAttribute('viewBox', `0 0 ${w} ${h}`);
  const row = (y, name, subs, id) => `${t(58, y-28, name, 28, '#fff', halo)}${subs.map((s, i) => t(58, y + 6 + i*25, s, fz(20, 22), '#CFE8E2', halo)).join('')}
    ${ledSVG(144, y-28, 1, id+'1')}${ledSVG(144, y+28, 2, id+'2')}
    <path d="M196 ${y}H${w-14}" stroke="#fff" stroke-width="2" opacity=".55"/><path d="M196 ${y-62}V${y+62}" stroke="#fff" stroke-width="2" opacity=".55"/>
    ${t(216, y-54, '＋', fz(18, 22))}${t(216, y+54, '−', fz(20, 22))}${t(w-32, y+18, '時間', fz(15, 22), '#CFE8E2')}
    <path id="${id}ghost" fill="none" stroke="#FFE066" stroke-width="3" stroke-dasharray="7 6" opacity=".45"/>
    <path id="${id}line" fill="none" stroke="#FFE066" stroke-width="5" stroke-linejoin="round"/><circle id="${id}dot" r="7" fill="#FFE066" stroke="${INK}" stroke-width="2"/>`;
  $('wave').innerHTML = row(75, '直流', ['電池'], 'dc') + `<path d="M8 150H${w-8}" stroke="#fff" stroke-width="2" stroke-dasharray="6 8" opacity=".4"/>` + row(225, '交流', ['発電機・', 'コンセント'], 'ac');
}
/* 発光ダイオード。①は右向き、②は左向き（逆向きにつなぐ） */
function ledSVG(x, y, n, id) {
  const dir = n === 1 ? 1 : -1;
  return `<g transform="translate(${x} ${y})"><circle id="${id}" r="24" fill="#33415F" stroke="#fff" stroke-width="2"/>
    <g transform="scale(${dir} 1)" fill="none" stroke="#fff" stroke-width="3"><path d="M-18 0H-8M9 0H18"/><path d="M-8 -10L8 0L-8 10Z" fill="#fff"/><path d="M9 -11V11"/></g>${t(34, -14, n === 1 ? '①' : '②', fz(18, 22), '#fff', halo)}</g>`;
}
function setLed(prefix, i, level) {
  const on = P.led(i);
  for (const n of [1, 2]) {
    const el = $(prefix + n); if (!el) return;
    const lit = on === n && level > .08, col = n === 1 ? '#FF6B5E' : '#41D98A';
    el.setAttribute('fill', lit ? col : '#33415F'); el.style.color = col; el.setAttribute('class', lit ? 'lit' : '');
    el.setAttribute('fill-opacity', lit ? (.45 + .55*Math.min(1, level)).toFixed(2) : 1);
  }
}
function drawWave() {
  if (!$('acline')) return;
  const x1 = W.w - 60, x0 = 200, sx = (x1-x0)/WIN;
  const origin = Math.max(waveStart, clock - WIN), xNow = x0 + (clock - origin)*sx;   // 左からかき、右はしに着いたら流れる
  for (const [id, mid, k] of [['dc', 75, 2], ['ac', 225, 1]]) {
    let d = '';
    for (const h of hist) { if (h[0] < origin - 1e-6) continue; const x = x0 + (h[0] - origin)*sx; d += (d ? 'L' : 'M') + x.toFixed(1) + ' ' + (mid - h[k]*55).toFixed(1); }
    const v = k === 2 ? P.dc() : P.genLevel(e);
    $(id+'line').setAttribute('d', d);
    /* 4つめのミッションで速く回した時は、ゆっくりの波をうすく残して比べる */
    let g = '';
    if (k === 1 && S.mission === 3 && stepSpeed === 2) for (let s = 0; s <= WIN; s += 0.05)
      g += (g ? 'L' : 'M') + (x0 + s*sx).toFixed(1) + ' ' + (mid - P.genLevel(P.genEmf(2*Math.PI*P.SPEEDS[1]*s, P.SPEEDS[1]))*55).toFixed(1);
    $(id+'ghost').setAttribute('d', g);
    $(id+'dot').setAttribute('cx', xNow); $(id+'dot').setAttribute('cy', mid - v*55);
    setLed(id, v, Math.abs(v));
  }
}
function fillHist() {                    // 開いた時から、直流の線が見えるように（交流は止まっていれば 0）
  if (!hist.length) waveStart = clock - WIN;
  if (!hist.length) for (let s = -WIN; s <= 0; s += 0.05) hist.push([clock + s, 0, P.dc()]);
}
let stepSpeed = 1;
/* 速さを変えたら、前の波形とつなげない（急な折れに見えるので）。左から新しくかく */
function restartWave() {
  const hz = P.SPEEDS[S.speed]; waveStart = clock; e = P.genEmf(S.theta, hz);
  hist = [[clock, P.genLevel(e), P.dc()]];
}
const ONE_TURN = 2*Math.PI - 1e-6;
function advance(dt) {                   // 発電機を dt 秒すすめる
  const hz = P.SPEEDS[S.speed || stepSpeed];
  S.theta = (S.theta + 2*Math.PI*hz*dt) % (2*Math.PI);
  clock += dt; e = P.genEmf(S.theta, hz);
  const before = S.spun; S.spun += 2*Math.PI*hz*dt;
  if (before < ONE_TURN && S.spun >= ONE_TURN) talk();
  hist.push([clock, P.genLevel(e), P.dc()]);
  while (hist.length && hist[0][0] < clock - WIN - 0.2) hist.shift();
}
const genDeg = () => P.genLevel(e)*45;
function drawGenMoving() { $('rotor').innerHTML = rotorSVG(); $('flow').innerHTML = flowGen(); setNeedle(shownDeg); $('stepMsg').textContent = S.stepping && !S.speed ? 'コマ送り中（回っている時の値）' : ''; drawWave(); }

/* ---------- 毎コマ ---------- */
function frame(now) {
  const dt = last === null ? 0 : Math.min(0.05, (now - last)/1000); last = now;
  if (dt > 0) tick(dt);
  requestAnimationFrame(frame);
}
function tick(dt) {
  if (still() || Game.home) return;
  if (S.mode === 'gen' && !S.quiz) {
    if (S.speed) { advance(dt); shownDeg = genDeg(); }
    drawGenMoving(); Game.observe(dt);
    return;
  }
  if (auto) {
    auto.t += dt; S.y = P.autoY(auto.t, auto.T);
    if (auto.t >= P.autoLength(auto.T)) { auto = null; if (S.swung) S.induced = true; render(); }
  } else if (play) {
    const T = play.T || P.AUTO.fast; play.t += dt; S.y = play.from + (play.to - play.from)*(1 - Math.cos(Math.PI*Math.min(1, play.t/T)))/2;
    if (play.t >= T) { play = null; if (S.mission !== null) render(); if (S.chal) ChalUI.moved(); }
  } else if (dragging) S.y = dragging.y;
  e = P.emf(prevY, S.y, dt, S.turns, S.pole); prevY = S.y;
  const target = P.needle(e);
  shownDeg += (target - shownDeg)*(1 - Math.exp(-dt/0.07));
  if (!target && Math.abs(shownDeg) < 0.4) shownDeg = 0;
  hi = Math.max(hi, shownDeg); lo = Math.min(lo, shownDeg);
  const q = S.quiz ? Quiz.LIST[S.q] : null, hidden = !!q && S.picked[S.q] === undefined;
  $('magnet').innerHTML = magnetSVG() + (q ? arrowSVG(q) : '');
  $('poles').innerHTML = poleSVG();
  if (!q && !S.chal && Math.abs(shownDeg) > 3) S.swung = true;
  $('flow').innerHTML = hidden ? '' : flowCoil();
  setNeedle(shownDeg, hidden);
  Game.observe(dt);
}
/* 問題の図の、磁石の動きの矢印。答えの後も残す */
function arrowSVG(q) {
  if (q.type === 'stop') return t(-62, -108, '止めている', 22, '#FFE066', halo);
  const down = q.motion === 'in', y0 = -250, y1 = -130;
  return `<path d="M-72 ${down ? y0 : y1}V${down ? y1 : y0}" stroke="#FFE066" stroke-width="10" fill="none" stroke-linecap="round"/>${head(-72, down ? y1 : y0, down ? 90 : -90, '#FFE066', 17)}${t(-72, -100, Quiz.WORD[q.motion], 22, '#FFE066', halo)}`;
}
let prevHi = 0, prevLo = 0;
/* 次に動かす前に、今のふれを「前回」にする */
function keepPrev() { if (!S.quiz && !S.chal && S.mission === null && (Math.abs(hi) > 2 || Math.abs(lo) > 2)) { prevHi = hi; prevLo = lo; } }
function resetMotion(y) { keepPrev(); auto = play = dragging = null; S.y = prevY = y; e = 0; shownDeg = hi = lo = 0; }

/* ---------- 文とキャラ ---------- */
const CHARA = { nagira:['nagira-yubisashi','なぎら'], mage:['mage-b-kangaeru','魔法使いB'], fire:['fire','火の精霊'], kouryuu:['kouryuu','コウリュウ'], ok:['nagira-ok','なぎら'] };
let talking = '';
function say(who, text) {
  const key = who + text; if (key === talking) return; talking = key;
  const [f, alt] = CHARA[who];
  const extra = who === 'kouryuu' ? '<span class="ch"><img class="hatsudenki" src="chara/hatsudenki.webp" alt="ハツデンキ"></span>' : '';   // 発電機の画面だけ
  $('chara').innerHTML = `<div class="imgs"><span class="ch"><img class="${f}" src="chara/${f}.webp" alt="${alt}"></span>${extra}</div><p class="say">${text}</p>`;
}
function talk() {
  if (S.chal) return say(...ChalUI.line());
  if (S.mission !== null && Game.done) return say('ok', 'できた！');
  if (S.mission !== null) return say(...[['mage','予想してから、動かそう'], ['fire','針の大きさを見て！'], ['nagira','針と磁石を、よく見て'], ['kouryuu','波の形を見てね']][S.mission]);
  if (S.quiz) return say('nagira', { dir:'極と、動かし方を比べよう', size:'何がちがうか、比べよう', stop:'問いを、よく読もう', wave:'グラフの形を見よう', led:'発光ダイオードの向きを見よう', hz:'思い出して、えらぼう' }[Quiz.LIST[S.q].type]);
  if (S.mode === 'gen') return say('kouryuu', S.spun >= ONE_TURN ? '交流は、向きが入れかわるよ' : '回して、針と波形を見て');
  if (S.moved) return say('fire', '針の向きを見て！');
  say('mage', '電池がないのに、電流が流れる？');
}
function note() {
  const type = S.quiz ? Quiz.LIST[S.q].type : null;
  const how = '<br><span class="starhow">★は、磁石を動かすと1つ、発電機1回転で1つ</span>';
  $('note').innerHTML = S.chal ? `<b class="real">${REAL_NOTE}</b>`
    : type === 'wave' ? '＋と−は、電流の向き'
    : type === 'led' ? '考えるための図。発光ダイオードを、コンセントに直接つながない'
    : type === 'hz' ? 'Hzは、1秒間にくり返す回数'
    : S.mission !== null ? (S.mission === 3 ? `<b>実物の回転は、ずっと速い</b>。うすい線＝ゆっくりの波<br>${REAL_NOTE}` : `<b class="real">${REAL_NOTE}</b>`)
    : S.mode === 'gen' && !S.quiz
    ? `<b>実物の回転は、ずっと速い</b>（画面は4秒・2秒で1回転）<br>①②は逆向きの発光ダイオード（コンセントに直接つながない）。直流と交流の大きさは比べない<br>${REAL_NOTE}${how}`
    : `<b>実物より分かりやすくした図</b>（自動はゆっくり）<br><b class="real">${REAL_NOTE}</b>${S.quiz ? '' : '<br>磁石は指で動かせる。<span style="color:#FF9CC6">▼</span>＝いちばんふれた所（うすい▼は前回）' + how}`;
}
function render() {
  const q = S.quiz ? Quiz.LIST[S.q] : null, gen = S.mode === 'gen' && !S.quiz, m = S.mission !== null;
  document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', !S.quiz && b.dataset.mode === S.mode));
  $('modeTabs').hidden = m || S.chal; $('quizBtn').hidden = m || S.chal; $('mission').hidden = !m; $('chal').hidden = !S.chal;
  if (!S.chal) ChalUI.stop();
  $('main').classList.toggle('chal', S.chal);
  $('quizBtn').textContent = S.quiz ? '調べるへ' : '問題へ';
  $('coilPanel').hidden = S.quiz || gen || m || S.chal; $('genPanel').hidden = !gen || m; $('quiz').hidden = !S.quiz; $('wavewrap').hidden = !gen;
  document.querySelectorAll('[data-pole]').forEach(b => { b.setAttribute('aria-pressed', b.dataset.pole === S.pole); b.disabled = !!auto; });
  document.querySelectorAll('[data-turns]').forEach(b => { b.setAttribute('aria-pressed', +b.dataset.turns === S.turns); b.disabled = !!auto; });
  document.querySelectorAll('[data-auto]').forEach(b => b.disabled = !!auto);
  document.querySelectorAll('[data-speed]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.speed === S.speed));
  $('stepBtn').disabled = !!S.speed;
  if (S.chal) { $('tip').innerHTML = ChalUI.tip(); ChalUI.renderPanel(); }
  else $('tip').textContent = m ? Missions.LIST[S.mission].goal : q ? q.text : gen ? '磁石を回し続けると、電流はどうなる？ 電池の電流と比べよう'
    : S.induced ? 'コイルの中の磁界が変化すると電流が流れる。これが「電磁誘導」、流れる電流が「誘導電流」'
    : '棒磁石をコイルに出し入れして、検流計の針を見よう';
  document.querySelector('.side').classList.toggle('answered', !!q && S.picked[S.q] !== undefined);
  if (q) renderQuiz(q);
  if (m) Game.renderPanel();
  note(); talk();
}
function renderQuiz(q) {
  const picked = S.picked[S.q], ans = Quiz.answer(q), done = picked !== undefined;
  $('qNo').textContent = `問題 ${S.q+1}／${Quiz.LIST.length}`;
  $('qNums').innerHTML = Quiz.LIST.map((x, i) => `<button data-qn="${i}" aria-pressed="${i === S.q}" aria-label="問題${i+1}${Game.quizStars[i] ? ' 星あり' : ''}">${i+1}<i>${Game.quizStars[i] ? '★' : '☆'}</i></button>`).join('');
  $('choices').className = 'choices n' + q.opts.length;
  $('choices').innerHTML = q.opts.map(([v, icon, label]) => `<button data-pick="${v}" ${done ? 'disabled' : ''} class="${done && v === ans ? 'ok' : done && v === picked ? 'ng' : ''}"><i>${icon}</i>${label}</button>`).join('');
  const right = Quiz.LIST.filter((x, i) => S.picked[i] === Quiz.answer(x)).length;
  $('result').innerHTML = !done ? '' : `<p class="verdict">${picked === ans ? '⭕ 正解！' : '✕ おしい。緑が正しい答え'}${S.q === Quiz.LIST.length-1 ? `<br>${Quiz.LIST.length}問中 ${right}問 正解` : ''}</p><p>${q.why}</p>
    <div class="after">${picked !== ans ? '<button class="act retry" id="qRetry">もう一度</button>' : ''}${q.type === 'dir' || q.type === 'stop' ? `<button class="act" id="qPlay">${q.type === 'stop' ? '入れて止める、を見る' : 'もう一度動かす'}</button>` : ''}<button class="act" id="qNext">${S.q < Quiz.LIST.length-1 ? '次の問題 ▶' : 'はじめから'}</button></div>`;
}
/* 問題を開いた時は、星のない問題から */
function freshQuiz() {
  const i = Quiz.LIST.findIndex((_, i) => !Game.quizStars[i]);
  S.q = Math.max(0, i);
  if (i < 0) S.picked = {}; else delete S.picked[i];
}
/* 画面を作り直す。待っているクリアの窓は、出さない */
function scene() {
  Game.cancelClear();
  if (S.quiz) { const q = Quiz.LIST[S.q]; S.pole = q.pole || 'N'; S.turns = 250; }
  resetMotion(P.TRAVEL.top);
  prevHi = prevLo = 0;
  render();
  if (still()) return drawQuizFigure(Quiz.LIST[S.q], S.picked[S.q] !== undefined);
  if (S.mode === 'gen' && !S.quiz) { e = 0; shownDeg = 0; hi = lo = 0; fillHist(); drawGenStatic(); drawGenMoving(); }
  else { resetMotion(quizStart()); drawCoilStatic(); tick(0.0001); }
}
/* 問題の図の、磁石のはじめの位置。「止めた」問題は、中に入れた所 */
function quizStart() {
  if (!S.quiz) return P.TRAVEL.top;
  const q = Quiz.LIST[S.q];
  return q.type === 'stop' ? P.TRAVEL.bottom : Quiz.ends(q.motion)[0];
}
function playQuiz() { const [a, b] = Quiz.ends(Quiz.LIST[S.q].motion || 'in'); resetMotion(a); play = { from:a, to:b, t:0 }; }

/* ---------- 磁石を指で動かす ---------- */
const world = ev => new DOMPoint(ev.clientX, ev.clientY).matrixTransform($('desk').getScreenCTM().inverse());
$('desk').addEventListener('pointerdown', ev => {
  if (S.quiz || S.chal || S.mode !== 'coil' || auto || play || Game.locked()) return;
  const p = world(ev);
  if (Math.abs(p.x) > 110) return;                    // 磁石とコイルのあたりだけ
  /* 磁石をつかんだ時だけ動かす（はなれた所をさわって、磁石がとぶと、にせの大きなふれになる） */
  if (Math.abs(p.x) > MW/2 + 45 || Math.abs(p.y - S.y) > ML/2 + 35) return;
  dragging = { id:ev.pointerId, off:S.y - p.y, y:S.y };
  keepPrev(); hi = lo = 0; S.moved = true; $('desk').setPointerCapture(ev.pointerId); ev.preventDefault(); talk();
});
$('desk').addEventListener('pointermove', ev => {
  if (!dragging || ev.pointerId !== dragging.id) return;
  dragging.y = Math.max(P.TRAVEL.min, Math.min(P.TRAVEL.bottom, world(ev).y + dragging.off));
});
for (const n of ['pointerup','pointercancel']) $('desk').addEventListener(n, () => {
  if (!dragging) return;
  dragging = null; if (S.swung) { S.induced = true; render(); }
});

/* ---------- ボタン ---------- */
document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { S.quiz = false; S.mission = null; S.mode = b.dataset.mode; S.speed = 0; S.stepping = false; Sound.play('tap'); scene(); }));
$('quizBtn').addEventListener('click', () => {      // もどる時は、開く前の画面・極・巻数にする
  if (!S.quiz) { S.back = { mode:S.mode, pole:S.pole, turns:S.turns }; S.mode = 'coil'; freshQuiz(); }
  else Object.assign(S, S.back);
  S.quiz = !S.quiz; S.speed = 0; S.stepping = false; Sound.play('tap'); scene();
});
/* 極と巻数をかえる時は、磁石を上にもどして、針を0から */
document.querySelectorAll('[data-pole]').forEach(b => b.addEventListener('click', () => { S.pole = b.dataset.pole; Sound.play('sw'); resetMotion(P.TRAVEL.top); render(); tick(0.0001); }));
document.querySelectorAll('[data-turns]').forEach(b => b.addEventListener('click', () => { S.turns = +b.dataset.turns; Sound.play('sw'); resetMotion(P.TRAVEL.top); render(); drawCoilStatic(); tick(0.0001); }));
document.querySelectorAll('[data-auto]').forEach(b => b.addEventListener('click', () => { resetMotion(P.TRAVEL.top); auto = { T:P.AUTO[b.dataset.auto], t:0 }; S.moved = true; Sound.play('tap'); render(); }));
function setSpeed(v) {
  const before = S.speed; S.speed = v;
  if (S.speed === before) return;
  S.stepping = false;
  if (S.speed) { stepSpeed = S.speed; restartWave(); shownDeg = genDeg(); } else { e = 0; shownDeg = 0; }   // 止めたら 0（波形はつながず、点だけ0）
  Sound.play('sw'); render();
}
document.querySelectorAll('[data-speed]').forEach(b => b.addEventListener('click', () => setSpeed(+b.dataset.speed)));
/* 止めた状態から、1/8回転ずつ進める。針と波形は、回っている時の値を見せる */
function stepOnce() {
  const step = 1/8/P.SPEEDS[stepSpeed];
  S.stepping = true;
  for (let i = 0; i < 10; i++) advance(step/10);
  shownDeg = genDeg(); Sound.play('tap'); drawGenMoving();
}
$('stepBtn').addEventListener('click', stepOnce);
$('quiz').addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  if (b.dataset.qn) { S.q = +b.dataset.qn; Sound.play('tap'); scene(); }
  else if (b.dataset.pick) { S.picked[S.q] = b.dataset.pick; const right = b.dataset.pick === Quiz.answer(Quiz.LIST[S.q]); Sound.play(right ? 'ok' : 'ng'); if (right) Game.quizRight(S.q); render();
    const q = Quiz.LIST[S.q];
    if (q.type === 'dir') playQuiz(); else if (still()) drawQuizFigure(q, true); else tick(0.0001);   // 「止めた」は、針0のまま見せる
  }
  else if (b.id === 'qRetry') { delete S.picked[S.q]; Sound.play('tap'); scene(); }
  else if (b.id === 'qPlay') { Sound.play('tap'); playQuiz(); }
  else if (b.id === 'qNext') { if (S.q < Quiz.LIST.length-1) S.q++; else { S.q = 0; S.picked = {}; } scene(); }
});
const soundLabel = () => { $('soundBtn').textContent = Sound.on ? '🔊 音あり' : '🔇 音なし'; };
$('soundBtn').addEventListener('click', () => { Sound.toggle(); soundLabel(); }); soundLabel();
new ResizeObserver(() => { if (S.mode === 'gen' && !S.quiz) { drawWaveStatic(); drawWave(); } }).observe($('wavewrap'));
$('hzHere').innerHTML = `この画面：ゆっくり${P.SPEEDS[1]}Hz、速く${P.SPEEDS[2]}Hz。<br>コンセントは${P.MAINS.east}Hzか${P.MAINS.west}Hz`;
/* 画面の向きが変わったら、図の字の大きさを合わせて、かき直す */
PHONE.addEventListener('change', () => {
  if (still()) return drawQuizFigure(Quiz.LIST[S.q], S.picked[S.q] !== undefined);
  if (S.mode === 'gen' && !S.quiz) { drawGenStatic(); drawGenMoving(); } else { drawCoilStatic(); tick(0.0001); }
});
ChalUI.boot();
Game.boot();
requestAnimationFrame(frame);
