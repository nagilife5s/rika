'use strict';
/* 入口・ミッション・星・クリア。見せ方と覚え方は ohm-sim にそろえる（部品は写し。ohm-sim は変えていない） */
const Game = (() => {
  const KEY = 'hatsuden.v1';
  const blank = () => ({ explore:[0,0], done:[0,0,0,0], hit:[0,0,0,0], quiz:[0,0,0,0,0,0,0,0] });
  const d = blank();   // この端末の中だけに覚える
  try { Object.assign(d, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} };
  const sum = a => a.filter(Boolean).length;
  const COUNT = { explore:() => sum(d.explore), mission:() => sum(d.done) + sum(d.hit), quiz:() => sum(d.quiz) };
  const TOTAL = { explore:2, mission:8, quiz:8 };
  const allStars = () => Object.keys(TOTAL).every(k => COUNT[k]() === TOTAL[k]);
  const stars = (n, all) => Array.from({ length:all }, (_, i) => i < n ? '★' : '<i>☆</i>').join('');

  /* いまのミッション。phase は predict（予想）→ do（動かす）→ done（できた） */
  let M = { phase:'predict', pick:null, memo:{} };
  let home = true, shown = '', later = 0;
  /* 説明を読めるように、クリアは最後の答えの3秒後。画面や番号を移ったら出さない */
  const cancelClear = () => clearTimeout(later);
  const clearSoon = kind => { cancelClear(); later = setTimeout(() => showClear(kind), 3000); };
  const cur = () => Missions.LIST[S.mission];

  function paintHome() {
    for (const k in TOTAL) document.querySelector(`[data-stars="${k}"]`).innerHTML = stars(COUNT[k](), TOTAL[k]);
  }
  function setHome(on) {
    home = on; $('home').hidden = !on;
    for (const el of [document.querySelector('header.top'), $('main')]) el.inert = on;
  }
  function goHome() {
    closeOverlay(); cancelClear(); ChalUI.stop(); ChalUI.paintBest(); S.chal = false; S.quiz = false; S.mission = null; S.speed = 0; S.stepping = false; scene(); setHome(true); paintHome();
  }
  function open(kind) {
    setHome(false); S.speed = 0; S.stepping = false; S.mission = null; S.quiz = false; S.chal = false;
    if (kind === 'chal') { S.mode = 'coil'; S.chal = true; return ChalUI.enter(); }
    if (kind === 'mission') return start(Math.max(0, d.done.findIndex(x => !x)));
    if (kind === 'quiz') { S.back = { mode:'coil', pole:'N', turns:250 }; S.quiz = true; freshQuiz(); }
    S.mode = 'coil'; if (kind === 'explore') { S.pole = 'N'; S.turns = 250; }
    scene();
  }
  function start(i) {
    M = { phase:'predict', pick:null, memo:{} }; shown = '';
    S.mission = i; S.quiz = false; S.mode = Missions.LIST[i].mode; S.pole = 'N'; S.turns = 250; S.speed = 0; S.stepping = false;
    if (S.mode === 'gen') { S.theta = 0; hist = []; stepSpeed = 1; }
    scene();
  }
  /* 磁石を1回だけ動かす（入れる／出す） */
  function move(speed) {
    const to = Missions.inside(S.y) ? P.TRAVEL.top : P.TRAVEL.bottom;
    play = { from:S.y, to, t:0, T:P.AUTO[speed] }; S.moved = true; Sound.play('tap'); render();
  }

  function panel() {
    const m = cur(), i = S.mission, busy = !!play, inside = Missions.inside(S.y);
    const head = `<div class="nums">${Missions.LIST.map((x, k) => `<button data-mn="${k}" aria-pressed="${k === i}" aria-label="ミッション${k+1} ${x.name}">${k+1} ${x.name}<i>${d.done[k] ? '★' : '☆'}${d.hit[k] ? '★' : '☆'}</i></button>`).join('')}</div>`;
    if (M.phase === 'predict') return head + `<p class="ask">予想しよう：${m.ask}</p>
      <div class="choices n${m.opts.length}">${m.opts.map(([v, label]) => `<button data-guess="${v}">${label}</button>`).join('')}</div>`;
    const off = busy ? 'disabled' : '';
    const seg = (attr, list, now) => `<div class="seg two">${list.map(([v, label]) => `<button data-${attr}="${v}" aria-pressed="${String(v) === String(now)}" ${off}>${label}</button>`).join('')}</div>`;
    const inout = `<div class="seg two"><button class="act" data-move="fast" ${busy || inside ? 'disabled' : ''}>入れる</button><button class="act" data-move="fast" ${busy || !inside ? 'disabled' : ''}>出す</button></div>`;
    let ctl = '';
    if (i === 0) ctl = seg('mpole', [['N','N極を下'], ['S','S極を下']], S.pole) + inout;
    if (i === 1) ctl = seg('mturns', [[250,'250回'], [500,'500回']], S.turns)
      + `<div class="seg two">${[['slow','ゆっくり'], ['fast','速く']].map(([v, label]) => `<button class="act" data-move="${v}" ${off}>${label}${inside ? '出す' : '入れる'}</button>`).join('')}</div>`;
    if (i === 2) ctl = inout;
    if (i === 3) ctl = `<div class="seg">${[[0,'止める'], [1,'ゆっくり'], [2,'速く']].map(([v, label]) => `<button data-mspeed="${v}" aria-pressed="${v === S.speed}">${label}</button>`).join('')}</div>
      <button class="act" id="mStep" ${S.speed ? 'disabled' : ''}>1コマ送る ▶</button>`;
    const mine = `<p class="mine">予想：<b>${m.opts.find(o => o[0] === M.pick)[1]}</b></p>`;
    if (M.phase === 'do') return head + mine + ctl;
    const hit = M.pick === m.answer;
    return head + `<p class="verdict">★ できた！${hit ? '<br>★ 予想も当たり！' : ''}</p><p class="why">${hit ? '' : '予想はちがったけれど、たしかめて分かった。'}${m.why}</p>
      <div class="after"><button class="act" id="mAgain">もう一度</button><button class="act" id="mNext">${i < 3 ? '次のミッション ▶' : 'ホームへ'}</button></div>`;
  }
  function renderPanel() {
    const html = panel(); if (html !== shown) { $('mcard').innerHTML = html; shown = html; }
  }

  /* 毎コマ。ミッションの判定と、しらべるの星 */
  function observe(dt) {
    if (S.quiz || S.chal) return;
    if (S.mission === null) {
      const got = [S.swung, S.spun >= ONE_TURN];
      if (got.some((x, i) => x && !d.explore[i])) { got.forEach((x, i) => { if (x) d.explore[i] = 1; }); save(); if (allStars()) clearSoon('all'); }
      return;
    }
    if (M.phase !== 'do') return;
    if (Missions.judge(S.mission, M.memo, { deg:shownDeg, y:S.y, dt, hist })) win();
  }
  function win() {
    const i = S.mission, first = !d.done[i], was = allStars();
    M.phase = 'done'; d.done[i] = 1; if (M.pick === cur().answer) d.hit[i] = 1; save();
    Sound.play('ok'); confetti(); render();
    if ((first && sum(d.done) === 4) || (!was && allStars())) clearSoon('mission');
  }
  function quizRight(i) {
    const first = !d.quiz[i], was = allStars(); d.quiz[i] = 1; save();
    if ((first && COUNT.quiz() === TOTAL.quiz) || (!was && allStars())) clearSoon('quiz');
  }

  function closeOverlay() { $('overlay').hidden = true; }
  function showClear(kind) {
    Sound.play('clear'); confetti(2);
    const all = allStars();
    $('overlay').innerHTML = `<div class="win" role="dialog" aria-modal="true"><div class="medal">🏅</div><h2>${all ? '発電ラボ 完全クリア！' : kind === 'quiz' ? 'もんだいクリア！' : 'ミッションクリア！'}</h2>
      <div class="party"><img src="chara/mage-b-kangaeru.webp" alt="魔法使いB"><img src="chara/nagira-yubisashi.webp" alt="なぎら"><img src="chara/fire.webp" alt="火の精霊"><img src="chara/kouryuu.webp" alt="コウリュウ"></div>
      <button class="go" data-close="home">ホームへ</button><button class="go" data-close="">このまま見る</button></div>`;
    $('overlay').hidden = false;
  }
  /* 星を消す：聞いてから消す。1回おしただけでは消えない */
  function askReset() {
    $('overlay').innerHTML = `<div class="win ask-reset" role="dialog" aria-modal="true"><h2>星を全部消す？</h2><p>この端末の、発電ラボの星と、挑戦の記録が消えます。</p>
      <button class="go del" data-reset>消す</button><button class="go" data-close="">やめる</button></div>`;
    $('overlay').hidden = false;
  }
  function reset() {
    Object.assign(d, blank()); save();
    S.picked = {}; S.q = 0; S.swung = S.induced = S.moved = false; S.spun = 0; prevHi = prevLo = 0;
    ChalUI.erase(); closeOverlay(); paintHome();
  }
  function confetti(rounds=1) {
    if (window.matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    const cv = $('confetti'), g = cv.getContext('2d'), w = cv.width = innerWidth, h = cv.height = innerHeight;
    const colors = ['#FFD45C','#5B7CFA','#2FD39A','#FF5A6E','#FFFFFF'];
    const bits = Array.from({ length:100*rounds }, () => ({ x:w/2+(Math.random()-.5)*200, y:h*0.45, vx:(Math.random()-.5)*16, vy:-Math.random()*16-4, r:Math.random()*7+5, c:colors[Math.floor(Math.random()*5)], a:Math.random()*6 }));
    const t0 = performance.now();
    (function step(now) {
      g.clearRect(0,0,w,h); if (now - t0 > 2000) return;
      bits.forEach(b => { b.vy += 0.45; b.vx *= 0.98; b.x += b.vx; b.y += b.vy; b.a += 0.2; g.save(); g.translate(b.x,b.y); g.rotate(b.a); g.fillStyle = b.c; g.fillRect(-b.r/2,-b.r/4,b.r,b.r/2); g.restore(); });
      requestAnimationFrame(step);
    })(t0);
  }

  function boot() {
    document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { Sound.play('tap'); open(b.dataset.go); }));
    $('homeBtn').addEventListener('click', () => { Sound.play('tap'); goHome(); });
    $('mission').addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b || b.disabled) return;
      const x = b.dataset;
      if (x.mn) { Sound.play('tap'); start(+x.mn); }
      else if (x.guess) {
        M.pick = x.guess; M.phase = 'do'; Sound.play('tap');
        if (S.mode === 'gen') { S.speed = stepSpeed = 1; restartWave(); shownDeg = genDeg(); }   // ゆっくり回っている所から始める
        render();
      }
      else if (x.move) move(x.move);
      else if (x.mpole) { S.pole = x.mpole; Sound.play('sw'); resetMotion(P.TRAVEL.top); render(); tick(0.0001); }
      else if (x.mturns) { S.turns = +x.mturns; Sound.play('sw'); resetMotion(P.TRAVEL.top); render(); drawCoilStatic(); tick(0.0001); }
      else if (x.mspeed) setSpeed(+x.mspeed);
      else if (b.id === 'mStep') { stepOnce(); observe(0); }
      else if (b.id === 'mAgain') start(S.mission);
      else if (b.id === 'mNext') { if (S.mission < 3) start(S.mission + 1); else goHome(); }
    });
    $('resetBtn').addEventListener('click', () => { Sound.play('tap'); askReset(); });
    $('overlay').addEventListener('click', ev => {
      if (ev.target.closest('[data-reset]')) { Sound.play('undo'); return reset(); }
      const b = ev.target.closest('[data-close]');
      if (b) { closeOverlay(); if (b.dataset.close === 'home') goHome(); } else if (ev.target === $('overlay')) closeOverlay();
    });
    goHome();
  }
  return { boot, observe, renderPanel, quizRight, cancelClear,
    get home() { return home; }, get done() { return S.mission !== null && M.phase === 'done'; }, get quizStars() { return d.quiz; },
    confetti, locked: () => home || (S.mission !== null && M.phase === 'predict') };
})();
