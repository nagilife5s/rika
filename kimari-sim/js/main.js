'use strict';
/* 画面と操作 */
const $ = id => document.getElementById(id);
const { POINTS, TERMS, KEYS, PAIRS, QUESTIONS:Q } = Model;
const SIX = [0,1,2,3,4,5];
const isPortrait = () => window.matchMedia('(orientation:portrait), (max-width:859px)').matches;
const QNAME = { I:'電流', V:'電圧' }, CNAME = { s:'直列', p:'並列' };
const keyName = k => CNAME[k[2]]+'の'+QNAME[k[0]];

/* ---------- 保存（はかった点、できたきまり、解けた問題） ---------- */
const fresh = () => ({ pair:0, measured:{}, rules:{}, stars:{ I:[], V:[] }, helped:false, talked:false });
const store = (() => {
  let d = fresh();
  try { d = Object.assign(d, JSON.parse(localStorage.getItem('kimari.v1')||'{}')); } catch (e) {}
  if (!PAIRS[d.pair]) { d.pair = 0; d.measured = {}; }   // 前の版でえらんだ、今はない組
  return { d, save(){ try { localStorage.setItem('kimari.v1', JSON.stringify(this.d)); } catch (e) {} } };
})();

/* ---------- 状態 ---------- */
const S = { view:'lab', q:'I', conn:'s', water:false, move:!window.matchMedia('(prefers-reduced-motion:reduce)').matches, sel:{}, n:{I:0,V:0}, input:'', result:null };
const key = () => S.q+'-'+S.conn;
const ohm = () => { const [a,b] = PAIRS[store.d.pair] || PAIRS[0]; return { a, b }; };
const sol = () => Model.solve(S.conn, ohm().a, ohm().b);
const vals = k => Model.values(k, ohm().a, ohm().b);
const done = k => store.d.measured[k] || [];
const allMeasured = k => POINTS[k].every(p => done(k).includes(p));
const ruleCount = () => KEYS.filter(k => store.d.rules[k]).length;

/* 点の呼び方と記号（ワークシート13と同じ）。電圧は Va・Vb・V（全体）。並列の全体は、アイ間 */
const wholeName = conn => conn==='s' ? '全体' : '全体（アイ間）';
const ptName = (q, conn, p) => q==='I' ? p+'点' : p==='all' ? wholeName(conn) : '抵抗器'+p;
const sym = (k, p) => k[0]==='I' ? 'I<sub>'+p+'</sub>' : p==='all' ? 'V' : 'V<sub>'+p+'</sub>';

/* ---------- しらべる画面 ---------- */
function render() {
  if (S.view==='quiz') return renderQuiz();
  if (S.view!=='lab') return;
  const k = key(), s = sol(), v = vals(k), sel = S.sel[k];
  $('desk').innerHTML = Circuit.draw({
    q:S.q, conn:S.conn, ohm:ohm(), mv:s.mV, amount:{ total:s.total, ia:s.ia, ib:s.ib }, known:allMeasured(k), water:S.water, move:S.move,
    point: p => {
      const got = done(k).includes(p);
      return { value: got ? Model.fmt(S.q, v[p]) : '？', st: got ? (sel===p?'sel':'done') : 'todo',
        aria: ptName(S.q,S.conn,p)+(got ? '、'+Model.fmt(S.q, v[p]) : '、まだはかっていない。押してはかる') };
    },
  });
  $('deskWrap').classList.toggle('water', S.water);
  const known = allMeasured(k), water = '※水はたとえです。実物の電気は水ではありません。大きさや速さも実物とちがいます。';
  $('note').textContent = S.water
    ? (S.q==='I' ? (known ? '※水路の太さ＝流れる量（水車の速さは量を表しません）。' : '※水路の太さは、全部はかると変わるよ。') : (known ? '' : '※滝の高さは、全部はかると見えるよ。'))+water
    : S.q==='I' ? (known ? '※点の多さ＝電流の量。大きさや速さは実物とちがいます。' : '※全部はかると、電流の量が点の多さで見えるよ。')
    : (known ? '※たての位置＝電気の高さ（たとえ）。実物の回路が、この形をしているわけではありません。' : '※全部はかると、電気の高さ（たとえ）で見る図になるよ。');
  renderMeter(k, v, sel);
  $('vals').innerHTML = POINTS[k].map(p => { const got = done(k).includes(p);
    return `<button data-pt="${p}" class="${got?'':'todo'}" aria-pressed="${sel===p}"><span>${ptName(S.q,S.conn,p)}</span><i>${sym(k,p)}</i><b>${got?Model.fmt(S.q,v[p]):'？'}</b></button>`; }).join('');
  $('labRules').innerHTML = ruleSlots();
  const left = POINTS[k].filter(p => !done(k).includes(p)).length;
  const btn = $('ruleBtn');
  btn.disabled = left>0; btn.classList.toggle('ready', !left && !store.d.rules[k]);
  btn.lastChild.textContent = left ? `式をつくる（あと${left}か所）` : store.d.rules[k] ? '式をもう一度' : '式をつくる';
  $('waterBtn').setAttribute('aria-pressed', S.water); $('moveBtn').setAttribute('aria-pressed', S.move);
  $('redoBtn').disabled = !done(k).length;
  tip(k, left);
  talk(k, left);
  sprites();
}
const ruleSlots = () => KEYS.map(k => `<span class="slot${store.d.rules[k]?' got':''}" title="${keyName(k)}のきまり">${store.d.rules[k]?'★':''}<small>${CNAME[k[2]]}<br>${QNAME[k[0]]}</small></span>`).join('');

