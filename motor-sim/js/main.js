'use strict';
/* 画面と操作。力の向きは、すべて Force の計算から */
const $ = id => document.getElementById(id);
const S = { mode:'swing', on:false, dir:1, amp:1, mag:1, com:true, force:false, dots:true, playing:false,
  th:0, vel:0, phi:0, omega:0, quiz:false, q:0, picked:{}, demo:false, stopped:false,
  view:'home', m:0, phase:'ask', pred:null, turn0:0, half:null, halfMsg:'' };
/* 進み（星）は、この端末におぼえる */
const store = { key:'motorlab.v1', d:{ look:[], m:[], q:[] },
  load() { try { Object.assign(this.d, JSON.parse(localStorage.getItem(this.key)) || {}); } catch (e) {} },
  save() { try { localStorage.setItem(this.key, JSON.stringify(this.d)); } catch (e) {} } };
store.load();
const inMission = () => S.view === 'mission';
/* 回った数：今の向きになってからの、回った角度 */
const turned = () => S.phi - S.turn0;
const portrait = window.matchMedia('(orientation:portrait)');
const still = window.matchMedia('(prefers-reduced-motion:reduce)').matches;
const q = () => S.quiz ? Quiz.LIST[S.q] : null;
const mode = () => S.quiz ? q().type : S.mode;
const answered = () => S.quiz && S.picked[S.q] !== undefined;
/* いま使う値（問題では、問題の値） */
const mag = () => S.quiz ? q().mag : S.mag;
const quizCur = () => S.demo && q().after !== undefined ? q().after : q().cur;
const current = () => S.quiz ? quizCur() : S.dir*S.amp;
const flowing = () => S.quiz ? (S.demo ? quizCur() : 0) : S.mode === 'swing' ? (S.on ? current() : 0) : current();

/* ---------- 描く ---------- */
/* スマホの縦では、図の中の一番小さい字が12px以上になる倍率にする（base＝たて画面のふつうの倍率） */
function bigness(view, smallest, base) {
  if (!portrait.matches) return false;
  const r = $('desk').getBoundingClientRect(), [, , w, h] = view.split(' ').map(Number), k = Math.min(r.width/w, r.height/h);
  return !k || innerWidth > 600 ? base : Math.max(base, Math.ceil(12.2/(smallest*k)*20)/20);
}
function drawSwing() {
  const cur = current();
  $('desk').setAttribute('viewBox', Swing.VIEW);
  $('desk').innerHTML = Swing.svg({ cur, mag:mag(), th:S.th, force:S.quiz ? answered() : S.force && S.on, dots:S.dots && !!flowing(), current:true, off:!S.quiz && !S.on, big:bigness(Swing.VIEW, 15, 1.45) });
  syncDots();
}
/* 絵をかき直しても、点の流れが止まって見えないようにする */
function syncDots() { const d = -(performance.now() % 1000)/1000; $('desk').querySelectorAll('.dots').forEach(e => e.style.animationDelay = d+'s'); }
function drawMotor() {
  const cur = current(), com = S.quiz ? true : S.com, phi = S.quiz && !S.demo ? q().phi : S.phi;
  $('desk').setAttribute('viewBox', Motor.VIEW);
  if (!$('rotor')) $('desk').innerHTML = `<g id="field"></g><g id="rotor"></g><g id="flash"></g>`;
  const big = bigness(Motor.VIEW, 18, 1.3), key = mag() + ':' + big;
  if ($('field').dataset.key !== key) { $('field').innerHTML = Motor.magnets(mag(), big); $('field').dataset.key = key; }
  $('rotor').innerHTML = Motor.rotor({ phi, cur, mag:mag(), commutator:com, big, stopped:!S.quiz && S.stopped,
    force:S.quiz ? answered() && (q().after === undefined || S.demo) : S.force });   // 図と答えの向きがちがう問題は、動かす時だけ力を出す
  $('turnsN').textContent = Math.floor(Math.abs(turned())/(2*Math.PI) + 1e-6) + '回';
  commutate(phi, cur, com);
}
const draw = () => { $('turns').hidden = S.quiz || S.mode !== 'motor'; return mode() === 'swing' ? drawSwing() : drawMotor(); };

