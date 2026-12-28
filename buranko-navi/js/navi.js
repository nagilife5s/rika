'use strict';
/* 第26時「電磁相互作用」の実験ナビ。
   コイルが動く向き（結果）はここでは見せない。自分の実験で見て、ア・イで記録する。何もどこにも送らない */
const $ = id => document.getElementById(id);
const INK = '#101733';
const t = (x, y, s, size=18, color='#fff', extra='') => `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="${size}" font-weight="700" fill="${color}" ${extra}>${s}</text>`;
const halo = 'paint-order="stroke" stroke="#14413B" stroke-width="5"';
const svg = (body, vb, label) => `<svg viewBox="${vb}" role="img" aria-label="${label}">${body}</svg>`;

/* ---------- 絵の部品 ---------- */
const lead = (d, color='#F4B35E') => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${color}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>`;
const box = (x, y, w, h, fill='#FFFDF6') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${fill}" stroke="${INK}" stroke-width="3"/>`;
const term = (x, y, s, color) => `<circle cx="${x}" cy="${y}" r="11" fill="${color}" stroke="${INK}" stroke-width="3"/>${t(x,y+1,s,17,'#fff')}`;
const uMagnet = (x, y, k=1) => `<g transform="translate(${x} ${y}) scale(${k})"><rect x="34" y="-34" width="18" height="68" fill="#C9D2E2" stroke="${INK}" stroke-width="3"/><rect x="-46" y="-34" width="80" height="18" fill="#E5484D" stroke="${INK}" stroke-width="3"/><rect x="-46" y="16" width="80" height="18" fill="#3D6BE0" stroke="${INK}" stroke-width="3"/>${t(-30,-25,'N',15)}${t(-30,26,'S',15)}</g>`;
/* 直列の回路：電源装置 → スイッチ → 抵抗器 → 電流計 → コイル → 電源装置 */
const CIRCUIT = svg(
  lead('M70 118V54H176') + lead('M236 54H306') + lead('M394 54H430V142') + lead('M430 210V250H284') + lead('M216 250H70V198')
  + box(22,112,96,92,'#C9D2E2') + t(70,158,'電源装置',17,INK) + term(70,118,'＋','#D8334A') + term(70,198,'−','#2C4FB8')
  + box(176,32,60,44) + `<path d="M186 60L222 40" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><circle cx="188" cy="60" r="5" fill="${INK}"/><circle cx="224" cy="60" r="5" fill="${INK}"/>` + t(206,96,'スイッチ',17,'#fff',halo)
  + box(306,36,88,36,'#F3D2A0') + t(350,96,'抵抗器',17,'#fff',halo)
  + `<circle cx="430" cy="176" r="34" fill="#FFFDF6" stroke="${INK}" stroke-width="3"/>` + t(430,177,'A',28,INK) + term(430,142,'＋','#D8334A') + term(430,210,'−','#2C4FB8') + t(364,176,'電流計',17,'#fff',halo)
  + `<g fill="none" stroke="#F4B35E" stroke-width="5"><rect x="216" y="226" width="68" height="48" rx="6"/><rect x="224" y="233" width="52" height="34" rx="4"/></g>` + t(250,306,'コイル（U字形磁石の間につるす）',16,'#fff',halo),
  '0 0 488 324', '電源装置、スイッチ、抵抗器、電流計、コイルを直列につないだ回路');
/* ななめから見た装置の図（力の矢印と点は、出さない） */
const portrait = window.matchMedia('(orientation:portrait)');
const apparatus = (cur, mag) => `<svg viewBox="${Swing.VIEW}" role="img" aria-label="U字形磁石の間につるしたコイル。${mag > 0 ? 'N' : 'S'}極が上。アは磁石の曲がった方、イは磁石の口の方">${Swing.svg({ cur, mag, th:0, force:false, dots:false, current:true, off:true, big:true })}</svg>`;