let needleFrom = null;
function renderMeter(k, v, sel) {
  const q = k[0], got = sel && done(k).includes(sel), div = got ? Model.divOf(q, v[sel]) : 0;
  const kind = q==='I' ? 'A' : 'V';
  $('meterName').innerHTML = q==='I' ? '電流計<small>500mA端子</small><em>実物は5A端子から順につなぐ</em>' : '電圧計<small>3V端子</small><em>実物は300V端子から順につなぐ</em>';
  const from = needleFrom && needleFrom.kind===kind ? needleFrom.div : 0;
  $('meter').innerHTML = Meters.face(kind, from);
  $('meter').setAttribute('aria-label', got ? Model.fmt(q, v[sel]) : (q==='I'?'電流計':'電圧計')+'。まだはかっていない');
  const needle = $('meter').querySelector('.needle');
  if (from!==div) { void needle.getBoundingClientRect(); needle.style.transform = `rotate(${Meters.angle(kind,div)}deg)`; }
  needleFrom = { kind, div };
  $('readout').innerHTML = got ? `<span>${ptName(q,k[2],sel)}</span><b>${Model.fmt(q, v[sel])}</b>` : `<span>${q==='V'?'「？」':'光っている所'}を押すと、はかれる</span>`;
}

/* 次にすることを1つだけ伝える */
function tip(k, left) {
  const box = $('tip'), rule = store.d.rules[k];
  box.classList.toggle('good', !!rule && !left);
  if (!left && rule) {
    const next = nextKey(k);
    box.innerHTML = `<strong>★ ${keyName(k)}クリア</strong><button id="nextBtn">${next ? keyName(next)+'へ ▶' : goalName()+' ▶'}</button>`;
    $('nextBtn').onclick = () => next ? goKey(next) : goGoal();
    return;
  }
  const n = POINTS[k].length;
  box.innerHTML = !left ? '<b>2</b>全部はかれた！ 下の「式をつくる」を押そう'
    : left===n ? `<b>1</b>${CNAME[k[2]]}回路の${QNAME[k[0]]}。${S.q==='V'?'「？」':'光っている所'}（${n}か所）を押して、はかろう`
    : `<b>1</b>あと${left}か所。${S.q==='V'?'「？」':'光っている所'}を押そう`;
}
const nextKey = k => KEYS.find(x => x[0]===k[0] && x!==k && !store.d.rules[x]);
/* 直列と並列がそろったあとの行き先：4つそろえば「くらべる」、そうでなければ同じ単元の問題 */
/* 電流が終わったら、第14時の電圧へ進めるボタン */
const openConn = q => store.d.rules[q+'-s'] && !store.d.rules[q+'-p'] ? 'p' : 's';
const toVolt = q => q==='I' && store.d.rules['I-s'] && store.d.rules['I-p'] && ruleCount()<4 ? `<button class="go sub" data-goto="V-${openConn('V')}">電圧のきまりへ ▶</button>` : '';
const goalName = () => ruleCount()===4 ? '4つをくらべる' : QNAME[S.q]+'の問題へ';
function goGoal() { if (ruleCount()===4) return showCompare(); S.view = 'quiz'; S.input = ''; S.result = null; Sound.play('tap'); show(); }
function goKey(k) { S.q = k[0]; S.conn = k[2]; S.view = 'lab'; needleFrom = null; Sound.play('tap'); show(); }

