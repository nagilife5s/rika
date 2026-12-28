'use strict';
/* ミッション4つ。「できた」と「予想が当たり」は、画面の状態と Force の計算から出す。
   できた(s)：s = { mode, on, dir, amp, mag, com, th（ふれた角度）, turned（回った角度。左回りが＋）, stopped } */
const Mission = (() => {
  const F = typeof module !== 'undefined' ? require('./force.js') : Force;
  /* どのミッションも、この形から始める（N極が上／左、もとの電流の向き、整流子あり） */
  const START = { on:false, dir:1, amp:1, mag:1, com:true };
  const CHANGES = { dir:{ dir:-1 }, mag:{ mag:-1 }, amp:{ amp:2 }, both:{ dir:-1, mag:-1 } };
  const changed = key => ({ ...START, ...CHANGES[key] });
  const side = s => F.swingSide(s.dir*s.amp, s.mag);
  const torque = s => F.motor(0, s.dir*s.amp, s.mag, true).torque;
  const MOVED = 0.06;                                   // これ以上ふれたら「動いた」（ラジアン）
  const swung = (s, to) => s.on && side(s) === to && s.th*(to === 'ア' ? 1 : -1) > MOVED;
  const CHANGE_CHOICES = [['dir','電流の向きを変える'], ['mag','磁石の向きを変える'], ['amp','電流を大きくする'], ['both','電流も磁石も逆にする']];
  const LIST = [
    { id:'a', name:'アへ', mode:'swing', title:'コイルを、アに動かそう', goal:'もとの向きでは、イに動く。アに動かそう',
      ask:'何を変えると、アに動く？', choices:CHANGE_CHOICES,
      hit:p => side(changed(p)) === 'ア',
      done:s => s.mode === 'swing' && swung(s, 'ア'),
      why:'電流か磁石の向きの、片方だけを逆にすると、力の向きが逆になる。' },
    { id:'b', name:'両方逆', mode:'swing', title:'電流も磁石も逆にしよう', goal:'電流の向きと磁石の向きを、両方とも逆にして、動く向きを見よう',
      ask:'もとはイに動く。両方とも逆にすると？', choices:[['ア','ア（曲がった方）に動く'], ['イ','イ（口の方）に動く']],
      hit:p => p === side(changed('both')),
      done:s => s.mode === 'swing' && s.dir === -START.dir && s.mag === -START.mag && swung(s, side(s)),
      why:'電流と磁界の両方が逆になると、力の向きは、もとと同じになる。' },
    { id:'c', name:'時計回り', mode:'motor', title:'時計回りに回そう', goal:'はじめは反時計回り。モーターを時計回りに回そう',
      ask:'何を変えると、時計回りになる？', choices:CHANGE_CHOICES,
      hit:p => torque(changed(p)) < 0,
      done:s => s.mode === 'motor' && s.com && s.turned <= -Math.PI/2 + 1e-6,
      why:'電流か磁石の向きの、片方だけを逆にすると、力の向きが逆になり、回る向きも逆になる。' },
    { id:'d', name:'整流子なし', mode:'motor', title:'整流子なしで回すと？', goal:'整流子を「なし」にして回し、どうなるか最後まで見よう',
      ask:'整流子がないと、コイルはどうなる？', choices:[['spin','回り続ける'], ['stop','ゆれて止まる']],
      hit:p => { const s = F.advance({ phi:0, omega:0 }, 30, START.dir, START.mag, false); return p === (Math.abs(s.omega) < 0.1 ? 'stop' : 'spin'); },
      done:s => s.mode === 'motor' && !s.com && s.stopped,
      why:'整流子がないと、半回転で力が回そうとする向きが逆になるので、ゆれて止まる。' },
  ];
  /* 星：できたで1つ、予想も当たりでもう1つ。前にとった星はへらさない */
  const record = (old, hit) => ({ done:true, hit:!!(old && old.hit) || hit });
  const stars = r => (r && r.done ? 1 : 0) + (r && r.hit ? 1 : 0);
  return { LIST, START, record, stars };
})();
if (typeof module !== 'undefined') module.exports = Mission;
