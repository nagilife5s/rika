'use strict';
/* 画面と操作 */
const $ = id => document.getElementById(id);
const { METERS, WIRING, READING, RES } = Model;
const INK = Art.INK;
const VOLTS = [1.4, 2.2, 3.0, 4.4, 5.6];                // つまみの5段階（画面に数は出さない）
const MISSIONS = [
  { key:'A',  text:'電流をはかろう', need:['A'] },
  { key:'V',  text:'電圧をはかろう', need:['V'] },
  { key:'AV', text:'両方いっしょに', need:['A','V'] },
];
const isPortrait = () => window.matchMedia('(orientation:portrait), (max-width:859px)').matches;

/* ---------- 保存 ---------- */
const store = (() => {
  let d = { lab:[], read:[], wire:[], helped:false };
  try { d = Object.assign(d, JSON.parse(localStorage.getItem('hakaru.v1')||'{}')); } catch (e) {}
  return { d, save(){ try { localStorage.setItem('hakaru.v1', JSON.stringify(d)); } catch (e) {} } };
})();
const count = m => store.d[m].filter(Boolean).length;
const TOTAL = { lab:MISSIONS.length, read:READING.length, wire:WIRING.length };

/* ---------- 状態 ---------- */
const loop = two => two ? [['p+','s1'],['s2','r1a'],['r1b','r2a'],['r2b','p-']].map(x=>x.slice()) : [['p+','s1'],['s2','r1a'],['r1b','p-']];
/* 回路の形は「電源＋→スイッチ→抵抗器→電源−」。最初はメーターがつながっていない */
const newDesk = two => ({ two, wires:loop(two), on:false, vi:2, resKind:'small', result:null, history:[] });
const S = { mode:'lab', qw:0, qr:0, desks:{}, sel:null, pending:null, drag:null, input:'', rresult:null, miss:0, streak:0, retype:false };
const key = () => S.mode==='wire' ? 'w'+S.qw : 'lab';
const cur = () => S.desks[key()] || (S.desks[key()] = newDesk(S.mode==='wire' && !!WIRING[S.qw].two));
const circuit = d => ({ wires:d.wires, on:d.on, volt:VOLTS[d.vi], two:d.two, res:{ r1:RES[d.resKind], r2:RES[d.resKind] } });
const snapshot = d => JSON.stringify(d.wires);
function remember() { const d=cur(); d.history.push(snapshot(d)); if (d.history.length>60) d.history.shift(); d.result=null; }

/* ---------- 机の上の位置 ---------- */
const PARTS = two => [
  { id:'p', type:'power', x:200, y:92, rot:180, label:'電源装置', t:{'p+':0,'p-':1} },
  { id:'s', type:'switch', x:600, y:92, rot:0, label:'スイッチ', t:{s1:0,s2:1} },
  ...(two ? [
    { id:'r1', type:'resistor', x:520, y:220, rot:180, label:'抵抗器ア', t:{r1a:0,r1b:1} },
    { id:'r2', type:'resistor', x:280, y:220, rot:180, label:'抵抗器イ', t:{r2a:0,r2b:1} },
  ] : [{ id:'r1', type:'resistor', x:400, y:220, rot:180, label:'抵抗器', t:{r1a:0,r1b:1} }]),
];
const MPOS = { V:[205,424], A:[595,424] };          // 電流計は右（スイッチと抵抗器の間に入れやすい）
function termPos(d, t) {
  for (const p of PARTS(d.two)) if (t in p.t) {
    const k=p.t[t], s=(k?1:-1)*(p.rot===180?-1:1);
    return { x:p.x+s*60, y:p.y, dx:s, dy:0 };
  }
  const m = Model.meterOf(t), po = Meters.posts(m).find(q => q.id===t);
  return { x:MPOS[m][0]+po.x, y:MPOS[m][1]+po.y, dx:0, dy:-1 };
}
/* 実物の導線のように、たるんだ曲線でつなぐ */
function cablePath(a, b) {
  const k = Math.min(90, 30 + Math.hypot(a.x-b.x, a.y-b.y)*0.3);
  return `M${a.x} ${a.y}C${a.x+a.dx*k} ${a.y+a.dy*k} ${b.x+b.dx*k} ${b.y+b.dy*k} ${b.x} ${b.y}`;
}
const WIRE = ['#22A35A','#3B82F6','#E0A100','#9B5CD6','#E5679E','#14B8C4'];
const wireColor = (w,i) => w.some(t => t==='p+'||t==='A+'||t==='V+') ? '#E5484D' : w.includes('p-') ? '#2B3048' : WIRE[i%WIRE.length];

/* ---------- 解く ---------- */
function reading() {
  const d=cur(), s=Model.solve(circuit(d));
  const needle = { A:Model.needle('A', s.ammeter), V:Model.needle('V', s.voltmeter) };
  return { s, needle };
}

