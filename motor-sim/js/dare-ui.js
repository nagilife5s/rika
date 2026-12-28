'use strict';
/* 挑戦の画面。図は Motor.magnets / Motor.rotor、決まりは Dare。main.js の $・say・note などを使う */
const DareUI = (() => {
  /* 記録（この端末だけ。名前は入れない。残せない端末でも動く） */
  const KEY = 'motorlab.dare.v1';
  const rec = { best:[null, null, null], level:0 };
  try { Object.assign(rec, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(rec)); } catch (e) {} };
  let s = null, prev = null, raf = 0, last = 0, msg = '', fresh = false, demo = { phi:0, omega:0 };

  const INK = '#101733';
  const at = (r, deg) => [r*Math.cos(deg*Math.PI/180), -r*Math.sin(deg*Math.PI/180)].map(v => v.toFixed(1)).join(' ');
  /* まわす向き（緑）。力の矢印とかさならない、左下のすみにかく */
  function target(dir, big) {
    const z = n => big ? Math.round(n*(big === true ? 1.3 : big)) : n, cx = -262, cy = 184, r = 24;
    const p = deg => [cx + r*Math.cos(deg*Math.PI/180), cy - r*Math.sin(deg*Math.PI/180)];
    const [a0, a1] = dir > 0 ? [150, 30] : [30, 150], from = p(a0), to = p(a1), end = a1*Math.PI/180;
    const ang = Math.atan2(-dir*Math.cos(end), -dir*Math.sin(end))*180/Math.PI;
    return `<g data-target="${dir > 0 ? 'ccw' : 'cw'}"><path d="M${from[0].toFixed(1)} ${from[1].toFixed(1)}A${r} ${r} 0 1 ${dir > 0 ? 0 : 1} ${to[0].toFixed(1)} ${to[1].toFixed(1)}" fill="none" stroke="#7BF0B0" stroke-width="9" stroke-linecap="round"/>
      <path d="M15 0L-8 12L-8 -12Z" fill="#7BF0B0" stroke="${INK}" stroke-width="2" transform="translate(${to[0].toFixed(1)} ${to[1].toFixed(1)}) rotate(${ang.toFixed(1)})"/></g>`
      + `<text x="-226" y="${cy}" dominant-baseline="central" font-size="${z(19)}" font-weight="700" fill="#7BF0B0" paint-order="stroke" stroke="#123F3A" stroke-width="5">まわす向き</text>`;
  }
  /* やさしい：切りかえる所（辺が上と下に来る所）の目印 */
  function marks(big) {
    const z = n => big ? Math.round(n*(big === true ? 1.3 : big)) : n, w = Dare.NEAR*180/Math.PI;
    return [90, 270].map(a => `<path data-mark="${a}" d="M${at(108, a+w)}A108 108 0 0 1 ${at(108, a-w)}" fill="none" stroke="#FFF07A" stroke-width="62" opacity=".35"/>`).join('')
      + `<text x="-292" y="-182" dominant-baseline="central" font-size="${z(19)}" font-weight="700" fill="#FFF07A" paint-order="stroke" stroke="#123F3A" stroke-width="5">黄色で切りかえ</text>`;
  }

  function drawDesk() {
    const end = s.phase === 'end', big = bigness(Motor.VIEW, 18, 1.3), L = Dare.LEVELS[s.level];
    const desk = $('desk');
    desk.setAttribute('viewBox', Motor.VIEW);
    if (!$('dextra')) desk.innerHTML = '<g id="field"></g><g id="dextra"></g><g id="rotor"></g>';
    const key = s.mag + ':' + big;
    if ($('field').dataset.key !== key) { $('field').innerHTML = Motor.magnets(s.mag, big); $('field').dataset.key = key; }
    $('dextra').innerHTML = end ? '' : (L.marks ? marks(big) : '') + target(s.puz.dir, big);
    $('rotor').innerHTML = end
      ? Motor.rotor({ phi:demo.phi, cur:s.puz.dir*s.mag, mag:s.mag, commutator:true, big, force:true })
      : Motor.rotor({ phi:s.phi, cur:s.cur, mag:s.mag, commutator:false, big, force:L.force || s.phase === 'miss' });
  }

  /* 動き。挑戦中はコイル、終わったら整流子つきのモーター */
  function frame(now) {
    const dt = Math.min(0.05, (now - (last || now))/1000); last = now; raf = 0;
    if (S.view !== 'dare' || !s) return;
    if (s.phase === 'run') {
      const before = Dare.halves(s), was = s.phase;
      Dare.tick(s, dt);
      if (s.phase !== was) return changedPhase();
      if (Dare.halves(s) !== before) { Sound.play('kiri'); status(); }
      drawDesk();
    } else if (s.phase === 'end') {
      Force.advance(demo, dt, s.puz.dir*s.mag, s.mag, true);
      drawDesk();
    } else return;
    go();
  }
  function go() { if (!raf && !still) raf = requestAnimationFrame(frame); }
  function stop() { cancelAnimationFrame(raf); raf = 0; last = 0; }

  /* 1回の挑戦が終わった時 */
  function finish() {
    const h = Dare.halves(s), now = { h, m:s.misses }, win = Dare.won(s);
    fresh = Dare.better(rec.best[s.level], now);
    if (fresh) rec.best[s.level] = now;
    rec.level = Dare.nextLevel(s.level, win); save();
    demo = { phi:0, omega:0 };
  }
  function changedPhase() {
    stop(); msg = '';
    if (s.phase === 'end') { finish(); if (Dare.won(s)) { Sound.play('clear'); confetti(); } else Sound.play('ng'); render(); go(); return; }
    Sound.play('ng'); render();
  }

  function status() {
    const miss = '●'.repeat(s.misses) + '○'.repeat(Dare.MISSES - s.misses);
    $('dStat').innerHTML = `<span>回った数<b>${Dare.turnsText(Dare.halves(s))}</b>／${Dare.LEVELS[s.level].goal}回</span><span>まちがい<b>${miss}</b></span>`;
  }
  function render() {
    const L = Dare.LEVELS[s.level], end = s.phase === 'end', miss = s.phase === 'miss', win = end && Dare.won(s);
    S.mode = 'motor'; S.com = end; note();
    $('dare').hidden = false;
    document.querySelectorAll('[data-level]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.level === s.level));
    $('dLevelNote').textContent = L.note;
    status();
    $('dFlip').hidden = miss || end;
    $('dStep').hidden = !still || (s.phase !== 'run' && !end);
    $('dStep').textContent = end ? '整流子つきを1こま送る' : '1こま進む';
    const best = rec.best[s.level];
    const why = s.reason ? `<p class="verdict">✕ おしい</p><p class="why">${Dare.REASON[s.reason]}</p>` : '';
    $('dMsg').innerHTML = miss ? why + '<p class="why">いまの力の矢印と、緑の「まわす向き」を比べよう。</p><button class="act" id="dGo">つづける</button>'
      : end ? (win ? '<p class="verdict">⭕ よく考えて切りかえた！</p>' : why)
        + `<p class="why">今回 <b>${Dare.turnsText(Dare.halves(s))}</b>　いちばん <b>${best ? Dare.turnsText(best.h) + '（まちがい' + best.m + '回）' : '−'}</b>${fresh ? '<br>新しい記録！' : ''}</p>
          <div class="after"><button class="act retry" id="dAgain">もう1回（${Dare.LEVELS[rec.level].name}）</button><button class="act" id="dHome">ホームへ</button></div>`
      : `<p class="why">${msg}</p>`;
    $('tip').textContent = end ? '半回転ごとに電流の向きを切りかえる。これを自動でするのが整流子。'
      : miss ? '力の向きが逆になって、コイルがもどった'
      : s.phase === 'ready' ? '止まる位置（力がつり合っている）。ボタンを押して、緑の向きに回そう'
      : still ? '「1こま進む」で回す。切りかえる所で、電流の向きを切りかえよう'
      : '半回転するごとに、電流の向きを切りかえて、回し続けよう';
    if (end) say(win ? 'ok' : 'mage', win ? '整流子の仕事、できたね！' : 'ふふ、もう一回やる？');
    else if (miss) say('mage', 'ふふ、逆向きだね');
    else say('mage', '整流子なしで、回せる？');
    drawDesk();
  }

  /* 新しい挑戦（出題は、前とちがう向きか磁石） */
  function begin(level) {
    stop();
    const puz = Dare.makePuzzle(prev); prev = puz;
    s = Dare.create(puz, level); msg = ''; fresh = false;
    $('desk').innerHTML = '';
    render();
  }
  function open() { closeOverlay(); reset(); S.view = 'dare'; S.quiz = false; document.body.classList.add('in-dare'); begin(rec.level); hideOthers(); }
  /* ほかの画面の部品は、しまう（もどる時は main の render が出し直す） */
  function hideOthers() {
    document.body.classList.remove('at-home', 'in-mission', 'mission-done', 'show-hand');
    ['mission','lab','quiz','quizBtn'].forEach(id => $(id).hidden = true);
    document.querySelector('.tabs').hidden = true; document.querySelector('.tools').hidden = true;
  }

  function flip() {
    const kind = Dare.press(s, still); if (!kind) return;
    Sound.play('sw');
    msg = kind === 'good' ? 'ぴったり！' : kind === 'late' ? '間に合った。' : kind === 'early' ? '逆向きの力になったよ。' : '';
    render(); go();
  }
  $('dFlip').addEventListener('click', flip);
  $('dStep').addEventListener('click', () => {
    Sound.play('snap');
    if (s.phase === 'end') { Force.step(demo, s.puz.dir*s.mag, s.mag, true); drawDesk(); return; }
    Dare.step(s);
    if (s.phase !== 'run') return changedPhase();
    msg = ''; render();
  });
  $('dare').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.level !== undefined) { Sound.play('tap'); begin(+b.dataset.level); }
    else if (b.id === 'dGo') { Sound.play('tap'); Dare.resume(s); msg = ''; render(); }
    else if (b.id === 'dAgain') { Sound.play('tap'); begin(rec.level); }
    else if (b.id === 'dHome') { Sound.play('tap'); goHome(); }
  });

  /* 入口のカードに出す、いちばんよい記録 */
  function homeText() {
    for (let i = Dare.LEVELS.length-1; i >= 0; i--) if (rec.best[i]) return `記録：${Dare.LEVELS[i].name} ${Dare.turnsText(rec.best[i].h)}`;
    return '何回でも';
  }
  function clear() { rec.best = [null, null, null]; rec.level = 0; prev = null; save(); }
  return { open, render:() => { hideOthers(); render(); }, stop, homeText, clear, get state() { return s; }, rec };
})();
document.querySelector('[data-record]').textContent = DareUI.homeText();