/* ---------- キャラクター ---------- */
const ALT = { nagira:'なぎら', senshi:'戦士A', warrior:'戦士A', mizu:'水の精霊' };
let charaSig = '';
function chara(img, line, tone='') {
  const sig = img+line+tone; if (sig===charaSig) return; charaSig = sig;
  const [f,cls=''] = img.split('|');
  $('chara').innerHTML = `<div class="imgs"><img src="chara/${f}.webp" alt="${ALT[f.split('-')[0]]}" class="${cls}"></div><div class="say ${tone}">${line}</div>`;
}
function talk(k, left) {
  if (S.water) {
    const line = k[0]==='V' ? (k[2]==='p' ? '分かれた滝を、それぞれ下るよ' : 'ポンプで上がって、滝を下るよ') : (k[2]==='p' ? '分かれても、また会えるよ' : '水路をひとまわり、いってきます！');
    return chara('mizu|follow', line);
  }
  if (!left && store.d.rules[k]) return chara('nagira-celebrate|jump', 'きまりを見つけたね！<br>ワークシートに言葉でも書こう', 'good');
  if (k==='I-s') return left ? chara('senshi-a|tilt', '<em>戦士Aの予想</em>抵抗を通ると、電流はへるはず！<br><small>…本当かな？ はかって確かめよう</small>', 'guess')
                             : chara('warrior-a-puzzled', '<em>あれっ、予想とちがう！</em>抵抗を通っても、電流はへってないぞ！', 'aha');
  if (k[0]==='V' && left) return chara('senshi-a|tilt', '<em>戦士Aの予想</em>直列でも並列でも、どの区間も同じはず！<br><small>…本当かな？ はかって確かめよう</small>', 'guess');
  if (k==='V-s') return chara('warrior-a-puzzled', '<em>直列では、ちがっていた！</em>区間で電圧がちがうぞ！', 'aha');
  if (k==='V-p') return chara('senshi-a|jump', '<em>並列では、当たっていた！</em>どの区間も同じだ！', 'aha');
  if (!left) return chara('nagira-yubisashi', '値がそろったね。同じ値はどれ？<br>足すと同じになる値はある？');
  chara('nagira-setsumei', k==='I-p' ? '道が分かれるよ。<br>どこが大きいと思う？' : 'どこが大きいと思う？<br>予想してから、はかろう');
}
function placeChara() {
  const to = isPortrait() ? $('play') : $(S.view==='quiz' ? 'slotQuiz' : 'slotSide');
  if ($('chara').parentElement!==to) to.append($('chara'));
}

/* ---------- 動くもの（電流＝デンリュー、電圧＝デンアツン、水＝水の精霊） ---------- */
let anim = 0;
function sprites() {
  cancelAnimationFrame(anim);
  const g = $('sprites'); if (!g) return;
  const img = (href, w, h) => { const e = document.createElementNS('http://www.w3.org/2000/svg','image'); e.setAttribute('href', 'chara/'+href+'.webp'); e.setAttribute('width', w); e.setAttribute('height', h); g.append(e); return e; };
  if (S.q==='V' && !S.water) {                       // デンアツンは高い所に立ち、段差を見せる
    const e = img('denatsu', 66, 72); e.setAttribute('x', 170); e.setAttribute('y', 14); e.setAttribute('class', S.move?'bobsvg':'');
    return;
  }
  const s = sol(), L = Circuit.layout(S.q, S.conn, s.mV, allMeasured(key())), name = S.water ? 'mizu' : 'denryu';
  const two = [img(name, 10, 10), img(name, 10, 10)];
  const place = (e, pts, f, size) => { const [x,y] = Circuit.along(pts, f); e.style.display = ''; e.setAttribute('width', size); e.setAttribute('height', size); e.setAttribute('x', x-size/2); e.setAttribute('y', y-size/2); };
  const base = 54, show = S.q==='I' && allMeasured(key());   // はかる前は、大きさで量を見せない
  const size = i => show ? base*Math.sqrt(i/s.total) : base*.75;
  const t0 = performance.now(), SPEED = 130;          // viewBoxの単位／秒
  const step = now => {
    const sec = S.move ? (now-t0)/1000 : 0;
    two[1].style.display = 'none';
    if (S.conn==='s') place(two[0], L.paths.main, (sec*SPEED/Circuit.length(L.paths.main)+.16)%1, base);
    else {                                             // 分かれ道で2手になり、合流する（大きさは分かれた量）
      const P = L.paths, lp = Circuit.length(P.pre), lm = (Circuit.length(P.a)+Circuit.length(P.b))/2, lq = Circuit.length(P.post);
      const d = (sec*SPEED + lp*.4) % (lp+lm+lq);
      if (d<lp) place(two[0], P.pre, d/lp, base);
      else if (d<lp+lm) { const f = (d-lp)/lm; place(two[0], P.a, f, size(s.ia)); place(two[1], P.b, f, size(s.ib)); }
      else place(two[0], P.post, (d-lp-lm)/lq, base);
    }
    if (S.move) anim = requestAnimationFrame(step);
  };
  step(t0);
}

/* ---------- はかる ---------- */
function measure(p) {
  const k = key(), list = done(k), first = !list.includes(p);
  if (first) store.d.measured[k] = list.concat(p);
  S.sel[k] = p; needleFrom = null; store.save();
  Sound.play(first ? (allMeasured(k) ? 'ok' : 'snap') : 'tap');
  render();
  if (first && allMeasured(k)) banner('全部はかれた！');
}
function banner(text) { const b = $('banner'); b.textContent = text; b.hidden = false; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; }

/* ---------- 画面の上の重ね（式、抵抗器、くらべる、つかい方） ---------- */
function overlay(html, cls='') { const o = $('overlay'); o.innerHTML = `<div class="win ${cls}" role="dialog" aria-modal="true">${html}</div>`; o.hidden = false; }
const closeOverlay = () => { $('overlay').hidden = true; };