/* ---------- 机を描く ---------- */
function deskSVG(d, sim) {
  const z = $('desk').getScreenCTM() ? $('desk').getScreenCTM().a : 1;
  const hitR = Math.min(33, Math.max(26, 23/z)), miniK = Math.max(1, 23/(25*z));
  let h='';
  PARTS(d.two).forEach(p => {
    h+=`<g data-part="${p.type}" transform="translate(${p.x} ${p.y}) rotate(${p.rot})">${Art.part({type:p.type, rot:p.rot, on:p.type==='switch'&&d.on})}</g>`;
    if (p.type==='switch') h+=`<rect data-switch x="${p.x-44}" y="${p.y-40}" width="88" height="80" fill="transparent" role="button" aria-label="スイッチ（${d.on?'入':'切'}）"/>`;
  });
  ['V','A'].forEach(m => {
    h+=`<g transform="translate(${MPOS[m][0]} ${MPOS[m][1]})">${Meters.body(m, sim.needle[m].div)}<text x="0" y="114" text-anchor="middle" font-size="17" font-weight="700" fill="#fff">${METERS[m].name}</text></g>`;
    h+=`<rect data-face="${m}" x="${MPOS[m][0]-112}" y="${MPOS[m][1]-46}" width="224" height="128" fill="transparent" role="button" aria-label="${METERS[m].name}を大きく見る"/>`;
  });
  const paths = d.wires.map(([a,b]) => cablePath(termPos(d,a), termPos(d,b)));
  d.wires.forEach((w,i) => {
    const sel = S.sel===i, hot = sim.s.danger && d.on && Math.abs(sim.s.flow[i])>2;
    h+=`<path d="${paths[i]}" transform="translate(3 5)" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="9"/>
      <path d="${paths[i]}" fill="none" stroke="${sel?'#fff':'#101733'}" stroke-width="${sel?15:10}" stroke-linecap="round"/>
      <path d="${paths[i]}" fill="none" stroke="${wireColor(w,i)}" stroke-width="6" stroke-linecap="round" class="${hot?'hot':''}"/>
      <path data-w="${i}" d="${paths[i]}" fill="none" stroke="transparent" stroke-width="${Math.max(24,30/z)}"/>`;
  });
  d.wires.forEach((w,i) => { const I=sim.s.flow[i]; if (Math.abs(I)>0.001 && (!sim.s.danger || Math.abs(I)>2)) h+=`<path class="flow under${I<0?' rev':''}" d="${paths[i]}"/><path class="flow over${I<0?' rev':''}" d="${paths[i]}"/>`; });
  PARTS(d.two).forEach(p => { h+=`<text class="plabel" x="${p.x}" y="${p.y+54}" text-anchor="middle" font-size="18" font-weight="700">${p.label}</text>`; });
  const used = new Map(); d.wires.forEach((w,i) => w.forEach(t => used.set(t, wireColor(w,i))));
  Model.terms(circuit(d)).forEach(t => {
    const {x,y,dx,dy}=termPos(d,t), meter=Model.meterOf(t);
    if (!meter) h+=`<circle cx="${x}" cy="${y}" r="10" fill="url(#gBrass)" stroke="${INK}" stroke-width="2.5"/>`;
    if (used.has(t)) h+=Art.clip(x,y,dx,dy,used.get(t),meter!==null||t[0]==='p');
    if (S.pending===t) h+=`<circle cx="${x}" cy="${y}" r="22" fill="#FFD45C" fill-opacity=".45" stroke="#FF9D3C" stroke-width="4"/>`;
    else if (S.pending) h+=`<circle class="pulse" cx="${x}" cy="${y}" r="18" fill="none" stroke="#FFD45C" stroke-width="3.5" pointer-events="none"/>`;
    else if (!used.has(t)) h+=`<circle cx="${x}" cy="${y}" r="${meter?16:15}" fill="none" stroke="#FFF6C8" stroke-width="3"/>`;
    h+=`<circle data-t="${t}" cx="${x}" cy="${y}" r="${hitR}" fill="transparent"/>`;
  });
  if (sim.s.danger && d.on) { const a=termPos(d,'p+'); h+=spark(a.x+30, a.y-24); }
  if (S.sel!==null && d.wires[S.sel]) { const [x,y]=middle(d, S.sel); h+=`<g class="mini" data-act="del" transform="translate(${x} ${y}) scale(${miniK})"><circle r="25" fill="#D9364C" stroke="#fff" stroke-width="3"/><path d="M-9 -9L9 9M9 -9L-9 9" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/></g>`; }
  return h;
}
function middle(d, i) {
  const p=document.createElementNS('http://www.w3.org/2000/svg','path'); p.setAttribute('d', cablePath(termPos(d,d.wires[i][0]), termPos(d,d.wires[i][1])));
  const m=p.getPointAtLength(p.getTotalLength()/2); return [m.x,m.y];
}
const spark = (x,y) => `<g transform="translate(${x} ${y})" pointer-events="none">
  ${[0,.4,.8].map((t,i)=>`<circle class="smoke" style="animation-delay:${t}s" cx="${(i-1)*9}" cy="-14" r="11" fill="#C9CFDD"/>`).join('')}
  <path class="zap" d="M0 -26L7 -8L25 -13L12 2L24 18L5 11L0 28L-7 10L-24 16L-12 1L-25 -12L-7 -8Z" fill="#FFE75A" stroke="#FF2E47" stroke-width="3" stroke-linejoin="round"/></g>`;

/* ---------- メーターの欄（−端子を選ぶ） ---------- */
function metersPanel(d, sim) {
  return ['A','V'].map(m => {
    const sel = Model.minusOf(circuit(d), m), nd=sim.needle[m];
    return `<div class="mcard${nd.over?' over':''}${nd.back?' back':''}">${nd.over?'<span class="flag">振り切れ！</span>':''}
      <button class="mface" data-zoom="${m}" aria-label="${METERS[m].name}を大きく見る"><b>${METERS[m].name}</b>${Meters.faceSVG(m, nd.div, METERS[m].name+'の目もり')}<em><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="M15 15l6 6"/></svg>大きく</em></button>
      <div class="ranges" role="group" aria-label="${METERS[m].name}の−端子"><span>−端子</span>${Object.entries(METERS[m].ranges).map(([k,R])=>`<button data-range="${k}" aria-pressed="${sel===k}">${R.label}</button>`).join('')}</div></div>`;
  }).join('');
}

