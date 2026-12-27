'use strict';
/* 画面と操作 */
const $ = id => document.getElementById(id);
const { TYPES, QUESTIONS:Q, termPos } = Model;
const INK = Art.INK;
const SIX = [0,1,2,3,4,5];
const isPortrait = () => window.matchMedia('(orientation:portrait), (max-width:859px)').matches;

/* ---------- 保存（できた問題） ---------- */
const store = (() => {
  let d = { done:{ toDia:[], toReal:[] }, helped:false };
  try { d = Object.assign(d, JSON.parse(localStorage.getItem('kairo.v2')||'{}')); } catch (e) {}
  return { d, save(){ try { localStorage.setItem('kairo.v2', JSON.stringify(d)); } catch (e) {} } };
})();
const allDone = m => SIX.every(i => store.d.done[m][i]);

/* ---------- 状態 ---------- */
const newDesk = () => ({ parts:[], wires:[], next:1, result:null, history:[] });
const S = { mode:'free', flow:true, q:{toDia:0,toReal:0}, desks:{}, sel:null, pending:null, drag:null, dropId:null, guides:null };
const key = () => S.mode==='free' ? 'free' : S.mode+S.q[S.mode];
const cur = () => S.desks[key()] || (S.desks[key()] = newDesk());
const isDia = () => S.mode==='toDia';

const snapshot = c => JSON.stringify({ parts:c.parts, wires:c.wires, next:c.next });
function remember(before) { const c=cur(); c.history.push(before||snapshot(c)); if (c.history.length>60) c.history.shift(); c.result=null; }
function undo() {
  const c=cur(); if (!c.history.length) return;
  Object.assign(c, JSON.parse(c.history.pop()), { result:null }); S.sel=S.pending=null; Sound.play('undo'); render();
}

/* ---------- 置き場所（吸いつき・重ならない） ---------- */
const half = p => Model.vertical(p) ? [40,70] : [70,40];
const bounds = p => Model.vertical(p) ? [100,700,100,460] : [100,700,80,480];
function clampPos(p, x, y) {
  const [x0,x1,y0,y1] = bounds(p), r = v => Math.round(v/20)*20;
  return [Math.max(x0,Math.min(x1,r(x))), Math.max(y0,Math.min(y1,r(y)))];
}
const overlaps = (p, x, y, c) => c.parts.some(q => q.id!==p.id && Math.abs(q.x-x) < half(p)[0]+half(q)[0]+40 && Math.abs(q.y-y) < half(p)[1]+half(q)[1]+40);
function freeSpot(p, x, y) {
  const c=cur(), [x0,y0]=clampPos(p,x,y); let best=null, bd=Infinity;
  if (!overlaps(p,x0,y0,c)) return [x0,y0];
  for (let gx=100; gx<=700; gx+=20) for (let gy=80; gy<=480; gy+=20) {
    const [cx,cy]=clampPos(p,gx,gy), d=Math.hypot(cx-x,cy-y);
    if (d<bd && !overlaps(p,cx,cy,c)) { bd=d; best=[cx,cy]; }
  }
  return best || [x0,y0];
}
/* ほかの部品と、たて・よこがそろう所に吸いつく */
function align(p, x, y) {
  let [ax,ay]=clampPos(p,x,y); const guides={};
  cur().parts.forEach(q => { if (q.id===p.id) return;
    if (Math.abs(q.x-ax)<=20) { ax=q.x; guides.x=q.x; }
    if (Math.abs(q.y-ay)<=20) { ay=q.y; guides.y=q.y; }
  });
  return [ax,ay,guides];
}

