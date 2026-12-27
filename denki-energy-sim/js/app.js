'use strict';
const $=id=>document.getElementById(id);
const {APPS,KINDS,ORDER}=Scene;
const still=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let tab='single', on=false, base=0, started=0, motion=!still, soundOn=false;
let limit=10; /* 自動で止まる秒数。10か60 */
let stations=[], lastScale=500, lastNow=0, clock=0, check=null;

/* 効果音（最初はオフ） */
let ac=null;
function beep(list){
  if(!soundOn) return;
  try{ ac=ac||new (window.AudioContext||window.webkitAudioContext)(); if(ac.state==='suspended') ac.resume();
    list.forEach(([f,at,len])=>{ const o=ac.createOscillator(), g=ac.createGain(), s=ac.currentTime+at; o.type='triangle'; o.frequency.value=f;
      g.gain.setValueAtTime(.16,s); g.gain.exponentialRampToValueAtTime(.001,s+len); o.connect(g).connect(ac.destination); o.start(s); o.stop(s+len+.02); });
  }catch(e){}
}

const OUT_ICON={
  light:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1l2.600 8.400L23 12l-8.400 2.600L12 23l-2.600-8.400L1 12l8.400-2.600z"/></svg>',
  heat:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1c1 6 8 8 8 14a8 8 0 01-16 0c0-4 2-6 4-7 0 2 1 3 2 4 2-3 2-7 2-11z"/></svg>',
  sound:'<svg viewBox="0 0 24 24" aria-hidden="true" stroke-width="2.6" stroke-linecap="round"><path d="M3 9h4l5-5v16l-5-5H3z"/><path fill="none" d="M15.500 8.500a5 5 0 010 7M18.500 5.500a9 9 0 010 13"/></svg>',
  move:'<svg viewBox="0 0 24 24" aria-hidden="true" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="fill:none"><path d="M20 12a8 8 0 11-3-6.200M17 1v5.500h5.500"/></svg>',
};

/* 時間：家電ごとに「ここで止める秒数」と早送りの倍率を持つ（問題のたしかめ用） */
const clockT=()=>base+(on?Math.max(0,performance.now()-started)/1000:0);
const timeOf=st=>Math.min(st.stop,clockT()*st.speed);
const done1=st=>clockT()*st.speed>=st.stop;
const finished=()=>stations.every(done1);
/* 止めたら秒を切り上げる。タンクの数字と、出た粒の数をそろえるため */
function halt(){ if(on){ const t=clockT(); base=check?t:Math.min(limit,Math.ceil(t-.001)); on=false; } }
function zero(){ on=false; base=0; stations.forEach(s=>{s.parts=[];s.sent=0;s.acc={};s.level=0;}); }