/* ---------- ことば ---------- */
let charaSig='';
function chara(to, imgs, line, tone='', state='') {
  const sig=imgs.join()+line+tone+state;
  const el=$('chara');
  if (el.parentElement!==to) to.append(el);
  if (sig===charaSig) return;
  charaSig=sig;
  const ALT={ 'senshi-a':'戦士A', 'warrior-a-puzzled':'戦士A', mizu:'水の精霊', 'tanraku-run':'タンラク' };
  el.innerHTML=`<div class="imgs${imgs.length>1?' two':''}">`+imgs.map(s => { const [f,cls='']=s.split('|');
    return `<img src="chara/${f}.webp" alt="${ALT[f]||'なぎら'}" class="${cls}">`; }).join('')+`</div><div class="say ${tone}">${line}</div>`;
}
const PUZZ=['warrior-a-puzzled'], NAG=['nagira-setsumei'];
const DEAD={ A:'針が動かないぞ。<br>電流は、みんな電流計を通っている？', V:'針が動かないぞ。<br>電圧計は、どこの両はしにつないだ？' };
/* 両方の端子がつながっていて、はかれていないメーター／端子が大きすぎるメーター */
function look(d, sim) {
  const c=circuit(d), out={ big:[] };
  ['A','V'].forEach(k => {
    const r=k==='A'?sim.s.ammeter:sim.s.voltmeter; if (!r || !d.on) return;
    const targets=d.two?['r1','r2']:['r1'], ok=targets.map(t=>Model.measures(c,k,t)).find(m=>m.ok);
    if (!ok && Math.abs(sim.needle[k].div)<0.5) out.dead=out.dead||k;
    else if (ok && Model.smaller(k, ok.range, Math.abs(r.value))) out.big.push(k);
  });
  return out;
}
const WHY = {
  extra:{ A:'この問題で使わない電流計は、はずそう', V:'この問題で使わない電圧計は、はずそう' },
  none:{ A:'電流計の＋端子と、−端子の両方につないだかな？', V:'電圧計の＋端子と、−端子の両方につないだかな？' },
  place:{ A:'電流計は、道の途中に入れる？ それとも、またぐ？', V:'電圧計は、どこの両はしにつなぐ？ 途中に入れる？ またぐ？' },
  reverse:{ A:'電流計の＋と−の向きを確かめよう', V:'電圧計の＋と−の向きを確かめよう' },
  range:{ A:'大きさが予想できないとき、電流計はどの−端子から？', V:'大きさが予想できないとき、電圧計はどの−端子から？' },
  open:{ A:'回路の道が、どこかで切れていないかな？', V:'回路の道が、どこかで切れていないかな？' },
};
function talk(d, sim) {
  const home = isPortrait() ? $('play') : $('bench').querySelector('.panel');
  const c=circuit(d), s=sim.s, say=(imgs,line,tone)=>chara(home,imgs,line,tone,JSON.stringify([d.wires,d.vi,d.resKind,d.on]));
  const bad = ['A','V'].find(k => sim.needle[k].over) || ['A','V'].find(k => sim.needle[k].back);
  const over = bad && sim.needle[bad].over, name = bad && METERS[bad].name;
  if (s.danger) return say(['tanraku-run|run','nagira-stop'], '実物では危険！<br>抵抗器を通らない近道ができているよ。'+(d.hot?'<br>実物なら、まず電源装置を切ろう。':''), 'warn');
  if (bad) return say(PUZZ, name+(over?'の針が振り切れた！':'の針が逆にふれた！')+(d.on?'<br>先にスイッチを切ろう。':over?'<br>−端子はどれにする？':'<br>＋と−はどうかな？'));
  if (d.hot) return say(PUZZ, '先にスイッチを切ろう。');
  if (S.mode==='wire' && d.result) return d.result.ok ? say(['nagira-celebrate|jump'], 'できたね！', 'good') : say(PUZZ, WHY[d.result.why][d.result.kind]);
  if (d.todo && !d.on) return say(PUZZ, d.todo.state===todoState(d) ? d.todo.line : 'つなぎ直せたら、<br>スイッチを入れて確かめよう。');
  const vIn = s.voltmeter && d.on && Math.abs(s.voltmeter.value)>0.05 && Math.abs(s.res.r1.i)<0.0005;
  if (vIn) return say(PUZZ, '抵抗器に電流がほとんど流れていないぞ。<br>電圧計の場所は？');
  const L=look(d,sim);
  if (L.dead) return say(PUZZ, DEAD[L.dead]);
  if (L.big.length && S.mode!=='wire') return say(['mizu|follow'], L.big.map(k=>METERS[k].name).join('と')+'の針のふれが小さいね。<br>−端子はこのままでいい？');
  if (Math.abs(sim.needle.A.div)>=0.5 || Math.abs(sim.needle.V.div)>=0.5) return say(['mizu|follow'], '針の先をよく見て。');
  if (S.mode==='wire' && d.on && ['A','V'].some(k => Model.measures(c,k,'r1').ok || (d.two && Model.measures(c,k,'r2').ok))) return say(['mizu|follow'], '−端子の数が大きいと、<br>針のふれは小さいよ。');
  if (d.on && (Model.minusOf(c,'A')||Model.minusOf(c,'V'))) return say(PUZZ, '針が動かないぞ。<br>導線のつなぎ方は？');
  say(NAG, 'はかってみよう');
}
function tip(d, sim) {
  const step=(n,t)=>`<b>${n}</b>${t}`, c=circuit(d);
  const any = Model.minusOf(c,'A')||Model.minusOf(c,'V')||d.wires.some(w=>w.includes('A+')||w.includes('V+'));
  let t;
  if (S.mode==='wire' && d.result && d.result.ok) {
    const next=WIRING.map((_,i)=>(S.qw+i+1)%WIRING.length).find(i=>!store.d.wire[i]);
    $('tip').classList.add('good');
    $('tip').innerHTML=`<strong>★ 正解！</strong><button id="nextBtn">${next===undefined?'できた記録を見る':'次の問題へ ▶'}</button>`;
    $('nextBtn').onclick = next===undefined ? () => showClear('wire') : () => { S.qw=next; reset(); render(); };
    return;
  }
  $('tip').classList.remove('good');
  if (sim.s.danger) t='導線をタップして「×」ではずそう。「もどす」でもOK';
  else if (S.pending) t='つなぐ相手の端子をタップ';
  else if (S.sel!==null) t='この導線をはずすときは「×」';
  else if (!any) t=step('1','端子から端子へ、指でなぞって導線をつなぐ。導線をタップすると、はずせる');
  else if (!d.on) t=step('2','つなぎ方を確かめたら、スイッチをタップ');
  else if (S.mode==='wire') t='できたら「こたえあわせ」';
  else t=step('3','針のふれと、−端子を確かめよう');
  $('tip').innerHTML=t;
}
/* ミッション：正しいつなぎ方で、ちょうどよい −端子、スイッチが入っている */
function checkMissions(d) {
  if (S.mode!=='lab' || !d.on) return;
  const c=circuit(d), s=Model.solve(c), n=reading().needle;
  if (s.danger || ['A','V'].some(k => n[k].over||n[k].back)) return;   // こわれる使い方のときは、達成にしない
  const good = k => {
    const m=Model.measures(c,k,'r1'); if (!m.ok) return false;
    const v = k==='A' ? s.ammeter.value : s.voltmeter.value;
    return Model.goodRange(k, m.range, Math.abs(v));
  };
  MISSIONS.forEach((M,i) => {
    if (store.d.lab[i] || !M.need.every(good)) return;
    store.d.lab[i]=true; store.save(); Sound.play('ok'); confetti();
    const b=$('banner'); b.textContent='★ '+M.text+'　できた！'; b.hidden=false; b.style.animation='none'; void b.offsetWidth; b.style.animation='';
    if (count('lab')===TOTAL.lab) setTimeout(() => { if (S.mode==='lab' && !$('play').hidden) showClear('lab'); }, 2000);
  });
}

