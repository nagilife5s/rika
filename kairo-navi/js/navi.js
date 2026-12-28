'use strict';
/* 実験ナビ。結果（点くかどうか）は画面に出さない */
const $ = id => document.getElementById(id);
const INK = Art.INK;
document.body.insertAdjacentHTML('afterbegin', Art.DEFS);

/* ---------- 絵 ---------- */
const svg = (body, vb, label='') => `<svg viewBox="${vb}" role="img" aria-label="${label}">${body}</svg>`;
const put = (type, x, y, extra={}, rot=0) => `<g transform="translate(${x} ${y}) rotate(${rot})">${Art.part({type, rot, on:false, ...extra})}</g>`;
const txt = (x,y,s,size=14,color='#fff') => `<text x="${x}" y="${y}" font-size="${size}" font-weight="700" text-anchor="middle" fill="${color}">${s}</text>`;
const post = (x,y) => `<circle cx="${x}" cy="${y}" r="10" fill="url(#gBrass)" stroke="${INK}" stroke-width="2.5"/>`;
const cable = (d,color) => `<path d="${d}" fill="none" stroke="#101733" stroke-width="11" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round"/>`;
const meter = c => `<rect x="-34" y="-28" width="68" height="62" rx="8" fill="url(#gBase)" stroke="${INK}" stroke-width="2.5"/><rect x="-27" y="-20" width="54" height="30" rx="4" fill="#fff" stroke="${INK}"/><path d="M-20 4Q0 -18 20 4" fill="none" stroke="${INK}" stroke-width="2"/><path d="M0 8L10 -10" stroke="#D2343A" stroke-width="3"/>
  ${[-27,-13,1,21].map((x,i)=>`<rect x="${x-5}" y="-40" width="10" height="13" rx="3" fill="${i<3?'#14182B':'#E5484D'}" stroke="${INK}"/>`).join('')}<text x="0" y="28" font-size="18" font-weight="700" text-anchor="middle" fill="${INK}">${c}</text>`;
