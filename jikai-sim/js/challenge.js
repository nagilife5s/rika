'use strict';
/* 挑戦「かくされた電流を見ぬけ」の出題と判定。答えも「決められるか」も、磁界の計算（field.js）から出す。
   出題 p = { kind:'wire'|'coil'|'pair', mode:'free'|'coil', cur:導線の列 [{x,y,i}] か コイルの電流 ±1, max:方位磁針の数 } */
const Challenge = (() => {
  const F = typeof module !== 'undefined' ? require('./field.js') : Field;
  const LEVELS = ['やさしい', 'ふつう', 'むずかしい'];
  const TOL = 25*Math.PI/180;          // 針の向きの差が、これより小さいと、目で見分けられないとする
  const UP = 2;                        // 続けてこの回数当てると、上のむずかしさへ

  const wirePool = [], coilPool = [], pairPool = [];
  for (const x of [-150,-75,0,75,150]) for (const y of [-40,0,40]) for (const i of [1,-1]) wirePool.push({ kind:'wire', mode:'free', cur:[{ x, y, i }] });
  for (const i of [1,-1]) coilPool.push({ kind:'coil', mode:'coil', cur:i });
  for (const [ax, ay, bx, by] of [[-80,0,80,0], [-120,0,120,0], [-100,-40,100,40], [-100,40,100,-40], [-140,0,60,0], [-60,0,140,0]])
    for (const i of [1,-1]) for (const j of [1,-1]) pairPool.push({ kind:'pair', mode:'free', cur:[{ x:ax, y:ay, i }, { x:bx, y:by, i:j }] });

  const maxOf = (level, kind) => level === 0 ? 3 : level === 1 ? 2 : kind === 'coil' ? 1 : 2;
  const poolsOf = level => level === 0 ? [wirePool] : level === 1 ? [wirePool, coilPool] : [pairPool, coilPool];
  const key = p => p.kind + JSON.stringify(p.cur);

  /* 前と同じ出題は出さない。コイルは2通りしかないので、続けて出さない */
  function next(level, prev, rnd=Math.random) {
    const pools = poolsOf(level);
    const pool = pools.length > 1 && !(prev && prev.kind === 'coil') && rnd() < .4 ? pools[1] : pools[0];
    const list = pool.filter(p => !prev || key(p) !== key(prev));
    const p = list[Math.floor(rnd()*list.length)];
    return { ...p, max:maxOf(level, p.kind) };
  }

  /* 考えられる電流の向き。コイルは2通り、導線2本は4通り */
  function hyps(p) {
    if (p.kind === 'coil') return [1, -1];
    return p.cur.reduce((list, w) => list.flatMap(h => [1, -1].map(i => h.concat({ x:w.x, y:w.y, i }))), [[]]);
  }
  const reading = (p, cur, [x, y]) => F.angle(p.mode, cur, x, y);
  const same = (a, b) => a === null || b === null ? a === b : Math.abs(Math.atan2(Math.sin(a-b), Math.cos(a-b))) < TOL;
  /* 置いた針の向きに合う電流の向き。1つにしぼれたら、決められる */
  const candidates = (p, comps) => hyps(p).filter(h => comps.every(q => same(reading(p, h, q), reading(p, p.cur, q))));
  const decided = (p, comps) => comps.length > 0 && candidates(p, comps).length === 1;

  /* 電流の向きの答え方。コイルは左はしの極 ['N']、導線は1本ごとに ['手前','奥']。磁界の計算から出す */
  function answerOf(p, cur) {
    if (p.kind === 'coil') return [F.poles(cur).N[0] < 0 ? 'N' : 'S'];
    return cur.map(w => F.field('free', cur, w.x+8, w.y)[1] < 0 ? '手前' : '奥');   // すぐ右で上向きなら、左回り＝手前
  }
  const truth = p => answerOf(p, p.cur);
  const correct = (p, ans) => truth(p).join() === ans.join();
  const curFor = (p, ans) => hyps(p).find(h => answerOf(p, h).join() === ans.join());

  /* 答え合わせの理由（1文） */
  function reason(p) {
    if (p.kind === 'coil') {
      const right = F.field('coil', p.cur, 0, 0)[0] > 0;
      return `コイルの中の磁界が${right ? '右' : '左'}向きだから、磁界が出ていく${right ? '右' : '左'}はしがN極。`;
    }
    if (p.kind === 'pair') return '針の向きは、2本の導線の磁界を足した向き（近い導線ほど強い）。';
    const front = truth(p)[0] === '手前';
    return `磁界が${front ? '反時計回り' : '時計回り'}だから、右ねじの法則で電流は${front ? '手前に来る' : '奥へ行く'}。`;
  }

  /* 記録。level:いま遊ぶむずかしさ、streak:続けて当てた数、best:当てた時に使った針のいちばん少ない数 */
  const blank = () => ({ level:0, streak:0, best:[null,null,null] });
  function load(text) {
    const r = blank();
    try {
      const d = JSON.parse(text);
      if (LEVELS[d.level]) r.level = d.level;
      if (d.streak > 0) r.streak = Math.floor(d.streak);
      r.best = r.best.map((_, i) => d.best && d.best[i] > 0 ? d.best[i] : null);
    } catch (e) {}
    return r;
  }
  /* 1回の結果を記録に入れる。まちがえても下がらない */
  function score(rec, level, ok, used) {
    const best = rec.best.slice();
    let streak = ok ? (level === rec.level ? rec.streak : 0) + 1 : 0, to = level, up = false, record = false;
    if (ok && (best[level] === null || used < best[level])) { best[level] = used; record = true; }
    if (streak >= UP && level < LEVELS.length-1) { to = level+1; streak = 0; up = true; }
    return { rec:{ level:to, streak, best }, up, record };
  }

  return { LEVELS, TOL, UP, wirePool, coilPool, pairPool, maxOf, key, next, hyps, reading, candidates, decided, answerOf, truth, correct, curFor, reason, blank, load, score };
})();
if (typeof module !== 'undefined') module.exports = Challenge;