/* ---------- 描画 ---------- */
const WIRE = ['#3B82F6','#22A35A','#E0A100','#9B5CD6','#E5679E'];
function wireColor(c, w, i) {
  const power = c.parts.find(p => p.type==='power');
  if (power) for (const [id,k] of [[w[0],w[1]],[w[2],w[3]]]) if (id===power.id) return k ? '#2B3048' : '#E5484D';
  return WIRE[i%WIRE.length];
}
/* 角を丸くした折れ線 */
function rounded(pts, r) {
  let d=`M${pts[0][0]} ${pts[0][1]}`;
  for (let i=1;i<pts.length-1;i++) {
    const [x,y]=pts[i], [px,py]=pts[i-1], [nx,ny]=pts[i+1];
    const a=Math.min(r, Math.hypot(x-px,y-py)/2), b=Math.min(r, Math.hypot(nx-x,ny-y)/2);
    d+=`L${x-Math.sign(x-px)*a} ${y-Math.sign(y-py)*a}Q${x} ${y} ${x+Math.sign(nx-x)*b} ${y+Math.sign(ny-y)*b}`;
  }
  const e=pts[pts.length-1]; return d+`L${e[0]} ${e[1]}`;
}
function circuitSVG(c, dia, sim, edit) {
  let h='';
  const routes=Model.route(c, dia), d=routes.map(p => rounded(p, dia?0:18));
  const z = edit && $('desk').getScreenCTM() ? $('desk').getScreenCTM().a : 1;       // 画面上の倍率
  const hitR = Math.min(36, Math.max(28, 23/z)), hitW = Math.max(30, 34/z), miniK = Math.max(1, 23/(25*z));
  if (sim && !sim.short) c.parts.forEach(p => { if (p.type==='bulb' && sim.on(sim.partI[p.id])) h+=`<circle cx="${p.x}" cy="${p.y}" r="150" fill="url(#gHalo)" opacity=".7" pointer-events="none"/>`; });
  c.parts.forEach(p => {
    const lit = sim && !sim.short && p.type==='bulb' && sim.on(sim.partI[p.id]);
    h+=`<g data-p="${p.id}" transform="translate(${p.x} ${p.y}) rotate(${p.rot||0})"><g class="${edit&&S.dropId===p.id?'drop':''}">`;
    if (edit) h+=`<rect x="-46" y="-36" width="92" height="72" fill="transparent"/>`;
    h+=(dia ? Art.symbol(p.type) : Art.part(p,{lit}))+'</g></g>';
  });
  c.wires.forEach((w,i) => {
    const sel = edit && S.sel && S.sel.wire===i, hot = sim && sim.short && Math.abs(sim.wireI[i])>10;
    if (dia) h+=`<path d="${d[i]}" fill="none" stroke="${sel?'#3B82F6':INK}" stroke-width="${sel?7:3.5}" stroke-linejoin="round" stroke-linecap="round"/>`;
    else {
      h+=`<path d="${d[i]}" transform="translate(3 5)" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="10"/>`;
      h+=`<path d="${d[i]}" fill="none" stroke="${sel?'#FFFFFF':'#101733'}" stroke-width="${sel?16:11}" stroke-linecap="round"/>`;
      h+=`<path d="${d[i]}" fill="none" stroke="${wireColor(c,w,i)}" stroke-width="7" stroke-linecap="round" class="${hot?'hot':''}"/>`;
      h+=`<path d="${d[i]}" transform="translate(-1 -1.5)" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="2"/>`;
    }
    if (edit) h+=`<path data-w="${i}" d="${d[i]}" fill="none" stroke="transparent" stroke-width="${hitW}"/>`;
  });
  if (dia) Model.junctions(c,routes).forEach(([x,y]) => h+=`<circle cx="${x}" cy="${y}" r="7" fill="${INK}" pointer-events="none"/>`);
  if (sim && S.flow) {
    const flows=c.wires.map((w,i) => [d[i], sim.wireI[i]]);
    c.parts.forEach(p => { const a=termPos(p,0), b=termPos(p,1); flows.push([`M${a.x} ${a.y}L${b.x} ${b.y}`, sim.partI[p.id]]); });
    ['under','over'].forEach(layer => flows.forEach(([path,i]) => { if (sim.on(i)) h+=`<path class="flow ${layer}${i<0?' rev':''}" d="${path}"/>`; }));
  }
  const used=new Map();
  c.wires.forEach((w,i) => [[w[0],w[1]],[w[2],w[3]]].forEach(([id,k]) => used.set(id+':'+k, wireColor(c,w,i))));
  const missing = edit && c.result && c.result.open || [];
  c.parts.forEach(p => [0,1].forEach(k => {
    const t=p.id+':'+k, {x,y,dx,dy}=termPos(p,k);
    if (!dia) {
      h+=`<circle cx="${x}" cy="${y}" r="10" fill="url(#gBrass)" stroke="${INK}" stroke-width="2.5"/><circle cx="${x}" cy="${y}" r="3.5" fill="#6B4A10"/>`;
      if (used.has(t)) h+=Art.clip(x,y,dx,dy,used.get(t),p.type==='power');
    }
    if (!edit) return;
    if (S.pending===t) h+=`<circle cx="${x}" cy="${y}" r="22" fill="#FFD45C" fill-opacity=".45" stroke="#FF9D3C" stroke-width="4"/>`;
    if (!used.has(t)) h+=`<circle cx="${x}" cy="${y}" r="${dia?10:15}" fill="${dia?'#fff':'none'}" stroke="${dia?'#3B82F6':'#FFF6C8'}" stroke-width="3.5"/>`;
    if (missing.includes(t) || (S.pending && S.pending!==t)) h+=`<circle class="pulse" cx="${x}" cy="${y}" r="20" fill="none" stroke="${missing.includes(t)?'#FF5A6E':'#FFD45C'}" stroke-width="4" pointer-events="none"/>`;
    h+=`<circle data-t="${t}" cx="${x}" cy="${y}" r="${hitR}" fill="transparent"/>`;
  }));
  /* 選んだ部品のそばに「まわす」「はずす」 */
  const sp = edit && !S.drag && S.sel && c.parts.find(p => p.id===S.sel.part);
  if (sp) {
    const [hw,hh]=half(sp);
    h+=`<rect x="${sp.x-hw+14}" y="${sp.y-hh+2}" width="${hw*2-28}" height="${hh*2-4}" rx="14" fill="none" stroke="#FFD45C" stroke-width="4" stroke-dasharray="10 7" pointer-events="none"/>`;
    const my = sp.y-hh-28 > 24 ? sp.y-hh-28 : sp.y+hh+28;
    const mini = (x,act,fill) => miniBtn(x,my,act,fill,miniK);
    h+=mini(sp.x-32*miniK,'rot','#3D5BE0')+mini(sp.x+32*miniK,'del','#D9364C');
  }
  if (edit && !dia && c.result && c.result.ok) c.parts.forEach(p => { if (p.type==='switch' && !p.on) h+=`<circle class="pulse" cx="${p.x}" cy="${p.y}" r="48" fill="none" stroke="#FFD45C" stroke-width="7" pointer-events="none"/>`; });
  /* ショートの火花と、選んだ線の「×」 */
  if (sim && sim.short) c.wires.forEach((w,i) => { if (Math.abs(sim.wireI[i])>10) { const [x,y]=middle(routes[i]); h+=spark(x,y); } });
  if (edit && S.sel && routes[S.sel.wire]) { const [x,y]=middle(routes[S.sel.wire]); h+=miniBtn(x,y,'del','#D9364C',miniK); }
  return h;
}
const miniBtn = (x,y,act,fill,k) => `<g class="mini" data-act="${act}" transform="translate(${x} ${y}) scale(${k})"><circle r="25" fill="${fill}" stroke="#fff" stroke-width="3"/><g transform="translate(-14 -14) scale(1.17)" color="#fff">${ICON[act]}</g></g>`;
/* 折れ線のまん中の点 */
function middle(pts) {
  const seg = pts.slice(1).map((p,i) => Math.hypot(p[0]-pts[i][0], p[1]-pts[i][1]));
  let half = seg.reduce((a,b)=>a+b,0)/2;
  for (let i=0;i<seg.length;i++) {
    if (half<=seg[i]) { const t=seg[i] ? half/seg[i] : 0; return [pts[i][0]+(pts[i+1][0]-pts[i][0])*t, pts[i][1]+(pts[i+1][1]-pts[i][1])*t]; }
    half-=seg[i];
  }
  return pts[0];
}
const spark = (x,y) => `<g transform="translate(${x} ${y})" pointer-events="none">
  ${[0,.4,.8].map((t,i)=>`<circle class="smoke" style="animation-delay:${t}s" cx="${(i-1)*9}" cy="-14" r="11" fill="#C9CFDD"/>`).join('')}
  <path class="zap" d="M0 -26L7 -8L25 -13L12 2L24 18L5 11L0 28L-7 10L-24 16L-12 1L-25 -12L-7 -8Z" fill="#FFE75A" stroke="#FF2E47" stroke-width="3" stroke-linejoin="round"/></g>`;