let ops = [], misses = 0;
function showRule() {
  const k = key(); if (!allMeasured(k)) return;
  ops = TERMS[k].slice(1).map(() => '');
  misses = 0; Sound.play('tap'); drawRule();
}
function drawRule(msg='') {
  const k = key(), v = vals(k), terms = TERMS[k];
  const chip = p => `<div class="term"><span>${sym(k,p)}</span><b>${Model.fmt(k[0], v[p])}</b><small>${ptName(k[0],k[2],p)}</small></div>`;
  overlay(`<button class="x" data-close aria-label="とじる">×</button><h2>${CNAME[k[2]]}回路の${QNAME[k[0]]}のきまりを、式にしよう</h2>
    <p class="lead">黄色のわくを押すと「＝」と「＋」が入れかわる。数をあてはめて、成り立つ式をつくろう。</p>
    <div class="formula n${terms.length}">${terms.map((p,i) => chip(p)+(i<ops.length ? `<button class="op" data-op="${i}" aria-label="${i+1}番目の記号：${ops[i]||'まだ'}">${ops[i]}</button>` : '')).join('')}</div>
    <div id="ruleMsg" aria-live="polite">${msg}</div>
    <button class="go" data-check ${ops.every(Boolean)?'':'disabled'}>この式で確かめる</button>`, 'rulewin');
}
const eqText = (k, ops) => TERMS[k].map((p,i) => sym(k,p) + (i<ops.length ? ` <b>${ops[i]}</b> ` : '')).join('');
function checkRule() {
  const k = key(), v = vals(k), r = Model.judge(k, ops, v);
  if (!r.ok) {
    Sound.play('ng');
    const line = r.why==='noeq' ? '「＝」を、どこかで使おう。'
      : '数をあてはめると <b>'+r.sums.map(n => Model.fmt(k[0], n)).join('</b> と <b>')+'</b>。「＝」で区切った所が、同じになっていないよ。';
    const hint = ++misses>1 ? '<br>値を見くらべよう。同じ値はどれ？ 足すと同じになる組はある？' : '';
    return drawRule(`<div class="ng"><img src="chara/warrior-a-puzzled.webp" alt="戦士A"><p>${line}${hint}</p></div>`);
  }
  const first = !store.d.rules[k];
  store.d.rules[k] = ops.slice(); store.save();
  Sound.play(first && (ruleCount()===4 || KEYS.filter(x => x[0]===k[0]).every(x => store.d.rules[x])) ? 'clear' : 'ok'); confetti();
  const next = nextKey(k), pairDone = store.d.rules[k[0]+'-s'] && store.d.rules[k[0]+'-p'];
  overlay(`<h2>きまりカード ゲット！（${ruleCount()}/4）</h2>
    <div class="rulecard"><small>${CNAME[k[2]]}回路の${QNAME[k[0]]}</small><p>${eqText(k, ops)}</p></div>
    <p>このきまりを、<b>言葉でも</b>ワークシートに書こう。${pairDone ? `<br>${QNAME[k[0]]}は、直列と並列の両方そろったね！` : ''}</p>
    <div class="party"><img src="chara/senshi-a.webp" alt="戦士A"><img src="chara/nagira-celebrate.webp" alt="なぎら"><img src="chara/mizu.webp" alt="水の精霊"></div>
    ${next ? `<button class="go" data-goto="${next}">${keyName(next)}へ ▶</button>` : `<button class="go" data-goal>${goalName()} ▶</button>`}${next?'':toVolt(k[0])}<button class="go sub" data-close>この回路を見る</button>`);
  render();
}
function showCompare() {
  const cell = k => store.d.rules[k] ? `<td>${eqText(k, store.d.rules[k])}</td>` : `<td class="none"><button data-goto="${k}" aria-label="${keyName(k)}のきまりは、まだ。はかりに行く"><b>？</b><small>はかりに行く</small></button></td>`;
  const full = ruleCount()===4;
  overlay(`<button class="x" data-close aria-label="とじる">×</button><h2>4つのきまりをくらべよう</h2>
    <table class="cmp"><tr><th></th><th>電流</th><th>電圧</th></tr><tr><th>直列</th>${cell('I-s')}${cell('V-s')}</tr><tr><th>並列</th>${cell('I-p')}${cell('V-p')}</tr></table>
    ${full ? `<p class="lead">たてと横でくらべてみよう。<b>どこが「同じ」で、どこが「足し算」？</b> 班で話そう。</p>
      <div id="cmpEnd">${store.d.talked ? cmpEnd() : '<button class="go" data-talked>話せた！</button>'}</div>`
    : `<p class="lead">きまりカードは ${ruleCount()}/4。そろうと、くらべられるよ。</p>`}`);
}
const cmpEnd = () => `<div class="ng aha"><img src="chara/warrior-a-puzzled.webp" alt="戦士A"><p>電流と電圧で、直列と並列の形が…<b>入れかわってる！</b></p></div>
  <svg class="medal" viewBox="0 0 100 116" aria-hidden="true"><path d="M22 4h22l12 44H34zM78 4H56L44 48h22z" fill="#E5484D" stroke="#fff" stroke-width="3"/><circle cx="50" cy="76" r="36" fill="#FFC83D" stroke="#fff" stroke-width="5"/><path d="M50 54l6.5 14 15 1.8-11 10.4 3 15-13.5-7.6-13.500 7.6 3-15-11-10.400 15-1.800z" fill="#fff"/></svg><h2>きまりラボ クリア！</h2><div class="party"><img src="chara/senshi-a.webp" alt="戦士A"><img src="chara/nagira-celebrate.webp" alt="なぎら"><img src="chara/mizu.webp" alt="水の精霊"></div>`;

