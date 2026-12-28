'use strict';
/* ミッション4つの中身と判定。予想の正しい答えは、Physics と Quiz の計算から出す（手で書かない） */
const Missions = (() => {
  const P = typeof module !== 'undefined' ? require('./physics.js') : Physics;
  const Q = typeof module !== 'undefined' ? require('./quiz.js') : Quiz;
  const RIGHT = 6;                                   // 右にふれた、とみなす針の角度（度）
  const moveFor = pole => ['in','out'].find(m => Q.dirOf(pole, m) === '右');
  const inside = y => y > (P.TRAVEL.top + P.TRAVEL.bottom)/2;       // 磁石がコイルの中にある

  /* 画面の針（main.js と同じなめらかさ）が、いちばん大きくふれる角度 */
  function shownPeak(turns, speed, dt=1/60) {
    const T = P.AUTO[speed]; let y = P.TRAVEL.top, deg = 0, m = 0;
    for (let t = dt; t < T + 0.3; t += dt) {
      const y1 = P.autoIn(t, T), target = P.needle(P.emf(y, y1, dt, turns, 'N'));
      y = y1; deg += (target - deg)*(1 - Math.exp(-dt/0.07)); m = Math.max(m, Math.abs(deg));
    }
    return m;
  }
  const BIG = 0.93*Math.max(...Q.CONDS.map(([, turns, speed]) => shownPeak(turns, speed)));

  /* 波形の記録 [時刻, 交流] の、いちばん新しい「波1つぶんの時間」。まだ分からない時は null */
  function period(hist) {
    const cross = []; let prev = 0;
    for (const [time, v] of hist) { const s = P.sign(v); if (!s) continue; if (prev && s !== prev) cross.push(time); prev = s; }
    return cross.length < 2 ? null : 2*(cross[cross.length-1] - cross[cross.length-2]);
  }
  const periodOf = hz => 1/hz;

  const LIST = [
    { mode:'coil', name:'向き', goal:'検流計の針を、右にふらせよう',
      ask:'N極を下にしたままだと、右にふれるのはどっち？', opts:[['in','入れる時'], ['out','出す時']], answer: moveFor('N'),
      why: `N極は${Q.WORD[moveFor('N')]}時、S極は${Q.WORD[moveFor('S')]}時に右。極か動かし方を逆にすると、誘導電流の向きが逆になる。` },
    { mode:'coil', name:'大きさ', goal:'針を、いちばん大きくふらせよう',
      ask:'針がいちばん大きくふれるのは、どれ？', opts: Q.CONDS.map(([label]) => [label, label]), answer: Q.answer(Q.LIST.find(q => q.type === 'size')),
      why:'速く動かすほど、巻数が多いほど、誘導電流は大きく、針は大きくふれる。' },
    { mode:'coil', name:'中の針', goal:'磁石をコイルの中まで入れて、針がどうなるか見よう',
      ask:'磁石がコイルの中にある時、電流はどうなる？', opts:[['flow','中にあれば、流れ続ける'], ['stop','止めると、流れない']],
      answer: P.emf(P.TRAVEL.bottom, P.TRAVEL.bottom, 1, 250, 'N') === 0 ? 'stop' : 'flow',
      why:'磁石が止まると、コイルの中の磁界が変化しないので、電流は流れない。' },
    { mode:'gen', name:'波の間', goal:'速く回して、波を比べよう',
      ask:'速く回すと、波の間はどうなる？', opts:[['narrow','せまくなる'], ['wide','広くなる']],
      answer: periodOf(P.SPEEDS[2]) < periodOf(P.SPEEDS[1]) ? 'narrow' : 'wide',
      why:'速く回すと磁界の変化が速くなり、波の間はせまく、電流は大きくなる（波が高い）。' },
  ];

  /* 画面の状態を1コマずつ見て、できたら true。memo は、ミッションごとの覚え書き（はじめは {}） */
  function judge(i, memo, s) {
    if (i === 0) return s.deg >= RIGHT;
    if (i === 1) return Math.abs(s.deg) >= BIG;
    if (i === 2) { memo.still = inside(s.y) && Math.abs(s.deg) < 0.5 ? (memo.still || 0) + s.dt : 0; return memo.still >= 1; }
    const T = period(s.hist);
    return T !== null && T < periodOf(P.SPEEDS[1])*0.75;
  }
  return { LIST, judge, inside, period, shownPeak, moveFor, RIGHT, BIG };
})();
if (typeof module !== 'undefined') module.exports = Missions;