const TOOLS = [
  ['power','電源装置','電気を流そうとする', put('power',0,0)],
  ['wire','導線','電気の通り道', cable('M-48 16C-30 -36 -4 -30 0 2s30 32 48 -16','#E5484D')+post(-48,18)+post(48,-16)],
  ['wani','ワニ口クリップ','はさんでつなぐ', `<g transform="scale(1.7) translate(-10 0)">${cable('M22 0H44','#22A35A')}${Art.clip(0,0,1,0,'#22A35A')}</g>`],
  ['banana','バナナクリップ','電源装置の穴にさす', `<g transform="scale(1.7) translate(-10 0)">${cable('M22 0H44','#E5484D')}${Art.clip(0,0,1,0,'#E5484D',true)}</g>`],
  ['bulb','豆電球','電気を使うところ', put('bulb',0,0)],
  ['resistor','抵抗器','電流の流れをさまたげる', put('resistor',0,0)],
  ['switch','スイッチ','回路を入れる・切る', put('switch',0,0)],
  ['ammeter','電流計','今日は名前だけ', meter('A')],
  ['voltmeter','電圧計','今日は名前だけ', meter('V')],
];
const toolCard = ([id,name,desc,body], hide) => {
  const show = !hide || state.peek[id];
  return `<button class="tool" data-tool="${id}" aria-label="${show?name:'名前をかくしています。タップで見る'}">${svg(body,'-62 -48 124 96')}${show?`${name}<small>${desc}</small>`:'<span class="hidden-name">？</span><small>タップで名前</small>'}</button>`;
};
/* 実験の机（部品だけ。つなぎ方はかかない） */
const bench = (parts, caption, label) => `<figure class="fig">${svg(parts,'0 0 460 210',label)}<figcaption>${caption}</figcaption></figure>`;
const coil = (x,color) => cable(`M${x-30} 176C${x-30} 146 ${x+28} 146 ${x+28} 170S${x-20} 196 ${x-20} 172S${x+18} 156 ${x+34} 196`,color);
const two = (colors, label) => bench(put('power',80,66)+put('bulb',230,66)+put('bulb',380,66)+colors.map((c,i)=>coil(230+(i-(colors.length-1)/2)*105,c)).join('')+txt(80,120,'電源装置')+txt(230,120,'豆電球①')+txt(380,120,'豆電球②'), '使う道具（つなぎ方は自分で考えよう）', label);
const BENCH1 = bench(put('power',120,66)+put('bulb',340,66)+coil(160,'#E5484D')+coil(300,'#2B3048')+txt(120,120,'電源装置')+txt(340,120,'豆電球')+txt(230,206,'導線'), '使う道具（つなぎ方は自分で考えよう）', '電源装置と豆電球1個と導線2本');
const BENCH2 = two(['#E5484D','#2B3048','#22A35A'], '電源装置と豆電球2個と導線3本');
const BENCH4 = two(['#E5484D','#2B3048','#22A35A','#E0A100'], '電源装置と豆電球2個と導線4本');
/* つなぎ方のコツ（クリップの使い方だけ） */
const CLIPS = bench(
  put('bulb',130,90)+Art.clip(70,90,-1,0,'#22A35A')+cable('M46 90C20 90 20 150 70 160','#22A35A')+
  `<rect x="262" y="50" width="120" height="90" rx="12" fill="url(#gBox)" stroke="${INK}" stroke-width="3"/><circle cx="296" cy="112" r="15" fill="#E5484D" stroke="#fff" stroke-width="3"/><circle cx="348" cy="112" r="15" fill="#14182B" stroke="#fff" stroke-width="3"/>`+txt(296,89,'＋',18)+txt(348,89,'−',18)+
  cable('M296 146C296 170 390 176 420 130','#E5484D')+`<g transform="translate(296 112) scale(1.3)">${Art.clip(0,0,0,1,'#E5484D',true)}</g>`+
  txt(120,190,'ワニ口は、金具をしっかりはさむ')+txt(335,190,'バナナは、穴のおくまでさす'),
  'クリップのつけ方', 'ワニ口クリップで豆電球の端子をはさみ、バナナクリップを電源装置の穴にさす図');
const SHORT = bench(
  put('power',230,135)+cable('M170 135H120V45H340V135H290','#E5484D')+Art.clip(170,135,-1,0,'#E5484D',true)+Art.clip(290,135,1,0,'#2B3048',true)+
  `<path d="M200 15l60 60M260 15l-60 60" stroke="#FF3B57" stroke-width="14" stroke-linecap="round"/>`,
  'してはいけないつなぎ方（＋と−を導線だけでつなぐ）', '電源装置の＋と−を導線だけでつないだ、してはいけないつなぎ方');
/* 予想のカード（どうなるかは絵でかかない） */
const cross = (x,y) => `<path d="M${x-27} ${y-24}l54 48M${x+27} ${y-24}l-54 48" stroke="#D8334A" stroke-width="7" stroke-linecap="round"/>`;
const ask = (x,y) => `<circle cx="${x}" cy="${y}" r="21" fill="#FFD45C" stroke="#fff" stroke-width="3"/>`+txt(x,y+12,'？',34,'#3A2200');
const lampIcon = key => key==='s'
  ? svg(put('bulb',-75,0)+put('bulb',75,0)+cross(-75,0)+ask(75,-48),'-150 -82 300 126','豆電球2個のうち1個をはずす')
  : svg(`<path d="M-118 0H-92V-42H-55M-92 0V42H-55M118 0H92V-42H55M92 0V42H55" fill="none" stroke="#101733" stroke-width="7" stroke-linejoin="round"/><circle cx="-92" cy="0" r="8" fill="#101733"/><circle cx="92" cy="0" r="8" fill="#101733"/>`+put('bulb',0,-42)+put('bulb',0,42)+cross(0,-42)+ask(128,42),'-150 -82 300 162','上と下に分かれた豆電球のうち1個をはずす');