function guideSVG() {
  const g=S.guides||{};
  return (g.x!==undefined?`<path d="M${g.x} -600V1200" stroke="#FFD45C" stroke-width="2" stroke-dasharray="8 8"/>`:'')+
         (g.y!==undefined?`<path d="M-600 ${g.y}H1400" stroke="#FFD45C" stroke-width="2" stroke-dasharray="8 8"/>`:'');
}
/* 問題の図は、かいてある範囲にぴったり合わせる */
function fitView(c, dia) {
  const xs=[], ys=[];
  Model.route(c, dia).forEach(r => r.forEach(([x,y]) => { xs.push(x); ys.push(y); }));
  c.parts.forEach(p => { const [hw,hh]=half(p); xs.push(p.x-hw,p.x+hw); ys.push(p.y-hh,p.y+hh); });
  const x=Math.min(...xs)-20, y=Math.min(...ys)-20;
  return `${x} ${y} ${Math.max(...xs)+20-x} ${Math.max(...ys)+20-y}`;
}

/* ---------- キャラクターと、次にすること ---------- */
let charaSig='';
function chara(imgs, line, tone='', button) {
  const sig=imgs.join()+line+(button?button[0]:'');
  if (sig!==charaSig) {
    charaSig=sig;
    const ALT={ nagira:'なぎら', 'warrior-a-puzzled':'戦士A', mizu:'水の精霊', 'tanraku-run':'タンラク' };
    $('chara').innerHTML=`<div class="imgs${imgs.length>1?' two':''}">`+imgs.map(s => {
      const [f,cls='']=s.split('|'), base=f.startsWith('nagira')?'nagira':f;
      return `<img src="chara/${f}.${/^nagira-(setsumei|yubisashi)$/.test(f)?'png':'webp'}" alt="${ALT[base]}" class="${cls}">`; }).join('')+
      `</div><div class="say ${tone}">${line}${button?`<br><button id="sayBtn">${button[0]}</button>`:''}</div>`;
  }
  if (button) $('sayBtn').onclick=button[1];
}
const WHY = { count:'問題の図と、部品の数は同じかな？', open:'光っている○が、まだつながっていないよ', shape:'問題の図と、道の分かれ方をくらべよう', polarity:'電源の＋の向きは、図とそろえよう（「まわす」で変えられる）' };
function talk(c, sim) {
  if (sim && sim.short) return chara(['tanraku-run|run','nagira-stop'], '実物では危険！<br>電流が近道を通っているよ。', 'warn');
  if (c.result && c.result.ok) return chara(['nagira-celebrate|jump'], 'やったね！', 'good');
  if (c.result) return chara(['warrior-a-puzzled'], 'あれ、どこがちがうのかな？<br><small>'+WHY[c.result.why]+'</small>');
  if (sim && sim.flowing) return c.parts.some(p=>p.type==='bulb' && !sim.on(sim.partI[p.id]))
    ? chara(['mizu|follow'], 'ついていない豆電球があるね。<br>電流はどこを通っている？')
    : chara(['mizu|follow'], 'ぐるっと1周できたね');
  if (S.mode==='free' && c.wires.length>=2 && c.parts.some(p=>p.type==='bulb') && !c.parts.some(p=>p.type==='switch'&&!p.on)) return chara(['warrior-a-puzzled'], 'あれ、つかないぞ。<br>どこが切れてる？');
  if (S.mode==='free' && c.wires.length>=2 && c.parts.some(p=>p.type==='switch'&&!p.on)) return chara(['nagira-yubisashi'], 'スイッチは「切」かな？');
  if (isDia()) return chara(['nagira-setsumei'], '記号を置いて、線でつなごう');
  chara(['nagira-yubisashi'], '部品を置いて、つないでみよう');
}
/* 次にすることを1つだけ伝える */
function tip(c, sim) {
  const dia=isDia(), step=(n,t)=>`<b>${n}</b>${t}`;
  let t;
  const ok = c.result && c.result.ok && !(sim && sim.short);
  $('tip').classList.toggle('good', !!ok);
  if (ok) {
    const n=S.q[S.mode], next=SIX.map(i=>(n+i+1)%6).find(i=>!store.d.done[S.mode][i]);
    const off = !dia && c.parts.some(p=>p.type==='switch'&&!p.on);
    $('tip').innerHTML=`<strong>★ 正解！</strong><span>${off?'スイッチをタップして、電気を流そう':''}</span><button id="nextBtn">${next===undefined?'できた記録を見る':'次の問題へ ▶'}</button>`;
    $('nextBtn').onclick = next===undefined ? showClear : () => goQuestion(next);
    return;
  }
  if (sim && sim.short) t='赤く光る線をタップして「×」。「もどす」でも直せる';
  else if (S.pending) t='つなぎたい、もう1つの○をタップ';
  else if (S.sel && S.sel.part!==undefined) t='「まわす」で向きが変わる。指で動かすこともできる';
  else if (S.sel) t='この線をとるときは「×」をタップ';
  else if (!c.parts.length) t=step('1', dia?`${isPortrait()?'下':'右'}の棚の記号を、紙へ指で引っぱる（タップでもOK）`:'棚の部品を、机へ指で引っぱる（タップでもOK）');
  else if (c.parts.length<2) t=step('1','部品をもう1つ置こう');
  else if (!c.wires.length) t=step('2','○から○へ、指でなぞって線でつなぐ');
  else if (S.mode==='free' && c.parts.some(p=>p.type==='switch'&&!p.on) && !(sim&&sim.flowing)) t=step('3','スイッチをタップすると「入」になる');
  else if (c.result && c.result.why==='open') t='光っている○に、線をつなごう';
  else if (c.result) t='直したら、もう一度「こたえあわせ」';
  else if (S.mode!=='free') t='できたら「こたえあわせ」';
  else t='部品をタップすると、向きを変えたり、はずしたりできる';
  $('tip').innerHTML=t;
}

