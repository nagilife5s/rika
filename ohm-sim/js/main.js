'use strict';
/* 画面と操作 */
const $ = id => document.getElementById(id);
const { RES, TWO_VOLTS, PAIRS, QUIZ, fmt, mathHTML } = Model;
const INK = Art.INK;
const COLOR = { 10:'#E8590C', 20:'#2F6BE8', 30:'#14935A' };   // グラフの色（抵抗ごと）
const SYM = { 10:'●', 20:'■', 30:'▲' };

/* ---------- 保存（この端末の中だけ） ---------- */
const store = (() => {
  let d = { pts:{10:[],20:[],30:[]}, lines:{}, asked:false, compared:false, solved:{}, pred:{}, quiz:[], helped:false };
  try { d = Object.assign(d, JSON.parse(localStorage.getItem('ohm.v1')||'{}')); } catch (e) {}
  Object.keys(d.pred).forEach(k => { if (!['big','between','small'].includes(d.pred[k])) delete d.pred[k]; });   // 前の2択の予想は聞き直す
  return { d, save(){ try { localStorage.setItem('ohm.v1', JSON.stringify(d)); } catch (e) {} } };
})();
const count = k => k==='one' ? RES.filter(r=>store.d.lines[r]).length : k==='two' ? ['series','parallel'].filter(m=>store.d.solved[m]).length : store.d.quiz.filter(Boolean).length;
const TOTAL = { one:3, two:2, quiz:QUIZ.length };

/* ---------- 状態 ---------- */
const S = { mode:'one', v:0, r:10, draw:false, start:null, temp:null, bad:null, lineMsg:'', askMsg:'',
  pair:{ series:0, parallel:0 }, tv:1, done:{ series:false, parallel:false }, formula:{}, input:'', res:null,
  q:0, qf:false, qfMsg:'', qinput:'', qres:null, miss:0, retype:false, circle:false, hide:'', fresh:'', streak:0, erase:false };
const isTwo = () => S.mode==='series' || S.mode==='parallel';