function showPair() {
  Sound.play('tap');
  overlay(`<button class="x" data-close aria-label="とじる">×</button><h2>抵抗器を2つえらぶ</h2><p class="lead">10Ω・20Ω・30Ωの中から、ちがう2つ。かえると、はかり直しになるよ。</p>
    <div class="pairs">${PAIRS.map(([a,b],i) => `<button data-pair="${i}" aria-pressed="${i===store.d.pair}"><span>a <b>${a}Ω</b></span><span>b <b>${b}Ω</b></span></button>`).join('')}</div>`);
}
function showHelp() {
  store.d.helped = true; store.save();
  const fig = body => `<svg viewBox="0 0 200 100" aria-hidden="true">${body}</svg>`;
  const finger = (x,y) => `<circle cx="${x}" cy="${y}" r="13" fill="#FF9D3C" opacity=".85"/><circle cx="${x}" cy="${y}" r="20" fill="none" stroke="#FF9D3C" stroke-width="3" opacity=".6"/>`;
  overlay(`<h2>つかい方</h2><div class="howto">
    <div>${fig(`<path d="M10 50H190" stroke="#101733" stroke-width="8"/><circle cx="80" cy="50" r="16" fill="#4A68E8" stroke="#fff" stroke-width="4"/>${finger(98,66)}`)}① 光る点を押して<br>はかる</div>
    <div>${fig(`<g font-size="34" font-weight="700" fill="#1B2340" text-anchor="middle"><text x="36" y="62">A</text><rect x="62" y="30" width="40" height="40" rx="8" fill="#FFD45C"/><text x="82" y="62">＝</text><text x="128" y="62">B</text></g>${finger(98,76)}`)}② 全部はかったら<br>式をつくる</div>
    <div>${fig(`<path d="M10 34H90V76H190" fill="none" stroke="#3FA9F5" stroke-width="18"/><image href="chara/mizu.webp" x="96" y="14" width="66" height="66"/>`)}③ 「水で見る」で<br>たとえの絵になる</div></div>
    <p>上のボタンで、電流と電圧、直列と並列を切りかえる。</p><button class="go" data-close>はじめる</button>`);
}
$('overlay').addEventListener('click', e => {
  const t = e.target, b = t.closest('button');
  if (!b) { if (t===$('overlay')) closeOverlay(); return; }
  if (b.dataset.op!==undefined) { const i = +b.dataset.op; ops[i] = ops[i]==='=' ? '+' : '='; Sound.play('snap'); drawRule(); }
  else if (b.dataset.check!==undefined) checkRule();
  else if (b.dataset.pair!==undefined) { if (+b.dataset.pair!==store.d.pair) { store.d.pair = +b.dataset.pair; store.d.measured = {}; S.sel = {}; store.save(); } needleFrom = null; closeOverlay(); Sound.play('place'); render(); }
  else if (b.dataset.goto) { closeOverlay(); goKey(b.dataset.goto); }
  else if (b.dataset.compare!==undefined) showCompare();
  else if (b.dataset.goal!==undefined) { closeOverlay(); goGoal(); }
  else if (b.dataset.talked!==undefined) { store.d.talked = true; store.save(); Sound.play('clear'); confetti(2); $('cmpEnd').innerHTML = cmpEnd(); }
  else if (b.dataset.close!==undefined) { closeOverlay(); if (b.dataset.close==='home') goHome(); render(); }
});