const toolSvg = body => svg(body, '-70 -50 140 100', '');
const TOOLS = [
  ['電源装置', '直流で使う', toolSvg(box(-48,-32,96,66,'#C9D2E2') + `<circle cx="0" cy="-8" r="14" fill="#FFFDF6" stroke="${INK}" stroke-width="3"/><path d="M0 -8l8 -8" stroke="${INK}" stroke-width="3"/>` + term(-22,22,'＋','#D8334A') + term(22,22,'−','#2C4FB8'))],
  ['スイッチ', '1つ', toolSvg(box(-48,-14,96,42) + `<path d="M-26 8L22 -30" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><circle cx="-26" cy="8" r="7" fill="${INK}"/><circle cx="26" cy="8" r="7" fill="${INK}"/>`)],
  ['抵抗器', 'かならず入れる', toolSvg(box(-44,-18,88,40,'#F3D2A0') + t(0,3,'抵抗',17,INK))],
  ['電流計', '直列につなぐ', toolSvg(`<circle cx="0" cy="-2" r="42" fill="#FFFDF6" stroke="${INK}" stroke-width="3"/>` + t(0,14,'A',28,INK) + `<path d="M0 -2L18 -30" stroke="#D8334A" stroke-width="4" stroke-linecap="round"/>`)],
  ['コイル', 'つるして使う', toolSvg(lead('M-22 -44V-8M22 -44V-8') + `<rect x="-34" y="-8" width="68" height="46" rx="4" fill="none" stroke="${INK}" stroke-width="12"/><rect x="-34" y="-8" width="68" height="46" rx="4" fill="none" stroke="#F4B35E" stroke-width="7"/>`)],
  ['U字形磁石', '1つ', toolSvg(uMagnet(0,0,1.1))],
  ['スタンド', 'コイルをつるす', toolSvg(box(-46,28,70,14,'#5C6478') + `<path d="M-30 28V-40H30" fill="none" stroke="#AEB8C9" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`)],
  ['導線', '何本か', toolSvg(lead('M-50 -20C-10 -50 0 30 50 0') + lead('M-50 16C-20 40 20 -10 50 32', '#8FD3FF'))],
];
const SAFE_N = 5;
const tools = small => `<div class="tools">${TOOLS.map(([n, d, pic]) => `<div class="tool">${pic}${n}${small ? `<small>${d}</small>` : ''}</div>`).join('')}</div>`;

/* ---------- 部品 ---------- */
const list = a => `<ol class="do">${a.map((x,i) => { const id = state.i+':'+i; return `<li><button data-s="${id}" aria-pressed="${!!state.s[id]}"><i>${state.s[id] ? '✓' : i+1}</i><span>${x}</span></button></li>`; }).join('')}</ol>`;
const checks = (key, a) => `<div class="checks">${a.map((x,i) => { const id = key+i, on = !!state.c[id]; return `<button class="chk" data-c="${id}" aria-pressed="${on}"><span class="box">${on ? '✓' : ''}</span><span>${x}</span></button>`; }).join('')}</div>`;
const allOn = (key, n) => Array.from({length:n}, (_,i) => state.c[key+i]).every(Boolean);
/* ---------- 記録（自分で見た結果） ---------- */
const TRIALS = [
  { id:'base', name:'もとの向き', cur:1, mag:1 },
  { id:'cur', name:'電流を逆', cur:-1, mag:1 },
  { id:'mag', name:'磁石を逆', cur:1, mag:-1 },
  { id:'both', name:'両方逆', cur:-1, mag:-1 },
  { id:'big', name:'電流を大きく', cur:1, mag:1 },
];
const AI = [['ア','ア<small>曲がった方</small>'],['イ','イ<small>口の方</small>']];
const SIZE = [['大きくなった','大きくなった'],['かわらない','かわらない'],['小さくなった','小さくなった']];
const picker = (key, label, opts) => `<p class="ask">${label}</p><div class="pick n${opts.length}" role="group" aria-label="${label}">${opts.map(([v, h]) => `<button data-r="${key}" data-v="${v}" aria-pressed="${state.r[key] === v}">${h}</button>`).join('')}</div>`;
const missing = () => TRIALS.filter(x => !state.r[x.id]).map(x => x.name).concat(state.r.size ? [] : ['動き方（電流を大きく）']);
const record = () => `<table class="res rec"><caption>自分の記録</caption><tr>${TRIALS.map(x => `<th>${x.name}</th>`).join('')}</tr><tr>${TRIALS.map(x => `<td>${state.r[x.id] || '−'}${x.id === 'big' && state.r.size ? `<small>${state.r.size}</small>` : ''}</td>`).join('')}</tr></table>`;

