'use strict';
/* 実験ナビ（電流・電圧で同じ中身。<body data-kind="I|V"> で切りかえる。denryu-navi と denatsu-navi の navi.js は同じ）。
   きまりと測定の値は書かない。入れた値は端末の中だけに残し、どこにも送らない */
const $ = id => document.getElementById(id);
const KIND = document.body.dataset.kind, IS_I = KIND==='I';
const Q = IS_I ? '電流' : '電圧', UNIT = IS_I ? 'mA' : 'V', METER = IS_I ? '電流計' : '電圧計', MK = IS_I ? 'A' : 'V';
const INK = '#101733';
document.body.insertAdjacentHTML('afterbegin', Art.DEFS);

/* 測る所。呼び方はワークシート13と同じ（全体、並列の全体はアイ間） */
const POINTS = IS_I ? { s:['A','B','C'], p:['D','E','F','G'] } : { s:['a','b','all'], p:['a','b','all'] };
const ptName = (c, p) => IS_I ? p+'点' : p==='all' ? (c==='s'?'全体':'全体（アイ間）') : '抵抗器'+p;
const CN = { s:'直列', p:'並列' };

/* ---------- 回路図 ---------- */
const lead = (from, to, color) => `<path d="M${from} Q${(from[0]+to[0])/2} ${from[1]} ${to}" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round"/><circle cx="${from[0]}" cy="${from[1]}" r="7" fill="${color}" stroke="#fff" stroke-width="2"/>`;
const mark = (x,y,s,size=22) => Circuit.t(x,y,s,size,'#FFE08A','paint-order="stroke" stroke="#14413B" stroke-width="5"');
const switchAt = x => `<rect x="${x-34}" y="72" width="68" height="36" fill="#2F7C72"/><circle cx="${x-28}" cy="90" r="7" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cx="${x+28}" cy="90" r="7" fill="#fff" stroke="${INK}" stroke-width="3"/><path d="M${x-28} 90L${x+22} 66" stroke="#fff" stroke-width="7" stroke-linecap="round"/>${mark(x,46,'スイッチ',18)}`;
/* 電圧計をつなぐ位置：[上の端, 下の端, 電圧計の中心] */
const VOLT = {
  s:{ a:[[660,150],[660,285],[745,215]], b:[[505,410],[395,410],[450,320]], all:[[560,90],[200,410],[270,250]] },
  p:{ a:[[470,240],[470,355],[545,245]], b:[[720,240],[720,355],[764,295]], all:[[470,90],[470,410],[270,250]] },
};
/* sel：計器をつなぐ所（null なら、組み立てる回路だけ）。marks：測る所の名前を出す */
function circuit(c, sel, marks=true) {
  const base = Circuit.draw({ q:'I', conn:c, water:false, move:false,
    point: p => IS_I && marks ? { value:null, st: p===sel?'sel':'plain', tap:false } : null });
  let h = base + switchAt(c==='s'?200:185);
  if (!IS_I && marks) {
    if (c==='p') h += mark(470,54,'ア')+mark(470,446,'イ');
    if (sel) { const [p, m, at] = VOLT[c][sel];
      h += lead(p, at, '#FF5A6E') + lead(m, at, '#141B30') + `<circle cx="${at[0]}" cy="${at[1]}" r="25" fill="#fff" stroke="${INK}" stroke-width="4"/>${Circuit.t(at[0],at[1]+1,'V',28,INK)}`;
    }
  }
  const what = sel ? ptName(c,sel)+'に'+METER+'をつないだ' : '';
  return `<svg class="circ" viewBox="40 20 750 460" role="img" aria-label="${CN[c]}回路の図。${what}">${h}</svg>`;
}
const figure = (body, caption) => `<figure class="fig">${body}<figcaption>${caption}</figcaption></figure>`;

