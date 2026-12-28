'use strict';
/* 挑戦「整流子になろう」の決まり。整流子のないコイルの電流を、生徒が自分で切りかえて回す。
   力・回る向き・止まる位置は、すべて Force（force.js）の計算から決める。ここに力の式は書かない。 */
const Dare = (() => {
  const F = typeof module !== 'undefined' ? require('./force.js') : Force;
  const LEVELS = [
    { name:'やさしい', speed:0.75, goal:6,  marks:true,  force:true,  note:'ゆっくり。切りかえる所に目印' },
    { name:'ふつう',   speed:1,    goal:10, marks:false, force:true,  note:'目印なし' },
    { name:'むずかしい', speed:1.2, goal:12, marks:false, force:false, note:'少し速い。力の矢印なし' },
  ];
  const MISSES = 3;                  // まちがい3回で、1回の挑戦は終わり
  const BACK = 0.3;                  // いちばん進んだ所から、これ以上もどったら「まちがい」（ラジアン）
  const NEAR = 25*Math.PI/180;       // 「ぴったり」と言う幅（力の矢印の位置から左右）
  const PUSH = 0.2;                  // 止まる位置からは、指で少し押す
  const STEP = Math.PI/6;            // 1こま（動きをへらす設定の時）

  /* 出題：まわす向き dir（＋は反時計回り）、磁石 mag、はじめに辺Aがある位置 side（＋は上） */
  const ALL = [];
  for (const dir of [1, -1]) for (const mag of [1, -1]) for (const side of [1, -1]) ALL.push({ dir, mag, side });
  /* 前と、まわす向きか磁石の向きが必ずちがう出題 */
  const makePuzzle = (prev, rnd = Math.random) => {
    const list = ALL.filter(p => !prev || p.dir !== prev.dir || p.mag !== prev.mag);
    return { ...list[Math.floor(rnd()*list.length) % list.length] };
  };
  /* 止まる位置：いまの電流で、安定している横向き（辺Aが上か下） */
  const restPhi = (cur, mag) => F.stable(Math.PI/2, cur, mag) ? Math.PI/2 : -Math.PI/2;
  function create(puz, level) {
    const phi = puz.side*Math.PI/2, cur = F.stable(phi, 1, puz.mag) ? 1 : -1;   // 力がつり合って止まっている
    return { puz, level, phi, cur, mag:puz.mag, omega:0, start:phi, far:0, banked:0, misses:0, phase:'ready', pressedAt:null, reason:'', acc:0 };
  }
  const progress = s => (s.phi - s.start)*s.puz.dir;                  // 目ざす向きに進んだ角度
  const halves = s => s.banked + Math.floor(s.far/Math.PI + 1e-6);    // 回った数（半回転が1）
  const goalHalves = s => LEVELS[s.level].goal*2;
  const helps = (s, phi = s.phi) => F.motor(phi, s.cur, s.mag, false).torque*s.puz.dir > 0;
  const nearLevel = s => Math.abs(Math.cos(s.phi)) < Math.sin(NEAR);

  /* 切りかえボタン。返り値：'start'・'good'（ぴったり）・'late'（おそいけど間に合った）・'early'（逆向きの力になった）・null */
  function press(s, still = false) {
    if (s.phase !== 'ready' && s.phase !== 'run') return null;
    s.cur = -s.cur; s.pressedAt = progress(s);
    if (s.phase === 'ready') {
      s.phase = 'run';
      if (!still) s.phi += PUSH*s.puz.dir;
      return 'start';
    }
    if (nearLevel(s)) return 'good';
    return helps(s) ? 'late' : 'early';
  }
  /* まちがいの理由：いまの半回転に入ってから切りかえた→早すぎ、切りかえていない→切りかえなかった */
  function fail(s) {
    const from = Math.floor(s.far/Math.PI + 1e-6)*Math.PI;
    s.reason = s.pressedAt !== null && s.pressedAt > from + 0.01 ? 'early' : 'late';
    s.misses++; s.omega = 0;
    s.phase = s.misses >= MISSES ? 'end' : 'miss';
  }
  const REASON = {
    late:'半回転しても電流の向きがそのままだったので、力が逆向きになった。',
    early:'半回転する前に切りかえたので、力が逆向きになった。',
  };
  function moved(s) {
    s.far = Math.max(s.far, progress(s));
    if (halves(s) >= goalHalves(s)) { s.phase = 'end'; s.omega = 0; return true; }
    return false;
  }
  /* sec 秒進める（画面のこま数が違っても、同じ速さ） */
  function tick(s, sec) {
    if (s.phase !== 'run') return s;
    s.acc += sec*LEVELS[s.level].speed;
    while (s.acc >= 0.01 && s.phase === 'run') {
      s.acc -= 0.01;
      F.advance(s, 0.01, s.cur, s.mag, false);
      if (moved(s)) break;
      if (s.far - progress(s) > BACK || (F.settled(s, s.cur, s.mag) && !helps(s) && s.far > 0.25)) fail(s);
    }
    return s;
  }
  /* 1こま進む（動きをへらす設定）。こまの中ほどで力が進む向きなら進む。逆なら1こま戻って「まちがい」 */
  function step(s) {
    if (s.phase !== 'run') return s;
    if (helps(s, s.phi + s.puz.dir*STEP/2)) { s.phi += s.puz.dir*STEP; moved(s); }
    else { s.phi -= s.puz.dir*STEP; fail(s); }
    return s;
  }
  /* まちがいの後：回った数はそのままで、止まる位置から */
  function resume(s) {
    if (s.phase !== 'miss') return s;
    s.banked = halves(s); s.phi = s.start = restPhi(s.cur, s.mag); s.far = 0; s.omega = 0; s.acc = 0; s.pressedAt = null; s.reason = ''; s.phase = 'ready';
    return s;
  }
  const won = s => halves(s) >= goalHalves(s);
  const nextLevel = (level, win) => win ? Math.min(LEVELS.length-1, level+1) : level;
  /* 記録：回った数が多いほどよい。同じなら、まちがいが少ないほどよい。1回転できてから残す */
  const better = (old, now) => now.h >= 2 && (!old || now.h > old.h || (now.h === old.h && now.m < old.m));
  const turnsText = h => Math.floor(h/2) + '回' + (h % 2 ? '半' : '');

  return { LEVELS, MISSES, NEAR, ALL, REASON, makePuzzle, create, press, tick, step, resume, progress, halves, goalHalves, helps, won, nextLevel, better, turnsText, restPhi };
})();
if (typeof module !== 'undefined') module.exports = Dare;