/* ---------- 問題 ---------- */
const UNIT_NAME = { mA:'mA', A:'A', V:'V' };
const vName = p => p==='all' ? '全体の電圧V' : 'V'+p;
const given = (q, x, p) => (q==='I' ? p+'点' : vName(p))+'が'+x.given[p];
function renderQuiz() {
  const q = S.q, n = S.n[q], x = Q[q][n];
  $('qNums').innerHTML = SIX.map(i => `<button data-n="${i}" aria-pressed="${i===n}" class="${store.d.stars[q][i]?'done':''}" aria-label="問題${i+1}${store.d.stars[q][i]?'（できた）':''}">${i+1}</button>`).join('');
  const ask = q==='I' ? x.ask+'点は何'+x.unit : vName(x.ask)+'は何'+x.unit;
  $('qText').innerHTML = `<b>${CNAME[x.conn]}回路</b>　${Object.keys(x.given).map(p => given(q,x,p)).join('、')}。<br><strong>${ask}？</strong>`;
  const svg = $('qSvg'), paper = svg.parentElement;
  paper.classList.toggle('green', q==='I');
  if (q==='I') {
    svg.setAttribute('viewBox', '0 0 800 500');
    svg.innerHTML = Circuit.draw({ q, conn:x.conn, water:false, move:false,
      point: p => p in x.given ? { value:x.given[p], st:'plain', tap:false } : p===x.ask ? { value: S.result==='ok' ? x.answer+x.unit : '？', st:'ask', tap:false } : { value:null, st:'plain', tap:false } });
  } else {
    svg.setAttribute('viewBox', x.conn==='s' ? '40 20 520 345' : '40 0 520 440');
    svg.innerHTML = Circuit.voltQuiz(x.conn, p => ({ name:p==='all'?'全体 V':'V'+p, value: p in x.given ? x.given[p] : p===x.ask && S.result==='ok' ? x.answer+x.unit : '？', st: p===x.ask ? 'ask' : 'plain' }));
  }
  $('answer').className = S.result || '';
  $('answer').innerHTML = `<span>${S.input || '　'}</span><small>${UNIT_NAME[x.unit]}</small>`;
  $('keys').querySelector('.main').textContent = S.result==='ok' ? (SIX.every(i => store.d.stars[q][i]) ? 'できた記録を見る' : '次の問題へ ▶') : 'こたえる';
  $('keys').querySelector('.main').disabled = S.result!=='ok' && !S.input;
  if (S.result==='ok') chara('nagira-celebrate|jump', 'やったね！<br>どのきまりを使ったか、言えるかな？', 'good');
  else if (S.result==='ng' && q==='I' && (/[^m]A/.test(Object.values(x.given).join()+' '+x.unit) || Math.abs(parseFloat(S.input)-x.answer*1000)<1e-6)) chara('warrior-a-puzzled', '<em>あれ、ちがうみたい</em>単位はそろえた？ 1A＝1000mA', 'guess');
  else if (S.result==='ng') chara('warrior-a-puzzled', '<em>あれ、ちがうみたい</em>道は1本？ 分かれる？ この回路の'+QNAME[q]+'のきまりを思い出そう', 'guess');
  else chara('nagira-setsumei', 'のこりの値はいくつ？<br>きまりを使って考えよう');
}
function openQuestion(n) { S.n[S.q] = n; S.input = ''; S.result = null; $('banner').hidden = true; charaSig = ''; render(); }
function press(c) {
  const q = S.q, x = Q[q][S.n[q]];
  if (c==='go') {
    if (S.result==='ok') { const next = SIX.map(i => (S.n[q]+i+1)%6).find(i => !store.d.stars[q][i]); return next===undefined ? showQuizClear() : (Sound.play('tap'), openQuestion(next)); }
    if (!S.input) return;
    if (!Model.isRight(x, S.input)) { S.result = 'ng'; Sound.play('ng'); return render(); }
    const first = !store.d.stars[q][S.n[q]]; store.d.stars[q][S.n[q]] = true; store.save();
    S.result = 'ok'; Sound.play('ok'); confetti(); render();
    if (first && SIX.every(i => store.d.stars[q][i])) setTimeout(() => { if (S.view==='quiz' && S.q===q && $('overlay').hidden) showQuizClear(); }, 1500);
    return;
  }
  if (S.result==='ok') return;
  if (S.result==='ng') { S.input = ''; S.result = null; }
  if (c==='del') S.input = S.input.slice(0,-1);
  else if (S.input.length<5 && !(c==='.' && (S.input.includes('.') || !S.input))) S.input += c;
  Sound.play('tap'); render();
}
function showQuizClear() {
  Sound.play('clear'); confetti(2);
  overlay(`<svg class="medal" viewBox="0 0 100 116" aria-hidden="true"><path d="M22 4h22l12 44H34zM78 4H56L44 48h22z" fill="#E5484D" stroke="#fff" stroke-width="3"/><circle cx="50" cy="76" r="36" fill="#FFC83D" stroke="#fff" stroke-width="5"/><path d="M50 54l6.5 14 15 1.8-11 10.4 3 15-13.5-7.6-13.500 7.6 3-15-11-10.400 15-1.800z" fill="#fff"/></svg><h2>${QNAME[S.q]}の問題マスター！</h2><p>6問ぜんぶできたね。町じゅうに明かりがついたよ。</p><div class="bigtown">${town(store.d.stars[S.q])}</div>
    <div class="party"><img src="chara/senshi-a.webp" alt="戦士A"><img src="chara/nagira-celebrate.webp" alt="なぎら"><img src="chara/mizu.webp" alt="水の精霊"></div>
    ${toVolt(S.q)}<button class="go" data-close="home">ホームへ</button><button class="go sub" data-close>このまま見る</button>`);
}