/* ---------- 針の動き：描き直す前の角度から、振らせる ---------- */
const angles = el => Object.fromEntries([...el.querySelectorAll('.needle')].map(n => [n.dataset.k, n.style.transform]));
function swing(el, before, from) {
  if (window.matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  el.querySelectorAll('.needle').forEach(n => { const a=before[n.dataset.k] || from && from(n.dataset.k);
    if (a && a!==n.style.transform) n.animate([{transform:a},{transform:n.style.transform}], {duration:650, easing:'cubic-bezier(.3,1.6,.5,1)'}); });
}
/* ---------- 描画 ---------- */
const todoState = d => JSON.stringify([d.wires,d.vi,d.resKind]);
function watch(d, sim) {
  const wires=snapshot(d);
  if (!d.on) d.hot=false; else if (d.seen!==undefined && d.seen!==wires) d.hot=true;
  d.seen=wires;
  if (!d.on) return;
  const k = ['A','V'].find(k => sim.needle[k].over) || ['A','V'].find(k => sim.needle[k].back);
  d.todo = k ? { state:todoState(d), line: '次は、'+METERS[k].name+(sim.needle[k].over ? 'の−端子を<br>大きい方にかえよう。' : 'の＋と−を<br>つなぎかえよう。') } : null;
}
let last={ danger:false, over:false };
function render() {
  if (S.mode==='read') return renderRead();
  const d=cur(); checkMissions(d);
  const sim=reading(), wire=S.mode==='wire';
  watch(d,sim);
  const was=angles($('desk')), wasP=angles($('meters'));
  $('desk').innerHTML=deskSVG(d,sim)+'<g id="temp" pointer-events="none"></g>';
  swing($('desk'), was);
  $('deskWrap').classList.toggle('danger',sim.s.danger);
  $('danger').hidden=!sim.s.danger;
  $('note').hidden=!sim.s.flow.some(i=>Math.abs(i)>0.001);
  $('meters').innerHTML=metersPanel(d,sim);
  swing($('meters'), wasP);
  $('volt').value=d.vi;
  document.querySelectorAll('[data-res]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.res===d.resKind));
  $('source').classList.toggle('nores',wire);
  $('qbar').innerHTML = wire
    ? `<div class="qnums four">${WIRING.map((_,i)=>`<button data-q="${i}" aria-pressed="${i===S.qw}" class="${store.d.wire[i]?'done':''}" aria-label="問題${i+1}">${i+1}</button>`).join('')}</div><p class="qtext">問題${S.qw+1}　${WIRING[S.qw].text}</p>`
    : `<ul class="missions">${MISSIONS.map((M,i)=>`<li class="${store.d.lab[i]?'done':''}">${store.d.lab[i]?'★':'☆'} ${M.text}</li>`).join('')}</ul>`;
  $('undoBtn').disabled=!d.history.length;
  $('delBtn').classList.toggle('idle', S.sel===null);
  $('clearBtn').disabled=snapshot(d)===JSON.stringify(loop(d.two)) && !d.on;
  $('checkBtn').hidden=!wire;
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===S.mode));
  tip(d,sim); talk(d,sim);
  const over=sim.needle.A.over||sim.needle.V.over;
  if (sim.s.danger && !last.danger) { Sound.play('short'); const w=$('deskWrap'); w.classList.remove('short'); void w.offsetWidth; w.classList.add('short'); }
  else if (over && !last.over) Sound.play('ng');
  last={ danger:sim.s.danger, over };
}