/* ---------- ページ ---------- */
const WIRE_STEPS = ['電源装置（<b>直流</b>）のスイッチが<b>切</b>、つまみが<b>0</b>か確かめる','導線でつなぐ','班で、つないだ道を指でたどって確かめる','スイッチを入れ、先生が決めた電圧まで少しずつ上げる','確かめたら、つまみを0にしてスイッチを切る'];
const list = a => `<ol class="do">${a.map((x,i)=>{ const id=state.i+':'+i; return `<li><button data-s="${id}" aria-pressed="${!!state.s[id]}"><i>${state.s[id]?'✓':i+1}</i><span>${x}</span></button></li>`; }).join('')}</ol>`;
const checks = (key,a) => `<div class="checks">${a.map((x,i)=>{ const id=key+i, on=!!state.c[id]; return `<button class="chk" data-c="${id}" aria-pressed="${on}"><span class="box">${on?'✓':''}</span><span>${x}</span></button>`; }).join('')}</div>`;
const allOn = (key,n) => Array.from({length:n},(_,i)=>state.c[key+i]).every(Boolean);
const wirePage = (lead, fig) => `<p class="key">${lead}</p><div class="cols"><div>${fig}</div><div><div class="card">${list(WIRE_STEPS)}</div><p class="ws">ワークシートに、つないだ道をかこう。</p></div></div>`;
function predict(key, title) {
  const v = state.p[key];
  return `<p class="key">予想しよう。${title}の豆電球を1個はずすと、もう1個は？</p>
  <div class="cols"><div><figure class="fig">${lampIcon(key)}<figcaption>1個はずす。もう1個は？</figcaption></figure><div class="choices">${['ついたまま','消える'].map(o=>`<button class="choice" data-p="${key}" data-v="${o}" aria-pressed="${v===o}">${o}${v===o?'<em>予想した！</em>':''}</button>`).join('')}</div></div>
  <div>${v ? `<div class="card"><p><b>試そう。</b>（予想：${v}）</p>${list(['つまみを0にして、電源装置のスイッチを切る','豆電球は熱いことがある。少し待ってから、1個をソケットからはずす','スイッチを入れ、同じ電圧にして、もう1個を見る','スイッチを切って、豆電球をもどす'])}</div><p class="ws">ワークシートに、予想と結果を書こう。</p>`
    : '<p class="card">予想をえらぶと、試し方が出るよ。</p>'}</div></div>`;
}

