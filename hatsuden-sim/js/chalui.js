'use strict';
/* 挑戦の画面。磁石と針の動きは、コイルの画面（main.js）をそのまま使う */
const ChalUI = (() => {
  const C = Challenge, KEY = 'hatsuden.chal';
  let rec = {};                                        // 端末に残せない時も、開いている間は覚える
  try { rec = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(rec)); } catch (e) {} };

  /* screen: start（むずかしさ）→ pick（えらぶ）→ move（動いている）→ result → end */
  let V = { screen:'start', level:'easy' }, timer = 0, shown = '';
  const stop = () => { clearTimeout(timer); $('enemy').hidden = true; $('enemy').className = ''; shown = ''; };
  const name = id => C.LEVELS.find(l => l[0] === id)[1];
  const best = id => rec[id] ? `ベスト ${rec[id]}回` : 'まだ記録なし';

  function enter() { stop(); V = { screen:'start', level:'easy' }; scene(); }
  function startRound(level) {
    clearTimeout(timer);
    V = { screen:'pick', level, i:0, shots:0, zero:false, target:V.target || null };
    question();
  }
  function question() {
    const t = C.make(V.level, V.target, Math.random, !V.zero);
    if (t.wants[0] === 'ふれない') V.zero = true;
    const o = C.allowed(t), ans = {};
    for (const k in o) ans[k] = o[k].length === 1 ? o[k][0] : null;      // 使える物が1つだけなら、えらんである
    V.target = t; V.ans = ans; V.tries = 0; V.screen = 'pick';
    fresh();
  }
  /* 磁石と針を、はじめの所へ */
  function fresh() {
    S.pole = V.ans && V.ans.pole || 'N'; S.turns = V.ans && V.ans.turns || 250;
    $('enemy').className = '';
    scene(); place();
  }
  /* 選んだ動きの、はじめの位置に磁石をおく（出す・止めたままは、コイルの中から） */
  function place() {
    const m = V.ans && V.ans.motion;
    resetMotion(m === 'out' || m === 'stop' ? P.TRAVEL.bottom : P.TRAVEL.top);
    drawCoilStatic(); tick(0.0001);
  }
  const ready = () => ['pole','motion','speed','turns'].every(k => V.ans[k] !== null) && (V.target.kind !== 'seq' || V.ans.motion2);

  function shoot() {
    V.screen = 'move'; V.shots++; V.tries++; V.step = 0; place(); run(); render();
  }
  function run() {
    const m = V.step ? V.ans.motion2 : V.ans.motion;
    const from = m === 'in' ? P.TRAVEL.top : P.TRAVEL.bottom, to = m === 'out' ? P.TRAVEL.top : P.TRAVEL.bottom;
    S.y = prevY = from;
    play = { from, to, t:0, T:P.AUTO[V.ans.speed] };
    Sound.play('tap');
  }
  /* main.js の磁石が止まった所で呼ばれる */
  function moved() {
    if (V.screen !== 'move') return;
    timer = setTimeout(() => {
      if (V.target.kind === 'seq' && V.step === 0) { V.step = 1; return run(); }
      V.res = C.judge(V.target, V.ans); V.screen = 'result';
      Sound.play(V.res.ok ? 'ok' : 'ng');
      if (V.res.ok) $('enemy').className = 'lit';
      render(); tick(0.0001);
    }, 500);
  }
  function finish() {
    const before = rec[V.level];
    rec = C.record(rec, V.level, V.shots); save();
    V.newBest = before !== rec[V.level]; V.screen = 'end';
    $('enemy').className = 'lit';
    Sound.play('clear'); Game.confetti(); render();
  }

  /* 針の盤に、ねらいの場所と「前のふれ」を書く */
  function goalMarks() {
    const g = $('goal'); if (!g) return;
    let out = '';
    if (V.screen !== 'start' && V.screen !== 'end') {
      const t = V.target, at = (deg, r=86) => [Math.sin(deg*Math.PI/180)*r, -Math.cos(deg*Math.PI/180)*r];
      for (const w of t.wants) {
        if (w === 'ふれない') { out += '<circle cx="0" cy="-70" r="11" fill="none" stroke="#F2A900" stroke-width="5"/>'; continue; }
        const sign = w === '右' ? 1 : -1, [x0, y0] = at(6*sign), [x1, y1] = at(60*sign);
        out += `<path d="M${x0} ${y0}A86 86 0 0 ${sign > 0 ? 1 : 0} ${x1} ${y1}" fill="none" stroke="#F2A900" stroke-width="10" stroke-linecap="round" opacity=".85"/>`;
      }
      if (t.size) {
        const deg = C.refDeg(t.ref)*(t.wants[0] === '右' ? 1 : -1);
        out += `<g transform="rotate(${deg.toFixed(1)})"><path d="M0 -36V-78" stroke="#8A3FB5" stroke-width="5" stroke-dasharray="7 4"/><path d="M0 -82L-8 -96L8 -96Z" fill="#8A3FB5" stroke="#fff" stroke-width="1.5"/></g>`;
      }
    }
    g.innerHTML = out;
  }
  /* 結果の時だけ、ふれた向きを文にする */
  function resultText() {
    if (V.screen !== 'result') return '';
    return V.res.dirs.map(d => d === 'ふれない' ? '0' : d).join('→') + (V.res.dirs.every(d => d === 'ふれない') ? 'のまま' : 'にふれた');
  }

  function tip() {
    if (V.screen === 'start') return 'ハツデンキの「ねらい」どおりに、針をふらせて光らせよう';
    if (V.screen === 'end') return 'ハツデンキが光った！';
    const t = V.target, lock = C.lockText(t, V.level);
    return `<span><b>ハツデンキ：</b>${C.goalText(t)}${t.size ? `<small>前のふれ（紫の印）＝${C.LABEL[t.ref.turns]}・${C.LABEL[t.ref.speed]}</small>` : ''}${lock ? `<small class="lock">${lock}</small>` : ''}</span>`;
  }

  function rows() {
    const t = V.target, o = C.allowed(t), off = V.screen !== 'pick';
    const row = (key, label, list, can) => `<div class="seg crow ${list.length === 2 ? 'two' : ''}" role="group" aria-label="${label}">${list.map(v =>
      `<button data-k="${key}" data-v="${v}" aria-pressed="${V.ans[key] === v}" ${off || !can(v) ? 'disabled' : ''}>${C.LABEL[v]}</button>`).join('')}</div>`;
    let h = row('pole', '極', C.OPTS.pole, v => o.pole.includes(v));
    if (t.kind === 'seq') {
      h += `<p class="step">1回目</p>` + row('motion', '1回目の動き', ['in','out'], () => true)
        + `<p class="step">2回目</p>` + row('motion2', '2回目の動き', C.OPTS.motion, v => !!V.ans.motion && C.next(V.ans.motion).includes(v));
    } else {
      h += row('motion', '動かし方', C.OPTS.motion, v => o.motion.includes(v));
      if (V.level !== 'easy') h += row('speed', '速さ', C.OPTS.speed, v => o.speed.includes(v)) + row('turns', 'コイルの巻数', C.OPTS.turns, v => o.turns.includes(v));
    }
    return h;
  }
  function panel() {
    if (V.screen === 'start') return `<h2>むずかしさ</h2>${C.LEVELS.map(([id, n, d]) => `<button class="act level" data-lv="${id}"><b>${n}</b><small>${d}・${best(id)}</small></button>`).join('')}
      <p class="how">1回で、ねらいは3つ。少ない回数で当てるほど、よい記録。はやさは関係ない</p>`;
    if (V.screen === 'end') {
      const up = C.nextLevel(V.level, V.shots);
      return `<p class="verdict">${C.N}つ 光らせた！</p><p class="why">うった回数 <b>${V.shots}回</b>（${name(V.level)}）${V.newBest ? '<br>いちばんよい記録！' : `<br>${best(V.level)}`}<br>${C.good(V.shots) ? 'よく考えて当てた' : '考え直して、最後まで当てた'}</p>
        <button class="act" data-again="${up}">もう1回${up !== V.level ? `（${name(up)}へ）` : ''}</button>
        ${up !== V.level ? `<button class="act sub" data-again="${V.level}">同じ「${name(V.level)}」で</button>` : ''}
        <button class="act sub" data-back>むずかしさを選ぶ</button>`;
    }
    const head = `<p class="count">${name(V.level)}　ねらい ${V.i+1}／${C.N}　うった回数 ${V.shots}回</p>`;
    if (V.screen !== 'result') return head + rows() + `<button class="act shoot" data-shoot ${V.screen === 'pick' && ready() ? '' : 'disabled'}>${V.screen === 'move' ? '動かしています' : 'やってみる'}</button>`;
    const r = V.res, t = V.target;
    const what = r.ok ? `⭕ ねらいどおり！${V.tries === 1 ? '1回で当てた' : '考え直して当てた'}`
      : !r.dirOk ? `✕ ${resultText()}（ねらいは ${t.wants.map(w => w === 'ふれない' ? '0' : w).join('→')}）`
      : `✕ 向きは合った。大きさが、前より${t.size === 'big' ? '大きくない' : '小さくない'}`;
    const mine = [V.ans.pole, V.ans.motion, V.ans.motion2, ...(t.kind === 'seq' || V.level === 'easy' ? [] : [V.ans.speed, V.ans.turns])].filter(x => x).map(x => C.LABEL[x]).join('・');
    return head + `<p class="verdict">${what}</p><p class="mine">えらんだ：${mine}</p><p class="why">${C.explain(t, V.ans)}</p>
      <button class="act" data-${r.ok ? 'go' : 'retry'}>${r.ok ? (V.i < C.N-1 ? '次のねらい ▶' : '記録を見る ▶') : 'えらび直す'}</button>`;
  }
  function renderPanel() {
    $('enemy').hidden = false;
    const html = panel(); if (html !== shown) { $('ccard').innerHTML = html; shown = html; }
    goalMarks();
  }
  const line = () => V.screen === 'result' ? (V.res.ok ? ['nagira', 'よく考えたね'] : ['fire', 'どこがちがう？']) : V.screen === 'end' ? ['ok', 'やった！'] : ['mage', '考えてから、やってみよう'];

  /* 「星を消す」の時：いちばんよい記録も、進んだむずかしさも、はじめにもどす */
  function erase() {
    stop(); rec = {}; V = { screen:'start', level:'easy' };
    try { localStorage.removeItem(KEY); } catch (e) {}
    paintBest();
  }
  function boot() {
    $('chal').addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b || b.disabled) return;
      const x = b.dataset;
      if (x.lv) { Sound.play('tap'); startRound(x.lv); }
      else if (x.k) {
        V.ans[x.k] = x.k === 'turns' ? +x.v : x.v; Sound.play('sw');
        if (x.k === 'motion' && V.target.kind === 'seq' && V.ans.motion2 && !C.next(x.v).includes(V.ans.motion2)) V.ans.motion2 = null;
        S.pole = V.ans.pole || 'N'; S.turns = V.ans.turns || 250; place(); render();
      }
      else if ('shoot' in x) shoot();
      else if ('retry' in x) { Sound.play('tap'); V.screen = 'pick'; fresh(); }
      else if ('go' in x) { Sound.play('tap'); if (V.i < C.N-1) { V.i++; question(); } else finish(); }
      else if (x.again) { Sound.play('tap'); startRound(x.again); }
      else if ('back' in x) { Sound.play('tap'); V.screen = 'start'; fresh(); }
    });
    paintBest();
  }
  function paintBest() {
    const got = C.LEVELS.filter(([id]) => rec[id]).pop();
    $('chalBest').textContent = got ? `${got[1]}の記録 ${rec[got[0]]}回` : '何回でも遊べる';
  }
  return { boot, erase, enter, stop, moved, renderPanel, goalMarks, tip, line, resultText, paintBest, get view() { return V; }, get records() { return rec; } };
})();