/* 実験の画面：安全 → 図（装置／つなぎ方） → することと記録 */
function trial(id, warn, steps, extra='') {
  const T = TRIALS.find(x => x.id === id), view = state.v[id] || (id === 'base' ? 'circuit' : 'swing');
  const fig = view === 'circuit' ? CIRCUIT : apparatus(T.cur, T.mag);
  const cap = view === 'circuit' ? '5つを直列につなぐ。電流計の−端子は、まず5A' : '図は例。自分の装置の向きと比べる';
  return `<p class="warn">${warn}</p><div class="step"><div><div class="ptabs">${[['swing','装置の図（ア・イ）'],['circuit','つなぎ方']].map(([v, n]) => `<button data-view="${v}" data-t="${id}" aria-pressed="${view === v}">${n}</button>`).join('')}</div>
    <figure class="fig">${fig}<figcaption>${cap}</figcaption></figure></div>
    <div><div class="card">${list(steps)}</div>${picker(id, 'コイルは、どちらに動いた？', AI)}${extra}${record()}</div></div>`;
}
const LOOK = 'スイッチを入れて動きを見たら、<b>すぐ切る</b>';
const OFF = 'スイッチと電源装置を<b>切る</b>';
const HOT = '電流は見る間だけ。針が振り切れたら、すぐ切る。熱い・こげたにおいがする時は、切って先生をよぶ。';
const ON = '電源装置を入れる（電圧はそのまま）';
const FLIP = '<b>曲がった方の位置は変えずに、上下をひっくり返して</b>';
const REWIRE = '電源を切ってから、つなぎかえる。';
const PAGES = [
  { tab:'道具', t:'道具をそろえよう', who:[['clip','なぎらと魔法使いB']], say:'ふれてないのに動いた？',
    h:() => tools(true) + `<table class="vals"><caption>使う大きさ</caption><tr><th>電圧</th><th>電流</th><th>抵抗器</th><th>コイル</th></tr><tr><td>${VALUES.volt}</td><td>${VALUES.amp}</td><td>${VALUES.resistor}</td><td>${VALUES.coil}</td></tr></table><p class="warn">磁石は、タブレット・時計・カードに近づけない。<br>電源装置は、まだ入れない。</p>
      <p class="key">今日の問い：電流の向きや磁石の向きを変えると、コイルの動きはどうなる？</p>` },
  { tab:'安全', t:'安全を確かめよう', who:[['nagira-yubisashi','なぎら']], say:'始める前に、確かめて。', warnSay:true, need:'safe', n:SAFE_N,
    h:() => `<p class="warn"><big>抵抗器を、かならず入れる。</big>抵抗器がないと、大きな電流が流れて熱くなる。</p>` + checks('safe', [
      '回路に抵抗器を入れる。外して電源につながない', '電流は見る間だけ流す。針が振り切れる・逆にふれる時は、すぐ切る', 'つなぎかえる時は、スイッチと電源装置を切ってから', 'コイルや抵抗器は熱くなることがある。熱い時は、さわらず先生をよぶ', '磁石を、タブレット・時計・カードに近づけない']) },
  { tab:'もと', t:'もとの向きで調べよう', who:[['mage-b-kangaeru','魔法使いB']], say:'魔法じゃないのに、なぜ動く？',
    h:() => trial('base', '抵抗器を入れる。' + HOT, [
      '電流計の針が<b>0</b>か確かめる。電源を切ったまま<b>直列</b>につなぐ（電流計の−端子は、まず<b>5A</b>）', 'N極が上。コイルが磁石にふれないことを確かめる', '電源装置は<b>直流</b>。電圧調整つまみが<b>0</b>か確かめて、電源装置を入れる', `電圧を、<b>${VALUES.volt}</b>にする`, 'スイッチを入れて電流計を読み、動きを見たら、<b>すぐ切る</b>']) },
  { tab:'電流', t:'電流の向きだけ、逆にしよう', who:[['fire','火の精霊']], say:'コイルの動きを見て！',
    h:() => trial('cur', REWIRE + HOT, [
      OFF, '<b>コイルにつなぐ2本の導線</b>を入れかえる（電流計はそのまま）', '磁石は、N極が上のままかを確かめる', ON, LOOK]) },
  { tab:'磁石', t:'磁石の向きだけ、逆にしよう', who:[['nagira-setsumei','なぎら']], say:'「もと」と比べて、変えるのは1つ。',
    h:() => trial('mag', REWIRE + HOT, [
      OFF, 'コイルの導線を、<b>もとのつなぎ方にもどす</b>', '磁石をそっと外し、' + FLIP + '、<b>S極を上</b>にする', ON, LOOK]) },
  { tab:'両方', t:'両方とも逆にしよう', who:[['mage-b','魔法使いB']], say:'「もと」と比べると、どうかな？',
    h:() => trial('both', REWIRE + HOT, [
      OFF, '磁石は、<b>S極が上のまま</b>にする', '<b>コイルにつなぐ2本の導線</b>だけを入れかえる', ON, LOOK]) },
  { tab:'大きく', t:'電流を大きくしよう', who:[['fire','火の精霊']], say:'動き方も見て！',
    h:() => trial('big', `抵抗器は外さない。電圧は${VALUES.voltMax}、電流は${VALUES.ampMax}より大きくしない。` + HOT, [
      OFF, 'コイルの導線を、<b>もとのつなぎ方にもどす</b>。磁石をそっと外し、' + FLIP + '、<b>N極を上</b>にする', ON, 'もとの大きさで、' + LOOK, `電圧を、<b>${VALUES.voltMax}</b>まで上げる → スイッチを入れて電流計を読み、動きを見る → <b>すぐ切る</b>`], picker('size', 'もとの大きさと比べて、動き方は？', SIZE)) },
  { tab:'片づけ', t:'片づけよう', who:[['nagira-otsukare','なぎら']], say:'おつかれさま！', need:'tidy', n:4,
    h:() => `<p class="warn">コイルと抵抗器は、熱くないか確かめてからさわる。導線は、たんしを持って外す。</p>` + record() + checks('tidy', [
      '電圧を0にして、スイッチと電源装置を切る', '冷めているのを確かめて、導線を外す', 'コイルと磁石を、もとの場所へもどす', '道具の数を確かめる']) +
      (allOn('tidy',4) ? (missing().length ? `<p class="warn miss">ここがまだだよ：${missing().join('、')}</p>` : `<p class="done">実験クリア！</p><div class="party"><img src="chara/mage-b.webp" alt="魔法使いB"><img src="chara/nagira-ok.webp" alt="なぎら"><img src="chara/fire.webp" alt="火の精霊"></div>`) : '')
      + `<button class="pill again" data-again="1">はじめから</button>` },
];

