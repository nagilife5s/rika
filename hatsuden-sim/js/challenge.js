'use strict';
/* 「挑戦：ハツデンキを光らせろ」の出題・判定・記録。針の向きと大きさは、Physics の起電力だけから決める */
const Challenge = (() => {
  const P = typeof module !== 'undefined' ? require('./physics.js') : Physics;
  const N = 3;                                        // 1回で、ねらいは3つ
  const LEVELS = [['easy', 'やさしい', '向きをねらう'], ['normal', 'ふつう', '向きと大きさ'], ['hard', 'むずかしい', '使えない物がある・続けてふる']];
  const OPTS = { pole:['N','S'], motion:['in','out','stop'], speed:['slow','fast'], turns:[250,500] };
  const LABEL = { N:'N極', S:'S極', in:'入れる', out:'出す', stop:'止めたまま', slow:'ゆっくり', fast:'速く', 250:'250回', 500:'500回' };

  /* 1回の動きで、針がいちばん大きくふれる角度（右が＋）。止めたままは、同じ計算で 0 になる */
  const cache = {};
  function peak(pole, motion, speed, turns) {
    const key = pole + motion + speed + turns;
    if (key in cache) return cache[key];
    const T = P.AUTO[speed], dt = 1/240;
    const y = motion === 'in' ? s => P.autoIn(s, T) : motion === 'out' ? s => P.autoOut(s, T) : () => P.TRAVEL.bottom;
    let m = 0;
    for (let s = 0; s < T; s += dt) { const d = P.needle(P.emf(y(s), y(s+dt), dt, turns, pole)); if (Math.abs(d) > Math.abs(m)) m = d; }
    return cache[key] = m;
  }
  const dirOf = deg => P.galvo(Math.abs(deg) < 0.5 ? 0 : deg);
  const refDeg = ref => Math.abs(peak('N', 'in', ref.speed, ref.turns));

  /* その出題で選べる物。lock にある行は、それしか使えない */
  const allowed = target => Object.fromEntries(Object.entries(OPTS).map(([k, v]) => [k, target.lock[k] || v]));
  /* 続けてふらせる時の2回目：入れた後は、もう入れられない（出した後も同じ） */
  const next = first => first === 'in' ? ['out','stop'] : ['in','stop'];

  function judge(target, a) {
    const motions = target.kind === 'seq' ? [a.motion, a.motion2] : [a.motion];
    const degs = motions.map(m => peak(a.pole, m, a.speed, a.turns)), dirs = degs.map(dirOf);
    const dirOk = dirs.every((d, i) => d === target.wants[i]);
    let sizeOk = true;
    if (target.size) { const got = Math.abs(degs[0]), ref = refDeg(target.ref); sizeOk = target.size === 'big' ? got > ref*1.1 : got < ref*0.9; }
    return { ok:dirOk && sizeOk, dirOk, sizeOk, degs, dirs };
  }
  /* 当たりの組み合わせを、ぜんぶ出す（1つもない出題は作らない） */
  function answers(target) {
    const o = allowed(target), list = [];
    for (const pole of o.pole) for (const motion of o.motion) for (const speed of o.speed) for (const turns of o.turns) {
      const a = { pole, motion, speed, turns };
      if (target.kind !== 'seq') { if (judge(target, a).ok) list.push(a); }
      else if (motion !== 'stop') for (const motion2 of next(motion)) if (judge(target, { ...a, motion2 }).ok) list.push({ ...a, motion2 });
    }
    return list;
  }

  const keyOf = t => JSON.stringify([t.kind, t.wants, t.size, t.ref, t.lock]);
  const pick = (list, rng) => list[Math.floor(rng()*list.length)];
  const REFS = [{ speed:'slow', turns:250 }, { speed:'fast', turns:250 }, { speed:'slow', turns:500 }, { speed:'fast', turns:500 }];
  const LOCKS = [{ pole:['S'] }, { pole:['N'] }, { speed:['slow'] }, { speed:['fast'] }, { turns:[250] }, { turns:[500] }, { motion:['in','stop'] }, { motion:['out','stop'] }];
  function draft(level, rng, zeroOk) {
    const dir = pick(['右','左'], rng), t = { kind:'one', wants:[dir], size:null, ref:null, lock:{} };
    if (level === 'easy') t.lock = { speed:['fast'], turns:[250] };       // 向きだけ
    if (level !== 'hard' && zeroOk && rng() < 0.18) { t.wants = ['ふれない']; return t; }
    if (level === 'easy') return t;
    if (level === 'hard' && rng() < 0.45) {
      return { kind:'seq', wants:pick([['右','左'], ['左','右'], ['右','ふれない'], ['左','ふれない']], rng), size:null, ref:null, lock:{ speed:['fast'], turns:[250] } };
    }
    if (level === 'hard') t.lock = { ...pick(LOCKS, rng) };
    t.size = pick(['big','small'], rng); t.ref = { ...pick(REFS, rng) };
    return t;
  }
  /* 出題。prev（前の出題）と同じ物は出さない。zeroOk＝「針を0のまま」を出してよいか */
  function make(level, prev=null, rng=Math.random, zeroOk=true) {
    for (let n = 0; n < 500; n++) {
      const t = draft(level, rng, zeroOk && !(prev && prev.wants[0] === 'ふれない'));
      if (prev && keyOf(t) === keyOf(prev)) continue;
      if (answers(t).length) return t;
    }
    throw new Error('出題を作れない');
  }

  /* ねらいの文 */
  const word = d => d === 'ふれない' ? '針を0のまま' : d;
  function goalText(t) {
    if (t.kind === 'seq') return `${t.wants[0]}→${t.wants[1] === 'ふれない' ? '0' : t.wants[1]} と、続けてふらせてみな！`;
    if (t.wants[0] === 'ふれない') return '針を0のままにしてみな！';
    return `${t.wants[0]}に${t.size ? `、前より${t.size === 'big' ? '大きく' : '小さく'}` : ''}ふらせてみな！`;
  }
  function lockText(t, level) {
    if (level !== 'hard') return '';
    const l = t.lock;
    if (t.kind === 'seq') return '1本の磁石で、2回動かす';
    if (l.pole) return `${LABEL[l.pole[0]]}しか使えない`;
    if (l.speed) return `速さは「${LABEL[l.speed[0]]}」だけ`;
    if (l.turns) return `コイルは${LABEL[l.turns[0]]}だけ`;
    if (l.motion) return `「${LABEL[l.motion[0] === 'in' ? 'out' : 'in']}」は使えない`;
    return '';
  }

  /* きいたことを1つだけ。まちがいは、いちばん近い当たりとのちがい。当たりは、ねらいに近づけた物 */
  const STOPPED = '磁石が止まると、電流は流れない';
  const BACK = '入れる時と出す時は、向きが逆になる';
  const sizeWhy = (k, up) => k === 'speed' ? (up ? '速く動かすほど、大きくふれる' : 'ゆっくり動かすと、小さくふれる') : (up ? '巻数が多いほど、大きくふれる' : '巻数が少ないと、小さくふれる');
  function explain(t, a) {
    const r = judge(t, a);
    if (!r.ok) {
      const diff = b => ['pole','motion','motion2','speed','turns'].filter(k => b[k] !== a[k]);
      const near = answers(t).sort((x, y) => diff(x).length - diff(y).length)[0];
      const d = diff(near);
      if (!r.dirOk) {
        if (t.wants[0] === 'ふれない' || (t.kind === 'seq' && r.dirs[0] === t.wants[0] && t.wants[1] === 'ふれない')) return STOPPED;
        if (a.motion === 'stop') return '磁石を動かすと、電流が流れる';
        if (t.kind === 'seq' && r.dirs[0] === t.wants[0]) return BACK;
        if (d.includes('pole')) return '極を逆にすると、向きが逆になる';
        return '動きを逆にすると、向きが逆になる';
      }
      const k = d.includes('speed') ? 'speed' : 'turns';
      return sizeWhy(k, t.size === 'big');
    }
    if (t.kind === 'seq') return t.wants[1] === 'ふれない' ? STOPPED : BACK;
    if (t.wants[0] === 'ふれない') return STOPPED;
    if (t.size) {
      const up = t.size === 'big';
      const k = a.speed !== t.ref.speed && (a.speed === 'fast') === up ? 'speed' : 'turns';
      return sizeWhy(k, up);
    }
    if (a.pole === 'S') return a.motion === 'in' ? '極を逆にすると、向きが逆になる' : '極も動きも逆だと、向きは同じになる';
    return a.motion === 'out' ? '動きを逆にすると、向きが逆になる' : `N極を入れると、針は${dirOf(peak('N', 'in', 'fast', 250))}にふれる`;
  }

  /* 3つを、まちがい1回までで終えたら、上へ進む */
  const good = shots => shots <= N + 1;
  const nextLevel = (level, shots) => { const i = LEVELS.findIndex(l => l[0] === level); return LEVELS[good(shots) ? Math.min(i+1, LEVELS.length-1) : i][0]; };
  /* 記録は、むずかしさごとの「いちばん少ない回数」だけ（名前は入れない） */
  const record = (rec, level, shots) => ({ ...rec, [level]: rec[level] >= N && rec[level] < shots ? rec[level] : shots });

  return { N, LEVELS, OPTS, LABEL, peak, dirOf, refDeg, allowed, next, judge, answers, make, keyOf, word, goalText, lockText, explain, good, nextLevel, record };
})();
if (typeof module !== 'undefined') module.exports = Challenge;