let lastSim={ short:false, flowing:false };
function render() {
  const c=cur(), dia=isDia(), quiz=S.mode!=='free';
  const sim=dia ? null : Model.solve(c);
  tip(c,sim);
  $('desk').innerHTML=guideSVG()+circuitSVG(c,dia,sim,true)+'<g id="temp" pointer-events="none"></g>'+
    (c.parts.length?'':`<text x="400" y="290" text-anchor="middle" font-size="30" font-weight="700" fill="${dia?'#8A95B8':'#ffffff'}" opacity=".6">${dia?'ここに回路図をかく':'ここが机'}</text>`);
  S.dropId=null;
  $('deskWrap').classList.toggle('paperdesk',dia);
  $('deskWrap').classList.toggle('night',!!(sim&&sim.lit));
  $('deskWrap').classList.toggle('danger',!!(sim&&sim.short));
  $('danger').hidden=!(sim&&sim.short);
  $('main').classList.toggle('quiz',quiz);
  if (quiz) {
    const list=Q[S.mode], n=S.q[S.mode];
    $('qNums').innerHTML=list.map((_,i)=>`<button data-q="${i}" aria-pressed="${i===n}" class="${store.d.done[S.mode][i]?'done':''}" aria-label="問題${i+1}${store.d.done[S.mode][i]?'（できた）':''}">${i+1}</button>`).join('');
    $('qText').textContent=`問題${n+1}　`+(dia?'この回路を、回路図で表そう。':'この回路図のとおりに、回路をつくろう。')+'電源の＋の向きは図とそろえる。';
    $('qSvg').setAttribute('viewBox',fitView(list[n],!dia));
    $('qSvg').innerHTML=circuitSVG(list[n],!dia,null,false);
  }
  $('note').hidden=!(sim && S.flow && (sim.flowing || sim.short));
  $('flowBtn').hidden=dia; $('flowBtn').setAttribute('aria-pressed',S.flow);
  $('undoBtn').disabled=!c.history.length;
  $('rotBtn').disabled=!(S.sel && S.sel.part!==undefined);
  $('delBtn').disabled=!S.sel;
  $('clearBtn').disabled=!c.parts.length;
  $('checkBtn').hidden=!quiz; $('checkBtn').disabled=!c.parts.length;
  $('shelfTitle').textContent=dia?'記号の棚':'部品の棚';
  buildShelf(c,dia);
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===S.mode));
  placeChara();
  talk(c,sim);
  const now={ short:!!(sim&&sim.short), flowing:!!(sim&&sim.flowing), lit:!!(sim&&sim.lit) };
  if (now.lit && !lastSim.lit) $('temp').innerHTML=c.parts.filter(p=>p.type==='bulb'&&sim.on(sim.partI[p.id])).map(p=>`<circle class="ring" cx="${p.x}" cy="${p.y}" r="50" fill="none" stroke="#FFE75A" stroke-width="8"/>`).join('');
  if (now.short && !lastSim.short) { Sound.play('short'); const w=$('deskWrap'); w.classList.remove('short'); void w.offsetWidth; w.classList.add('short'); }
  else if (now.flowing && !lastSim.flowing) Sound.play('lamp');
  lastSim=now;
}
/* キャラは、図やボタンに重ならない場所へ置く */
function placeChara() {
  const to = isPortrait() ? $('play') : $(S.mode==='free'?'slotSide':'slotQ');
  if ($('chara').parentElement!==to) to.append($('chara'));
}