/* ---------- 動き ---------- */
const STORE = 'buranko.navi1';
const fresh = () => ({ i:0, c:{}, s:{}, r:{}, v:{}, seen:{0:true} });
let state = fresh();
try { state = Object.assign(state, JSON.parse(sessionStorage.getItem(STORE) || '{}')); } catch (e) {}
const save = () => { try { sessionStorage.setItem(STORE, JSON.stringify(state)); } catch (e) {} };
const SAFE = 1;                                  // 安全の手順の番号
const limit = i => (i > SAFE && !allOn('safe',SAFE_N)) ? SAFE : i;   // 安全を確かめるまで、先へは進めない
let shown = -1;
const done = i => i === SAFE ? allOn('safe',SAFE_N) : PAGES[i].need === 'tidy' ? allOn('tidy',4) : !!state.seen[i];
function rail() {
  $('rail').innerHTML = PAGES.map((p,i) => `<button data-go="${i}" class="${done(i) && i !== state.i ? 'seen' : ''}" ${i === state.i ? 'aria-current="step"' : ''} aria-label="${i+1}　${p.t}"><b>${i+1}</b><span>${p.tab}</span></button>`).join('');
}
function render(dir) {
  const P = PAGES[state.i], moved = shown !== state.i; shown = state.i;
  const top = $('main').scrollTop;
  rail();
  $('main').innerHTML = `<div class="page${moved ? (dir < 0 ? ' back' : '') : '" style="animation:none'}"><h2>${P.t}</h2>${P.h()}</div>`;
  $('main').scrollTop = moved ? 0 : top;
  if (moved) $('chara').innerHTML = P.who.map(([f,alt]) => `<img src="chara/${f}.webp" alt="${alt}">`).join('') + `<p class="say${P.warnSay ? ' warn' : ''}">${P.say}</p>`;
  $('back').disabled = state.i === 0;
  $('next').disabled = state.i === PAGES.length-1;
  const marks = [...$('main').querySelectorAll('[data-s],[data-c]')];
  $('next').classList.toggle('ready', marks.length > 0 && marks.every(m => m.getAttribute('aria-pressed') === 'true')
    && [...$('main').querySelectorAll('.pick')].every(g => g.querySelector('[aria-pressed="true"]')));
  save();
}
const say = text => { $('chara').querySelector('.say').textContent = text; };
function go(i) {
  i = Math.max(0, Math.min(PAGES.length-1, i)); if (i === state.i) return;
  const to = limit(i), dir = to - state.i;
  if (to !== i) {
    if (state.i !== SAFE) { state.i = SAFE; state.seen[SAFE] = true; render(dir); }
    Sound.play('ng'); say(`${SAFE_N}つ全部を確かめてから進もう。`);
    $('main').querySelectorAll('.chk[aria-pressed="false"]').forEach(b => b.classList.add('miss'));
    return;
  }
  state.i = to; state.seen[to] = true; Sound.play('tap'); render(dir);
}
$('back').addEventListener('click', () => go(state.i-1));
$('next').addEventListener('click', () => go(state.i+1));
$('rail').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) go(+b.dataset.go); });
$('main').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset, P = PAGES[state.i];
  if (d.r) { state.r[d.r] = state.r[d.r] === d.v ? '' : d.v; Sound.play(state.r[d.r] ? 'snap' : 'undo'); render(); }
  else if (d.view) { state.v[d.t] = d.view; Sound.play('tap'); render(); }
  else if (d.s) { state.s[d.s] = !state.s[d.s]; Sound.play(state.s[d.s] ? 'snap' : 'undo'); render(); }
  else if (d.c) {
    say(P.say);
    state.c[d.c] = !state.c[d.c];
    Sound.play(state.c[d.c] ? (allOn(P.need,P.n) ? (P.need === 'tidy' ? (missing().length ? 'ng' : 'clear') : 'ok') : 'snap') : 'undo');
    render();
    if (P.need === 'tidy' && allOn('tidy',4)) $('main').scrollTop = $('main').scrollHeight;
  }
});
/* 横にはらうと、前後の手順へ */
let touch = null;
$('main').addEventListener('pointerdown', e => { touch = e.pointerType === 'touch' ? [e.clientX, e.clientY] : null; });
$('main').addEventListener('pointerup', e => {
  if (!touch) return; const dx = e.clientX-touch[0], dy = e.clientY-touch[1]; touch = null;
  if (Math.abs(dx) > 90 && Math.abs(dy) < 50) go(state.i + (dx < 0 ? 1 : -1));
});
$('main').style.touchAction = 'pan-y';
window.addEventListener('keydown', e => { if (e.key === 'ArrowRight') go(state.i+1); else if (e.key === 'ArrowLeft') go(state.i-1); });
const soundLabel = () => { $('soundBtn').textContent = Sound.on ? '🔊 音あり' : '🔇 音なし'; };
$('soundBtn').addEventListener('click', () => { Sound.toggle(); soundLabel(); }); soundLabel();
let armed = null;
function restart(b) {
  if (!armed) { b.textContent = 'もう一度押す'; Sound.play('tap'); armed = setTimeout(() => { armed = null; b.textContent = 'はじめから'; }, 3000); return; }
  clearTimeout(armed); armed = null; b.textContent = 'はじめから'; state = fresh(); shown = -1; render();
}
$('resetBtn').addEventListener('click', () => restart($('resetBtn')));
$('main').addEventListener('click', e => { const b = e.target.closest('[data-again]'); if (b) restart(b); });
portrait.addEventListener('change', () => render());
/* 確認用：#s=4（安全を確かめていないと、安全の画面まで） */
{ const n = +new URLSearchParams(location.hash.slice(1)).get('s');
  if (n > 0) state.i = Math.min(PAGES.length, n) - 1;
  state.i = limit(state.i); state.seen[state.i] = true; }
render();
