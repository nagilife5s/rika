'use strict';
/* オームの法則の実験ナビ。関係も、測定の値も、こちらからは書かない。入れた値はこの端末の中だけに残し、送信しない */
const $ = id => document.getElementById(id);
const INK = Art.INK;
document.body.insertAdjacentHTML('afterbegin', Art.DEFS);
const VOLTS = [1,2,3,4,5], RES = [10,20,30];

/* ---------- 絵 ---------- */
const svg = (body, vb, label='') => `<svg viewBox="${vb}" role="img" aria-label="${label}">${body}</svg>`;
const put = (type, x, y) => `<g transform="translate(${x} ${y})">${Art.part({type, rot:0, on:false})}</g>`;
const cable = (d,color) => `<path d="${d}" fill="none" stroke="#101733" stroke-width="11" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round"/>`;
const coil = (x,y,color) => cable(`M${x-30} ${y}C${x-30} ${y-30} ${x+28} ${y-30} ${x+28} ${y-6}S${x-20} ${y+20} ${x-20} ${y-4}S${x+18} ${y-20} ${x+34} ${y+20}`,color);
const meterBody = (kind, x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">${Meters.body(kind,0)}</g>`;
const strip = a => `<div class="strip">${a.map(([b,t])=>`<figure>${svg(b,'-62 -42 124 84')}<figcaption>${t}</figcaption></figure>`).join('')}</div>`;
/* 熱くなった抵抗器と、さわらない印 */
const HOT = `<figure class="fig">${svg(`${[-24,0,24].map(x=>`<path class="heat" d="M${x} -28c-8 -8 8 -12 0 -22s8 -12 0 -20" fill="none" stroke="#FF6B3D" stroke-width="6" stroke-linecap="round"/>`).join('')}<g transform="scale(1.5)">${Art.part({type:'resistor'})}</g>`,'-120 -80 240 130','熱くなった抵抗器')}<figcaption>抵抗器は熱くなることがある。<span class="nw">すぐさわらない</span></figcaption></figure>`;
/* 回路図（生徒がかいたあとに開く） */
const DIAGRAM = `<svg class="diagram" viewBox="0 0 320 230" role="img" aria-label="電源・スイッチ・電流計・抵抗器・電圧計の回路図">
  <path d="M40 40H92M148 40H183M237 40H290V150H190M130 150H40V40M90 150V200H133M187 200H230V150" fill="none" stroke="${INK}" stroke-width="3"/>
  <path d="M92 40H112M128 40H148" stroke="${INK}" stroke-width="3"/><path d="M112 20V60" stroke="${INK}" stroke-width="3"/><path d="M128 28V52" stroke="${INK}" stroke-width="7"/>
  <text x="100" y="24" font-size="18" text-anchor="middle" fill="${INK}">＋</text><text x="142" y="24" font-size="18" text-anchor="middle" fill="${INK}">−</text>
  <circle cx="210" cy="40" r="27" fill="#fff" stroke="${INK}" stroke-width="3"/><text x="210" y="50" font-size="28" text-anchor="middle" fill="${INK}">A</text>
  <rect x="130" y="138" width="60" height="24" fill="#fff" stroke="${INK}" stroke-width="3"/>
  <circle cx="160" cy="200" r="27" fill="#fff" stroke="${INK}" stroke-width="3"/><text x="160" y="210" font-size="28" text-anchor="middle" fill="${INK}">V</text>
  <circle cx="90" cy="150" r="5" fill="${INK}"/><circle cx="230" cy="150" r="5" fill="${INK}"/>
  <path d="M40 80V102" stroke="#fff" stroke-width="7"/><circle cx="40" cy="80" r="4" fill="${INK}"/><circle cx="40" cy="106" r="4" fill="${INK}"/><path d="M40 106L22 82" stroke="${INK}" stroke-width="3"/>
</svg>`;

/* ---------- 部品 ---------- */
const list = a => `<ol class="do">${a.map((x,i)=>{ const id=state.i+':'+i; return `<li><button data-s="${id}" aria-pressed="${!!state.s[id]}"><i>${state.s[id]?'✓':i+1}</i><span>${x}</span></button></li>`; }).join('')}</ol>`;
const checks = (key,a) => `<div class="checks">${a.map((x,i)=>{ const id=key+i, on=!!state.c[id]; return `<button class="chk" data-c="${id}" aria-pressed="${on}"><span class="box">${on?'✓':''}</span><span>${x}</span></button>`; }).join('')}</div>`;
const allOn = (key,n) => Array.from({length:n},(_,i)=>state.c[key+i]).every(Boolean);
const chips = a => a.map(o=>`<span>${o}</span>`).join(' → ');
const resName = n => state.res[n] ? state.res[n]+'Ω' : '？Ω';
const need2 = () => state.res.length===2;
const filled = n => need2() && VOLTS.every(v => state.v[state.res[n]+':'+v]);

/* 表：電圧ごとの電流。電流の単位は班で選ぶ */
function table(cols) {
  return `<table class="data"><thead><tr><th>電圧〔V〕</th>${cols.map(c=>`<th>${c}Ω の電流〔${state.unit}〕</th>`).join('')}</tr></thead><tbody>${VOLTS.map(v=>`<tr><th>${v}</th>${cols.map(c=>{ const id=c+':'+v; return `<td><input inputmode="decimal" autocomplete="off" data-v="${id}" value="${state.v[id]||''}" aria-label="${c}Ω ${v}Vのときの電流"></td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
}
const unitPick = () => `<div class="unit" role="group" aria-label="電流の単位">単位 ${['A','mA'].map(u=>`<button data-unit="${u}" aria-pressed="${state.unit===u}">${u}</button>`).join('')}</div>`;
const timerBox = () => `<div class="timer" id="timer"><button id="timerBtn">⏱ 10秒タイマー</button><b id="timerNum">10</b></div>`;
function measurePage(n) {
  if (!need2()) return `<p class="warn">先に、2画面目で抵抗器を2種類えらぼう。</p><button class="btn next go2" data-go="1">回路図の画面へ</button>`;
  return `<p class="key">${n+1}つ目の抵抗器：<b>${resName(n)}</b>　を測ろう</p><div class="cols"><div>${n===0?'':'<p class="ws">抵抗器をかえるときは、つまみを0にして電源を切る。熱いかもしれないので、<span class="nw">すぐさわらない</span>。</p>'}${list([
    '電流計と電圧計の針が0をさしているか確かめる。ずれていたら先生に知らせる','つまみが0のまま、電源装置のスイッチを入れる','回路のスイッチを入れて、10秒タイマーを押す','電圧計を見ながら、つまみを少しずつ回して電圧をあわせる（電源装置の目もりは使わない）。針が逆にふれたり、振り切れたりしたら、すぐ切る。逆なら＋と−を確かめ、振り切れたら5A端子にもどす','電流計を読む。10秒以内に<span class="nw">スイッチを切ってから、</span>表に入れる','電圧を1Vから5Vまで、1Vずつかえて、くりかえす'])}${timerBox()}
    </div>
    <div class="card">${unitPick()}${table(state.res.slice(0,n+1))}${n===1?'<p class="ask">電圧が2倍のとき、電流は？<br>表を見て、ワークシートに書こう。</p>':''}<small class="keep">入れた値は、この端末の中だけに残るよ。どこにも送らない。</small></div></div>`+
    (n===0?'<p class="ws">ワークシートにも、値を書こう。</p>':'');
}

const NAGIRA=['nagira-setsumei','なぎら'], MIZU=['mizu|follow','水の精霊'], SENSHI=['warrior-a-puzzled','戦士A'], TEIKOU=['teikouji','テイコウジ'];
const PAGES = [
  { tab:'安全', t:'安全を確かめよう', who:[TEIKOU, ['nagira-stop','なぎら']], say:'熱くなるから、気をつけて！', warn:true, need:'safe', n:4,
    h:() => `<p class="warn"><big>電流は、10秒より長く流さない。</big>抵抗器が熱くなり、やけどのおそれがある。</p><div class="cols"><div>${HOT}</div><div>${checks('safe',['つなぐとき・<span class="nw">つなぎかえるときは、</span>電源装置のスイッチを切る','電流は、10秒より長く流さない','抵抗器は熱くなることがあるので、<span class="nw">すぐさわらない</span>','−端子は、大きいほうから使う'])}</div></div>` },
  { tab:'回路図', t:'回路図と条件をたしかめよう', who:[NAGIRA], say:'電圧を上げると、どうなる？', need:'ok', n:1,
    h:() => `<p class="key">抵抗器を2種類えらび、1つずつ測る。電圧は <b>1V から 5V まで、1V ずつ</b>。</p><div class="cols"><div class="card">
      <p class="cap">① 抵抗器を2種類えらぶ</p><div class="res">${RES.map(r=>`<button data-res="${r}" aria-pressed="${state.res.includes(r)}">${r}Ω</button>`).join('')}</div>
      <p class="cap">② ワークシートに回路図をかく</p>${checks('ok',['回路図と条件を<span class="nw">班で決めて、</span><span class="nw">先生のOKをもらった</span>'])}</div>
      <div class="card center">${state.open ? DIAGRAM+'<p class="cap">自分の図と、くらべよう</p>' : `<p class="cap">回路図は、かいてから開こう</p><button class="btn next" id="openBtn">${state.ask?'かいたから、開く':'かいたら開く'}</button>${state.ask?'<p class="cap">本当に、かいた？</p>':''}`}</div></div>` },
  { tab:'組む', t:'回路を組もう', who:[SENSHI], say:'電流計と電圧計、つなぎ方は同じかな？', need:'build', n:1,
    h:() => `<p class="key">電流計は<b>直列</b>、電圧計は<b>並列</b>。</p><div class="cols"><div class="card">${list([
      '電源装置と回路のスイッチが切で、つまみが0か確かめる','電源装置・スイッチ・抵抗器を1本の道につなぐ','道を1か所切って、電流計を入れる（直列）','抵抗器の両はしに、電圧計をつなぐ（並列）','電流計・電圧計の＋端子は、電源の＋極側につなぐ','回路図を指でたどって、同じか確かめる'])}${checks('build',['つなぎ方を班で確かめた'])}</div>
      <div class="meterpair"><figure class="meterfig"><svg class="mbody" viewBox="-165 -122 330 236" role="img" aria-label="電流計の端子">${Meters.body('A',0)}</svg><p class="order">電流計の−端子：${chips(['5A','500mA'])}</p></figure>
      <figure class="meterfig"><svg class="mbody" viewBox="-165 -122 330 236" role="img" aria-label="電圧計の端子">${Meters.body('V',0)}</svg><p class="order">電圧計の−端子：${chips(['300V','15V'])}</p></figure><p class="ws">−端子をかえるときも、電源を切ってから。</p></div></div>` },
  { tab:'1つ目', col:0, t:'1つ目の抵抗器を測ろう', who:[MIZU], say:'針の先をよく見て。', h:() => measurePage(0) },
  { tab:'2つ目', col:1, t:'2つ目の抵抗器を測ろう', who:[MIZU], say:'2つの表を、くらべてみて。', h:() => measurePage(1) },
  { tab:'片づけ', t:'片づけよう', who:[['nagira-otsukare','なぎら']], say:'おつかれさま！', need:'tidy', n:4,
    h:() => strip([[put('power',0,0),'切る'],[put('resistor',0,0),'熱に注意'],[coil(0,4,'#E5484D'),'導線'],[meterBody('A',0,0,.38),'電流計'],[meterBody('V',0,0,.38),'電圧計']]) + checks('tidy',['電源装置のつまみを0にして、スイッチを切る','抵抗器が冷めてから、さわる','導線は、クリップやプラグを持ってはずす','器具の数を確かめて、もとの場所へもどす']) +
      (allOn('tidy',4) ? `<p class="done">実験クリア！</p><div class="party"><img src="chara/senshi-a.webp" alt="戦士A"><img src="chara/nagira-celebrate.webp" alt="なぎら"><img src="chara/mizu.webp" alt="水の精霊"></div><a class="btn next go2" href="../ohm-sim/index.html">オームラボへ ▶</a>` : '') },
];

/* ---------- 動き ---------- */
const KEY='ohm.navi';
const fresh = () => ({ i:0, c:{}, s:{}, v:{}, res:[], unit:'A', open:false, ask:false, seen:{0:true} });
let state = fresh();
try { state = Object.assign(state, JSON.parse(localStorage.getItem(KEY)||'{}')); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} };

/* 10秒タイマー（画面をかえても止まらない。0になったら知らせる） */
let clock=null, left=10, ringing=false;
function drawTimer() {
  /* タイマーのない画面でも、止めるボタンを出す */
  let off=$('stopBtn'); const n=$('timerNum');
  if (clock && !n) { if (!off) $('chara').insertAdjacentHTML('beforeend','<button id="stopBtn">■ 切った（止める）</button>'); }
  else if (off) off.remove();
  if (!n) return;
  n.textContent = ringing ? 'スイッチを切ろう！' : left;
  $('timer').classList.toggle('run', !!clock && !ringing); $('timer').classList.toggle('ring', ringing);
  $('timerBtn').textContent = clock ? '■ 切った（止める）' : '⏱ 10秒タイマー';
}
const sayLine = t => { const p=$('chara').querySelector('.say'); if (p) p.textContent=t; };
function stopTimer() { const was=clock||ringing; clearInterval(clock); clock=null; left=10; ringing=false; drawTimer(); if (was) sayLine(PAGES[state.i].say); }
function startTimer() {
  if (clock) return stopTimer();
  Sound.play('sw'); const end=Date.now()+10000; left=10; let last=10, rang=0;
  clock=setInterval(() => {
    left=Math.max(0, Math.ceil((end-Date.now())/1000));
    if (left!==last) { last=left; if (left && left<=3) Sound.play('tap'); }
    if (!left) { ringing=true; if (Date.now()-rang>1500) { rang=Date.now(); Sound.play('short'); } sayLine('10秒たった！スイッチを切ろう！'); }
    else sayLine('あと '+left+' 秒');
    drawTimer();
  }, 200);
  drawTimer();
}

let shown = -1;
function render(dir) {
  const P = PAGES[state.i], moved = shown!==state.i; shown = state.i;
  const top = $('main').scrollTop;
  $('rail').innerHTML = PAGES.map((p,i)=>`<button data-go="${i}" class="${state.seen[i]&&i!==state.i&&(p.need?allOn(p.need,p.n):filled(p.col))?'seen':''}" ${i===state.i?'aria-current="step"':''} aria-label="${i+1}　${p.t}"><b>${i+1}</b><span>${p.tab}</span></button>`).join('');
  $('main').innerHTML = `<div class="page${moved?(dir<0?' back':''):'" style="animation:none'}"><h2>${P.t}</h2>${P.h()}</div>`;
  $('main').scrollTop = moved ? 0 : top;
  if (moved) $('chara').innerHTML = P.who.map(([n,alt]) => { const [f,cls='']=n.split('|'); return `<img src="chara/${f}.webp" alt="${alt}" class="${cls}">`; }).join('') + `<p class="say${P.warn?' warn':''}">${P.say}</p>`;
  $('back').disabled = state.i===0;
  $('next').disabled = state.i===PAGES.length-1;
  const marks=[...$('main').querySelectorAll('[data-s],[data-c]')];
  $('next').classList.toggle('ready', marks.length>0 && marks.every(m=>m.getAttribute('aria-pressed')==='true'));
  drawTimer(); save();
}
let warned=null, unitArm='';
function go(i) {
  i = Math.max(0, Math.min(PAGES.length-1, i)); if (i===state.i) return;
  const P=PAGES[state.i];
  if (i>state.i && P.need && P.need!=='tidy' && warned!==state.i && (!allOn(P.need,P.n) || (P.need==='ok' && !need2()))) {
    warned=state.i; Sound.play('ng');
    $('chara').querySelector('.say').textContent = P.need==='ok' && !need2() ? '抵抗器を2種類えらぼう。' : 'まだ確かめていない項目があるよ。';
    const miss=$('main').querySelector('[data-c][aria-pressed="false"], .res'); if (miss) { miss.scrollIntoView({block:'center',behavior:'smooth'}); miss.classList.add('look'); }
    return;
  }
  unitArm=''; const dir = i-state.i; state.i = i; state.seen[i] = true; Sound.play('tap'); render(dir);
}
$('chara').addEventListener('click', e => { if (e.target.closest('#stopBtn')) stopTimer(); });
$('back').addEventListener('click', () => go(state.i-1));
$('next').addEventListener('click', () => go(state.i+1));
$('rail').addEventListener('click', e => { const b=e.target.closest('[data-go]'); if (b) go(+b.dataset.go); });
$('main').addEventListener('click', e => {
  const step=e.target.closest('[data-s]'), c=e.target.closest('[data-c]'), r=e.target.closest('[data-res]'), u=e.target.closest('[data-unit]'), g=e.target.closest('[data-go]');
  if (g) return go(+g.dataset.go);
  if (e.target.closest('#timerBtn')) return startTimer();
  if (e.target.closest('#openBtn')) { if (state.ask) { state.open=true; Sound.play('lamp'); } else { state.ask=true; Sound.play('tap'); } return render(); }
  if (r) {
    const x=+r.dataset.res, had=state.res.includes(x);
    if (had) state.res=state.res.filter(y=>y!==x); else if (state.res.length<2) state.res.push(x); else { Sound.play('ng'); return; }
    Sound.play(had?'undo':'snap'); return render();
  }
  if (u) {
    const to=u.dataset.unit; if (to===state.unit) return;
    if (Object.values(state.v).some(Boolean) && unitArm!==to) { unitArm=to; Sound.play('ng'); $('chara').querySelector('.say').textContent='入れた数は変わらないよ。単位をまちがえていたときは、もう一度押してね。'; return; }
    unitArm=''; state.unit=to; Sound.play('tap'); if (!clock) sayLine(PAGES[state.i].say); return render();
  }
  if (step) { state.s[step.dataset.s]=!state.s[step.dataset.s]; Sound.play(state.s[step.dataset.s]?'snap':'undo'); render(); }
  else if (c) {
    state.c[c.dataset.c]=!state.c[c.dataset.c];
    const P=PAGES[state.i]; Sound.play(state.c[c.dataset.c] ? (P.need && allOn(P.need,P.n) ? (P.need==='tidy'?'clear':'ok') : 'snap') : 'undo');
    render();
    if (P.need==='tidy' && allOn('tidy',4)) $('main').scrollTop = $('main').scrollHeight;
  }
});
const clean = t => { const x=t.replace(/[０-９．]/g, c=>String.fromCharCode(c.charCodeAt(0)-0xFEE0)).replace(/[,、。]/g,'.').replace(/[^0-9.]/g,''); const i=x.indexOf('.'); return i<0 ? x : x.slice(0,i+1)+x.slice(i+1).replace(/\./g,''); };
$('main').addEventListener('input', e => { const b=e.target.closest('[data-v]'); if (b) { const x=clean(b.value); if (x!==b.value) b.value=x; state.v[b.dataset.v]=x; if (unitArm) { unitArm=''; if (!clock) sayLine(PAGES[state.i].say); } save(); } });
/* 横にはらうと、前後の手順へ */
let touch = null;
$('main').addEventListener('pointerdown', e => { touch = e.pointerType==='touch' && !e.target.closest('input') ? [e.clientX,e.clientY] : null; });
$('main').addEventListener('pointerup', e => {
  if (!touch) return; const dx=e.clientX-touch[0], dy=e.clientY-touch[1]; touch=null;
  if (Math.abs(dx)>90 && Math.abs(dy)<50) go(state.i+(dx<0?1:-1));
});
$('main').style.touchAction = 'pan-y';
window.addEventListener('keydown', e => { if (e.target.closest && e.target.closest('input')) return; if (e.key==='ArrowRight') go(state.i+1); else if (e.key==='ArrowLeft') go(state.i-1); });
const soundLabel = () => { $('soundBtn').textContent = Sound.on?'🔊 音あり':'🔇 音なし'; };
$('soundBtn').addEventListener('click', () => { Sound.toggle(); soundLabel(); }); soundLabel();
let armed=null;
$('resetBtn').addEventListener('click', () => {
  const b=$('resetBtn');
  if (!armed) { b.textContent='もう一度で消す'; Sound.play('tap'); armed=setTimeout(() => { armed=null; b.textContent='はじめから'; }, 3000); return; }
  clearTimeout(armed); armed=null; warned=null; b.textContent='はじめから'; stopTimer(); state=fresh(); shown=-1; render();
});
{ const n=+new URLSearchParams(location.hash.slice(1)).get('s'); if (n>0) { state.i=Math.min(PAGES.length,n)-1; state.seen[state.i]=true; } }  // 確認用：#s=3
render();