/* ---------- 道具と安全 ---------- */
const svg = (body, vb, label='') => `<svg viewBox="${vb}" role="img" aria-label="${label}">${body}</svg>`;
const put = (type, x, y) => `<g transform="translate(${x} ${y})">${Art.part({type, rot:0, on:false})}</g>`;
const cable = (d,color) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="11" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round"/>`;
const post = (x,y) => `<circle cx="${x}" cy="${y}" r="10" fill="url(#gBrass)" stroke="${INK}" stroke-width="2.5"/>`;
const meterBody = (k, x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${Meters.body(k,0)}</g>`;
const TOOLS = [
  ['電源装置','直流で使う', put('power',0,0), '-62 -48 124 96'],
  ['スイッチ','切・入', put('switch',0,0), '-62 -48 124 96'],
  ['抵抗器 2個','10・20・30Ωから', put('resistor',0,0), '-62 -48 124 96'],
  ['導線','端子どうしをつなぐ', cable('M-48 16C-30 -36 -4 -30 0 2s30 32 48 -16','#E5484D')+post(-48,18)+post(48,-16), '-62 -48 124 96'],
  [METER, IS_I?'直列につなぐ':'並列につなぐ', meterBody(MK,0,6,.36), '-62 -48 124 96'],
];
/* してはいけないつなぎ方。電流計は電源に直接、電圧計は回路の途中（直列）につながない */
const cross = x => `<path d="M${x} 0l60 60M${x+60} 0l-60 60" stroke="#FF3B57" stroke-width="13" stroke-linecap="round"/>`;
const BAD = IS_I
  ? svg(put('power',100,120)+meterBody('A',330,120,.62)+cable('M40 120C20 -75 395 -70 395 58','#E5484D')+cable('M160 120C225 125 190 5 285 5C335 5 352 25 352 58','#2B3048')+cross(140),
      '0 -50 460 240', '電流計を電源装置に直接つないだ、してはいけないつなぎ方')
  : svg(put('power',100,140)+put('resistor',250,175)+meterBody('V',360,62,.55)+cable('M40 140C-10 -45 420 -60 418 9','#E5484D')+cable('M302 9C250 -30 225 110 310 175','#2B3048')+cable('M190 175C175 175 165 160 160 140','#2B3048')+cross(150),
      '0 -30 460 245', '電圧計を回路の途中に直列に入れた、してはいけないつなぎ方');
const WARN = IS_I ? '<big>電流計を、電源装置に直接つながない。</big>抵抗器の両はし（並列）にもつながない。大きな電流が流れて、こわれる。'
  : '<big>電圧計を、回路の道の途中に入れない。</big>はかる所の両はしに、並列につなぐ。';

/* ---------- ページの部品 ---------- */
const list = a => `<ol class="do">${a.map((x,i) => { const id=state.i+':'+i; return `<li><button data-s="${id}" aria-pressed="${!!state.s[id]}"><i>${state.s[id]?'✓':i+1}</i><span>${x}</span></button></li>`; }).join('')}</ol>`;
const checks = (key,a) => `<div class="checks">${a.map((x,i) => { const id=key+i, on=!!state.c[id]; return `<button class="chk" data-c="${id}" aria-pressed="${on}"><span class="box">${on?'✓':''}</span><span>${x}</span></button>`; }).join('')}</div>`;
const allOn = (key,n) => Array.from({length:n}, (_,i) => state.c[key+i]).every(Boolean);
const party = cele => `<div class="party"><img src="chara/senshi-a.webp" alt="戦士A"><img src="chara/${cele}.webp" alt="なぎら"><img src="chara/mizu.webp" alt="水の精霊"></div>`;

const ORDER = IS_I ? ['5A','500mA','50mA'] : ['300V','15V','3V'];
const READ = IS_I ? [['5A','上の段','1目もり 0.1A'],['500mA','下の段を10倍','1目もり 10mA'],['50mA','下の段','1目もり 1mA']]
                  : [['300V','下の段を100倍','1目もり 10V'],['15V','上の段','1目もり 0.5V'],['3V','下の段','1目もり 0.1V']];
const readTable = () => `<table class="read"><caption>−端子は、この順（${ORDER.join('→')}）。読む段は端子でかわる</caption>${READ.map(r => `<tr><th>${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</table>`;

function buildPage(c) {
  const steps = ['電源装置のスイッチが<b>切</b>、つまみが<b>0</b>、回路のスイッチが切れているか確かめる',
    c==='s' ? '10Ω・20Ω・30Ω から、<b>ちがう2個</b>を選び、大きいほうを<b>b</b>にする。値をワークシートに書く' : '直列で使ったのと<b>同じ2個</b>の抵抗器を使う',
    c==='s' ? '電源装置 → スイッチ → 抵抗器a → 抵抗器b → 電源装置 と、<b>1本の道</b>になるようにつなぐ' : 'スイッチのあとで道を<b>2本に分けて</b>、抵抗器a と b を1個ずつ入れ、また1本にする',
    '班で、電源の＋から−まで、道を指でたどって確かめる'];
  return `<p class="key">${c==='s'?'直列回路：電流の通り道が<b>1本</b>':'並列回路：電流の通り道が<b>分かれる</b>'}。まず、${METER}を入れずに組み立てよう。</p>
    <div class="cols"><div>${figure(circuit(c,null,false), CN[c]+'回路（'+METER+'はまだ入れない）')}</div><div><div class="card">${list(steps)}</div></div></div>`;
}

function measureSteps(c, p) {
  const name = ptName(c,p);
  const where = IS_I ? `<b>${name}</b>の導線を1本はずして、そこに電流計を<b>間に入れる（直列）</b>。電源の＋側を＋端子へ`
    : `<b>${p!=='all' ? name+'の両はし' : c==='s' ? '抵抗器aとbの全体の両はし' : 'アイ間（アとイ）'}</b>に、導線ははずさずに、電圧計を外側からつなぐ（<b>並列</b>）。電源の＋側を＋端子へ`;
  return ['電源装置と回路のスイッチを<b>切り</b>、つまみを<b>0</b>にする', `${METER}の針が<b>0</b>をさしているか確かめる。ずれていたら先生に知らせる`, where, `−端子は、まず<b>${ORDER[0]}</b>につなぐ`,
    '電源装置、回路の順にスイッチを入れ、つまみをゆっくり回して、先生が決めた電圧にする（どこをはかるときも<b>同じ電圧</b>）',
    '針が逆にふれた・振り切れたら、<b>すぐ切る</b>',
    IS_I ? '読みが0.5A（500mA）より小さいときだけ、<b>切ってから</b>500mAへ。0.05A（50mA）より小さいときだけ50mAへ' : `読みが${ORDER[1]}より小さいときだけ、<b>切ってから</b>${ORDER[1]}へ。${ORDER[2]}より小さいときだけ${ORDER[2]}へ`,
    '最小目もりの10分の1まで読んで、値を入れる。<b>切る</b>'];
}
const sel = c => state.sel[c] || POINTS[c][0];
const val = (c,p) => values[c+'-'+p] || '';
const esc = s => s.replace(/[<>&"]/g, '');
/* 打ちまちがいの気づき（値は直さない） */
const doubt = v => !v ? '' : IS_I ? (+v>0 && +v<5 ? 'Aのままではない？ 1000倍して、mAで入れよう。' : +v>5000 ? '大きすぎないかな？ 端子と目もりを確かめよう。' : '')
  : (+v>=20 ? '大きすぎないかな？ 端子と目もりを確かめよう。' : '');
function after(c) {
  const p = sel(c), rest = POINTS[c].filter(x => !val(c,x)), v = val(c,p);
  const warn = doubt(v) ? `<b class="doubt">${doubt(v)}</b>` : '';
  if (!v) return warn;
  const res = state.fromResult ? `<button class="nextpt" data-res>結果へもどる ▶</button>` : '';
  return warn + res + (rest.length ? `<button class="nextpt" data-pick="${rest[0]}">次は ${ptName(c,rest[0])} ▶</button>` : `<b class="allin">${CN[c]}は全部入った！「次へ」を押そう</b>`);
}
function measurePage(c) {
  const p = sel(c);
  return `<p class="key">${METER}を使って、${POINTS[c].length}か所の${Q}をはかろう。はかる所を選ぶと、つなぎ方が出る。</p>
    <div class="ptabs" role="group" aria-label="はかる所">${POINTS[c].map(x => `<button data-pick="${x}" aria-pressed="${x===p}">${ptName(c,x)}<small>${val(c,x)?'✓ 入力ずみ':'まだ'}</small></button>`).join('')}</div>
    <div class="cols"><div>${figure(circuit(c,p), ptName(c,p)+'をはかる。赤＝＋端子（電源の＋側）、黒＝−端子')}${readTable()}</div>
    <div><div class="card">${list(measureSteps(c,p))}</div>
    <div class="card inputs"><label for="v">${ptName(c,p)}の${Q}</label><span><input id="v" data-v="${c}-${p}" inputmode="decimal" autocomplete="off" value="${esc(val(c,p))}" placeholder="？"> ${UNIT}</span>
      <div id="after">${after(c)}</div>
      <small>${IS_I?'<b>Aで読んだら×1000</b>（0.1A→100）。':''}値はこの端末の中だけに残る。</small></div></div></div>`;
}

function resultPage() {
  const table = c => `<table class="res"><caption>${CN[c]}回路</caption><tr>${POINTS[c].map(p => `<th>${ptName(c,p)}</th>`).join('')}</tr><tr>${POINTS[c].map(p => `<td>${val(c,p) ? esc(val(c,p))+'<small>'+UNIT+'</small>' : '<button data-jump="'+c+'-'+p+'" aria-label="'+ptName(c,p)+'はまだ。はかる画面へ">？</button>'}</td>`).join('')}</tr></table>`;
  return `<div class="card">${table('s')}${table('p')}</div>
    <p class="key"><big>同じ値は、どれとどれ？<br>足すと同じになる値は、ある？</big>直列と並列を、べつべつに見よう。</p>
    <p class="note">実験の値は、少しずれることがある。ぴったりでなくても、近い値は同じと考えてよいか、班で話そう。</p>
    <p class="guessrow"><span>自分の予想：<b>${state.guess||'（まだ）'}</b></span><span>戦士Aの予想：<b>${IS_I?'へる':'どの区間も同じ'}</b></span></p>
    <p class="ws">ワークシートに、値を書き写そう。最初の予想とくらべよう。</p>`;
}

const GUESS = IS_I ? '抵抗を通ると、電流はへるはず！' : '直列でも並列でも、どの区間も同じはず！';
const CHOICES = IS_I ? ['へる','かわらない','ふえる'] : ['直列も並列も同じ','直列だけちがう','並列だけちがう','直列も並列もちがう'];
const NAGIRA = ['nagira-setsumei','なぎら'], MIZU = ['mizu|follow','水の精霊'], SENSHI = ['senshi-a|tilt','戦士A'];
const PAGES = [
  { tab:'予想', t:'どこが大きいと思う？', who:[NAGIRA], say:'はかる前に、予想しよう。',
    h:() => `<div class="cols pfigs"><div>${figure(circuit('s',null), '直列回路')}</div><div>${figure(circuit('p',null), '並列回路')}</div></div>
      <p class="ask">抵抗器aより、bのほうが電流が流れにくい。</p>
      <div class="guess"><img src="chara/senshi-a.webp" alt="戦士A"><p><em>戦士Aの予想</em>${GUESS}<small>…本当かな？ 自分の予想と理由をワークシートに書こう。</small></p></div>
      <p class="ask">${IS_I?"直列回路で、抵抗器を通ったあとの電流は？":"自分の予想は？"}</p><div class="choices">${CHOICES.map(o => `<button class="choice" data-guess="${o}" aria-pressed="${state.guess===o}">${o}${state.guess===o?'<em>予想した！</em>':''}</button>`).join('')}</div>` },
  { tab:'安全', t:'道具と安全を確かめよう', who:[['nagira-stop','なぎら']], say:'つなぐ前に、確かめて。', warn:true, need:'safe', n:4,
    h:() => `<div class="tools">${TOOLS.map(([n,d,body,vb]) => `<div class="tool">${svg(body,vb,n)}${n}<small>${d}</small></div>`).join('')}</div>
      <p class="warn">${WARN}</p>
      <div class="cols"><div>${figure(BAD, 'してはいけないつなぎ方')}</div><div>${checks('safe',['つなぎかえるときは、電源装置のスイッチを切る', IS_I?'電流計は、はかる所に<b>直列</b>につなぐ':'電圧計は、はかる所に<b>並列</b>につなぐ', `−端子は、大きいほうから（${ORDER.join('→')}）`, '熱い・こげたにおいがするときは、すぐ切って先生をよぶ'])}</div></div>` },
  { tab:'直列を組む', t:'直列回路をつくろう', who:[MIZU], say:'道が何本あるか、よく見て。', h:() => buildPage('s') },
  { tab:'直列をはかる', t:`直列回路の${Q}をはかろう`, who:[MIZU], say:'針の先を、正面から見て。', meas:'s', h:() => measurePage('s') },
  { tab:'並列を組む', t:'並列回路をつくろう', who:[MIZU], say:'道が分かれる所を見て。', h:() => buildPage('p') },
  { tab:'並列をはかる', t:`並列回路の${Q}をはかろう`, who:[MIZU], say:'どこをはかっているか、指でさしてみて。', meas:'p', h:() => measurePage('p') },
  { tab:'結果', t:'結果をならべて見よう', who:[SENSHI], say:'ぼくの予想、どうだったかな？', h:resultPage },
  { tab:'片づけ', t:'片づけよう', who:[['nagira-otsukare','なぎら']], say:'おつかれさま！', need:'tidy', n:4,
    h:() => `<div class="tools">${TOOLS.map(([n,d,body,vb]) => `<div class="tool">${svg(body,vb,n)}${n}</div>`).join('')}</div>` + checks('tidy',['電源装置のつまみを0にして、スイッチを切る','コンセントをぬく（プラグを持つ）','導線は、クリップやプラグを持ってはずす',`${METER}・抵抗器の数を確かめて、もとの場所へもどす`]) +
      (allOn('tidy',4) ? `<p class="done">実験クリア！</p>${party('nagira-celebrate')}` : '') },
];

/* ---------- 動き ---------- */
const STORE = IS_I ? 'denryu.navi' : 'denatsu.navi';
const fresh = () => ({ i:0, c:{}, s:{}, seen:{0:true}, sel:{} });
let state = fresh(), values = {};
try { state = Object.assign(state, JSON.parse(sessionStorage.getItem(STORE)||'{}')); values = JSON.parse(localStorage.getItem(STORE+'.values')||'{}'); } catch (e) {}
const save = () => { try { sessionStorage.setItem(STORE, JSON.stringify(state)); localStorage.setItem(STORE+'.values', JSON.stringify(values)); } catch (e) {} };
let shown = -1;
const doneMeas = c => POINTS[c].every(p => val(c,p));
function rail() {
  $('rail').innerHTML = PAGES.map((p,i) => `<button data-go="${i}" class="${(p.meas ? doneMeas(p.meas) : state.seen[i]&&i!==state.i&&(!p.need||allOn(p.need,p.n)))?'seen':''}" ${i===state.i?'aria-current="step"':''} aria-label="${i+1}　${p.t}"><b>${i+1}</b><span>${p.tab}</span></button>`).join('');
}
function render(dir) {
  const P = PAGES[state.i], moved = shown!==state.i; shown = state.i;
  const top = $('main').scrollTop;
  rail();
  $('main').innerHTML = `<div class="page${P.meas?' meas':''}${moved?(dir<0?' back':''):'" style="animation:none'}"><h2>${P.t}</h2>${P.h()}</div>`;
  $('main').scrollTop = moved ? 0 : top;
  if (moved) $('chara').innerHTML = P.who.map(([n,alt]) => { const [f,cls='']=n.split('|'); return `<img src="chara/${f}.webp" alt="${alt}" class="${cls}">`; }).join('') + `<p class="say${P.warn?' warn':''}">${P.say}</p>`;
  $('back').disabled = state.i===0;
  $('next').disabled = state.i===PAGES.length-1;
  ready(); save();
}
function ready() {
  const P = PAGES[state.i];
  const marks = [...$('main').querySelectorAll('[data-s],[data-c]')];
  $('next').classList.toggle('ready', P.meas ? doneMeas(P.meas) : marks.length>0 && marks.every(m => m.getAttribute('aria-pressed')==='true'));
}
let warned = null, warnedAt = 0;
const say = text => { $('chara').querySelector('.say').textContent = text; };
function go(i) {
  i = Math.max(0, Math.min(PAGES.length-1, i)); if (i===state.i) return;
  const P = PAGES[state.i];
  if (i>state.i && !allOn('safe',4) && i>1 && PAGES.indexOf(P)<=1) {   // 安全を確かめるまで、先へは進めない
    if (state.i!==1) { state.i = 1; state.seen[1] = true; render(1); }
    Sound.play('ng'); say('4つ全部を確かめてから進もう。');
    $('main').querySelectorAll('.chk[aria-pressed="false"]').forEach(b => b.classList.add('miss'));
    return;
  }
  if (i===state.i+1 && P.meas && !doneMeas(P.meas) && (warned!==state.i || Date.now()-warnedAt<900)) {
    if (warned===state.i) return;
    warned = state.i; warnedAt = Date.now(); Sound.play('ng');
    say(POINTS[P.meas].filter(p => !val(P.meas,p)).map(p => ptName(P.meas,p)).join('・')+'がまだだよ。とばすなら、もう一度「次へ」。'); return;
  }
  const dir = i-state.i; warned = null; if (!PAGES[i].meas) state.fromResult = false; state.i = i; state.seen[i] = true; Sound.play('tap'); render(dir);
}
$('back').addEventListener('click', () => go(state.i-1));
$('next').addEventListener('click', () => go(state.i+1));
$('rail').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) go(+b.dataset.go); });
$('main').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset, P = PAGES[state.i];
  if (d.pick || d.c) { say(P.say); $('main').querySelectorAll('.miss').forEach(x => x.classList.remove('miss')); }
  if (d.res!==undefined) { go(PAGES.findIndex(x => x.h===resultPage)); return; }
  if (d.s) { state.s[d.s] = !state.s[d.s]; Sound.play(state.s[d.s]?'snap':'undo'); render(); }
  else if (d.guess) { state.guess = d.guess; Sound.play('snap'); render(); }
  else if (d.pick) { state.sel[P.meas] = d.pick; state.s = Object.fromEntries(Object.entries(state.s).filter(([k]) => !k.startsWith(state.i+':'))); Sound.play('tap'); render(); }
  else if (d.jump) { const [c,p] = d.jump.split('-'); state.sel[c] = p; state.fromResult = true; go(PAGES.findIndex(x => x.meas===c)); }
  else if (d.c) {
    state.c[d.c] = !state.c[d.c];
    Sound.play(state.c[d.c] ? (P.need && allOn(P.need,P.n) ? (P.need==='tidy'?'clear':'ok') : 'snap') : 'undo');
    render();
    if (P.need==='tidy' && allOn('tidy',4)) $('main').scrollTop = $('main').scrollHeight;
  }
});
/* 値の入力。打っている間は画面を作り直さない */
$('main').addEventListener('input', e => {
  const k = e.target.dataset.v; if (!k) return;
  const clean = e.target.value.replace(/[０-９．]/g, ch => ch==='．'?'.':String.fromCharCode(ch.charCodeAt(0)-0xFEE0)).replace(/[^0-9.]/g,'').slice(0,6);
  e.target.value = clean;
  if (clean) values[k] = clean; else delete values[k];
  save(); say(PAGES[state.i].say);
  const c = PAGES[state.i].meas; $('after').innerHTML = after(c); ready();
});
$('main').addEventListener('change', e => {
  if (!e.target.dataset.v || !e.target.value) return;
  const c = PAGES[state.i].meas;
  Sound.play(doneMeas(c) ? 'ok' : 'snap');
  const t = $('main').querySelector(`[data-pick="${sel(c)}"] small`); if (t) t.textContent = '✓ 入力ずみ';
  $('after').innerHTML = after(c);
  const im = $('chara').querySelector('img'); if (im) { im.className = ''; void im.offsetWidth; im.className = 'jump'; }
  rail(); ready();
});
$('main').addEventListener('keydown', e => { if (e.key==='Enter' && e.target.dataset.v) e.target.blur(); });
/* 横にはらうと、前後の手順へ */
let touch = null;
$('main').addEventListener('pointerdown', e => { touch = e.pointerType==='touch' && !e.target.closest('input') ? [e.clientX,e.clientY] : null; });
$('main').addEventListener('pointerup', e => {
  if (!touch) return; const dx=e.clientX-touch[0], dy=e.clientY-touch[1]; touch=null;
  if (Math.abs(dx)>90 && Math.abs(dy)<50) go(state.i+(dx<0?1:-1));
});
$('main').style.touchAction = 'pan-y';
window.addEventListener('keydown', e => { if (e.target.tagName==='INPUT') return; if (e.key==='ArrowRight') go(state.i+1); else if (e.key==='ArrowLeft') go(state.i-1); });
const soundLabel = () => { $('soundBtn').textContent = Sound.on?'🔊 音あり':'🔇 音なし'; };
$('soundBtn').addEventListener('click', () => { Sound.toggle(); soundLabel(); }); soundLabel();
let armed = null;
$('resetBtn').addEventListener('click', () => {
  const b = $('resetBtn');
  if (!armed) { b.textContent = '値も消す？もう一度'; Sound.play('tap'); armed = setTimeout(() => { armed=null; b.textContent='はじめから'; }, 3000); return; }
  clearTimeout(armed); armed = null; warned = null; b.textContent = 'はじめから'; state = fresh(); values = {}; shown = -1; render();
});
/* 確認用：#s=4&p=B */
{ const h = new URLSearchParams(location.hash.slice(1)), n = +h.get('s');
  if (n>0) { state.i = Math.min(PAGES.length,n)-1; state.seen[state.i] = true; }
  if (h.get('p') && PAGES[state.i].meas) state.sel[PAGES[state.i].meas] = h.get('p'); }
render();
