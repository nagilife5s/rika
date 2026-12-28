'use strict';
/* 問題8問（針の向き3問・大きさ・止めた時・波形・発光ダイオード・周波数）。前ふりの向きも、正しい答えも、計算から出す。1問で聞くことは1つだけ */
const Quiz = (() => {
  const P = typeof module !== 'undefined' ? require('./physics.js') : Physics;
  const ends = m => m === 'in' ? [P.TRAVEL.top, P.TRAVEL.bottom] : [P.TRAVEL.bottom, P.TRAVEL.top];
  const dirOf = (pole, motion) => { const [a, b] = ends(motion); return P.galvo(P.emf(a, b, 1, 250, pole)); };
  const WORD = { in:'入れる', out:'出す' };
  const base = dirOf('N', 'in');

  /* 大きさ：4つの条件で、針がいちばん大きくふれる角度 */
  const CONDS = [['250回・ゆっくり', 250, 'slow'], ['250回・速く', 250, 'fast'], ['500回・ゆっくり', 500, 'slow'], ['500回・速く', 500, 'fast']];
  function peakDeg(turns, speed, pole='N') {
    const T = P.AUTO[speed], dt = 1/240; let m = 0;
    for (let t = 0; t < T; t += dt) { const d = P.needle(P.emf(P.autoIn(t, T), P.autoIn(t+dt, T), dt, turns, pole)); if (Math.abs(d) > Math.abs(m)) m = d; }
    return m;
  }
  /* 波形：直流（電池）と交流（発電機）の4秒分。向きが入れかわる回数で見分ける */
  const series = kind => Array.from({ length:161 }, (_, i) => { const s = i/40; return kind === 'dc' ? P.dc(s) : P.genLevel(P.genEmf(2*Math.PI*0.5*s, 0.5)); });
  const changes = a => a.map(P.sign).filter(Boolean).reduce((n, s, i, b) => n + (i && s !== b[i-1] ? 1 : 0), 0);
  const WAVES = [['ア', 'dc'], ['イ', 'ac']];

  const dirOpts = [['左','←','左にふれる'], ['右','→','右にふれる'], ['ふれない','・','ふれない']];
  const q = (pole, motion, why) => ({ type:'dir', pole, motion, why, opts:dirOpts,
    text:`N極を入れると、針は${base}にふれた。では、${pole}極を${WORD[motion]}と、針はどうなる？` });
  const LIST = [
    q('N', 'out', '磁界の変化で電流が流れるのが「電磁誘導」、その電流が「誘導電流」。極が同じで、動かし方が逆。だから、誘導電流の向きは逆になる。'),
    q('S', 'in',  '動かし方が同じで、極が逆。だから、誘導電流の向きは逆になる。'),
    q('S', 'out', '極も動かし方も逆。2回逆になるので、誘導電流はもとと同じ向きになる。'),
    { type:'size', text:'N極を同じ所まで入れる。針がいちばん大きくふれるのは、どれ？',
      opts:CONDS.map(([label], i) => [label, 'アイウエ'[i], label]),
      why:'速く動かすほど、巻数が多いほど、誘導電流は大きく、針は大きくふれる。' },
    { type:'stop', pole:'N', text:'N極をコイルの中に入れたまま、磁石を止めた。針はどうなる？', opts:dirOpts,
      why:'磁石が止まると、コイルの中の磁界は変化しない。だから、誘導電流は流れず、針は0をさす。' },
    { type:'wave', text:'交流の波形は、どれ？', opts:WAVES.map(([v]) => [v, '', v + 'の波形']),
      why:'交流は電流の向きが入れかわるので、0の線の上と下を行き来する。直流は向きが変わらない。' },
    { type:'led', text:'①と②がかわるがわる光るのは、どちらの電流？', opts:[['dc','','電池の電流'], ['ac','','コンセントの電流']],
      why:'発光ダイオードは、決まった向きの電流だけを通す。コンセントの電流は交流で、向きが入れかわるので、①と②がかわるがわる光る。電池の電流は直流なので、片方だけ光る。' },
    { type:'hz', text:'東日本のコンセントの電流は、何Hz？', opts:[['east','', P.MAINS.east + 'Hz'], ['west','', P.MAINS.west + 'Hz']],
      why:`東日本は${P.MAINS.east}Hz、西日本は${P.MAINS.west}Hz。${P.MAINS.east}Hzは、1秒間に${P.MAINS.east}回くり返すこと。` },
  ];
  const answer = x => {
    if (x.type === 'dir') return dirOf(x.pole, x.motion);
    if (x.type === 'size') return CONDS.reduce((best, c) => Math.abs(peakDeg(c[1], c[2])) > Math.abs(peakDeg(best[1], best[2])) ? c : best)[0];
    if (x.type === 'stop') return P.galvo(P.emf(P.TRAVEL.bottom, P.TRAVEL.bottom, 1, 250, x.pole));
    if (x.type === 'wave') return WAVES.find(([, kind]) => changes(series(kind)) > 0)[0];
    if (x.type === 'led') return x.opts.find(([kind]) => new Set(series(kind).map(P.led).filter(Boolean)).size === 2)[0];
    return 'east';
  };
  return { LIST, answer, ends, dirOf, WORD, CONDS, WAVES, peakDeg, series, changes };
})();
if (typeof module !== 'undefined') module.exports = Quiz;