const NAGIRA=['nagira-setsumei','なぎら'], MIZU=['mizu|follow','水の精霊'], SENSHI=['warrior-a-puzzled','戦士A'];
const PAGES = [
  { tab:'はじめ', t:'この時間にすること', who:[['nagira-kangei','なぎら']], say:'実物で回路をつくるよ。',
    h:() => `<p class="key">豆電球がつくのは、どんなつなぎ方だろう？</p><div class="cols"><div>${BENCH4}</div><div><div class="card">${list(['道具の名前を確かめる','安全を確かめる','豆電球をつける','1個はずして調べる','片づける'])}</div></div></div>` },
  { tab:'道具', t:'道具の名前を確かめよう', who:[NAGIRA], say:'机の道具と、名前を合わせよう。',
    h:() => `<button class="pill toggle" id="hideBtn" aria-pressed="${state.hide}">${state.hide?'名前を全部見る':'名前をかくして、言えるか試す'}</button><div class="tools">${TOOLS.map(t=>toolCard(t,state.hide)).join('')}</div><p style="text-align:center;font-size:.8em">絵は、実物と形や大きさがちがうことがあります。</p>` },
  { tab:'安全', t:'安全を確かめよう', who:[['tanraku-run|run','タンラク'], ['nagira-stop','なぎら']], say:'実物では危険！', warn:true, need:'safe', n:4,
    h:() => `<p class="warn"><big>電源に直接つながない。</big>＋と−を導線だけでつなぐと、大きな電流が流れて、熱くなる。</p><div class="cols"><div>${SHORT}</div><div>${checks('safe',['つなぐとき・はずすときは、電源のスイッチを切る','電圧は、先生が決めた値にする','熱い・においがするときは、すぐ切って先生をよぶ','ぬれた手でさわらない'])}</div></div>` },
  { tab:'1個', t:'豆電球を1個つけよう', who:[MIZU], say:'電流の道を、目でたどってみて。',
    h:() => wirePage('つかないときは、スイッチを切って、つなぎ目を1つずつ確かめよう。', BENCH1+`<details class="more"><summary>クリップのつけ方を見る</summary>${CLIPS}</details>`) },
  { tab:'直列', t:'2個つける①　直列回路（ワークシートのA）', who:[MIZU], say:'道が何本あるか、よく見て。',
    h:() => wirePage('直列回路（ワークシートのA）：電流の通り道が<b>1本</b>になるように、豆電球2個をつなぐ。', `<p class="badge">直列 ＝ 道が1本</p>`+BENCH2) },
  { tab:'予想①', t:'1個はずすと？　直列回路（ワークシートのA）', who:[SENSHI], say:'うーん、どうなるかな？', h:() => predict('s','直列回路（ワークシートのA）') },
  { tab:'並列', t:'2個つける②　並列回路（ワークシートのB）', who:[MIZU], say:'道が分かれる所を見て。',
    h:() => wirePage('並列回路（ワークシートのB）：電流の通り道が<b>分かれる</b>ように、豆電球2個をつなぐ。', `<p class="badge">並列 ＝ 道が分かれる</p>`+BENCH4) },
  { tab:'予想②', t:'1個はずすと？　並列回路（ワークシートのB）', who:[SENSHI], say:'さっきと同じかな？', h:() => predict('h','並列回路（ワークシートのB）') },
  { tab:'片づけ', t:'片づけよう', who:[['nagira-otsukare','なぎら']], say:'おつかれさま！', need:'tidy', n:4,
    h:() => checks('tidy',['電源装置のつまみを0にもどして、スイッチを切る','コンセントをぬく（プラグを持つ）','導線は、クリップやプラグを持ってはずす','道具の数を確かめて、もとの場所へもどす']) +
      (allOn('tidy',4) ? `<p class="done">実験クリア！</p><div class="party"><img src="chara/senshi-a.webp" alt="戦士A"><img src="chara/nagira-celebrate.webp" alt="なぎら"><img src="chara/mizu.webp" alt="水の精霊"></div>` : '') },
];

/* ---------- 動き ---------- */
const fresh = () => ({ i:0, p:{}, c:{}, s:{}, seen:{0:true}, hide:false, peek:{} });
let state = fresh();
try { state = Object.assign(state, JSON.parse(sessionStorage.getItem('kairo.navi')||'{}')); } catch (e) {}
const save = () => { try { sessionStorage.setItem('kairo.navi', JSON.stringify(state)); } catch (e) {} };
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
  if (i>state.i && PAGES[state.i].need==='safe' && !allOn('safe',4) && warned!==state.i) {
    warned=state.i; Sound.play('ng');
    $('chara').querySelector('.say').textContent='まだ確かめていない項目があるよ。'; return;
  }
  const dir = i-state.i; state.i = i; state.seen[i] = true; Sound.play('tap'); render(dir);
}
$('back').addEventListener('click', () => go(state.i-1));
$('next').addEventListener('click', () => go(state.i+1));
$('rail').addEventListener('click', e => { const b=e.target.closest('[data-go]'); if (b) go(+b.dataset.go); });
$('main').addEventListener('click', e => {
  const step=e.target.closest('[data-s]'), p=e.target.closest('[data-p]'), c=e.target.closest('[data-c]'), t=e.target.closest('[data-tool]');
  if (step) { state.s[step.dataset.s]=!state.s[step.dataset.s]; Sound.play(state.s[step.dataset.s]?'snap':'undo'); render(); }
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