/* ---------- 目もりを読む ---------- */
function renderRead() {
  const q=READING[S.qr], M=METERS[q.kind], R=M.ranges[q.range], res=S.rresult, done=res&&res.ok;
  $('rNums').innerHTML=READING.map((_,i)=>`<button data-r="${i}" aria-pressed="${i===S.qr}" class="${store.d.read[i]?'done':''}" aria-label="問題${i+1}">${i+1}</button>`).join('');
  $('rText').innerHTML=`問題${S.qr+1}　${M.name}の針を読もう。<br><small>−端子は <b>${R.label}</b> につないでいるよ。最小目もりの10分の1まで読む。</small>`;
  const fresh=$('rMeter').dataset.q!==String(S.qr); $('rMeter').dataset.q=S.qr;
  const [tx,ty]=Meters.tip(q.kind, Model.divOf(q));
  $('rMeter').innerHTML=Meters.faceSVG(q.kind, Model.divOf(q), M.name+'の針').replace('</svg>', (done?`<circle class="goal" cx="${tx}" cy="${ty}" r="11" fill="none" stroke="#F2A900" stroke-width="5"/>`:'')+'</svg>')+
    `<div class="posts">${Meters.posts(q.kind).map(p=>`<span class="${p.plus?'plus':''}${p.id===q.range?' on':''}"><i></i>${p.label}</span>`).join('')}</div>`;
  if (fresh) swing($('rMeter'), {}, Meters.rest);
  $('rOut').innerHTML=`<span>${S.input||'　'}</span> ${R.unit}`;
  $('rOut').className=done?'ok':res?'ng':'';
  const next=READING.map((_,i)=>(S.qr+i+1)%READING.length).find(i=>!store.d.read[i]);
  const WHYR={ empty:'数字を入れてから「答える」', fine:'おしい！ 10分の1の目もりを、もう一度よく見て', range:'どの−端子につないでいるかな？ 読む数字の段を確かめよう', scale:'1目もりは、いくつ分かな？ 大きい数字の間を数えよう' };
  const to=$('rSlot');
  if (done) chara(to, ['nagira-celebrate|jump'], S.streak>1 ? `読めたね！ ${S.streak}問つづけて正解！` : '読めたね！', 'good');
  else if (res) chara(to, PUZZ, S.miss>1 && res.why!=='empty' ? (res.why==='fine'?'1目もりを、頭の中で10に分けてみよう':'右はしの数字が、えらんだ−端子の大きさ。大きい数字の間は、何目もりかな？') : WHYR[res.why]);
  else chara(to, ['mizu|follow'], '針の先をよく見て。');
  $('keys').querySelector('[data-k="ok"]').textContent = done ? (next===undefined?'できた記録を見る':'次の問題へ ▶') : '答える';
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===S.mode));
}
function press(k) {
  const q=READING[S.qr], done=S.rresult&&S.rresult.ok;
  if (k==='ok') {
    if (done) { const next=READING.map((_,i)=>(S.qr+i+1)%READING.length).find(i=>!store.d.read[i]); if (next===undefined) showClear('read'); else { S.qr=next; reset(); render(); } return; }
    S.rresult=Model.checkReading(q, S.input);
    if (S.rresult.why!=='empty') { if (S.rresult.ok) S.streak++; else { S.streak=0; S.miss++; S.retype=true; } }
    if (S.rresult.ok) {
      const first=!store.d.read[S.qr]; store.d.read[S.qr]=true; store.save(); Sound.play('ok'); confetti();
      render(); if (first && count('read')===TOTAL.read) setTimeout(() => { if (S.mode==='read' && !$('play').hidden) showClear('read'); }, 1700);
    } else { Sound.play('ng'); render(); }
    return;
  }
  if (done) return;
  if (S.retype && k!=='del') S.input='';
  S.retype=false;
  if (k==='del') S.input=S.input.slice(0,-1);
  else if (k==='.') { if (!S.input.includes('.')) S.input=(S.input||'0')+'.'; }
  else if (S.input.length<6) S.input = S.input==='0' ? k : S.input+k;
  S.rresult=null; Sound.play('tap'); render();
}
$('keys').innerHTML=['7','8','9','4','5','6','1','2','3','0','.','del','ok'].map(k=>`<button data-k="${k}" class="${k==='ok'?'main':''}" ${k==='del'?'aria-label="1文字消す"':''}>${k==='del'?'⌫':k==='ok'?'答える':k}</button>`).join('');
$('keys').addEventListener('click', e => { const b=e.target.closest('[data-k]'); if (b) press(b.dataset.k); });
$('rNums').addEventListener('click', e => { const b=e.target.closest('[data-r]'); if (b) { S.qr=+b.dataset.r; reset(); Sound.play('tap'); render(); } });