/* ---------- 画面の切りかえ ---------- */
function show() {
  cancelAnimationFrame(anim); charaSig = ''; $('banner').hidden = true;
  $('home').hidden = S.view!=='home'; $('play').hidden = S.view==='home';
  if (S.view==='home') return drawHome();
  $('lab').hidden = S.view!=='lab'; $('quiz').hidden = S.view!=='quiz';
  $('connTabs').hidden = S.view!=='lab';
  $('modeBtn').textContent = S.view==='lab' ? '問題へ' : '実験へ';
  document.querySelectorAll('#qTabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.q===S.q));
  document.querySelectorAll('#connTabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.conn===S.conn));
  placeChara(); render();
}
function goHome() { S.view = 'home'; show(); }
/* できた問題の数だけ、町の家に明かりがつく */
function town(got) {
  const n = SIX.filter(i => got[i]).length, H = [30,40,26,36,28,42];
  return `<svg class="town" viewBox="0 0 240 62" role="img" aria-label="6問中${n}問できた">`+SIX.map(i => {
    const x = i*40+4, h = H[i], y = 60-h, on = got[i];
    return `<path d="M${x} ${y}L${x+16} ${y-13}L${x+32} ${y}V60H${x}Z" fill="${on?'#3A4790':'#161C45'}" stroke="${on?'#fff':'#7C86BE'}" stroke-width="2" stroke-linejoin="round"/><rect x="${x+9}" y="${y+7}" width="14" height="12" rx="2" fill="${on?'#FFE75A':'#2B3366'}"/>`+(on?`<circle cx="${x+16}" cy="${y+13}" r="15" fill="url(#gHalo)"/>`:'');
  }).join('')+'<path d="M0 60H240" stroke="#7C86BE" stroke-width="3"/></svg>';
}
function drawHome() {
  $('homeRules').innerHTML = ruleSlots();
  ['I','V'].forEach(q => document.querySelector(`[data-stars="${q}"]`).innerHTML = town(store.d.stars[q]));
}
function confetti(rounds=1) {
  if (window.matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const cv = $('confetti'), g = cv.getContext('2d'), w = cv.width = innerWidth, h = cv.height = innerHeight;
  const bits = Array.from({length:110*rounds}, () => ({ x:w/2+(Math.random()-.5)*200, y:h*0.45, vx:(Math.random()-.5)*16, vy:-Math.random()*16-4, r:Math.random()*7+5, c:['#FFD45C','#5B7CFA','#2FD39A','#FF5A6E','#fff'][Math.random()*5|0], a:Math.random()*6 }));
  const t0 = performance.now();
  (function step(now) {
    g.clearRect(0,0,w,h);
    if (now-t0>2000) return;
    bits.forEach(b => { b.vy+=0.45; b.vx*=0.98; b.x+=b.vx; b.y+=b.vy; b.a+=0.2; g.save(); g.translate(b.x,b.y); g.rotate(b.a); g.fillStyle=b.c; g.fillRect(-b.r/2,-b.r/4,b.r,b.r/2); g.restore(); });
    requestAnimationFrame(step);
  })(t0);
}

/* ---------- アイコンと起動 ---------- */
const I = body => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const ICON = {
  home:I('<path d="M3 11l9-8 9 8M5.5 10v10h13V10"/>'), undo:I('<path d="M8 5L3 10l5 5"/><path d="M3 10h11a6 6 0 010 12h-3"/>'),
  flow:I('<path d="M3 12h.1M9 12h.1M15 12h.1M21 12h.1" stroke-width="4"/>'), check:I('<path d="M4 13l5 5L20 6"/>'),
  water:I('<path d="M12 3s6.5 7 6.5 11.5a6.5 6.5 0 01-13 0C5.5 10 12 3 12 3z"/>'), swap:I('<path d="M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4"/>'),
  on:I('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11"/>'), off:I('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/>'),
};
document.body.insertAdjacentHTML('afterbegin', Art.DEFS);
document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = ICON[el.dataset.icon]; });
/* ホームのカードの絵 */
{
  const res = (x,y,w,h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="url(#gCeramic)" stroke="#101733" stroke-width="3"/>`;
  const dot = (x,y,c='#4A68E8') => `<circle cx="${x}" cy="${y}" r="10" fill="${c}" stroke="#fff" stroke-width="3"/>`;
  const art = {
    lab:`<rect x="-80" y="-30" width="160" height="62" fill="none" stroke="#fff" stroke-width="5"/>${res(68,-14,24,30)}${res(-18,22,40,20)}${dot(-30,-30)}${dot(40,32)}<circle r="0"/><rect x="-94" y="-10" width="28" height="22" fill="#2F4380" stroke="#fff" stroke-width="2"/>`,
    quizI:`<path d="M-100 0H-50V-28H50V0H100M-50 0V28H50V0" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round"/>${res(-20,-39,40,22)}${res(-20,17,40,22)}${dot(-75,0)}<circle cx="78" cy="0" r="18" fill="#FFD45C"/><text x="78" y="8" text-anchor="middle" font-size="24" font-weight="700" fill="#3A2200">？</text>`,
    quizV:`<path d="M-90 -28H-20V0H50V28H-90Z" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round"/>${res(-31,-24,22,20)}${res(39,4,22,20)}<path d="M80 -28V28M72 -18L80 -30L88 -18M72 18L80 30L88 18" fill="none" stroke="#FFD45C" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
  };
  document.querySelectorAll('[data-art]').forEach(el => el.innerHTML = `<svg viewBox="-110 -48 220 96" aria-hidden="true">${art[el.dataset.art]}</svg>`);
}
function soundLabel() {
  document.querySelectorAll('[data-sound]').forEach(b => { b.innerHTML = `<span data-icon>${ICON[Sound.on?'on':'off']}</span>${Sound.on?'音あり':'音なし'}`; b.setAttribute('aria-pressed', Sound.on); b.setAttribute('aria-label', Sound.on?'音あり':'音なし'); });
}
document.querySelectorAll('[data-sound]').forEach(b => b.addEventListener('click', () => { Sound.toggle(); soundLabel(); }));
soundLabel();

$('keys').innerHTML = [1,2,3,4,5,6,7,8,9,'.',0,'del'].map(c => `<button data-c="${c}" ${c==='del'?'aria-label="1文字消す"':''}>${c==='del'?'⌫':c}</button>`).join('')+'<button data-c="go" class="main">こたえる</button>';
$('keys').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) press(b.dataset.c); });
$('qNums').addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b) { Sound.play('tap'); openQuestion(+b.dataset.n); } });
$('desk').addEventListener('click', e => { const g = e.target.closest('[data-pt]'); if (g) measure(g.dataset.pt); });
$('desk').addEventListener('keydown', e => { const g = e.target.closest('[data-pt]'); if (g && (e.key==='Enter'||e.key===' ')) { e.preventDefault(); measure(g.dataset.pt); } });
$('vals').addEventListener('click', e => { const b = e.target.closest('[data-pt]'); if (b) measure(b.dataset.pt); });
$('waterBtn').addEventListener('click', () => { S.water = !S.water; Sound.play(S.water?'lamp':'tap'); render(); });
$('moveBtn').addEventListener('click', () => { S.move = !S.move; Sound.play('tap'); document.body.classList.toggle('stop', !S.move); render(); });
document.body.classList.toggle('stop', !S.move);
$('pairBtn').addEventListener('click', showPair);
$('redoBtn').addEventListener('click', () => { delete store.d.measured[key()]; delete S.sel[key()]; store.save(); needleFrom = null; Sound.play('undo'); render(); });
$('ruleBtn').addEventListener('click', showRule);
$('qTabs').addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (b) { if (S.q!==b.dataset.q) S.conn = openConn(b.dataset.q); S.q = b.dataset.q; S.input = ''; S.result = null; needleFrom = null; Sound.play('tap'); show(); } });
$('connTabs').addEventListener('click', e => { const b = e.target.closest('[data-conn]'); if (b) { S.conn = b.dataset.conn; needleFrom = null; Sound.play('tap'); show(); } });
$('modeBtn').addEventListener('click', () => { S.view = S.view==='lab' ? 'quiz' : 'lab'; S.input = ''; S.result = null; Sound.play('tap'); show(); });
$('homeBtn').addEventListener('click', () => { Sound.play('tap'); goHome(); });
$('helpBtn').addEventListener('click', showHelp);
$('compareBtn').addEventListener('click', () => { Sound.play('tap'); showCompare(); });
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
  Sound.play('tap'); const g = b.dataset.go;
  if (g==='lab') S.view = 'lab'; else { S.view = 'quiz'; S.q = g.slice(-1); S.input = ''; S.result = null; }
  show();
}));
window.addEventListener('keydown', e => {
  if (e.key==='Escape') { closeOverlay(); return; }
  if (S.view!=='quiz' || !$('overlay').hidden) return;
  if (/^[0-9.]$/.test(e.key)) press(e.key); else if (e.key==='Backspace') press('del'); else if (e.key==='Enter') { e.preventDefault(); press('go'); }
});
window.addEventListener('resize', () => { if (S.view!=='home') { placeChara(); render(); } });
/* 確認用：#v=lab&q=V&c=p&water=1&m=1（全部はかった状態）、v=quiz、v=home */
{
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get('q')) S.q = h.get('q'); if (h.get('c')) S.conn = h.get('c'); if (h.get('water')) S.water = true;
  if (h.get('n')) S.n[S.q] = +h.get('n')-1;
  if (h.get('m')) { store.d.measured[key()] = POINTS[key()].slice(); S.sel[key()] = POINTS[key()][0]; }
  if (h.get('v')) S.view = h.get('v');
  show();
  if (!store.d.helped && !h.toString()) showHelp();
}
