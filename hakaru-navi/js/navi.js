'use strict';
/* 実験ナビ。結果（点くかどうか）は画面に出さない */
const $ = id => document.getElementById(id);
const INK = Art.INK;
document.body.insertAdjacentHTML('afterbegin', Art.DEFS);

/* ---------- 絵 ----------（測定の結果の値は、どこにもかかない） */
const svg = (body, vb, label='') => `<svg viewBox="${vb}" role="img" aria-label="${label}">${body}</svg>`;
const put = (type, x, y) => `<g transform="translate(${x} ${y})">${Art.part({type, rot:0, on:false})}</g>`;
const txt = (x,y,s,size=15,color='#fff') => `<text x="${x}" y="${y}" font-size="${size}" font-weight="700" text-anchor="middle" fill="${color}">${s}</text>`;
const cable = (d,color) => `<path d="${d}" fill="none" stroke="#101733" stroke-width="11" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round"/>`;
const meterBody = (kind, x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">${Meters.body(kind,0)}</g>`;
const coil = (x,y,color) => cable(`M${x-30} ${y}C${x-30} ${y-30} ${x+28} ${y-30} ${x+28} ${y-6}S${x-20} ${y+20} ${x-20} ${y-4}S${x+18} ${y-20} ${x+34} ${y+20}`,color);
const TOOLS = [
  ['ammeter','電流計','電流の大きさをはかる', meterBody('A',0,0,.38)],
  ['voltmeter','電圧計','電圧の大きさをはかる', meterBody('V',0,0,.38)],
  ['power','電源装置','電圧を加える', put('power',0,0)],
  ['resistor','抵抗器','はかる相手', put('resistor',0,0)],
  ['switch','スイッチ','回路を入れる・切る', put('switch',0,0)],
  ['wire','導線','端子どうしをつなぐ', coil(0,4,'#E5484D')],
];
const toolCard = ([id,name,desc,body], hide) => {
  const show = !hide || state.peek[id];
  return `<button class="tool" data-tool="${id}" aria-label="${show?name:'名前をかくしています。タップで見る'}">${svg(body,'-62 -42 124 84')}${show?`${name}<small>${desc}</small>`:'<span class="hidden-name">？</span><small>タップで名前</small>'}</button>`;
};
/* してはいけないつなぎ方：赤は電源の＋→電流計の＋端子、黒は電源の−→5A端子。導線は端子の上から差しこむ（目もり板と文字にかけない） */
const plug = (x,color) => `<rect x="${x-9}" y="42" width="18" height="24" rx="5" fill="${color}" stroke="#fff" stroke-width="2"/><path d="M${x-9} 58h18" stroke="#FFD45C" stroke-width="3"/>`;
const SHORT = `<figure class="fig">${svg(put('power',100,150)+meterBody('A',320,135,.7)
  +cable('M40 150C4 140 4 12 70 12H358C384 12 393.5 22 393.5 46','#E5484D')
  +cable('M160 150C196 150 196 125 196 90C196 45 225 30 275 30C325 30 344.5 30 344.5 46','#2B3048')
  +plug(393.5,'#E5484D')+plug(344.5,'#2B3048')
  +`<path d="M82 42l66 66M148 42l-66 66" stroke="#FF3B57" stroke-width="14" stroke-linecap="round"/>`,'0 0 460 220','電流計を電源装置に直接つないだ、してはいけないつなぎ方')}<figcaption>してはいけない：電流計を電源に直接つなぐ</figcaption></figure>`;
/* 端子をえらぶと、読む段と1目もりが分かる（値はかかない） */
const INFO = {
  A:{ A5:['上の段（0〜5）','0.1A','0.01A'], A500:['下の段の数字を10倍する','10mA','1mA'], A50:['下の段（0〜50）','1mA','0.1mA'] },
  V:{ V300:['下の段の数字を100倍する','10V','1V'], V15:['上の段（0〜15）','0.5V','0.05V'], V3:['下の段（0〜3）','0.1V','0.01V'] },
};
function readPage(kind) {
  const M = Meters.P[kind], sel = state.pick[kind], info = sel && INFO[kind][sel];
  return `<div class="cols"><div><figure class="meterfig">${Meters.faceSVG(kind,0,'針が0の目もり盤')}<figcaption>使った−端子をえらぼう</figcaption>
      <div class="pick">${M.minus.map(([id,label])=>`<button data-k="${kind}" data-t="${id}" aria-pressed="${sel===id}">${label}</button>`).join('')}</div></figure>
      ${info ? `<p class="key">読む段：${info[0]}<br>1目もり：${info[1]}　→　${info[2]}の位まで読む</p>` : '<p class="key">−端子をえらぶと、読み方が出るよ。</p>'}</div>
    <div><div class="card">${list(['電源装置とスイッチを入れ、つまみを少しずつ上げて、先生が決めた電圧にする','針が逆にふれた・振り切れたら、すぐスイッチを切る',kind==='A'?'読みが500mAより小さければ、スイッチを切ってから500mAへ。50mAより小さければ50mAへ':'読みが15Vより小さければ、スイッチを切ってから15Vへ。3Vより小さければ3Vへ','針を正面から見て、最小目もりの10分の1まで読む'])}</div><p class="ws">ワークシートに、使った−端子と値を書こう。</p></div></div>`;
}
/* どこをさわるかの絵（つなぎ終わった形はかかない） */
const sketch = kind => {
  const loop = `<path d="M40 20H110M122 20H260V90H190M110 90H40V20" fill="none" stroke="#14182B" stroke-width="3"/><path d="M110 8v24M122 14v12" stroke="#14182B" stroke-width="3"/><rect x="110" y="80" width="80" height="20" fill="#fff" stroke="#14182B" stroke-width="3"/>`;
  const mark = kind==='A'
    ? `<circle cx="260" cy="55" r="17" fill="#fff"/><text x="260" y="65" text-anchor="middle" font-size="28">✂</text><text x="200" y="60" text-anchor="middle" font-size="15" font-weight="700" fill="#14182B">ここを切る</text>`
    : `<circle cx="95" cy="90" r="9" fill="#FF9D3C"/><circle cx="205" cy="90" r="9" fill="#FF9D3C"/><text x="150" y="68" text-anchor="middle" font-size="15" font-weight="700" fill="#14182B">抵抗器の両はし</text>`;
  return `<svg class="sketch" viewBox="20 0 270 108" role="img" aria-label="${kind==='A'?'回路の道を切る所':'抵抗器の両はし'}">${loop}${mark}</svg>`;
};
/* つなぐページ：手順と、−端子をかえる順 */
const connectPage = (kind, lead, steps, order, key) => `<p class="key">${lead}</p><div class="cols"><div><figure class="meterfig conn"><svg class="mbody" viewBox="-165 -122 330 236" role="img" aria-label="${kind==='A'?'電流計':'電圧計'}の端子">${Meters.body(kind,0)}</svg><figcaption>＋端子は赤、−端子は黒の3つ</figcaption>${sketch(kind)}<p class="order">−端子は ${order.map(o=>`<span>${o}</span>`).join(' → ')} の順</p></figure></div>
  <div><div class="card">${list(steps)}</div>${checks(key,['つなぎ方を班で確かめた'])}</div></div>`;
const list = a => `<ol class="do">${a.map((x,i)=>{ const id=state.i+':'+i; return `<li><button data-s="${id}" aria-pressed="${!!state.s[id]}"><i>${state.s[id]?'✓':i+1}</i><span>${x}</span></button></li>`; }).join('')}</ol>`;
const checks = (key,a) => `<div class="checks">${a.map((x,i)=>{ const id=key+i, on=!!state.c[id]; return `<button class="chk" data-c="${id}" aria-pressed="${on}"><span class="box">${on?'✓':''}</span><span>${x}</span></button>`; }).join('')}</div>`;
const allOn = (key,n) => Array.from({length:n},(_,i)=>state.c[key+i]).every(Boolean);

const strip = a => `<div class="strip">${a.map(([b,t])=>`<figure>${svg(b,'-62 -42 124 84')}<figcaption>${t}</figcaption></figure>`).join('')}</div>`;
const NAGIRA=['nagira-setsumei','なぎら'], MIZU=['mizu|follow','水の精霊'], SENSHI=['warrior-a-puzzled','戦士A'];
const PAGES = [
  { tab:'道具', t:'道具を確かめよう', who:[NAGIRA], say:'はかってみよう。',
    h:() => `<p class="key">抵抗器に流れる電流と、加わる電圧をはかろう。</p><button class="pill toggle" id="hideBtn" aria-pressed="${state.hide}">${state.hide?'名前を全部見る':'名前をかくして、言えるか試す'}</button><div class="tools">${TOOLS.map(t=>toolCard(t,state.hide)).join('')}</div>` },
  { tab:'安全', t:'安全を確かめよう', who:[['tanraku-run|run','タンラク'], ['nagira-stop','なぎら']], say:'実物では危険！', warn:true, need:'safe', n:4,
    h:() => `<p class="warn"><big>電流計は、電源に直接・抵抗器に並列につながない。</big>大きな電流が流れて、こわれるおそれがある。</p><div class="cols"><div>${SHORT}</div><div>${checks('safe',['つなぐとき・はずすときは、電源装置のスイッチを切る','電圧は、先生が決めた値にする','−端子は、いちばん大きいものから使う','熱い・においがするときは、すぐ切って先生をよぶ'])}</div></div>` },
  { tab:'電流計', t:'電流計をつなごう', who:[MIZU], say:'電流の道を、目でたどってみて。', need:'ca', n:1,
    h:() => connectPage('A', '電流計は、はかりたい所の道を切って、<b>間に入れる（直列）</b>。',
      ['電源装置・回路のスイッチが切で、つまみが0か確かめる。電流計の針が0をさしているかも見る','電源装置・スイッチ・抵抗器を1本の道につなぐ','道を1か所切る','電源の＋側につながる導線を＋端子へ、もう一方を5A端子へ'], ['5A','500mA','50mA'], 'ca') },
  { tab:'電流', t:'電流を読もう', who:[MIZU], say:'針の先をよく見て。', h:() => readPage('A') },
  { tab:'はずす', t:'電流計をはずそう', who:[SENSHI], say:'はずす前に、することは？',
    h:() => `${strip([[put('power',0,0),'つまみを0'],[put('switch',0,0),'切る'],[coil(0,4,'#E5484D'),'はずす'],[coil(0,4,'#2B3048'),'もとにつなぐ']])}<div class="card">${list(['つまみを0にする','電源装置のスイッチと、回路のスイッチを切る','電流計の導線をはずす','切った道を、もとのようにつなぐ'])}</div><p class="key">次は電圧計。つなぎ方は、電流計と同じかな？</p>` },
  { tab:'電圧計', t:'電圧計をつなごう', who:[SENSHI], say:'さっきと同じつなぎ方かな？', need:'cv', n:1,
    h:() => connectPage('V', '電圧計は、はかりたい抵抗器を<b>またいで（並列）</b>つなぐ。回路の道は切らない。',
      ['電源装置・回路のスイッチが切で、つまみが0か確かめる。電圧計の針が0をさしているかも見る','抵抗器の、電源の＋側のはし → ＋端子','抵抗器の反対のはし → 300V端子'], ['300V','15V','3V'], 'cv') },
  { tab:'電圧', t:'電圧を読もう', who:[MIZU], say:'針の先をよく見て。', h:() => readPage('V') },
  { tab:'片づけ', t:'片づけよう', who:[['nagira-otsukare','なぎら']], say:'おつかれさま！', need:'tidy', n:4,
    h:() => strip([[put('power',0,0),'切る'],[coil(0,4,'#E5484D'),'導線'],[meterBody('A',0,0,.38),'電流計'],[meterBody('V',0,0,.38),'電圧計']]) + checks('tidy',['電源装置のつまみを0にして、スイッチを切る','コンセントをぬく（プラグを持つ）','導線は、クリップやプラグを持ってはずす','電流計・電圧計の数を確かめて、もとの場所へもどす']) +
      (allOn('tidy',4) ? `<p class="done">実験クリア！</p><div class="party"><img src="chara/senshi-a.webp" alt="戦士A"><img src="chara/nagira-celebrate.webp" alt="なぎら"><img src="chara/mizu.webp" alt="水の精霊"></div>` : '') },
];

/* ---------- 動き ---------- */
const fresh = () => ({ i:0, p:{}, c:{}, s:{}, pick:{}, seen:{0:true}, hide:false, peek:{} });
let state = fresh();
try { state = Object.assign(state, JSON.parse(sessionStorage.getItem('hakaru.navi')||'{}')); } catch (e) {}
const save = () => { try { sessionStorage.setItem('hakaru.navi', JSON.stringify(state)); } catch (e) {} };
let shown = -1;
function render(dir) {
  const P = PAGES[state.i], moved = shown!==state.i; shown = state.i;
  const top = $('main').scrollTop;
  $('rail').innerHTML = PAGES.map((p,i)=>`<button data-go="${i}" class="${state.seen[i]&&i!==state.i&&(!p.need||allOn(p.need,p.n))?'seen':''}" ${i===state.i?'aria-current="step"':''} aria-label="${i+1}　${p.t}"><b>${i+1}</b><span>${p.tab}</span></button>`).join('');
  $('main').innerHTML = `<div class="page${moved?(dir<0?' back':''):'" style="animation:none'}"><h2>${P.t}</h2>${P.h()}</div>`;
  $('main').scrollTop = moved ? 0 : top;
  if (moved) $('chara').innerHTML = P.who.map(([n,alt]) => { const [f,cls='']=n.split('|'); return `<img src="chara/${f}.webp" alt="${alt}" class="${cls}">`; }).join('') + `<p class="say${P.warn?' warn':''}">${P.say}</p>`;
  $('back').disabled = state.i===0;
  $('next').disabled = state.i===PAGES.length-1;
  const marks=[...$('main').querySelectorAll('[data-s],[data-c]')];
  $('next').classList.toggle('ready', marks.length>0 && marks.every(m=>m.getAttribute('aria-pressed')==='true'));
  save();
}
let warned=null;
function go(i) {
  i = Math.max(0, Math.min(PAGES.length-1, i)); if (i===state.i) return;
  const sp = PAGES.findIndex(p => p.need==='safe');
  if (i>sp && state.i<=sp && !allOn('safe',4)) {   // 安全を確かめるまで、先へは進めない
    if (state.i!==sp) { state.i=sp; state.seen[sp]=true; render(1); }
    Sound.play('ng'); $('chara').querySelector('.say').textContent='4つ全部を確かめてから進もう。'; return;
  }
  if (i>state.i && PAGES[state.i].need && PAGES[state.i].need!=='tidy' && !allOn(PAGES[state.i].need,PAGES[state.i].n) && warned!==state.i) {
    warned=state.i; Sound.play('ng');
    $('chara').querySelector('.say').textContent='まだ確かめていない項目があるよ。';
    const miss=$('main').querySelector('[data-c][aria-pressed="false"]'); if (miss) { miss.scrollIntoView({block:'center',behavior:'smooth'}); miss.classList.add('look'); }
    return;
  }
  const dir = i-state.i; state.i = i; state.seen[i] = true; Sound.play('tap'); render(dir);
}
$('back').addEventListener('click', () => go(state.i-1));
$('next').addEventListener('click', () => go(state.i+1));
$('rail').addEventListener('click', e => { const b=e.target.closest('[data-go]'); if (b) go(+b.dataset.go); });
$('main').addEventListener('click', e => {
  const step=e.target.closest('[data-s]'), p=e.target.closest('[data-p]'), c=e.target.closest('[data-c]'), t=e.target.closest('[data-tool]');
  const pk=e.target.closest('[data-k]');
  if (pk) { state.pick[pk.dataset.k]=pk.dataset.t; Sound.play('snap'); render(); }
  else if (step) { state.s[step.dataset.s]=!state.s[step.dataset.s]; Sound.play(state.s[step.dataset.s]?'snap':'undo'); render(); }
  else if (p) { state.p[p.dataset.p]=p.dataset.v; Sound.play('snap'); render(); }
  else if (c) {
    state.c[c.dataset.c]=!state.c[c.dataset.c];
    const P=PAGES[state.i]; Sound.play(state.c[c.dataset.c] ? (P.need && allOn(P.need,P.n) ? (P.need==='tidy'?'clear':'ok') : 'snap') : 'undo');
    render();
    if (P.need==='tidy' && allOn('tidy',4)) $('main').scrollTop = $('main').scrollHeight;
  } else if (t && state.hide) { state.peek[t.dataset.tool]=!state.peek[t.dataset.tool]; Sound.play('tap'); render(); }
  else if (e.target.closest('#hideBtn')) { state.hide=!state.hide; state.peek={}; Sound.play('tap'); render(); }
});
/* 横にはらうと、前後の手順へ */
let touch = null;
$('main').addEventListener('pointerdown', e => { touch = e.pointerType==='touch' ? [e.clientX,e.clientY] : null; });
$('main').addEventListener('pointerup', e => {
  if (!touch) return; const dx=e.clientX-touch[0], dy=e.clientY-touch[1]; touch=null;
  if (Math.abs(dx)>90 && Math.abs(dy)<50) go(state.i+(dx<0?1:-1));
});
$('main').style.touchAction = 'pan-y';
window.addEventListener('keydown', e => { if (e.key==='ArrowRight') go(state.i+1); else if (e.key==='ArrowLeft') go(state.i-1); });
const soundLabel = () => { $('soundBtn').textContent = Sound.on?'🔊 音あり':'🔇 音なし'; };
$('soundBtn').addEventListener('click', () => { Sound.toggle(); soundLabel(); }); soundLabel();
let armed=null;
$('resetBtn').addEventListener('click', () => {
  const b=$('resetBtn');
  if (!armed) { b.textContent='もう一度で消す'; Sound.play('tap'); armed=setTimeout(() => { armed=null; b.textContent='はじめから'; }, 3000); return; }
  clearTimeout(armed); armed=null; warned=null; b.textContent='はじめから'; state=fresh(); shown=-1; render();
});
{ const n=+new URLSearchParams(location.hash.slice(1)).get('s'); if (n>0) { state.i=Math.min(PAGES.length,n)-1; state.seen[state.i]=true; } }  // 確認用：#s=3
render();