/* ---------- 棚 ---------- */
let shelfSig=null;
function buildShelf(c, dia) {
  const counts=Object.keys(TYPES).map(t=>TYPES[t].max-c.parts.filter(p=>p.type===t).length);
  const sig=dia+counts.join(); if (sig===shelfSig) return; shelfSig=sig;
  [...$('shelf').children].forEach((b,i) => {
    const t=b.dataset.type, left=counts[i];
    b.innerHTML=`<svg viewBox="-64 -36 128 72" aria-hidden="true">${dia?Art.symbol(t):Art.part({type:t,on:false})}</svg>`+(dia?'':`<span>${TYPES[t].name}</span>`)+`<span class="left">${left?'×'+left:''}</span>`;
    b.classList.toggle('empty',!left);
    b.setAttribute('aria-label',TYPES[t].name+(dia?'の記号':'')+' のこり'+left);
  });
}

/* ---------- 操作 ---------- */
function addPart(type, x, y) {
  const c=cur();
  if (c.parts.filter(p=>p.type===type).length>=TYPES[type].max) { Sound.play('ng'); return; }
  const p={ id:c.next, type, x:400, y:280, rot:0, on:false };
  if (x===undefined) {
    const slots=[[400,120],[580,400],[220,400],[640,240],[160,240],[400,420],[400,260],[180,100],[620,100]];
    [x,y]=slots.find(([sx,sy])=>!overlaps(p,sx,sy,c))||[400,280];
  }
  remember(); c.next++;
  [p.x,p.y]=freeSpot(p,x,y); c.parts.push(p); S.sel=S.pending=null; S.dropId=p.id; Sound.play('place'); render();
}
function connect(a,b) {
  const c=cur(), [i,k]=a.split(':').map(Number), [j,l]=b.split(':').map(Number);
  if (a===b || c.wires.some(w => (w[0]+':'+w[1]===a&&w[2]+':'+w[3]===b) || (w[0]+':'+w[1]===b&&w[2]+':'+w[3]===a))) return;
  remember(); c.wires.push([i,k,j,l]); Sound.play('snap');
}
function removePart(id) { const c=cur(); c.parts=c.parts.filter(p=>p.id!==id); c.wires=c.wires.filter(w=>w[0]!==id&&w[2]!==id); }
function remove() {
  if (!S.sel) return;
  const c=cur(); remember();
  if (S.sel.part!==undefined) removePart(S.sel.part); else c.wires.splice(S.sel.wire,1);
  S.sel=S.pending=null; Sound.play('undo'); render();
}
function rotate() {
  const c=cur(), p=S.sel && c.parts.find(p=>p.id===S.sel.part); if (!p) return;
  remember(); p.rot=((p.rot||0)+90)%360; [p.x,p.y]=freeSpot(p,p.x,p.y); S.dropId=p.id; Sound.play('tap'); render();
}
const svg=$('desk');
const toDesk = e => { const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [p.x,p.y]; };
const inside = (e,el) => { const r=el.getBoundingClientRect(); return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom; };
function nearestTerm(x,y,except) {
  let best=null, d=46;
  cur().parts.forEach(p=>[0,1].forEach(k=>{ const t=termPos(p,k), dd=Math.hypot(t.x-x,t.y-y); if (dd<d && p.id+':'+k!==except) { d=dd; best={id:p.id+':'+k, x:t.x, y:t.y}; } }));
  return best;
}
svg.addEventListener('pointerdown', e => {
  if (S.drag) return;
  const act=e.target.closest('[data-act]');
  if (act) { act.dataset.act==='rot' ? rotate() : remove(); return; }
  const [x,y]=toDesk(e);
  const body=cur().parts.find(q => { const u=Math.abs(Model.vertical(q)?y-q.y:x-q.x), v=Math.abs(Model.vertical(q)?x-q.x:y-q.y); return u<=42 && v<=34; });
  const t=body?null:e.target.closest('[data-t]'), p=body?svg.querySelector(`[data-p="${body.id}"]`):e.target.closest('[data-p]'), w=e.target.closest('[data-w]');
  try { svg.setPointerCapture(e.pointerId); } catch (err) {}
  const base={ pid:e.pointerId, sx:x, sy:y, moved:false };
  if (t) S.drag={ ...base, kind:'wire', from:(nearestTerm(x,y)||{id:t.dataset.t}).id };
  else if (p) { const part=cur().parts.find(q=>q.id===+p.dataset.p); S.drag={ ...base, kind:'part', part, dx:x-part.x, dy:y-part.y, before:snapshot(cur()) }; }
  else if (w) { S.sel={wire:+w.dataset.w}; S.pending=null; Sound.play('tap'); render(); }
  else if (S.sel||S.pending) { S.sel=S.pending=null; render(); }
});
svg.addEventListener('pointermove', e => {
  const D=S.drag; if (!D || e.pointerId!==D.pid) return;
  const [x,y]=toDesk(e);
  if (Math.hypot(x-D.sx,y-D.sy)>10) D.moved=true;
  if (!D.moved) return;
  if (D.kind==='wire') {
    const [id,k]=D.from.split(':').map(Number), a=termPos(cur().parts.find(p=>p.id===id),k), to=nearestTerm(x,y,D.from);
    $('temp').innerHTML=`<path d="M${a.x} ${a.y}L${to?to.x:x} ${to?to.y:y}" stroke="#FFB020" stroke-width="7" stroke-linecap="round" stroke-dasharray="${to?'none':'4 14'}"/>`+
      (to?`<circle cx="${to.x}" cy="${to.y}" r="26" fill="#FFD45C" fill-opacity=".4" stroke="#FF9D3C" stroke-width="5"/>`:`<circle cx="${x}" cy="${y}" r="10" fill="#FFB020"/>`);
  } else {
    const [ax,ay,g]=align(D.part,x-D.dx,y-D.dy);
    if (ax!==D.part.x||ay!==D.part.y) { D.part.x=ax; D.part.y=ay; S.guides=g; render(); }
  }
});
function endDrag(e) {
  const D=S.drag; if (!D || e.pointerId!==D.pid) return; S.drag=null; S.guides=null;
  const c=cur(), cancel=e.type==='pointercancel';
  const [x,y]=toDesk(e);
  if (D.kind==='wire') {
    if (!cancel) {
      if (D.moved) { const to=nearestTerm(x,y,D.from); if (to) connect(D.from,to.id); S.pending=null; }
      else if (S.pending && S.pending!==D.from) { connect(S.pending,D.from); S.pending=null; }
      else { S.pending = S.pending===D.from ? null : D.from; Sound.play('tap'); }
    }
    S.sel=null;
  } else if (D.moved) {
    if (!cancel && inside(e,$('shelf'))) { c.history.push(D.before); removePart(D.part.id); c.result=null; S.sel=null; Sound.play('undo'); }
    else { [D.part.x,D.part.y]=freeSpot(D.part,D.part.x,D.part.y); c.history.push(D.before); c.result=null; S.dropId=D.part.id; Sound.play('place'); }
  } else if (!cancel) {
    if (D.part.type==='switch' && !isDia()) { D.part.on=!D.part.on; Sound.play('sw'); } else Sound.play('tap');
    S.sel={part:D.part.id}; S.pending=null;
  }
  render();
}
svg.addEventListener('pointerup', endDrag);
svg.addEventListener('pointercancel', endDrag);