/* 整流子が切りかわる瞬間（コイルの電流の向きが入れかわる時）に、リングを光らせて短い音 */
let lastSide = 0, flashTimer = 0;
function commutate(phi, cur, com) {
  const side = com && cur ? Math.sign(Force.sideCurrent(phi, cur, true)) : 0;
  if (!com || !cur) { lastSide = 0; return; }
  if (!side) return;                                  // すき間では、前の向きをおぼえておく
  const moving = S.playing || S.stepping || S.half;
  if (lastSide && side !== lastSide && moving) {
    $('flash').innerHTML = '<circle class="comflash" r="48" fill="none" stroke="#FFF07A" stroke-width="14"/>';
    clearTimeout(flashTimer); flashTimer = setTimeout(() => { const g = $('flash'); if (g) g.innerHTML = ''; }, 350);
    Sound.play('kiri');
  }
  lastSide = side;
}

/* ---------- 動き ---------- */
let last = 0, frame = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - (last || now))/1000); last = now; frame = 0;
  let more = false;
  if (mode() === 'swing') {
    const target = Force.swingAngle(flowing(), mag());
    for (let i = 0; i < 5; i++) { S.vel += (38*(target - S.th) - 5*S.vel)*dt/5; S.th += S.vel*dt/5; }
    more = Math.abs(target - S.th) > 0.0005 || Math.abs(S.vel) > 0.002;
    if (!more) { S.th = target; S.vel = 0; }
    drawSwing();
  } else if (S.half) {
    const h = S.half; h.t = Math.min(1, h.t + dt/0.9);
    S.phi = h.from + (h.to - h.from)*(1 - Math.cos(Math.PI*h.t))/2;
    drawMotor(); more = h.t < 1;
    if (!more) { endHalf(); render(); return; }
  } else if (S.playing) {
    const com = S.quiz ? true : S.com, s = Force.advance({ phi:S.phi, omega:S.omega }, dt, current(), mag(), com);
    S.phi = s.phi; S.omega = s.omega;
    if (!com && settled()) { halt(); render(); return; }
    drawMotor(); more = true;
  }
  check();
  if (more) start();
}
/* 整流子なしは、力の向きが逆になる所で、行ったり来たりして止まる */
const settled = () => Force.settled(S, current(), mag());
/* 半回転した後：辺Aの●×が入れかわったことを、言葉でも出す（向きは計算から） */
function endHalf() {
  const h = S.half, mark = phi => Force.sideCurrent(phi, current(), true) > 0 ? '●' : '×';
  S.phi = h.to; S.half = null; S.halfMsg = `半回転した後：整流子で、辺Aの電流が ${mark(h.from)} から ${mark(h.to)} に入れかわった`;
}
function halt() { S.playing = false; S.omega = 0; S.stopped = true; }
function start() { if (!frame) frame = requestAnimationFrame(loop); }
function kick() { last = 0; if (still && mode() === 'swing') { S.th = Force.swingAngle(flowing(), mag()); S.vel = 0; drawSwing(); } else start(); }
function stopMotor() { S.playing = false; S.omega = 0; }