/* ---------- 操作 ---------- */
/* メーターの−端子は1つだけ。ほかの−端子につなぐと、前の導線はそちらへ移る */
function connect(a,b) {
  const d=cur();
  if (a===b || d.wires.some(w => (w[0]===a&&w[1]===b)||(w[0]===b&&w[1]===a))) return;
  const ma=Model.meterOf(a), mb=Model.meterOf(b);
  if (ma && ma===mb) { Sound.play('ng'); return; }             // 同じメーターの端子どうしはつながない
  remember();
  [a,b].forEach(t => { const m=Model.meterOf(t); if (m && t!==m+'+') d.wires=d.wires.map(w => w.map(x => x in METERS[m].ranges ? t : x)); });
  if (!d.wires.some(w => (w[0]===a&&w[1]===b)||(w[0]===b&&w[1]===a))) d.wires.push([a,b]);
  Sound.play('snap');
}
function chooseRange(t) {
  const d=cur(), m=Model.meterOf(t), now=Model.minusOf(circuit(d), m);
  if (now===t) return;
  if (now) { remember(); d.wires=d.wires.map(w => w.map(x => x===now ? t : x)); Sound.play('sw'); S.pending=null; }
  else { S.pending=t; Sound.play('tap'); }
  S.sel=null; render();
}
function removeSel() { const d=cur(); if (S.sel===null) return; remember(); d.wires.splice(S.sel,1); S.sel=null; Sound.play('undo'); render(); }
function undo() { const d=cur(); if (!d.history.length) return; d.wires=JSON.parse(d.history.pop()); d.result=null; S.sel=S.pending=null; Sound.play('undo'); render(); }
const svg=$('desk');
const toDesk = e => { const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [p.x,p.y]; };
function nearest(x,y,except) {
  let best=null, bd=40; const d=cur();
  Model.terms(circuit(d)).forEach(t => { const p=termPos(d,t), dd=Math.hypot(p.x-x,p.y-y); if (dd<bd && t!==except) { bd=dd; best=t; } });
  return best;
}
svg.addEventListener('pointerdown', e => {
  if (S.drag) return;
  if (e.target.closest('[data-act]')) return removeSel();
  const [x,y]=toDesk(e), t=e.target.closest('[data-t]'), w=e.target.closest('[data-w]');
  if (t) { try { svg.setPointerCapture(e.pointerId); } catch (err) {} S.drag={ pid:e.pointerId, from:nearest(x,y)||t.dataset.t, sx:x, sy:y, moved:false }; return; }
  if (e.target.closest('[data-switch]')) { const d=cur(); d.on=!d.on; d.result=null; S.sel=S.pending=null; Sound.play('sw'); return render(); }
  const f=e.target.closest('[data-face]'); if (f) return zoom(f.dataset.face);
  if (w) { S.sel=+w.dataset.w; S.pending=null; Sound.play('tap'); return render(); }
  if (S.sel!==null||S.pending) { S.sel=S.pending=null; render(); }
});
svg.addEventListener('pointermove', e => {
  const D=S.drag; if (!D || e.pointerId!==D.pid) return;
  const [x,y]=toDesk(e); if (Math.hypot(x-D.sx,y-D.sy)>10) D.moved=true; if (!D.moved) return;
  const a=termPos(cur(),D.from), to=nearest(x,y,D.from), b=to&&termPos(cur(),to);
  $('temp').innerHTML=`<path d="M${a.x} ${a.y}L${b?b.x:x} ${b?b.y:y}" stroke="#FFB020" stroke-width="7" stroke-linecap="round" stroke-dasharray="${b?'none':'4 14'}"/>`+
    (b?`<circle cx="${b.x}" cy="${b.y}" r="26" fill="#FFD45C" fill-opacity=".4" stroke="#FF9D3C" stroke-width="5"/>`:'');
});
function endDrag(e) {
  const D=S.drag; if (!D || e.pointerId!==D.pid) return; S.drag=null;
  if (e.type!=='pointercancel') {
    const [x,y]=toDesk(e);
    if (D.moved) {
      const to=nearest(x,y,D.from); S.pending=null;
      if (to) { connect(D.from,to); S.sel=null; }
      else { const i=cur().wires.map(w=>w.includes(D.from)).lastIndexOf(true); S.sel = i<0 ? null : i; }   // 何もない所へ引くと「×」が出る
    }
    else if (S.pending && S.pending!==D.from) { connect(S.pending,D.from); S.pending=null; S.sel=null; }
    else { S.pending = S.pending===D.from ? null : D.from; S.sel=null; Sound.play('tap'); }
  }
  render();
}
svg.addEventListener('pointerup', endDrag); svg.addEventListener('pointercancel', endDrag);
$('meters').addEventListener('click', e => {
  const r=e.target.closest('[data-range]'), z=e.target.closest('[data-zoom]');
  if (r) chooseRange(r.dataset.range); else if (z) zoom(z.dataset.zoom);
});
$('volt').addEventListener('input', e => { const d=cur(); d.vi=+e.target.value; d.result=null; render(); });
$('source').addEventListener('click', e => { const b=e.target.closest('[data-res]'); if (b) { cur().resKind=b.dataset.res; Sound.play('tap'); render(); } });
$('qbar').addEventListener('click', e => { const b=e.target.closest('[data-q]'); if (b) { S.qw=+b.dataset.q; reset(); Sound.play('tap'); render(); } });
$('undoBtn').addEventListener('click', undo);
$('delBtn').addEventListener('click', () => { if (S.sel!==null) return removeSel(); Sound.play('ng'); $('tip').classList.remove('good'); $('tip').innerHTML='はずしたい導線を、先にタップ'; });
$('clearBtn').addEventListener('click', () => { const d=cur(); remember(); d.wires=loop(d.two); d.on=false; d.todo=null; S.sel=S.pending=null; Sound.play('undo'); render(); });
$('checkBtn').addEventListener('click', () => {
  const d=cur(); d.result=Model.judge(WIRING[S.qw], circuit(d)); S.sel=S.pending=null;
  if (!d.result.ok) { Sound.play('ng'); return render(); }
  const first=!store.d.wire[S.qw]; store.d.wire[S.qw]=true; store.save(); Sound.play('ok'); confetti();
  const b=$('banner'); b.textContent='正解！'; b.hidden=false; b.style.animation='none'; void b.offsetWidth; b.style.animation='';
  render();
  if (first && count('wire')===TOTAL.wire) setTimeout(() => { if (S.mode==='wire' && !$('play').hidden) showClear('wire'); }, 1700);
});