/* ---------- 絵：回路 ---------- */
const lead = d => `<path d="${d}" fill="none" stroke="#101733" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#FFD45C" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
const flow = (d, I) => I>0 ? `<path class="flow" d="${d}" style="animation-duration:${Math.max(.25, Math.min(3, .25/I)).toFixed(2)}s"/>` : '';
const meterDot = (x,y,k) => `<g transform="translate(${x} ${y})"><circle r="23" fill="#fff" stroke="${INK}" stroke-width="3.5"/><text y="10" text-anchor="middle" font-size="28" font-weight="900" fill="${INK}">${k}</text></g>`;
/* 抵抗器は、値を大きく書き、抵抗ごとの色にする（色帯は使わない） */
const resistor = (x,y,R,name) => `<g transform="translate(${x} ${y})"><rect x="-36" y="-15" width="72" height="30" rx="8" fill="${COLOR[R]}" stroke="#fff" stroke-width="3"/><text y="7" text-anchor="middle" font-size="19" font-weight="900" fill="#fff">${R}Ω</text></g>${name?`<text class="plabel" x="${x}" y="${y+31}" text-anchor="middle" font-size="17" font-weight="700">R<tspan dy="4" font-size="12">${name}</tspan></text>`:''}`;
/* テイコウジは抵抗器の横で道をふさぐ。抵抗が大きいほど大きい */
const jam = (x,y,on,R) => { const h=(28+R*0.8)*1.3, w=h*0.68; return on ? `<image class="jam" href="chara/teikouji.webp" x="${x+25}" y="${y-h/2}" width="${w}" height="${h}"/>` : ''; };
/* 電源は左上。＋は左。電流は ＋→左の道→下→右→上の電流計→電源の− と流れる */
function circuitSVG() {
  const power = `<g transform="translate(95 50) scale(.9)">${Art.part({type:'power'})}</g>`;
  if (!isTwo()) {
    const I = Model.current(S.v, S.r);
    const loop = 'M42 50H30V165H390V50H141', vm = 'M140 165V232H280V165';
    return lead(loop)+lead(vm)+flow(loop, I)+power+meterDot(250,50,'A')+resistor(210,165,S.r)+meterDot(210,232,'V')+
      `<circle cx="140" cy="165" r="7" fill="#FFD45C" stroke="${INK}" stroke-width="2"/><circle cx="280" cy="165" r="7" fill="#FFD45C" stroke="${INK}" stroke-width="2"/>`+jam(210,165,I>0,S.r);
  }
  const [r1,r2] = PAIRS[S.mode][S.pair[S.mode]], v = TWO_VOLTS[S.tv], s = Model.two(S.mode, v, r1, r2);
  const know = store.d.pred[S.mode];                     // 予想するまで、電流は流さない
  if (S.mode==='series') {
    const loop = 'M42 50H30V165H390V50H141', vm = 'M75 165V232H345V165';
    return lead(loop)+lead(vm)+flow(loop, know?s.I:0)+power+meterDot(250,50,'A')+resistor(135,165,r1,1)+resistor(285,165,r2,2)+meterDot(210,232,'V')+
      `<circle cx="75" cy="165" r="7" fill="#FFD45C" stroke="${INK}" stroke-width="2"/><circle cx="345" cy="165" r="7" fill="#FFD45C" stroke="${INK}" stroke-width="2"/>`+jam(135,165,know,r1)+jam(285,165,know,r2);
  }
  const trunk = 'M42 50H30V140H95', back = 'M325 140H390V50H141', b1 = 'M95 140V104H325V140', b2 = 'M95 140V176H325V140', vm = 'M62 140V240H358V140';
  return lead(trunk)+lead(back)+lead(b1)+lead(b2)+lead(vm)+
    (know ? flow(trunk,s.I)+flow(back,s.I)+flow(b1,s.i1)+flow(b2,s.i2) : '')+
    power+meterDot(250,50,'A')+resistor(210,104,r1,1)+resistor(210,176,r2,2)+meterDot(210,240,'V')+
    `<circle cx="62" cy="140" r="7" fill="#FFD45C" stroke="${INK}" stroke-width="2"/><circle cx="358" cy="140" r="7" fill="#FFD45C" stroke="${INK}" stroke-width="2"/>`+jam(210,104,know,r1)+jam(210,176,know,r2);
}

/* ---------- 計器 ---------- */
const FULL = { A500:.5, A5:5, V15:15 }, LABEL = { A500:'500mA', A5:'5A', V15:'15V' };
function meterCard(kind, value, range, hidden) {
  const M = Meters.P[kind];
  return `<div class="mcard"><b>${kind==='A'?'電流':'電圧'}${isTwo()?'（全体）':''}</b>${Meters.faceSVG(kind, hidden?0:value/FULL[range]*M.divs, kind==='A'?'電流計':'電圧計')}<span class="val">${hidden?'？':fmt(value)+' '+(kind==='A'?'A':'V')}</span><small>−端子 ${hidden?'？':LABEL[range]}</small></div>`;
}
/* 電流計の −端子は、その組み合わせでいちばん大きい電流に合わせて決める */
const rangeA = () => !isTwo() ? 'A500' : Model.two(S.mode, Math.max(...TWO_VOLTS), ...PAIRS[S.mode][S.pair[S.mode]]).I > .5 ? 'A5' : 'A500';

/* ---------- グラフ ---------- */
const G = { x0:74, y0:362, w:460, h:330, vmax:6, imax:0.6 };
const gx = v => G.x0 + v/G.vmax*G.w, gy = i => G.y0 - i/G.imax*G.h;
const fromXY = (x,y) => ({ v:(x-G.x0)/G.w*G.vmax, i:(G.y0-y)/G.h*G.imax });
/* 線を、グラフのはしまでのばす */
function extend(a, b) {
  if (Math.abs(b.v-a.v)<1e-6) return `M${gx(a.v)} ${gy(0)}L${gx(a.v)} ${gy(G.imax)}`;
  const m=(b.i-a.i)/(b.v-a.v), c=a.i-m*a.v;
  return `M${gx(0)} ${gy(c)}L${gx(G.vmax)} ${gy(c+m*G.vmax)}`;
}
function graphSVG() {
  let h = `<defs><clipPath id="plot"><rect x="${G.x0}" y="${G.y0-G.h}" width="${G.w}" height="${G.h}"/></clipPath></defs><rect x="0" y="0" width="560" height="420" rx="14" fill="#FFFDF6"/>`;
  for (let k=0; k<=24; k++) { const x=gx(k*0.25); h+=`<path d="M${x} ${gy(0)}V${gy(G.imax)}" stroke="${k%4?'#E3E7F2':'#B9C0D8'}" stroke-width="${k%4?1:1.6}"/>`; }
  for (let k=0; k<=30; k++) { const y=gy(k*0.02); h+=`<path d="M${gx(0)} ${y}H${gx(G.vmax)}" stroke="${k%5?'#E3E7F2':'#B9C0D8'}" stroke-width="${k%5?1:1.6}"/>`; }
  for (let v=0; v<=6; v++) h+=`<text x="${gx(v)}" y="${G.y0+22}" text-anchor="middle" font-size="18" fill="${INK}">${v}</text>`;
  for (let k=1; k<=6; k++) h+=`<text x="${G.x0-9}" y="${gy(k/10)+6}" text-anchor="end" font-size="18" fill="${INK}">0.${k}</text>`;
  h+=`<path d="M${gx(0)} ${gy(G.imax)-8}V${gy(0)}H${gx(G.vmax)+8}" fill="none" stroke="${INK}" stroke-width="3"/>`;
  h+=`<text x="${gx(3)}" y="410" text-anchor="middle" font-size="18" font-weight="700" fill="${INK}">電圧〔V〕</text><text transform="translate(20 ${gy(0.3)}) rotate(-90)" text-anchor="middle" font-size="18" font-weight="700" fill="${INK}">電流〔A〕</text>`;
  h+='<g clip-path="url(#plot)">';
  RES.forEach(r => { const l=store.d.lines[r]; if (l) h+=`<path d="${extend(l.a,l.b)}" stroke="${COLOR[r]}" stroke-width="4" fill="none" opacity="${r===S.r?1:.55}"/>`; });
  if (S.bad) h+=`<path d="${extend(S.bad.a,S.bad.b)}" stroke="#D8334A" stroke-width="3.5" stroke-dasharray="10 8" fill="none"/>`;
  if (S.temp) h+=`<path d="${extend(S.temp.a,S.temp.b)}" stroke="${COLOR[S.r]}" stroke-width="3.5" stroke-dasharray="6 6" fill="none"/>`;
  h+='</g>';
  RES.forEach(r => store.d.pts[r].forEach(p => {
    const x=gx(p.v), y=gy(p.i), k=r===S.r?1:.7, pop=S.fresh===r+':'+p.v;
    if (pop) h+=`<circle class="ping" cx="${x}" cy="${y}" r="9" fill="none" stroke="${COLOR[r]}" stroke-width="4"/>`;
    h+= r===10 ? `<circle cx="${x}" cy="${y}" r="${8*k}" fill="${COLOR[r]}" stroke="#fff" stroke-width="2"/>` :
      r===20 ? `<rect x="${x-7*k}" y="${y-7*k}" width="${14*k}" height="${14*k}" fill="${COLOR[r]}" stroke="#fff" stroke-width="2"/>` :
      `<path d="M${x} ${y-9*k}L${x+9*k} ${y+7*k}H${x-9*k}Z" fill="${COLOR[r]}" stroke="#fff" stroke-width="2"/>`;
  }));
  const used = RES.filter(r=>store.d.pts[r].length);
  used.forEach((r,i) => { h+=`<text x="${G.x0+14}" y="${G.y0-G.h+20+i*22}" font-size="18" font-weight="700" fill="${COLOR[r]}" stroke="#FFFDF6" stroke-width="5" paint-order="stroke">${SYM[r]} ${r}Ω</text>`; });
  if (S.start) h+=`<circle cx="${gx(S.start.v)}" cy="${gy(S.start.i)}" r="10" fill="none" stroke="${COLOR[S.r]}" stroke-width="3"/>`;
  if (!used.length) h+=`<text x="${gx(3)}" y="${gy(0.3)}" text-anchor="middle" font-size="20" fill="#7A82A0">つまみで電圧をかえて「記録する」</text>`;
  return h;
}

/* ---------- 学んだこと（線を引いた後に出す） ---------- */
const drawn = () => RES.filter(r=>store.d.lines[r]);
function learnHTML() {
  const d=store.d, got=drawn();
  if (!got.length) {
    const n=new Set(d.pts[S.r].map(p=>p.v)).size;
    if (S.lineMsg) return `<p class="msg ng">${S.lineMsg}</p>`;
    return `<p class="msg">${n<3 ? `まず点を3つ以上。今は ${n} こ` : '点を見て「線を引く」。グラフの上を指でなぞる'}</p>`;
  }
  let h = S.lineMsg ? `<p class="msg ng">${S.lineMsg}</p>` : '';
  if (d.asked && !d.lines[S.r] && !S.lineMsg) { const n=new Set(d.pts[S.r].map(p=>p.v)).size; h=`<p class="msg">${S.r}Ω：${n<3 ? `点を3つ以上記録しよう。今は ${n} こ` : '「線を引く」を押して、なぞろう'}</p>`; }
  if (!d.asked) return h+`<div class="ask"><b>引いた直線は、電圧0Vのとき、どこを通る？</b><div><button data-ask="o">電流0Aの点（原点）</button><button data-ask="x">電流0.1Aの点</button></div>${S.askMsg?`<p class="msg ng">${S.askMsg}</p>`:''}</div>`;
  h += `<div class="law"><p>原点を通る直線 → 電流は電圧に<strong>比例</strong>する。これが<strong>オームの法則</strong>。</p><p class="eq">電圧V ＝ 抵抗R × 電流I</p></div>`;
  if (got.length<2) return h+(d.lines[S.r] ? `<p class="msg">抵抗器をかえて、もう1本。2本を比べよう</p>` : '');
  if (!d.compared) return h+`<div class="ask"><b>抵抗が大きいほど、グラフのかたむきは？</b><div><button data-cmp="s">小さい</button><button data-cmp="l">大きい</button></div>${S.askMsg?`<p class="msg ng">${S.askMsg}</p>`:''}</div>`;
  return h+`<div class="law"><p>抵抗が大きいほど、電流は流れにくい。だから<strong>かたむきは小さい</strong>。</p></div>`;
}

/* ---------- 直列・並列のカード ---------- */
function twoHTML() {
  const m=S.mode, [r1,r2]=PAIRS[m][S.pair[m]], v=TWO_VOLTS[S.tv], s=Model.two(m,v,r1,r2), pred=store.d.pred[m], name=m==='series'?'直列':'並列';
  const pairs = `<div class="pairs" role="group" aria-label="抵抗器の組">${PAIRS[m].map(([a,b],i)=>`<button data-pair="${i}" aria-pressed="${i===S.pair[m]}">${a}Ωと${b}Ω</button>`).join('')}</div>`;
  if (!pred) return `<h2><span class="badge">予想</span>${name}につなぐと？</h2>
    <p class="q">抵抗器を2個${name}にすると、全体の抵抗は<br><b>${r1}Ω・${r2}Ωより…</b></p>
    <div class="choices"><button data-pred="big">どちらよりも<br>大きい</button><button data-pred="between">2つの間</button><button data-pred="small">どちらよりも<br>小さい</button></div>`;
  if (!S.done[m]) return pairs+`<h2>2個を1個にまとめると何Ω？</h2>
    <p class="q">電流と電圧の<b>全体の値</b>を読んで、計算しよう。</p>
    <output class="out ${S.res&&!S.res.ok?'ng':''}" id="tOut"><span>${S.input||'　'}</span> Ω</output>
    <div class="keys" id="tKeys">${KEYS('答える')}</div>`;
  const R=s.R, small=m==='parallel', hit=pred===Model.relation(m,r1,r2);
  const formula = m==='series'
    ? `<p class="eq">${mathHTML('R ＝ R1 ＋ R2')}</p><p>${r1} ＋ ${r2} ＝ <b>${fmt(R)}Ω</b></p>`
    : `<p class="eq">${mathHTML('1/R ＝ 1/R1 ＋ 1/R2')}</p><p>${mathHTML(`1/R ＝ 1/${r1} ＋ 1/${r2}`)}　→　R ＝ <b>${fmt(R)}Ω</b></p>`;
  return pairs+`<h2>全体の抵抗は <em>${fmt(R)}Ω</em></h2>
    <p class="calc">全体の電圧 ${v}V ÷ 全体の電流 ${fmt(s.I)}A ＝ ${fmt(R)}Ω</p>
    <table class="cmp"><tr><th>R<sub>1</sub></th><td>${r1}Ω</td><th>R<sub>2</sub></th><td>${r2}Ω</td><th>全体</th><td><b>${fmt(R)}Ω</b></td></tr></table>
    <p class="q">全体は、どちらの抵抗器よりも<strong>${small?'小さい':'大きい'}</strong>。${small?`<br>電流は通り道が2本：<span class="nw">${fmt(s.i1)}A ＋ ${fmt(s.i2)}A ＝ ${fmt(s.I)}A</span>`:'通り道は1本。抵抗がたし合わされる。'}</p>
    <p class="hit ${hit?'ok':''}">あなたの予想は ${hit?'当たり！':'ちがった。確かめたから分かった！'}</p>
    ${S.formula[m] ? `<div class="law">${formula}</div>` : '<button class="go" id="formBtn">式を見る ▶</button>'}
    ${S.formula[m] ? `<div class="nexts">${m==='series'?'<button class="go alt" data-to="parallel">並列もたしかめる ▶</button>':'<button class="go alt" data-to="series">直列もたしかめる ▶</button>'}<button class="go alt" data-to="next">別の組で ▶</button></div>` : ''}`;
}
const KEYS = ok => ['7','8','9','4','5','6','1','2','3','0','.','del','ok'].map(k=>`<button data-k="${k}" class="${k==='ok'?'main':''}" ${k==='del'?'aria-label="1文字消す"':''}>${k==='del'?'⌫':k==='ok'?ok:k}</button>`).join('');

/* ---------- ことば ---------- */
let charaSig='';
function chara(to, imgs, line, tone='', state='') {
  const sig=imgs.join()+line+tone+state, el=$('chara');
  if (el.parentElement!==to) to.append(el);
  if (sig===charaSig) return;
  charaSig=sig;
  const ALT={ 'senshi-a':'戦士A', 'warrior-a-puzzled':'戦士A', mizu:'水の精霊', ohmun:'オームン', teikouji:'テイコウジ' };
  el.innerHTML=`<div class="imgs">`+imgs.map(s => { const [f,cls='']=s.split('|'); return `<img src="chara/${f}.webp" alt="${ALT[f]||'なぎら'}" class="${cls}">`; }).join('')+`</div><div class="say ${tone}">${line}</div>`;
}
const home = () => document.querySelector('#lab .charaRow');
function talk() {
  const to=home();
  if (S.mode==='one') {
    const n=new Set(store.d.pts[S.r].map(p=>p.v)).size;
    if (store.d.compared) return chara(to, ['nagira-celebrate|jump'], '電圧・電流・抵抗が、つながったね！', 'good');
    if (drawn().length && !store.d.asked) return chara(to, ['mizu|follow'], '線が引けたね。<br>左のはしを見て。');
    if (store.d.lines[S.r]) return chara(to, ['nagira-celebrate|jump'], '原点を通る直線！', 'good');
    if (S.draw) return chara(to, ['mizu|follow'], '点のならび方を見て。');
    if (n>=3) return chara(to, ['mizu|follow'], '点のならび方を見て。');
    if (n) return chara(to, ['nagira-setsumei'], '電圧を上げると、どうなる？');
    return chara(to, ['nagira-setsumei'], '電圧を上げると、どうなる？');
  }
  const m=S.mode;
  if (!store.d.pred[m]) return chara(to, ['senshi-a'], '<span class="badge">予想</span><br>抵抗器がふえたら、いつも流れにくいはず！', '', m);
  if (!S.done[m]) return chara(to, S.res&&!S.res.ok ? ['warrior-a-puzzled'] : ['mizu|follow'],
    S.res&&!S.res.ok ? (S.res.why==='empty'?'数字を入れてから「答える」':'全体の電圧÷全体の電流。2つの値を見て。') : '全体の電圧と電流を見て。', '', m);
  return m==='parallel'
    ? chara(to, ['senshi-a'], 'ふえたのに、流れやすい!?<br>通り道が2本になったからか！', 'good', m)
    : chara(to, ['senshi-a'], store.d.solved.parallel ? '直列は流れにくくなった。<br>並列とは、ぎゃくだな！' : '直列は流れにくくなった。<br>並列でも同じかな？', 'good', m);
}

/* ---------- 針の動き：描き直す前の角度から、振らせる ---------- */
const angles = el => [...el.querySelectorAll('.needle')].map(n => n.style.transform);
function swing(el, before) {
  if (window.matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  el.querySelectorAll('.needle').forEach((n,i) => { const a=before[i]; if (a && a!==n.style.transform) n.animate([{transform:a},{transform:n.style.transform}], {duration:600, easing:'cubic-bezier(.3,1.6,.5,1)'}); });
}
function banner(text) { const b=$('banner'); b.textContent=text; b.hidden=false; b.style.animation='none'; void b.offsetWidth; b.style.animation=''; }
/* ---------- 描画 ---------- */
function render() {
  if (S.mode==='quiz') return renderQuiz();
  const two=isTwo(), pred=two && store.d.pred[S.mode];
  $('lab').classList.toggle('two', two);
  $('graphCard').hidden=two; $('twoCard').hidden=!two;
  $('desk').innerHTML=circuitSVG();
  const v = two ? TWO_VOLTS[S.tv] : S.v;
  const I = two ? Model.two(S.mode, v, ...PAIRS[S.mode][S.pair[S.mode]]).I : Model.current(S.v,S.r);
  const hide = two && !pred;
  const was=angles($('meters'));
  $('meters').innerHTML=meterCard('A', I, rangeA(), hide)+meterCard('V', v, 'V15', hide);
  swing($('meters'), was);
  const vr=$('volt'); vr.max=two?TWO_VOLTS.length-1:5; vr.value=two?S.tv:S.v; vr.disabled=hide; $('voltNow').textContent=v+'V';
  $('pick').hidden=two;
  if (!two) {
    $('pick').innerHTML=`<span>抵抗器</span>`+RES.map(r=>`<button data-res="${r}" aria-pressed="${r===S.r}" style="--c:${COLOR[r]}">${r}Ω</button>`).join('');
    $('graph').innerHTML=graphSVG();
    const enough=new Set(store.d.pts[S.r].map(p=>p.v)).size>=3;
    $('drawBtn').disabled=!enough; if (!enough) S.draw=false;
    $('drawBtn').setAttribute('aria-pressed',S.draw); $('graph').classList.toggle('drawing',S.draw);
    $('recBtn').classList.toggle('next', !S.draw && !store.d.lines[S.r]);
    $('eraseBtn').disabled=!store.d.pts[S.r].length;
    $('learn').innerHTML=learnHTML();
  } else $('twoCard').innerHTML=twoHTML();
  talk();
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===S.mode));
}

/* ---------- 問題 ---------- */
/* 式の順番は、問題ごとに決まったならべかえ */
const order = k => [[1,0,2],[0,2,1],[2,1,0],[1,2,0],[2,0,1],[0,1,2]][k%6];
function circleSVG() {
  const part = (k,x,y) => `<g data-hide="${k}" role="button" tabindex="0" aria-label="${k}をかくす"><rect x="${x-38}" y="${y-30}" width="76" height="60" fill="transparent"/><text x="${x}" y="${y+14}" text-anchor="middle" font-size="42" font-weight="900" fill="#14182B">${k}</text>${S.hide===k?`<circle cx="${x}" cy="${y}" r="30" fill="#FF9D3C"/><text x="${x}" y="${y+10}" text-anchor="middle" font-size="28" font-weight="900" fill="#fff">？</text>`:''}</g>`;
  const how = { V:'V ＝ R × I（下の2つは横ならび → かける）', I:'I ＝ V ÷ R（上と下 → わる）', R:'R ＝ V ÷ I（上と下 → わる）' };
  return `<svg viewBox="0 0 220 220"><circle cx="110" cy="110" r="104" fill="#FFF8DA" stroke="#14182B" stroke-width="5"/><path d="M6 110H214M110 110V214" stroke="#14182B" stroke-width="4"/>${part('V',110,62)}${part('R',62,155)}${part('I',158,155)}</svg><p>${S.hide?how[S.hide]:'求めたい文字をタップしてかくす'}</p>`;
}
function renderQuiz() {
  const q=QUIZ[S.q], done=S.qres&&S.qres.ok;
  $('qNums').innerHTML=QUIZ.map((x,i)=>`<button data-qn="${i}" aria-pressed="${i===S.q}" class="${store.d.quiz[i]?'done':''} g-${x.group}" aria-label="問題${i+1}">${i+1}</button>`).join('');
  $('qText').innerHTML=`<small>${q.group==='law'?'電圧・電流・抵抗':'合成抵抗'}　問題${S.q+1}</small><br>${q.text.replace(/.何m?[VAΩ]？$/, '<span class="nw">$&</span>')}`;
  $('qForms').innerHTML=`<span>① 式をえらぶ</span>`+order(S.q).map(i=>`<button data-f="${i}" aria-pressed="${S.qf&&i===0}" class="${S.qfMsg===String(i)?'ng':''}" aria-label="${q.f[i]}" ${S.qf&&i?'disabled':''}>${mathHTML(q.f[i])}</button>`).join('');
  $('circ').hidden=!S.circle; $('circ').innerHTML=S.circle?circleSVG():''; $('circBtn').hidden=q.group!=='law'; if (q.group!=='law') $('circ').hidden=true;
  $('circBtn').setAttribute('aria-expanded',S.circle);
  $('qOut').innerHTML=`<small>② ${S.qf?'計算して入れる':'式をえらぶと入れられる'}</small><span>${S.qinput||'　'}</span> ${q.unit}`;
  $('qOut').className=done?'ok':S.qres?'ng':'';
  const next=nextQuiz();
  $('keys').innerHTML=KEYS(done?(next===undefined?'できた記録を見る':'次の問題へ ▶'):'答える');
  $('keys').classList.toggle('locked', !S.qf);
  const to=$('qSlot');
  if (done) {
    const all = QUIZ.every((x,i)=>x.group!==q.group || store.d.quiz[i]);
    chara(to, ['nagira-celebrate|jump'], all ? `「${q.group==='law'?'電圧・電流・抵抗':'合成抵抗'}」は全部正解！` : S.streak>1 ? `正解！ ${S.streak}問つづけて！` : '正解！', 'good', String(S.q));
  }
  else if (S.qres) chara(to, ['ohmun'], S.qres.why==='empty'?'数字を入れてから「答える」':S.qres.why==='ma'?'単位に注意。1000mA＝1A だよ。':S.qres.why==='inverse'?mathHTML('それは 1/R の値。ひっくり返すと R だよ。'):S.miss>1?`式に数を入れると？ ${q.group==='comp'?mathHTML('2つの抵抗を、式のR1とR2に。'):'問題の数を、式の文字の場所に。'}`:'計算をもう一度たしかめて。', '', String(S.q)+S.miss);
  else if (S.qfMsg) chara(to, ['warrior-a-puzzled'], q.group==='law'?'求めたいのはどれ？<br>円で、その文字をかくすと…':'直列と並列、どっちの問題かな？', '', String(S.q)+S.qfMsg);
  else chara(to, ['ohmun'], q.unit==='Ω'?'何Ωか、わかるかな？':'式をえらんでから、計算してね。', '', String(S.q));
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===S.mode));
}
const nextQuiz = () => QUIZ.map((_,i)=>(S.q+i+1)%QUIZ.length).find(i=>!store.d.quiz[i]);
function setQuiz(i) { S.q=i; S.qf=false; S.qfMsg=''; S.qinput=''; S.qres=null; S.miss=0; S.hide=''; S.retype=false; }
const typed = (str, k) => k==='del' ? str.slice(0,-1) : k==='.' ? (str.includes('.')?str:(str||'0')+'.') : str.length<6 ? (str==='0'?k:str+k) : str;
function quizKey(k) {
  const q=QUIZ[S.q], done=S.qres&&S.qres.ok;
  if (done) { if (k==='ok') { const n=nextQuiz(); if (n===undefined) showClear('quiz'); else { setQuiz(n); Sound.play('tap'); render(); } } return; }
  if (!S.qf) { Sound.play('ng'); $('qForms').classList.remove('look'); void $('qForms').offsetWidth; $('qForms').classList.add('look'); return; }
  if (k==='ok') {
    if (Model.sameNumber(S.qinput, q.ans)) {
      S.qres={ ok:true }; S.streak = S.miss ? 0 : S.streak+1; const first=!store.d.quiz[S.q]; store.d.quiz[S.q]=true; store.save(); Sound.play('ok'); confetti(); render();
      if (first && QUIZ.every((x,i)=>x.group!==q.group || store.d.quiz[i])) { confetti(2); Sound.play('clear'); }
      if (first && count('quiz')===TOTAL.quiz) setTimeout(() => { if (S.mode==='quiz' && !$('play').hidden) showClear('quiz'); }, 1500);
    } else { const why=Model.hint(q,S.qinput); S.qres={ ok:false, why }; if (why!=='empty') { S.miss++; S.retype=true; } Sound.play('ng'); render(); }
    return;
  }
  if (S.retype && k!=='del') S.qinput='';
  S.retype=false; S.qinput=typed(S.qinput,k); S.qres=null; Sound.play('tap'); render();
}

/* ---------- 直列・並列の操作 ---------- */
function twoKey(k) {
  const m=S.mode, [r1,r2]=PAIRS[m][S.pair[m]];
  if (k==='ok') {
    const R=Model.total(m,r1,r2);
    if (Model.sameNumber(S.input,R)) {
      S.done[m]=true; S.res=null; const first=!store.d.solved[m]; store.d.solved[m]=true; store.save(); Sound.play('ok'); confetti(); render();
      if (first && count('two')===TOTAL.two) setTimeout(() => { if (isTwo() && !$('play').hidden) showClear('two'); }, 2600);
    } else { S.res={ ok:false, why:S.input===''?'empty':'calc' }; S.retype=true; Sound.play('ng'); render(); }
    return;
  }
  if (S.retype && k!=='del') S.input='';
  S.retype=false; S.input=typed(S.input,k); S.res=null; Sound.play('tap'); render();
}
function clearTwo() { S.input=''; S.res=null; S.retype=false; }
$('twoCard').addEventListener('click', e => {
  const k=e.target.closest('[data-k]'), p=e.target.closest('[data-pred]'), pr=e.target.closest('[data-pair]');
  if (k) return twoKey(k.dataset.k);
  const to=e.target.closest('[data-to]');
  if (to) {
    Sound.play('tap');
    if (to.dataset.to!=='next') return open(to.dataset.to);
    const m=S.mode; S.pair[m]=(S.pair[m]+1)%PAIRS[m].length; S.done[m]=false; S.formula[m]=false; clearTwo(); return render();
  }
  if (p) { store.d.pred[S.mode]=p.dataset.pred; store.save(); Sound.play('snap'); return render(); }
  if (pr) { S.pair[S.mode]=+pr.dataset.pair; S.done[S.mode]=false; S.formula[S.mode]=false; clearTwo(); Sound.play('sw'); return render(); }
  if (e.target.closest('#formBtn')) { S.formula[S.mode]=true; Sound.play('lamp'); render(); $('twoCard').scrollTop=$('twoCard').scrollHeight; }
});

/* ---------- 1個：記録と線 ---------- */
$('volt').addEventListener('input', e => {
  if (isTwo()) { S.tv=+e.target.value; if (!S.done[S.mode]) clearTwo(); } else S.v=+e.target.value;
  render();
});
$('pick').addEventListener('click', e => { const b=e.target.closest('[data-res]'); if (!b) return; eraseLabel(false); S.r=+b.dataset.res; S.draw=false; S.start=S.temp=S.bad=null; S.lineMsg=''; Sound.play('sw'); render(); });
$('recBtn').addEventListener('click', () => {
  const list=store.d.pts[S.r];
  if (list.some(p=>p.v===S.v)) { Sound.play('ng'); S.lineMsg=`${S.v}V はもう記録したよ。つまみをかえよう`; return render(); }
  S.fresh=S.r+':'+S.v; list.push({ v:S.v, i:Model.current(S.v,S.r) }); list.sort((a,b)=>a.v-b.v); store.save(); S.lineMsg=''; S.bad=null; Sound.play('place'); render();
});
$('drawBtn').addEventListener('click', () => { S.draw=!S.draw; S.start=S.temp=null; S.lineMsg=S.draw?'':S.lineMsg; Sound.play('tap'); render(); });
let eraseTimer=null;
const eraseLabel = on => { $('eraseBtn').textContent = on ? 'もう一度押すと消える' : 'この抵抗の点と線を消す'; $('eraseBtn').classList.toggle('armed', on); S.erase=on; };
$('eraseBtn').addEventListener('click', () => {
  clearTimeout(eraseTimer);
  if (!S.erase) { eraseLabel(true); Sound.play('tap'); eraseTimer=setTimeout(() => eraseLabel(false), 3000); return; }
  eraseLabel(false); store.d.pts[S.r]=[]; delete store.d.lines[S.r]; store.save(); S.draw=false; S.start=S.temp=S.bad=null; S.lineMsg=''; Sound.play('undo'); render(); });
$('learn').addEventListener('click', e => {
  const a=e.target.closest('[data-ask]'), c=e.target.closest('[data-cmp]');
  if (a) { if (a.dataset.ask==='o') { store.d.asked=true; store.save(); S.askMsg=''; Sound.play('ok'); confetti(); } else { S.askMsg='線を左のはしまで、目で追ってみよう'; Sound.play('ng'); } render(); }
  if (c) { if (c.dataset.cmp==='s') { store.d.compared=true; store.save(); S.askMsg=''; Sound.play('ok'); confetti(); checkOne(); } else { S.askMsg='大きい抵抗の線と、小さい抵抗の線を見くらべて'; Sound.play('ng'); } render(); }
});
function checkOne() { if (count('one')===TOTAL.one && store.d.compared) setTimeout(() => { if (S.mode==='one' && !$('play').hidden) showClear('one'); }, 1600); }
const LINE_MSG = { few:'点が少ないよ。3つ以上記録しよう', short:'もっと長くなぞろう', origin:'電圧0Vのとき、電流は何A？ 線の左のはしを見て', miss:'すべての点を通るように引けるかな？' };
const graph=$('graph');
const toData = e => { const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(graph.getScreenCTM().inverse()); return fromXY(p.x,p.y); };
/* 点と原点の近くは、そこに吸いつく */
function snapTo(d) {
  const cand=[{v:0,i:0}, ...store.d.pts[S.r]];
  return cand.find(p => Math.hypot(gx(p.v)-gx(d.v), gy(p.i)-gy(d.i)) < 16) || d;
}
const dist = (a,b) => Math.hypot(gx(a.v)-gx(b.v), gy(a.i)-gy(b.i));
let drag=null;
graph.addEventListener('pointerdown', e => {
  if (!S.draw) { if (!$('drawBtn').disabled) { S.lineMsg='「線を引く」を押してから、なぞろう'; render(); } return; }
  try { graph.setPointerCapture(e.pointerId); } catch (err) {}
  const p=snapTo(toData(e)); drag={ id:e.pointerId, a:S.start||p, down:p, second:!!S.start }; S.bad=null;
});
graph.addEventListener('pointermove', e => {
  if (!drag || e.pointerId!==drag.id) return;
  const p=snapTo(toData(e));
  if (dist(drag.a,p)>12) { S.temp={ a:drag.a, b:p }; graph.innerHTML=graphSVG(); }
});
function endLine(e) {
  if (!drag || e.pointerId!==drag.id) return;
  const D=drag; drag=null;
  const p=snapTo(toData(e)); S.temp=null;
  if (e.type==='pointercancel') { S.start=null; return render(); }
  if (dist(D.a,p)<=12) { S.start = D.second ? null : D.a; Sound.play('tap'); return render(); }   // 2回タップでも引ける
  S.start=null;
  const res=Model.judgeLine(store.d.pts[S.r], D.a, p);
  if (res.ok) {
    const first=!store.d.lines[S.r]; store.d.lines[S.r]={ a:D.a, b:p }; store.save(); S.draw=false; S.bad=null; S.lineMsg='';
    S.fresh=''; Sound.play('ok'); confetti(); render(); banner('★ 線が引けた！'); if (first && store.d.compared) checkOne();
  } else { S.bad={ a:D.a, b:p }; S.lineMsg=LINE_MSG[res.why]; Sound.play('ng'); render(); }
}
graph.addEventListener('pointerup', endLine); graph.addEventListener('pointercancel', endLine);

/* ---------- 問題の操作 ---------- */
$('keys').addEventListener('click', e => { const b=e.target.closest('[data-k]'); if (b) quizKey(b.dataset.k); });
$('qNums').addEventListener('click', e => { const b=e.target.closest('[data-qn]'); if (b) { setQuiz(+b.dataset.qn); Sound.play('tap'); render(); } });
$('qForms').addEventListener('click', e => {
  const b=e.target.closest('[data-f]'); if (!b || S.qf) return;
  if (b.dataset.f==='0') { S.qf=true; S.qfMsg=''; Sound.play('snap'); } else { S.qfMsg=b.dataset.f; Sound.play('ng'); }
  render();
});
$('circBtn').addEventListener('click', () => { S.circle=!S.circle; S.hide=''; Sound.play('tap'); render(); if (S.circle) $('circ').scrollIntoView({block:'end',behavior:'smooth'}); });
$('circ').addEventListener('click', e => { const g=e.target.closest('[data-hide]'); if (g) { S.hide=g.dataset.hide; Sound.play('tap'); render(); } });

/* ---------- 画面の切りかえ・重ねる画面 ---------- */
function open(mode) {
  S.mode=mode; charaSig=''; S.draw=false; S.start=S.temp=S.bad=null; S.lineMsg=S.askMsg=''; clearTwo();
  if (mode==='quiz') { const n=store.d.quiz[S.q] ? QUIZ.findIndex((_,i)=>!store.d.quiz[i]) : -1; setQuiz(n>=0?n:S.q); }
  if (mode==='series' || mode==='parallel') { S.done[mode]=false; S.formula[mode]=false; }
  $('home').hidden=true; $('play').hidden=false; $('lab').hidden=mode==='quiz'; $('quiz').hidden=mode!=='quiz';
  render();
  if (!store.d.helped && mode==='one') showHelp();
}
function goHome() {
  closeOverlay(); $('play').hidden=true; $('home').hidden=false;
  document.querySelector('[data-art="one"]').innerHTML=art[!drawn().length?'blank':store.d.compared?'one':'first'];
  Object.keys(TOTAL).forEach(m => document.querySelector(`[data-stars="${m}"]`).innerHTML=Array.from({length:TOTAL[m]},(_,i)=>i<count(m)?'★':'<i>☆</i>').join(''));
}
function overlay(html) { const o=$('overlay'); o.innerHTML=`<div class="win" role="dialog" aria-modal="true">${html}</div>`; o.hidden=false; }
function closeOverlay() { $('overlay').hidden=true; }
function showClear(k) {
  Sound.play('clear'); confetti(2);
  const title={ one:'グラフ名人！', two:'合成抵抗マスター！', quiz:'オーム博士！' }[k];
  const all=Object.keys(TOTAL).every(m=>count(m)===TOTAL[m]);
  overlay(`<div class="medal">🏅</div><h2>${all?'オームラボ 完全クリア！':title}</h2>
    <div class="party"><img src="chara/senshi-a.webp" alt="戦士A"><img src="chara/nagira-celebrate.webp" alt="なぎら"><img src="chara/mizu.webp" alt="水の精霊"></div>
    <button class="go" data-close="home">ホームへ</button><button class="go" data-close="">このまま見る</button>`);
}
function showHelp() {
  if (S.mode!=='one') {
    const t = S.mode==='quiz' ? ['① 式をえらぶ','② 数を入れて「答える」','③ こまったら「V・I・R の円」'] : ['① 予想をえらぶ','② 全体の電圧と電流を読む','③ 1個にまとめた抵抗を計算する'];
    return overlay(`<h2>つかい方</h2>${t.map(x=>`<p>${x}</p>`).join('')}<button class="go" data-close="">はじめる</button>`);
  }
  store.d.helped=true; store.save();
  overlay(`<h2>つかい方</h2><div class="howto">
    <div><svg viewBox="0 0 200 100" aria-hidden="true"><path d="M20 50H180" stroke="#59607A" stroke-width="10" stroke-linecap="round"/><path d="M20 50H110" stroke="#FF9D3C" stroke-width="10" stroke-linecap="round"/><circle cx="110" cy="50" r="18" fill="#FF9D3C" stroke="#fff" stroke-width="4"/></svg>① つまみで<br>電圧をかえる</div>
    <div><svg viewBox="0 0 200 100" aria-hidden="true"><path d="M30 90V10M30 90H190" stroke="#fff" stroke-width="4"/><circle cx="70" cy="70" r="7" fill="#E8590C"/><circle cx="115" cy="50" r="7" fill="#E8590C"/><circle cx="160" cy="28" r="7" fill="#E8590C"/></svg>② 「記録する」で<br>点を打つ</div>
    <div><svg viewBox="0 0 200 100" aria-hidden="true"><path d="M30 90V10M30 90H190" stroke="#fff" stroke-width="4"/><path d="M30 90L180 18" stroke="#FFD45C" stroke-width="6" stroke-dasharray="10 7"/><circle cx="150" cy="33" r="14" fill="#FF9D3C" opacity=".85"/></svg>③ 「線を引く」を押して<br>指でなぞる</div></div>
    <p>まちがえても大丈夫。何回でも引き直せる。</p><button class="go" data-close="">はじめる</button>`);
}
$('overlay').addEventListener('click', e => {
  const b=e.target.closest('[data-close]');
  if (b) { closeOverlay(); if (b.dataset.close==='home') goHome(); } else if (e.target===$('overlay')) closeOverlay();
});
function confetti(rounds=1) {
  if (window.matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const cv=$('confetti'), g=cv.getContext('2d'), w=cv.width=innerWidth, h=cv.height=innerHeight;
  const bits=Array.from({length:100*rounds},()=>({ x:w/2+(Math.random()-.5)*200, y:h*0.45, vx:(Math.random()-.5)*16, vy:-Math.random()*16-4, r:Math.random()*7+5, c:['#FFD45C','#5B7CFA','#2FD39A','#FF5A6E','#fff'][Math.random()*5|0], a:Math.random()*6 }));
  const t0=performance.now();
  (function step(now) {
    g.clearRect(0,0,w,h); if (now-t0>2000) return;
    bits.forEach(b=>{ b.vy+=0.45; b.vx*=0.98; b.x+=b.vx; b.y+=b.vy; b.a+=0.2; g.save(); g.translate(b.x,b.y); g.rotate(b.a); g.fillStyle=b.c; g.fillRect(-b.r/2,-b.r/4,b.r,b.r/2); g.restore(); });
    requestAnimationFrame(step);
  })(t0);
}

/* ---------- アイコンと起動 ---------- */
const I = body => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const ICON = {
  home:I('<path d="M3 11l9-8 9 8M5.5 10v10h13V10"/>'),
  on:I('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11"/>'), off:I('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/>'),
};
document.body.insertAdjacentHTML('afterbegin', Art.DEFS);
document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML=ICON[el.dataset.icon]; });
const art = {
  /* 線は引けたが、かたむきをまだ比べていない：線は1本だけ */
  first:`<svg viewBox="0 0 160 110" aria-hidden="true"><rect x="4" y="4" width="152" height="102" rx="10" fill="#FFFDF6"/><path d="M26 10V92H150" fill="none" stroke="#14182B" stroke-width="3"/><path d="M26 92L138 24" stroke="#E8590C" stroke-width="5"/>${[[54,75],[82,58],[110,41]].map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="6" fill="#E8590C" stroke="#fff" stroke-width="2"/>`).join('')}</svg>`,
  one:`<svg viewBox="0 0 160 110" aria-hidden="true"><rect x="4" y="4" width="152" height="102" rx="10" fill="#FFFDF6"/><path d="M26 10V92H150" fill="none" stroke="#14182B" stroke-width="3"/><path d="M26 92L138 24" stroke="#E8590C" stroke-width="5"/><path d="M26 92L146 62" stroke="#2F6BE8" stroke-width="5"/>${[[54,75],[82,58],[110,41]].map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="6" fill="#E8590C" stroke="#fff" stroke-width="2"/>`).join('')}</svg>`,
  two:`<svg viewBox="-80 -55 160 110" aria-hidden="true">${lead('M-70 0V-30H70V0M-70 0V30H70V0')}<g transform="translate(0 -30) scale(.7)">${Art.part({type:'resistor'})}</g><g transform="translate(0 30) scale(.7)">${Art.part({type:'resistor'})}</g></svg>`,
  /* 線を引く前：点も線もない軸と「？」（見つける前の答えを見せない） */
  blank:`<svg viewBox="0 0 160 110" aria-hidden="true"><rect x="4" y="4" width="152" height="102" rx="10" fill="#FFFDF6"/><path d="M26 10V92H150" fill="none" stroke="#14182B" stroke-width="3"/><text x="90" y="70" font-size="56" font-weight="900" text-anchor="middle" fill="#F27A1A">？</text></svg>`,
  quiz:`<svg viewBox="0 0 160 110" aria-hidden="true"><rect x="22" y="8" width="90" height="96" rx="8" fill="#FFFDF6" stroke="#14182B" stroke-width="3"/><path d="M36 34H98M36 54H98M36 74H76" stroke="#B9C0D8" stroke-width="5" stroke-linecap="round"/><g transform="translate(108 58) rotate(40)"><rect x="-10" y="-44" width="20" height="66" fill="#FFD45C" stroke="#14182B" stroke-width="3"/><rect x="-10" y="-52" width="20" height="10" rx="3" fill="#FF8FA3" stroke="#14182B" stroke-width="3"/><path d="M-10 22L0 42L10 22Z" fill="#F3D2A2" stroke="#14182B" stroke-width="3" stroke-linejoin="round"/><path d="M-3 35L0 42L3 35Z" fill="#14182B"/></g></svg>`,
};
document.querySelectorAll('[data-art]:not([data-art="one"])').forEach(el => el.innerHTML=art[el.dataset.art]);
function soundLabel() { document.querySelectorAll('[data-sound]').forEach(b => { b.innerHTML=`<span data-icon>${ICON[Sound.on?'on':'off']}</span>${Sound.on?'音あり':'音なし'}`; b.setAttribute('aria-pressed',Sound.on); b.setAttribute('aria-label',Sound.on?'音あり':'音なし'); }); }
document.querySelectorAll('[data-sound]').forEach(b => b.addEventListener('click', () => { Sound.toggle(); soundLabel(); }));
soundLabel();
document.querySelectorAll('[data-go],[data-mode]').forEach(b => b.addEventListener('click', () => { Sound.play('tap'); open(b.dataset.go||b.dataset.mode); }));
$('homeBtn').addEventListener('click', goHome);
$('helpBtn').addEventListener('click', showHelp);
window.addEventListener('keydown', e => {
  if ($('play').hidden) return;
  if (e.key==='Escape') { closeOverlay(); S.draw=false; S.start=S.temp=null; return render(); }
  const k = /^[0-9.]$/.test(e.key) ? e.key : e.key==='Backspace' ? 'del' : e.key==='Enter' ? 'ok' : null;
  if (!k || !$('overlay').hidden) return;
  if (S.mode==='quiz') { e.preventDefault(); quizKey(k); } else if (isTwo() && store.d.pred[S.mode] && !S.done[S.mode]) { e.preventDefault(); twoKey(k); }
});
/* 確認用：#m=series のように開くと、その画面から始まる */
{ const m=new URLSearchParams(location.hash.slice(1)).get('m'); goHome(); if (['one','series','parallel','quiz'].includes(m)) open(m); }