function makeStation(label){
  const el=document.createElement('div'); el.className='station';
  el.innerHTML=`<div class="room"><canvas role="img" aria-label="部屋の中の家電と、コンセントから流れる電気のエネルギー"></canvas>
    <span class="tag">${label?label+'｜':''}1秒あたり <b>0</b>W</span>
    <div class="out">${ORDER.map(k=>`<div data-k="${k}" style="--c:${KINDS[k].c}">${OUT_ICON[k]}${KINDS[k].n}</div>`).join('')}</div></div>
  <div class="cards">${Object.entries(APPS).map(([k,a])=>`<button data-app="${k}" aria-pressed="false"><canvas aria-hidden="true"></canvas><span>${a.n}</span><b>${a.w}W</b></button>`).join('')}</div>`;
  const st={el,label,key:null,stop:limit,speed:1,parts:[],sent:0,acc:{},level:0,cv:el.querySelector('.room canvas'),
    out:Object.fromEntries(ORDER.map(k=>[k,el.querySelector(`[data-k="${k}"]`)])),hit:{}};
  el.querySelectorAll('[data-app]').forEach(b=>b.addEventListener('click',()=>{
    if(check) return;
    zero(); setApp(st,b.dataset.app); beep([[520,0,.08]]); update();
  }));
  return st;
}
function setApp(st,key){
  st.key=key;
  st.el.querySelectorAll('[data-app]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.app===key));
  ORDER.forEach(k=>st.out[k].classList.toggle('no',!!key&&!APPS[key].mix[k]));
  st.el.querySelector('.tag b').textContent=key?APPS[key].w:0;
}
function build(two,keys=[]){
  zero();
  const box=$('stations'); box.innerHTML=''; box.classList.toggle('two',two); document.body.classList.toggle('duo',two);
  stations=(two?['左','右']:['']).map(makeStation);
  stations.forEach(s=>box.appendChild(s.el));
  stations.forEach((s,i)=>{ setApp(s,keys[i]||null); s.el.querySelectorAll('[data-app]').forEach(b=>Scene.icon(b.querySelector('canvas'),b.dataset.app)); });
  $('rows').innerHTML=stations.map(s=>`<div class="row"><div class="meta"><span class="who"></span><span class="pw"><i>1秒あたり</i> <b class="w">0</b> W</span><span><i>時間</i> <b class="t sec">0</b> 秒</span></div>
    <div class="tank" role="img"><i></i></div><div class="jval"><span class="j">0</span><small>J</small></div></div>`).join('');
  lastScale=500; $('scale').className=''; update();
}

/* キャラクター */
let guideKey='';
function guide(){
  const img=(f,a,c='')=>`<img src="chara/${f}" alt="${a}" class="${c}">`;
  const two=tab==='compare'&&!check;
  const ready=stations.every(s=>s.key);
  const differ=two&&ready&&APPS[stations[0].key].w!==APPS[stations[1].key].w&&clockT()>=10&&clockT()<25;
  let imgs, say='';
  if(on){ imgs=[img('mizu.webp','水の精霊')]; if(differ){imgs.push(img('senshi-b.webp','戦士B','tilt')); say='同じ10秒なのに、ちがう！';} }
  else if(two){ imgs=[img('senshi-b.webp','戦士B','tilt')]; if(differ) say='同じ10秒なのに、ちがう！'; }
  else { imgs=[img('nagira-yubisashi.png','なぎら')]; if(!check&&!stations[0].key) say='どれから調べる？'; }
  const key=imgs.join('')+say;
  if(key===guideKey) return; guideKey=key;
  $('guide').innerHTML=(say?`<p class="say">${say}</p>`:'')+`<div class="imgs${imgs.length>1?' two':''}">${imgs.join('')}</div>`;
}

const niceMax=j=>[500,2000,10000,30000,100000].find(m=>j<=m)||200000;
function update(){
  const secs=stations.map(s=>s.key?Math.floor(timeOf(s)+1e-6):0);
  const js=stations.map((s,i)=>s.key?APPS[s.key].w*secs[i]:0);
  const max=niceMax(Math.max(...js));
  const sc=$('scale');
  if(max!==lastScale){
    const grew=max>lastScale; sc.className=''; void sc.offsetWidth;
    if(grew){ sc.className='changed'; sc.textContent=innerWidth>760?`目もりが変わった！ 右はし ${lastScale}J→${max}J`:`目もり ${lastScale}→${max}J`; beep([[700,0,.1],[500,.1,.14]]); clearTimeout(update.tm); update.tm=setTimeout(()=>{sc.className='';sc.textContent=scaleText(lastScale);},3000); }
    lastScale=max; if(!grew) sc.textContent=scaleText(max);
  } else if(!sc.className) sc.textContent=scaleText(max);
  [...$('rows').children].forEach((row,i)=>{
    const s=stations[i], put=(c,v)=>{const e=row.querySelector(c); if(e.textContent!==String(v)) e.textContent=v;};
    put('.who',(s.label?s.label+' ':'')+(s.key?APPS[s.key].n:'家電'));
    put('.w',s.key?APPS[s.key].w:0); put('.t',secs[i]); put('.j',js[i]);
    row.querySelector('.tank i').style.width=js[i]/max*100+'%';
    row.querySelector('.tank').setAttribute('aria-label',`${s.label||''}${s.key?APPS[s.key].n:''} 使った合計${js[i]}ジュール`);
  });
  const ready=stations.every(s=>s.key), end=ready&&finished(), sw=$('sw');
  sw.disabled=!ready; sw.classList.toggle('on',on&&!check);
  const missing=stations.find(s=>!s.key);
  const label=check?(end?'問題にもどる':clockT()===0?'よーい…':'たしかめ中'):on?'■ 止める':end?'↺ もう一度':ready?'▶ スイッチを入れる':missing.label&&stations.some(s=>s.key)?missing.label+'の家電も選んでね':'家電を選んでね';
  if(check&&!end) sw.disabled=true;
  $('reset').hidden=!!check; $('limit').hidden=!!check;
  if(sw.textContent!==label) sw.textContent=label;
  guide();
}
const scaleText=max=>`右はし＝${max}J${stations.length>1&&innerWidth>760?'（上下同じ目もり）':''}`;

function spawn(st,delay){
  const mix=APPS[st.key].mix; let best=null;
  for(const k in mix){ st.acc[k]=(st.acc[k]||0)+mix[k]; if(best===null||st.acc[k]>st.acc[best]) best=k; }
  st.acc[best]-=1;
  st.n=(st.n||0)+1;
  /* 通り道の中で重ならないように、幅の方向へ順にずらす */
  st.parts.push({k:best,s:-delay,j:((st.n*.618034)%1)-.5});
}
function frame(now){
  const dt=Math.min(.1,(now-lastNow)/1000||0); lastNow=now; clock+=dt;
  if(on&&finished()){ base=Math.max(...stations.map(s=>s.stop/s.speed)); on=false; beep([[660,0,.12],[880,.12,.2]]); }
  for(const s of stations){
    const running=on&&s.key&&clockT()>0&&!done1(s);
    s.level+=((running?1:0)-s.level)*Math.min(1,dt*7);
    if(!s.key) { Scene.draw(s.cv,{key:null,on:false,level:0,clock,parts:[],motion},chipW(s)); continue; }
    const A=APPS[s.key], due=Math.floor(A.w*timeOf(s)/10+1e-6), add=due-s.sent;
    if(add>0){ const n=Math.min(add,150); for(let i=0;i<n;i++) spawn(s,motion?i/n*dt/A.dur:0); s.sent=due; }
    if(motion){
      for(const q of s.parts){ const before=q.s; q.s+=dt/A.dur; if(before<1&&q.s>=1) react(s,q.k,now); }
      s.parts=s.parts.filter(q=>q.s<1);
    } else s.parts=[];
    Scene.draw(s.cv,{key:s.key,on:running,level:motion?s.level:(running?1:0),clock,parts:s.parts,motion},chipW(s));
  }
  update();
  requestAnimationFrame(frame);
}
function chipW(s){
  const w=s.cv.clientWidth<440?56:Math.min(108,Math.round(s.cv.clientWidth*.13));
  if(s.chip!==w){ s.chip=w; s.el.style.setProperty('--chip',w+'px'); }
  return w;
}
function react(s,k,now){
  if(now-(s.hit[k]||0)<380) return; s.hit[k]=now;
  const e=s.out[k]; e.classList.remove('hit'); void e.offsetWidth; e.classList.add('hit');
}

/* ---------- 問題 ---------- */
const Q=[
  {q:'40Wの扇風機を10秒使った。使ったエネルギーは何J？', a:['4J','50J','400J'], ok:2, why:'舞台で、扇風機を10秒動かして、タンクを見よう。', run:[['fan',10]]},
  {q:'使ったエネルギーが多いのはどっち？', a:['40Wの扇風機を60秒','1200Wのドライヤーを1秒','同じ'], ok:0, why:'舞台で、2台のタンクを比べよう。', run:[['fan',60],['dryer',1]]},
  {q:'100Wのテレビを30秒使った。使ったエネルギーは何J？', a:['130J','300J','3000J'], ok:2, why:'舞台で、テレビを30秒つけて、タンクを見よう。', run:[['tv',30]]},
  {q:'40Wの扇風機を10秒使うのと同じJになるのは、10WのLED電球を何秒使ったとき？', a:['4秒','10秒','40秒'], ok:2, why:'舞台で、2台のタンクを比べよう。', run:[['fan',10],['led',40]]},
  {q:'1200Wのドライヤーを1秒使うのと同じJになるのは、10WのLED電球を何秒使ったとき？', a:['12秒','120秒','1200秒'], ok:1, why:'舞台で、2台のタンクを比べよう。', run:[['dryer',1],['led',120]]},
];
let qi=0, picked=null; const done=new Set();
function quiz(){
  const x=Q[qi], right=picked===x.ok;
  const who=picked===null?'<div class="guide"></div>':right
    ?'<div class="guide"><p class="say good">その調子</p><div class="imgs"><img src="chara/nagira-maru.png" alt="なぎら（まる）"></div></div>'
    :'<div class="guide"><p class="say">Wと秒を、もう一度見よう</p><div class="imgs"><img src="chara/nagira-kangaeru.png" alt="なぎら"></div></div>';
  const all=done.size===Q.length;
  $('quiz').innerHTML=who+`<div class="qbox${all?' all':''}"><div class="dots">問題 ${qi+1} / ${Q.length} ${Q.map((_,i)=>`<i class="${i===qi?'now':done.has(i)?'done':''}"></i>`).join('')}</div>${all?'<p class="clear">★ 全問クリア ★</p>':''}<h2>${x.q}</h2>
  <div class="ans">${x.a.map((a,i)=>`<button data-i="${i}" class="${picked===i?(right?'good':'bad'):''}">${picked===i?(right?'○ ':'× '):''}${a}</button>`).join('')}</div>
  ${right?`<p>${x.why}</p><div class="qbtns"><button class="main" id="tryq">▶ 舞台でたしかめる</button><button id="nx">${qi<Q.length-1?'次の問題':'はじめの問題へ'}</button></div>`:''}</div>`;
}
$('quiz').addEventListener('click',e=>{
  const b=e.target.closest('[data-i]');
  if(b){ if(picked===Q[qi].ok) return; picked=+b.dataset.i; const ok=picked===Q[qi].ok; if(ok) done.add(qi); beep(ok?[[660,0,.12],[880,.1,.12],[1320,.2,.25]]:[[300,0,.18],[240,.15,.25]]); quiz(); }
  else if(e.target.closest('#nx')){ qi=(qi+1)%Q.length; picked=null; quiz(); }
  else if(e.target.closest('#tryq')) startCheck(Q[qi]);
});

function show(stageOn){
  $('main').hidden=!stageOn; $('dock').hidden=!stageOn; $('quiz').hidden=stageOn;
}
function startCheck(x){
  check=x; show(true); guideKey='';
  build(x.run.length>1,x.run.map(r=>r[0]));
  /* どちらも10秒以内で終わるように、長いほうだけ早送りする。短いほうは実際の速さ */
  x.run.forEach((r,i)=>{ const s=stations[i]; s.stop=r[1]; s.speed=Math.max(1,r[1]/10); });
  $('checkbar').hidden=false; document.body.classList.add('checking');
  $('checktext').textContent='たしかめ中：'+x.run.map(r=>`${APPS[r[0]].n}を${r[1]}秒`).join('／')+stations.filter(s=>s.speed>1).map(s=>`（${APPS[s.key].n}は${s.speed}倍の早送り）`).join('');
  on=true; started=performance.now()+1200; update(); window.scrollTo(0,0);
}
function endCheck(){ check=null; zero(); document.body.classList.remove('checking'); $('checkbar').hidden=true; }
function go(t){
  const prev=stations[0]&&stations[0].key;
  const wasCheck=!!check; halt(); if(check) endCheck();
  document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===t));
  const same=tab===t&&!wasCheck; tab=t; guideKey='';
  if(t==='quiz'){ show(false); quiz(); }
  else { show(true); if(!same||stations.length!==(t==='compare'?2:1)) build(t==='compare',[prev]); }
  window.scrollTo(0,0);
}
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.tab)));
$('backq').addEventListener('click',()=>{ endCheck(); show(false); quiz(); });
$('sw').addEventListener('click',()=>{
  if(check){ endCheck(); show(false); quiz(); return; }
  if(on) halt(); else { if(finished()){ zero(); lastScale=500; $('scale').className=''; } on=true; started=performance.now(); } beep([[on?330:220,0,.07]]); update(); });
$('reset').addEventListener('click',()=>{ zero(); lastScale=500; $('scale').className=''; update(); });
/* 10秒で止める／60秒まで。10秒を過ぎてから10秒にしたときは0にもどす */
function setLimit(n){
  limit=n;
  if(clockT()>limit){ zero(); lastScale=500; $('scale').className=''; }
  stations.forEach(s=>s.stop=limit);
  document.querySelectorAll('[data-limit]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.limit===limit));
  update();
}
document.querySelectorAll('[data-limit]').forEach(b=>b.addEventListener('click',()=>setLimit(+b.dataset.limit)));
function labels(){
  $('motion').setAttribute('aria-pressed',motion); $('motion').textContent='動き '+(motion?'オン':'オフ');
  $('sound').setAttribute('aria-pressed',soundOn); $('sound').textContent='音 '+(soundOn?'オン':'オフ');
}
$('motion').addEventListener('click',()=>{ motion=!motion; labels(); });
$('sound').addEventListener('click',()=>{ soundOn=!soundOn; labels(); beep([[880,0,.1]]); });
labels(); build(false); requestAnimationFrame(frame);