/* ---------- 画面の切りかえ・重ねる画面 ---------- */
const reset = () => { $('deskWrap').classList.remove('short'); S.sel=S.pending=S.drag=null; S.input=''; S.rresult=null; S.miss=0; S.retype=false; charaSig=''; $('rMeter').dataset.q=''; $('banner').hidden=true; last={danger:false,over:false}; };
function open(mode) {
  S.mode=mode; reset();
  if (mode==='wire' && store.d.wire[S.qw]) { const n=WIRING.findIndex((_,i)=>!store.d.wire[i]); if (n>=0) S.qw=n; }
  if (mode==='read' && store.d.read[S.qr]) { const n=READING.findIndex((_,i)=>!store.d.read[i]); if (n>=0) S.qr=n; }
  $('home').hidden=true; $('play').hidden=false; $('bench').hidden=mode==='read'; $('read').hidden=mode!=='read';
  $('chara').hidden=false; render(); render();
  if (!store.d.helped) showHelp();
}
function goHome() {
  reset(); $('play').hidden=true; $('home').hidden=false;
  ['lab','read','wire'].forEach(m => document.querySelector(`[data-stars="${m}"]`).innerHTML=Array.from({length:TOTAL[m]},(_,i)=>store.d[m][i]?'★':'<i>☆</i>').join(''));
}
function overlay(html, cls='') { const o=$('overlay'); o.innerHTML=`<div class="win ${cls}" role="dialog" aria-modal="true">${html}</div>`; o.hidden=false; }
const closeOverlay = () => { $('overlay').hidden=true; };
function zoom(m) {
  const nd=reading().needle[m], sel=Model.minusOf(circuit(cur()), m);
  overlay(`<h2>${METERS[m].name}　<small>−端子：${sel?METERS[m].ranges[sel].label:'つないでいない'}</small></h2><div class="bigmeter">${Meters.faceSVG(m, nd.div, METERS[m].name+'の針')}</div><button class="go" data-close="">とじる</button>`, 'zoom');
  Sound.play('tap');
}
function showClear(mode) {
  Sound.play('clear'); confetti(2);
  const title={ lab:'はかり方マスター！', read:'目もり読みマスター！', wire:'つなぎ方マスター！' }[mode];
  const all=Object.keys(TOTAL).every(m=>count(m)===TOTAL[m]);
  overlay(`<div class="medal">🏅</div><h2>${all?'はかるラボ 完全クリア！':title}</h2><p>${'★'.repeat(TOTAL[mode])}</p>
    <div class="party"><img src="chara/senshi-a.webp" alt="戦士A"><img src="chara/nagira-celebrate.webp" alt="なぎら"><img src="chara/mizu.webp" alt="水の精霊"></div>
    <button class="go" data-close="home">ホームへ</button><button class="go" data-close="">このまま見る</button>`);
}
function showHelp() {
  store.d.helped=true; store.save();
  if (S.mode==='read') return overlay('<h2>読み方</h2><p>① どの−端子につないだかを見る</p><p>② その端子の数字の段を読む</p><p>③ 1目もりの10分の1まで読んで「答える」</p><button class="go" data-close="">はじめる</button>');
  overlay(`<h2>つかい方</h2><div class="howto">
    <div><svg viewBox="0 0 200 100" aria-hidden="true"><circle cx="30" cy="70" r="11" fill="url(#gBrass)" stroke="${INK}" stroke-width="3"/><circle cx="170" cy="30" r="11" fill="url(#gBrass)" stroke="${INK}" stroke-width="3"/><path d="M42 66L135 41" stroke="#3D5BE0" stroke-width="4" stroke-dasharray="7 6"/><circle cx="148" cy="37" r="14" fill="#FF9D3C" opacity=".85"/></svg>① 端子から端子へ<br>指でなぞって導線</div>
    <div><svg viewBox="0 0 200 100" aria-hidden="true"><path d="M40 62C70 20 130 90 170 40" fill="none" stroke="#22A35A" stroke-width="7"/><circle cx="104" cy="56" r="17" fill="#D9364C"/><path d="M98 50l12 12M110 50l-12 12" stroke="#fff" stroke-width="3.5"/></svg>② 導線をタップして<br>「×」ではずす<br><small>メーターを入れる所は1本はずす？</small></div>
    <div><svg viewBox="0 0 200 100" aria-hidden="true"><g transform="translate(100 56) scale(.75)">${Art.part({type:'switch',on:false})}</g><circle cx="135" cy="40" r="14" fill="#FF9D3C" opacity=".85"/></svg>③ スイッチをタップ<br>針のふれを見る</div></div>
    <p>まちがえたら「もどす」。何回やり直してもOK。</p><button class="go" data-close="">はじめる</button>`);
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
  home:I('<path d="M3 11l9-8 9 8M5.5 10v10h13V10"/>'), undo:I('<path d="M8 5L3 10l5 5"/><path d="M3 10h11a6 6 0 010 12h-3"/>'),
  del:I('<path d="M6 6l12 12M18 6L6 18"/>'), clear:I('<path d="M20 11a8 8 0 10-2.5 6"/><path d="M20 4v7h-7"/>'), check:I('<path d="M4 13l5 5L20 6"/>'),
  on:I('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11"/>'), off:I('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/>'),
};
document.body.insertAdjacentHTML('afterbegin', Art.DEFS);
document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML=ICON[el.dataset.icon]; });
const lead = d => `<path d="${d}" fill="none" stroke="#101733" stroke-width="12" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#FFD45C" stroke-width="7" stroke-linecap="round"/>`;
const mini = (x,y,k,kind,div) => `<g transform="translate(${x} ${y}) scale(${k})">${Meters.body(kind,div)}</g>`;
const art = {
  lab:`<svg viewBox="-160 -80 320 160" aria-hidden="true">${lead('M-75 0C-40 -60 0 -70 30 -30')}<g transform="translate(-105 10)">${Art.part({type:'power',on:false})}</g>${mini(60,8,.55,'A',24)}</svg>`,
  read:`<svg viewBox="0 0 320 190" aria-hidden="true">${Meters.face('V',22)}<circle cx="222" cy="70" r="46" fill="#9FD4FF" opacity=".28"/><circle cx="222" cy="70" r="46" fill="none" stroke="#FF9D3C" stroke-width="11"/><path d="M254 104l42 46" stroke="#FF9D3C" stroke-width="17" stroke-linecap="round"/></svg>`,
  wire:`<svg viewBox="-160 -80 320 160" aria-hidden="true">${lead('M-110 -40H-30M30 -40H110V40H30M-30 40H-110V-40')}<g transform="translate(0 -40)">${Art.part({type:'switch',on:false})}</g><circle cy="38" r="34" fill="#fff" stroke="#14182B" stroke-width="5"/><text y="55" text-anchor="middle" font-size="50" font-weight="900" fill="#14182B">?</text></svg>`,
};
$('logoMeter').innerHTML=`<svg viewBox="0 0 100 70" aria-hidden="true"><rect x="3" y="3" width="94" height="64" rx="10" fill="#fff" stroke="#14182B" stroke-width="5"/><path d="M16 36L22 41M31 22L35 29M50 16V24M69 22L65 29M84 36L78 41" stroke="#14182B" stroke-width="4" stroke-linecap="round"/><path class="needle" d="M50 58V22" stroke="#C8102E" stroke-width="5" stroke-linecap="round" style="transform-origin:50px 58px"/><path d="M38 66a12 11 0 0 1 24 0Z" fill="#14182B"/></svg>`;
document.querySelectorAll('[data-art]').forEach(el => el.innerHTML=art[el.dataset.art]);
function soundLabel() { document.querySelectorAll('[data-sound]').forEach(b => { b.innerHTML=`<span data-icon>${ICON[Sound.on?'on':'off']}</span>${Sound.on?'音あり':'音なし'}`; b.setAttribute('aria-pressed',Sound.on); b.setAttribute('aria-label',Sound.on?'音あり':'音なし'); }); }
document.querySelectorAll('[data-sound]').forEach(b => b.addEventListener('click', () => { Sound.toggle(); soundLabel(); }));
soundLabel();
document.querySelectorAll('[data-go],[data-mode]').forEach(b => b.addEventListener('click', () => { Sound.play('tap'); open(b.dataset.go||b.dataset.mode); }));
$('homeBtn').addEventListener('click', goHome);
$('helpBtn').addEventListener('click', showHelp);
window.addEventListener('keydown', e => {
  if ($('play').hidden) return;
  if (e.key==='Escape') { closeOverlay(); S.sel=S.pending=null; return render(); }
  if (S.mode==='read') { if (/^[0-9.]$/.test(e.key)) press(e.key); else if (e.key==='Backspace') { e.preventDefault(); press('del'); } else if (e.key==='Enter') { e.preventDefault(); press('ok'); } return; }
  if (e.key==='Delete'||e.key==='Backspace') { e.preventDefault(); removeSel(); } else if ((e.ctrlKey||e.metaKey)&&e.key==='z') { e.preventDefault(); undo(); }
});
window.addEventListener('resize', () => { if (!$('play').hidden) render(); });
/* 確認用：#m=read のように開くと、その画面から始まる */
{ const m=new URLSearchParams(location.hash.slice(1)).get('m'); goHome(); if (['lab','read','wire'].includes(m)) open(m); }