/* 棚：引っぱって置く／タップで置く */
Object.keys(TYPES).forEach(type => {
  const b=document.createElement('button'); b.dataset.type=type;
  let start=null, dragging=false;
  const ghost = e => {
    const g=$('temp');
    if (!inside(e,svg)) { g.innerHTML=''; return; }
    const [x,y]=toDesk(e), [ax,ay]=clampPos({type,rot:0},x,y);
    g.innerHTML=`<g transform="translate(${ax} ${ay})" opacity=".65">${isDia()?Art.symbol(type):Art.part({type,on:false})}</g>`;
  };
  b.addEventListener('pointerdown', e => { start=[e.clientX,e.clientY,e.pointerId]; dragging=false; try { b.setPointerCapture(e.pointerId); } catch (err) {} });
  b.addEventListener('pointermove', e => {
    if (!start || e.pointerId!==start[2]) return;
    if (Math.hypot(e.clientX-start[0],e.clientY-start[1])>12) dragging=true;
    if (dragging) ghost(e);
  });
  const end = e => {
    if (!start || e.pointerId!==start[2]) return; start=null;
    $('temp').innerHTML='';
    if (e.type!=='pointerup') return;
    if (!dragging) addPart(type); else if (inside(e,svg)) addPart(type,...toDesk(e));
  };
  b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end);
  b.addEventListener('click', e => { if (e.detail===0) addPart(type); });   // キーボード
  $('shelf').append(b);
});