/* ---------- 文とキャラ ---------- */
const CHARA = { clip:['clip','なぎらと魔法使いB'], mage:['mage-b-kangaeru','魔法使いB'], fire:['fire','火の精霊'], point:['nagira-yubisashi','なぎら'], jishakun:['jishakun','ジシャクン'], ok:['nagira-ok','なぎら'] };
let talking = '';
function say(who, text) {
  const key = who + text; if (key === talking) return; talking = key;
  const [f, alt] = CHARA[who];
  $('chara').innerHTML = `<div class="imgs"><span class="ch"><img class="${f}" src="chara/${f}.webp" alt="${alt}"></span></div><p class="say">${text}</p>`;
}
const HAND = `<svg class="hand" viewBox="120 -12 850 424" role="img" aria-label="左手。親指が力、人さし指が磁界、手前に向けた中指が電流">
  <path d="M150 262Q230 262 300 240V372Q230 345 150 348Z" fill="#f6c9a0" stroke="#10233f" stroke-width="5" stroke-linejoin="round"/>
  <path d="M285 255Q295 205 360 200H455Q478 210 478 245V360Q470 385 430 388H350Q290 378 285 340Z" fill="#f6c9a0" stroke="#10233f" stroke-width="5" stroke-linejoin="round"/>
  ${[['M455 320H505', 40], ['M445 364H488', 34], ['M450 228H665', 52], ['M345 280Q305 228 325 135', 60], ['M458 278L378 345', 54]].map(([d, w]) => `<path d="${d}" fill="none" stroke="#10233f" stroke-width="${w+9}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#f6c9a0" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}
  <circle cx="378" cy="345" r="19" fill="#fbdcc0" stroke="#175783" stroke-width="7"/>
  <path d="M325 96V26" stroke="#a34004" stroke-width="14"/><path d="M325 2L305 34H345Z" fill="#a34004"/>
  <path d="M705 228H835" stroke="#0e6b4a" stroke-width="14"/><path d="M864 228L832 208V248Z" fill="#0e6b4a"/>
  <path d="M356 362L285 389" stroke="#175783" stroke-width="14"/><path d="M258 399L282 372L296 408Z" fill="#175783"/>
  <g font-size="60" font-weight="700"><text x="366" y="66" fill="#a34004">力（親指）</text><text x="520" y="166" fill="#0e6b4a">磁界（人さし指）</text><text x="555" y="380" fill="#175783">電流（中指）</text></g>
