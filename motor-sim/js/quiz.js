'use strict';
/* 問題6問（電気ブランコ3・モーター3）。1問で聞くことは1つ。正しい答えは書かず、Force の計算から出す。
   cur・mag・phi は図の状態。after は「図から電流を変えたあと」の値（答えと、動かして確かめる時に使う） */
const Quiz = (() => {
  const F = typeof module !== 'undefined' ? require('./force.js') : Force;
  const AI = [['ア','ア（曲がった方）'], ['イ','イ（口の方）']];
  const LIST = [
    { type:'swing', ask:'side', cur:1, mag:1, choices:AI, hand:true,
      text:'もとの向き（N極が上、手前の導線の電流は下向き）。コイルは、ア・イのどちらに動く？',
      why:'もとと比べる：これが「もと」で、答えはイ。片方だけを逆にすると力は逆、両方逆にすると同じ。左手（覚えなくてよい）：中指を電流（下の辺では奥向き）、人さし指を磁界（下向き）に合わせると、親指はイ。' },
    { type:'swing', ask:'side', cur:1, mag:-1, choices:AI,
      text:'磁石を逆にした（S極が上）。手前の導線の電流は下向きのまま。コイルは、ア・イのどちらに動く？',
      why:'磁界の向きが上向きに変わると、力の向きは逆になる。' },
    { type:'swing', ask:'side', cur:-1, mag:-1, choices:AI,
      text:'もとの向きから、電流と磁石の両方を逆にした（S極が上、電流は上向き）。コイルは、ア・イのどちらに動く？',
      why:'電流と磁界の両方が逆になると、力の向きは、もとと同じになる。' },
    { type:'motor', ask:'force', cur:1, mag:-1, phi:0, hand:true, choices:[['上','↑ 上'], ['下','↓ 下']],
      text:'N極が右。右の辺の電流は手前向き（●）。右の辺は、上と下のどちらに力を受ける？',
      why:'もとと比べる：N極が左（もと）なら、右の辺は上。磁石だけを逆にしたので下（片方なら逆、両方なら同じ）。左手（覚えなくてよい）：中指を手前、人さし指を左（N極からS極）に合わせると、親指は下。' },
    { type:'motor', ask:'commutator', cur:1, mag:1, phi:0,
      choices:[['コイルの電流','コイルの電流の向き'], ['磁界','磁界の向き'], ['なし','何も入れかわらない']],
      text:'整流子があると、半回転ごとに、何の向きが入れかわる？',
      why:'整流子が、半回転ごとにコイルの電流の向きを入れかえる。だから、同じ向きに回り続ける。' },
    { type:'motor', ask:'turn', cur:1, mag:1, phi:0, after:-1, choices:[['時計回り','時計回り'], ['反時計回り','反時計回り']],
      text:'この図のモーターは、反時計回りに回る。電流の向きだけを逆にすると、どちら回りになる？',
      why:'電流の向きだけを逆にすると、力の向きが逆になるので、回る向きも逆になる。' },
  ];
  const turn = (q, cur) => F.motor(q.phi, cur, q.mag, true).torque > 0 ? '反時計回り' : '時計回り';
  const answer = q => {
    if (q.ask === 'side') return F.swingSide(q.cur, q.mag);
    if (q.ask === 'force') return F.motor(q.phi, q.cur, q.mag, true).sides[0].F[1] > 0 ? '上' : '下';
    if (q.ask === 'turn') return turn(q, q.after);
    /* 半回転の前（a）と後（b）で、何が逆になったか。sides[0] は辺A（b では反対側に来ている） */
    const a = F.motor(q.phi, q.cur, q.mag, true), b = F.motor(q.phi + Math.PI, q.cur, q.mag, true);
    return a.sides[0].current === -b.sides[0].current ? 'コイルの電流' : a.B[0] === -b.B[0] ? '磁界' : 'なし';
  };
  return { LIST, answer, turn };
})();
if (typeof module !== 'undefined') module.exports = Quiz;