/* ---------- 画面の切りかえ・達成 ---------- */
const reset = () => { S.sel=S.pending=S.drag=S.guides=null; $('banner').hidden=true; charaSig=''; lastSim={short:false,flowing:false}; };
function open(mode) {
  S.mode=mode; reset();
  if (mode!=='free' && store.d.done[mode][S.q[mode]]) { const n=SIX.find(i=>!store.d.done[mode][i]); if (n!==undefined) S.q[mode]=n; }
  $('home').hidden=true; $('play').hidden=false; render(); render();
  if (!store.d.helped) showHelp();
}
function goHome() {
  reset(); $('play').hidden=true; $('home').hidden=false;
  ['toDia','toReal'].forEach(m => document.querySelector(`[data-stars="${m}"]`).innerHTML=town(store.d.done[m]));
}
/* できた問題の数だけ、町の家に明かりがつく */
function town(done) {
  const n=SIX.filter(i=>done[i]).length, H=[30,40,26,36,28,42];
  return `<svg class="town" viewBox="0 0 240 62" role="img" aria-label="6問中${n}問できた">`+SIX.map(i=>{
    const x=i*40+4, h=H[i], y=60-h, on=done[i];
    return `<path d="M${x} ${y}L${x+16} ${y-13}L${x+32} ${y}V60H${x}Z" fill="${on?'#3A4790':'#161C45'}" stroke="${on?'#fff':'#7C86BE'}" stroke-width="2" stroke-linejoin="round"/>
      <rect x="${x+9}" y="${y+7}" width="14" height="12" rx="2" fill="${on?'#FFE75A':'#2B3366'}"/>`+(on?`<circle cx="${x+16}" cy="${y+13}" r="15" fill="url(#gHalo)"/>`:'');
  }).join('')+'<path d="M0 60H240" stroke="#7C86BE" stroke-width="3"/></svg>';
}
function goQuestion(n) { S.q[S.mode]=n; reset(); render(); }
function check() {
  const c=cur(), n=S.q[S.mode];
  c.result=Model.judge(c, Q[S.mode][n]); S.sel=S.pending=null;
  if (!c.result.ok) { Sound.play('ng'); render(); return; }
  const first=!store.d.done[S.mode][n]; store.d.done[S.mode][n]=true; store.save();
  Sound.play('ok'); confetti();
  const b=$('banner'); b.hidden=false; b.style.animation='none'; void b.offsetWidth; b.style.animation='';
  render();
  const mode=S.mode;
  if (first && allDone(mode)) setTimeout(() => { if (S.mode===mode && !$('play').hidden) showClear(); }, 1700);
}
function overlay(html) { const o=$('overlay'); o.innerHTML=`<div class="win" role="dialog" aria-modal="true">${html}</div>`; o.hidden=false; }
const closeOverlay = () => { $('overlay').hidden=true; };
function showClear() {
  const mode=S.mode; if (mode==='free') return;
  Sound.play('clear'); confetti(2);
  overlay(`<div class="medal">🏅</div><h2>${allDone('toDia')&&allDone('toReal')?'回路ラボ 完全クリア！':mode==='toDia'?'回路図かきマスター！':'回路づくりマスター！'}</h2><p>6問ぜんぶできたね。町じゅうに明かりがついたよ。</p><div class="bigtown">${town(store.d.done[mode])}</div>
    <div class="party"><img src="chara/senshi-a.webp" alt="戦士A"><img src="chara/nagira-celebrate.webp" alt="なぎら"><img src="chara/mizu.webp" alt="水の精霊"></div>
    <button class="go" data-close="home">ホームへ</button><button class="go" data-close="">このまま見る</button>`);
}
function showHelp() {
  store.d.helped=true; store.save();
  const fig = body => `<svg viewBox="0 0 200 100" aria-hidden="true">${body}</svg>`;
  const finger = (x,y) => `<circle cx="${x}" cy="${y}" r="13" fill="#FF9D3C" opacity=".85"/><circle cx="${x}" cy="${y}" r="20" fill="none" stroke="#FF9D3C" stroke-width="3" opacity=".6"/>`;
  const arrow = d => `<path d="${d}" fill="none" stroke="#3D5BE0" stroke-width="4" stroke-dasharray="7 6" stroke-linecap="round"/>`;
  const post = (x,y) => `<circle cx="${x}" cy="${y}" r="11" fill="url(#gBrass)" stroke="${INK}" stroke-width="3"/>`;
  overlay(`<h2>つかい方</h2><div class="howto">
    <div>${fig(`<g transform="translate(50 50) scale(.62)">${Art.part({type:'bulb'})}</g>${arrow('M95 50H155')}${finger(172,50)}`)}① 棚の部品を<br>指で引っぱって置く</div>
    <div>${fig(`${post(30,70)}${post(170,30)}${arrow('M42 66L135 41')}${finger(148,37)}`)}② ○から○へ<br>指でなぞってつなぐ</div>
    <div>${fig(`<g transform="translate(70 56) scale(.75)">${Art.part({type:'switch',on:false})}</g>${finger(160,40)}`)}③ 部品をタップ<br>スイッチ・まわす・はずす</div></div>
    <p>まちがえたら「もどす」。何回やり直してもOK。</p><button class="go" data-close="">はじめる</button>`);
}
$('overlay').addEventListener('click', e => {
  const b=e.target.closest('[data-close]');
  if (b) { closeOverlay(); if (b.dataset.close==='home') goHome(); } else if (e.target===$('overlay')) closeOverlay();
});
function confetti(rounds=1) {
  if (window.matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const cv=$('confetti'), g=cv.getContext('2d'), w=cv.width=innerWidth, h=cv.height=innerHeight;
  const bits=Array.from({length:110*rounds},()=>({ x:w/2+(Math.random()-.5)*200, y:h*0.45, vx:(Math.random()-.5)*16, vy:-Math.random()*16-4, r:Math.random()*7+5, c:['#FFD45C','#5B7CFA','#2FD39A','#FF5A6E','#fff'][Math.random()*5|0], a:Math.random()*6 }));
  const t0=performance.now();
  (function step(now) {
    g.clearRect(0,0,w,h);
    if (now-t0>2000) return;
    bits.forEach(b=>{ b.vy+=0.45; b.vx*=0.98; b.x+=b.vx; b.y+=b.vy; b.a+=0.2; g.save(); g.translate(b.x,b.y); g.rotate(b.a); g.fillStyle=b.c; g.fillRect(-b.r/2,-b.r/4,b.r,b.r/2); g.restore(); });
    requestAnimationFrame(step);
  })(t0);
}

/* ---------- アイコンと起動 ---------- */
const I = body => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const ICON = {
  home:I('<path d="M3 11l9-8 9 8M5.5 10v10h13V10"/>'), undo:I('<path d="M8 5L3 10l5 5"/><path d="M3 10h11a6 6 0 010 12h-3"/>'),
  rot:I('<path d="M20 11a8 8 0 10-2.5 6"/><path d="M20 4v7h-7"/>'), del:I('<path d="M6 6l12 12M18 6L6 18"/>'),
  clear:I('<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13"/>'), flow:I('<path d="M3 12h.1M9 12h.1M15 12h.1M21 12h.1" stroke-width="4"/>'),
  check:I('<path d="M4 13l5 5L20 6"/>'), on:I('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11"/>'), off:I('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/>'),
};
document.body.insertAdjacentHTML('afterbegin', Art.DEFS);
document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML=ICON[el.dataset.icon]; });
const arrowArt = '<path d="M-18 0H14M4 -11L17 0L4 11" fill="none" stroke="#FFD45C" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>';
const side = (x,body) => `<g transform="translate(${x} 0) scale(.82)">${body}</g>`;
const cardArt = {
  free:Art.part({type:'bulb',lit:true,on:false}),
  toDia:side(-80,Art.part({type:'bulb',on:false}))+arrowArt+side(80,Art.symbol('bulb','#fff')),
  toReal:side(-80,Art.symbol('switch','#fff'))+arrowArt+side(80,Art.part({type:'switch',on:false})),
};
document.querySelectorAll('[data-art]').forEach(el => el.innerHTML=`<svg viewBox="${el.dataset.art==='free'?'-64 -48 128 96':'-134 -48 268 96'}" aria-hidden="true">${cardArt[el.dataset.art]}</svg>`);
function soundLabel() {
  document.querySelectorAll('[data-sound]').forEach(b => { b.innerHTML=`<span data-icon>${ICON[Sound.on?'on':'off']}</span>${Sound.on?'音あり':'音なし'}`; b.setAttribute('aria-pressed',Sound.on); b.setAttribute('aria-label',Sound.on?'音あり':'音なし'); });
}
document.querySelectorAll('[data-sound]').forEach(b => b.addEventListener('click', () => { Sound.toggle(); soundLabel(); }));
soundLabel();