</svg>`;
const showHand = () => S.quiz && answered() && !!q().hand;
function talk() {
  if (showHand()) { if (talking !== 'hand') { talking = 'hand'; $('chara').innerHTML = `<div class="handfig">${HAND}<p>左手は<br>覚えなくてよい</p></div>`; } return; }
  if (inMission() && S.phase === 'ask') return say('mage', 'どうなると思う？ 予想をえらぼう');
  if (inMission() && S.phase === 'done') return say('ok', 'できた！');
  if (S.quiz) return q().ask === 'commutator' ? say('mage', '魔法じゃないのに、なぜ動く？') : say('point', '左手を当ててみよう');   // 左手は、手で向きを決める問題だけ
  if (S.mode === 'swing') {
    if (S.force && S.on) return say('jishakun', '力の向きは、電流と磁界の向きで決まるよ');
    return S.on ? say('fire', 'コイルの動きを見て！') : say('clip', 'ふれてないのに動いた？');
  }
  if (S.playing) return say('fire', 'コイルの動きを見て！');
  if (S.force) return say('jishakun', '力の向きは、電流と磁界の向きで決まるよ');
  say('mage', '魔法じゃないのに、なぜ動く？');
}
const TIP = {
  swing:'U字形磁石の間につるしたコイル。スイッチを入れると、どうなる？',
  motor:'モーターを軸の正面から見ている。コイルはどう回る？',
};
function note() {
  const m = mode();
  let h = m === 'swing' ? 'ふれ方の大きさや速さは、実物とちがう' : '<b>回転は実物より遅い</b>　● 手前に来る　× 奥へ行く';
  if (m === 'motor') h += (S.quiz || S.com) ? '<br>整流子：半分ずつに分かれたリング。左右のブラシは動かない' : '<br>整流子なし：切れ目のないリング2本。コイルの両はしは、つながったまま';
  if (S.view === 'lab' && !S.quiz) h += '<br><span class="lookhow">星：' + ['ブランコを動かす', '1回転させる', '整流子なしで回す'].map((s, i) => (store.d.look[i] ? '★' : '☆') + s).join(' ') + '</span>';
  $('note').innerHTML = h;
}
function render() {
  document.body.classList.toggle('in-dare', S.view === 'dare'); $('dare').hidden = S.view !== 'dare';
  if (S.view === 'dare') return DareUI.render();
  const Q = q();
  document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', !S.quiz && b.dataset.mode === S.mode));
  $('quizBtn').textContent = S.quiz ? '調べるへ' : '問題へ';
  const ms = inMission(), asking = ms && S.phase === 'ask', cleared = ms && S.phase === 'done';
  document.body.classList.toggle('at-home', S.view === 'home');
  document.body.classList.toggle('in-mission', ms);
  document.body.classList.toggle('mission-done', cleared);
  document.body.classList.toggle('show-hand', showHand());
  document.querySelector('.tabs').hidden = ms; $('quizBtn').hidden = ms;
  $('mission').hidden = !ms;
  /* できた後は、操作をたたんで、できた・理由を出す */
  $('lab').hidden = S.quiz || asking || cleared; $('quiz').hidden = !S.quiz; document.querySelector('.tools').hidden = S.quiz || asking;
  const sw = S.mode === 'swing';
  $('runTitle').textContent = sw ? 'スイッチ' : '回す';
  $('swBtn').hidden = !sw; $('motorRun').hidden = sw; $('comCard').hidden = sw; $('dotsBtn').hidden = !sw;
  /* ミッションでは、使うものだけ出す */
  const id = ms ? Mission.LIST[S.m].id : '';
  if (ms) $('comCard').hidden = id !== 'd';
  $('curCard2').hidden = $('magCard').hidden = id === 'd';
  document.querySelectorAll('.ampRow').forEach(e => e.hidden = id === 'b');
  $('swBtn').textContent = S.on ? '切る' : '入れる'; $('swBtn').setAttribute('aria-pressed', S.on);
  $('playBtn').textContent = S.playing ? '止める' : '続けて回す';
  $('halfBtn').hidden = S.view !== 'lab' || !S.com; $('motorRun').classList.toggle('four', !$('halfBtn').hidden);
  document.querySelectorAll('[data-amp]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.amp === S.amp));
  document.querySelectorAll('[data-com]').forEach(b => b.setAttribute('aria-pressed', !!+b.dataset.com === S.com));
  $('forceBtn').setAttribute('aria-pressed', S.force); $('forceBtn').textContent = S.force ? '力の矢印をかくす' : '力の矢印を見る';
  $('dotsBtn').setAttribute('aria-pressed', S.dots);
  $('tip').textContent = Q ? Q.text : !sw && S.stopped ? '力の向きが逆になって、行ったり来たりして止まった' : !sw && S.halfMsg ? S.halfMsg : TIP[S.mode] + (sw && S.force && !S.on ? '（力の矢印は、スイッチを入れると出る）' : '');
  if (ms) renderMission();
  if (Q) renderQuiz(Q);
  note(); talk(); draw();
  check();
}
function renderQuiz(Q) {
  const picked = S.picked[S.q], ans = Quiz.answer(Q), done = picked !== undefined;
  $('qNo').textContent = `問題 ${S.q+1}／${Quiz.LIST.length}`;
  $('qNums').innerHTML = Quiz.LIST.map((x, i) => `<button data-qn="${i}" aria-pressed="${i === S.q}" aria-label="問題${i+1}${store.d.q[i] ? ' 星あり' : ''}">${i+1}<i>${store.d.q[i] ? '★' : '☆'}</i></button>`).join('');
  $('choices').className = 'choices two' + (Q.choices.length > 2 ? ' n3' : '');
  $('choices').innerHTML = Q.choices.map(([v, label]) => `<button data-pick="${v}" ${done ? 'disabled' : ''} class="${done && v === ans ? 'ok' : done && v === picked ? 'ng' : ''}">${label}</button>`).join('');
  const right = Quiz.LIST.filter((x, i) => store.d.q[i] || S.picked[i] === Quiz.answer(x)).length;   // 前に正解した問題も入れる
  $('result').innerHTML = !done ? '' : `<p class="verdict">${picked === ans ? '⭕ 正解！' : '✕ おしい。緑が正しい答え'}${S.q === Quiz.LIST.length-1 ? `<br>${Quiz.LIST.length}問中 ${right}問 正解` : ''}</p><p>${Q.why}</p>
    <div class="after">${picked !== ans ? '<button class="act retry" id="qRetry">もう一度</button>' : ''}<button class="act" id="qDemo">${S.demo ? '動きを止める' : '動かして確かめる'}</button>
    <button class="act" id="qNext">${S.q < Quiz.LIST.length-1 ? '次の問題 ▶' : 'はじめから'}</button></div>`;
}

/* ---------- 操作 ---------- */
/* 画面を切りかえる時は、動きを止めて、はじめの形にもどす */
function reset() { S.half = null; S.halfMsg = ''; S.stopped = false; S.playing = false; S.demo = false; S.th = S.vel = S.phi = S.omega = S.turn0 = 0; lastSide = 0; $('desk').innerHTML = ''; }
document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { closeOverlay(); S.quiz = false; S.mode = b.dataset.mode; S.on = false; S.force = false; reset(); Sound.play('tap'); render(); }));
$('quizBtn').addEventListener('click', () => { Sound.play('tap'); if (!S.quiz) return openQuiz(); closeOverlay(); S.quiz = false; S.view = 'lab'; S.on = false; S.force = false; reset(); render(); });
const changed = () => { S.stopped = false; S.half = null; S.halfMsg = ''; Sound.play('sw'); render(); kick(); };
/* 力の向きが変わる操作の後は、回った数を0から数え直す */
const rebase = () => { S.turn0 = S.phi; lastSide = 0; };
$('swBtn').addEventListener('click', () => { S.on = !S.on; changed(); });
$('flipBtn').addEventListener('click', () => { S.dir = -S.dir; rebase(); changed(); });
$('magBtn').addEventListener('click', () => { S.mag = -S.mag; rebase(); changed(); });
document.querySelectorAll('[data-amp]').forEach(b => b.addEventListener('click', () => { S.amp = +b.dataset.amp; changed(); }));
document.querySelectorAll('[data-com]').forEach(b => b.addEventListener('click', () => { S.com = !!+b.dataset.com; reset(); changed(); }));
$('forceBtn').addEventListener('click', () => { S.force = !S.force; Sound.play('tap'); render(); });
$('dotsBtn').addEventListener('click', () => { S.dots = !S.dots; Sound.play('tap'); render(); });
$('stepBtn').addEventListener('click', () => {
  S.playing = false; S.half = null; S.halfMsg = ''; unstick(); const s = Force.step({ phi:S.phi, omega:S.omega }, current(), mag(), S.com); S.phi = s.phi; S.omega = s.omega; S.stopped = false; if (!S.com && settled()) halt(); Sound.play('snap'); S.stepping = true; render(); S.stepping = false;
});
$('playBtn').addEventListener('click', () => { S.stopped = false; S.half = null; S.halfMsg = ''; S.playing = !S.playing; if (!S.playing) stopMotor(); else unstick(); Sound.play('sw'); render(); kick(); });
/* 力が0の所でぴったり止まっている時は、指で少し回したことにする（整流子のすき間／整流子なしの不安定な位置） */
function unstick() {
  if (!S.com) Force.nudge(S, current(), mag());
  else if (!S.omega && !Force.sideCurrent(S.phi, 1, true)) S.phi += Math.sign(current()*mag())*0.2;
}
$('halfBtn').addEventListener('click', () => {
  if (S.half) return;
  S.playing = false; S.omega = 0; S.halfMsg = ''; S.half = { from:S.phi, to:Force.halfTarget(S.phi, current(), mag()), t:0 };
  Sound.play('snap');
  if (still) { S.stepping = true; S.phi = S.half.to; drawMotor(); S.stepping = false; endHalf(); render(); return; }
  render(); kick();
});
$('resetBtn').addEventListener('click', () => { reset(); Sound.play('undo'); render(); });
$('quiz').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.qn !== undefined) { closeOverlay(); S.q = +b.dataset.qn; reset(); Sound.play('tap'); render(); return; }
  if (b.dataset.pick) {
    const ok = b.dataset.pick === Quiz.answer(q()), before = progress();
    S.picked[S.q] = b.dataset.pick; if (ok) { store.d.q[S.q] = true; store.save(); }
    Sound.play(ok ? 'ok' : 'ng'); render(); celebrate(before);
    return;
  }
  if (b.id !== 'qDemo') closeOverlay();
  if (b.id === 'qRetry') { delete S.picked[S.q]; reset(); Sound.play('tap'); render(); return; }
  if (b.id === 'qDemo') { S.demo = !S.demo; if (!S.demo) { stopMotor(); S.th = S.vel = S.phi = 0; } else if (q().type === 'motor') { S.playing = true; S.phi = q().phi; S.omega = 0; } render(); kick(); }
  else if (b.id === 'qNext') { if (S.q < Quiz.LIST.length-1) S.q++; else { S.q = 0; S.picked = {}; } reset(); render(); }
});
const soundLabel = () => document.querySelectorAll('[data-sound]').forEach(b => b.textContent = Sound.on ? '🔊 音あり' : '🔇 音なし');
document.querySelectorAll('[data-sound]').forEach(b => b.addEventListener('click', () => { Sound.toggle(); soundLabel(); })); soundLabel();

/* ---------- 入口（ホーム）と星 ---------- */
const TOTAL = { look:3, mission:Mission.LIST.length*2, quiz:Quiz.LIST.length };
const count = k => k === 'mission' ? Mission.LIST.reduce((n, x, i) => n + Mission.stars(store.d.m[i]), 0)
  : (k === 'look' ? store.d.look : store.d.q).filter(Boolean).length;
function goHome() {
  closeOverlay(); if (typeof DareUI !== 'undefined') { DareUI.stop(); document.querySelector('[data-record]').textContent = DareUI.homeText(); } S.view = 'home'; S.quiz = false; S.on = false; S.force = false; reset();
  Object.keys(TOTAL).forEach(k => document.querySelector(`[data-stars="${k}"]`).innerHTML = Array.from({ length:TOTAL[k] }, (_, i) => i < count(k) ? '★' : '<i>☆</i>').join(''));
  render();
}
$('homeBtn').addEventListener('click', () => { Sound.play('tap'); goHome(); });
function openLab() { closeOverlay(); S.view = 'lab'; S.quiz = false; S.on = false; S.force = false; S.dir = 1; S.mag = 1; S.amp = 1; S.com = true; S.mode = 'swing'; reset(); render(); }
function openQuiz() {
  closeOverlay(); S.view = 'quiz'; S.quiz = true; S.picked = {};
  const n = Quiz.LIST.findIndex((x, i) => !store.d.q[i]); S.q = n < 0 ? 0 : n;   // まだ星のない問題から
  reset(); render();
}
/* 全部の星を消す（共用のiPadで、次のクラスの前に）。1回では消えないように、聞いてから */
$('eraseBtn').addEventListener('click', () => {
  Sound.play('tap');
  overlay('<h2>星を全部消す？</h2><p>この端末の、モーターラボの星と、挑戦の記録が消えます。</p><button class="go del" data-close="erase">消す</button><button class="go" data-close="">やめる</button>');
});
document.querySelector('.cards').addEventListener('click', e => {
  const b = e.target.closest('[data-go]'); if (!b) return; Sound.play('tap');
  if (b.dataset.go === 'dare') DareUI.open(); else if (b.dataset.go === 'lab') openLab(); else if (b.dataset.go === 'quiz') openQuiz();
  else { const n = Mission.LIST.findIndex((x, i) => !(store.d.m[i] && store.d.m[i].done)); openMission(n < 0 ? 0 : n); }
});

/* ---------- ミッション ---------- */
let clearTimer = 0;
function openMission(i) {
  closeOverlay(); S.view = 'mission'; S.quiz = false; S.m = i; S.phase = 'ask'; S.pred = null; S.force = false; S.dots = true;
  Object.assign(S, Mission.START); S.mode = Mission.LIST[i].mode; reset(); render();
}
const starText = n => '★'.repeat(n) + '<i>' + '☆'.repeat(2 - n) + '</i>';
const predLabel = () => Mission.LIST[S.m].choices.find(c => c[0] === S.pred)[1];
function renderMission() {
  const M = Mission.LIST[S.m], hit = S.pred !== null && M.hit(S.pred);
  $('mnums').innerHTML = Mission.LIST.map((x, i) => `<button data-m="${i}" aria-pressed="${i === S.m}" aria-label="ミッション${i+1} ${x.name}"><span class="mname"><b>${i+1}</b> ${x.name}</span><span class="stars">${starText(Mission.stars(store.d.m[i]))}</span></button>`).join('');
  $('mbody').innerHTML = S.phase === 'ask'
    ? `<h2>予想しよう</h2><p class="ask">${M.ask}</p><div class="preds">${M.choices.map(([v, label]) => `<button data-pred="${v}">${label}</button>`).join('')}</div>`
    : `<p class="goal">予想：<b>${predLabel()}</b></p>` + (S.phase !== 'done' ? '' : `<p class="verdict">★ できた！${hit ? '<br>★ 予想も当たり！' : ''}</p><p class="why">${hit ? '' : '予想はちがったけれど、たしかめて分かった。'}${M.why}</p>
      <div class="after"><button class="act" id="mAgain">もう一度</button><button class="act" id="mNext">${S.m < Mission.LIST.length-1 ? '次のミッション ▶' : 'ホームへ'}</button></div>`);
  $('tip').textContent = 'めあて：' + M.goal;
}
function nextMission() { if (S.m < Mission.LIST.length-1) openMission(S.m+1); else goHome(); }
$('mission').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; Sound.play('tap');
  if (b.dataset.m !== undefined) openMission(+b.dataset.m);
  else if (b.dataset.pred) { S.pred = b.dataset.pred; S.phase = 'run'; render(); }
  else if (b.id === 'mAgain') openMission(S.m); else if (b.id === 'mNext') nextMission();
});
/* 画面の状態を見て、「できた」と、しらべるの星を決める */
function check() {
  if (S.view === 'lab') {
    let got = -1;
    if (S.mode === 'swing' && S.on && Math.abs(S.th) > 0.06) got = 0;
    if (S.mode === 'motor' && S.com && Math.abs(turned()) >= 2*Math.PI - 1e-6) got = 1;
    if (S.mode === 'motor' && !S.com && S.stopped) got = 2;
    if (got >= 0 && !store.d.look[got]) { const before = progress(); store.d.look[got] = true; store.save(); note(); celebrate(before); }
    return;
  }
  if (!inMission() || S.phase !== 'run') return;
  const M = Mission.LIST[S.m];
  if (!M.done({ mode:S.mode, on:S.on, dir:S.dir, amp:S.amp, mag:S.mag, com:S.com, th:S.th, turned:turned(), stopped:S.stopped })) return;
  const before = progress();
  S.phase = 'done'; store.d.m[S.m] = Mission.record(store.d.m[S.m], M.hit(S.pred)); store.save();
  Sound.play('clear'); confetti(2);
  render();                                                          // 図とめあては残して、右の欄に出す
  celebrate(before);                                                  // 窓は、全部そろった時だけ
}
const allDone = () => Mission.LIST.every((x, i) => store.d.m[i] && store.d.m[i].done);

/* ---------- クリアの画面と紙ふぶき（磁界ラボと同じ見せ方） ---------- */
function overlay(html) { const o = $('overlay'); o.innerHTML = `<div class="win" role="dialog" aria-modal="true">${html}</div>`; o.hidden = false; }
function closeOverlay() { clearTimeout(clearTimer); $('overlay').hidden = true; }
/* 全部そろった時の窓：最後の答えの3秒後。その前に別の画面や番号へ移ったら出さない（closeOverlay が止める） */
const progress = () => ({ full:Object.keys(TOTAL).every(k => count(k) === TOTAL[k]), mission:allDone(), quiz:count('quiz') === TOTAL.quiz });
function celebrate(before) {
  const now = progress(), kind = ['full', 'mission', 'quiz'].find(k => now[k] && !before[k]);
  if (!kind) return;
  clearTimeout(clearTimer); clearTimer = setTimeout(() => showClear(kind), 3000);
}
function showClear(kind) {
  Sound.play('clear'); confetti(2);
  const title = { full:'モーターラボ 完全クリア！', mission:'ミッション クリア！', quiz:'もんだい ぜんぶ正解！' }[kind];
  overlay(`<div class="medal">🏅</div><h2>${title}</h2>
    <div class="party"><img src="chara/mage-b-kangaeru.webp" alt="魔法使いB"><img src="chara/nagira-ok.webp" alt="なぎら"></div>
    <button class="go" data-close="">このまま見る</button><button class="go" data-close="home">ホームへ</button>`);
}
$('overlay').addEventListener('click', e => {
  const b = e.target.closest('[data-close]');
  if (b) { closeOverlay(); if (b.dataset.close === 'erase') { store.d = { look:[], m:[], q:[] }; store.save(); DareUI.clear(); S.picked = {}; Sound.play('undo'); goHome(); } else if (b.dataset.close === 'home') goHome(); } else if (e.target === $('overlay')) closeOverlay();
});
function confetti(rounds = 1) {
  if (still) return;
  const cv = $('confetti'), g = cv.getContext('2d'), w = cv.width = innerWidth, h = cv.height = innerHeight;
  const bits = Array.from({ length:100*rounds }, () => ({ x:w/2+(Math.random()-.5)*200, y:h*0.45, vx:(Math.random()-.5)*16, vy:-Math.random()*16-4, r:Math.random()*7+5, c:['#FFD45C','#5B7CFA','#2FD39A','#FF5A6E','#fff'][Math.random()*5|0], a:Math.random()*6 }));
  const t0 = performance.now();
  (function step(now) {
    g.clearRect(0, 0, w, h); if (now - t0 > 2000) return;
    bits.forEach(b => { b.vy += 0.45; b.vx *= 0.98; b.x += b.vx; b.y += b.vy; b.a += 0.2; g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.fillStyle = b.c; g.fillRect(-b.r/2, -b.r/4, b.r, b.r/2); g.restore(); });
    requestAnimationFrame(step);
  })(t0);
}

/* 確認用：#m=motor&on=1&force=1&com=0&dir=-1&mag=-1&amp=2&phi=30、#quiz=2&pick=ア */
{ const h = new URLSearchParams(location.hash.slice(1)), num = k => h.get(k) !== null ? +h.get(k) : null;
  if (h.get('m')) S.mode = h.get('m');
  if (num('dir') !== null) S.dir = num('dir'); if (num('mag') !== null) S.mag = num('mag'); if (num('amp') !== null) S.amp = num('amp');
  if (num('on')) { S.on = true; S.th = Force.swingAngle(S.dir*S.amp, S.mag); }
  if (num('force')) S.force = true; if (num('com') !== null) S.com = !!num('com');
  if (num('phi') !== null) S.phi = num('phi')*Math.PI/180;
  if (num('quiz')) { S.quiz = true; S.q = num('quiz')-1; if (h.get('pick')) S.picked[S.q] = h.get('pick'); }
  if ([...h.keys()].length) S.view = S.quiz ? 'quiz' : 'lab';      // #つきは、入口を飛ばす
}
if (S.view === 'home') goHome(); else render();
portrait.addEventListener('change', render);