document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { Sound.play('tap'); open(b.dataset.go); }));
document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { Sound.play('tap'); open(b.dataset.mode); }));
$('homeBtn').addEventListener('click', goHome);
$('helpBtn').addEventListener('click', showHelp);
$('qNums').addEventListener('click', e => { const b=e.target.closest('[data-q]'); if (b) { Sound.play('tap'); goQuestion(+b.dataset.q); } });
$('undoBtn').addEventListener('click', undo);
$('rotBtn').addEventListener('click', rotate);
$('delBtn').addEventListener('click', remove);
$('flowBtn').addEventListener('click', () => { S.flow=!S.flow; Sound.play('tap'); render(); });
$('clearBtn').addEventListener('click', () => { const c=cur(); remember(); c.parts=[]; c.wires=[]; S.sel=S.pending=null; Sound.play('undo'); render(); });
$('checkBtn').addEventListener('click', check);
window.addEventListener('keydown', e => {
  if ($('play').hidden) return;
  if (e.key==='Delete'||e.key==='Backspace') { e.preventDefault(); remove(); }
  else if (e.key==='r'||e.key==='R') rotate();
  else if ((e.ctrlKey||e.metaKey)&&e.key==='z') { e.preventDefault(); undo(); }
  else if (e.key==='Escape') { closeOverlay(); S.sel=S.pending=null; render(); }
});
window.addEventListener('resize', () => { if (!$('play').hidden) render(); });
$('logoBulb').innerHTML=Art.part({type:'bulb',lit:true,on:false},{lit:true});
/* 確認用：#m=free のように開くと、その画面から始まる */
{ const m=new URLSearchParams(location.hash.slice(1)).get('m'); goHome(); if (['free','toDia','toReal'].includes(m)) open(m); }
