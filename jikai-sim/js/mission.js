'use strict';
/* ミッション4つ。できたかどうかと、予想の正しい答えは、磁界の計算（field.js）から出す。
   状態 st = { dir:電流の向き ±1, amp:大きさ 0・1・2, comps:[[x,y], …]（画面に見えている場所） } */
const Missions = (() => {
  const F = typeof module !== 'undefined' ? require('./field.js') : Field;
  const Q = typeof module !== 'undefined' ? require('./quiz.js') : Quiz;
  const curOf = st => st.dir*st.amp;
  const needle = (mode, cur, p) => { const a = F.angle(mode, cur, p[0], p[1]); return a === null ? null : Q.dirName(a); };

  /* 磁石のまわりを、左（N極の外側）・右（S極の外側）・上・下の4つに分ける。磁石の上は null */
  function zone([x, y]) {
    const { hw, hh } = F.MAGNET, dx = Math.abs(x) - hw, dy = Math.abs(y) - hh;
    if (dx <= 0 && dy <= 0) return null;
    return dx > dy ? (x < 0 ? '左' : '右') : (y < 0 ? '上' : '下');
  }
  const ZONES = ['左','右','上','下'];

  const flipTo = () => [1, -1].find(c => F.poles(c).N[0] < 0);       // 左はしがN極になる電流

  const LIST = [
    { mode:'magnet', name:'磁石', comps:[],
      goal:'方位磁針を、磁石のN極の外側、S極の外側、上、下に1つずつ置いて、まわりの向きをつなげよう',
      ask:'N極の外側に置いた針のN極は、どちらを向く？',
      opts:[['in','磁石に向く'], ['out','磁石からはなれる向き']],
      answer:() => Math.cos(F.angle('magnet', 0, -190, 0)) < 0 ? 'out' : 'in',
      check:st => ZONES.every(z => st.comps.some(p => zone(p) === z)),
      why:() => `磁石の外の磁界は、N極から出てS極に入る向き。だからN極の外側の針は、磁石${LIST[0].answer() === 'out' ? 'からはなれる向き' : 'に向く向き'}になる。` },
    { mode:'wire', name:'導線', comps:[[130,0]],
      goal:'導線の右に置いた針のN極を、下に向けよう',
      ask:'何を変えると、できる？',
      opts:[['flip','電流の向き'], ['big','電流の大きさ（大きくする）'], ['off','電流を切る']],
      answer:() => {
        const m = LIST[1], start = { dir:1, amp:1, comps:m.comps };
        return Object.entries({ flip:{ dir:-1 }, big:{ amp:2 }, off:{ amp:0 } }).find(([, c]) => m.check({ ...start, ...c }))[0];
      },
      check:st => st.comps.some(p => {
        const [x, y] = p, a = F.angle('wire', curOf(st), x, y);
        return x > 0 && Math.abs(y) <= x && a !== null && Math.sin(a) >= Math.cos(Math.PI/6) - 1e-9;   // 右側で、下から30度以内
      }),
      why:() => `電流の向きを逆にすると、磁界の向きも逆になる。だから右の針のN極は、${needle('wire', 1, [130,0])}から${needle('wire', -1, [130,0])}に変わる。` },
    { mode:'coil', name:'コイル', comps:[[0,0]],
      goal:'コイルの左はしを、N極にしよう',
      ask:'左はしがN極のとき、コイルの中の針のN極は、どちらを向く？',
      opts:[['左','左を向く'], ['右','右を向く']],
      answer:() => needle('coil', flipTo(), [0,0]),
      check:st => st.amp > 0 && F.poles(curOf(st)).N[0] < 0,
      why:() => `電流を逆にすると、中の磁界が${needle('coil', flipTo(), [0,0])}向きになる。磁界が出ていく左はしがN極になる。` },
    { mode:'wire', name:'強さ', comps:[[200,0]],
      goal:'磁界の強さの棒を、いちばん長くしよう',
      ask:'針を導線に近づけると、強さの棒はどうなる？',
      opts:[['long','長くなる'], ['same','変わらない'], ['short','短くなる']],
      answer:() => { const d = F.barLength('wire', 1, 60, 0) - F.barLength('wire', 1, 200, 0); return d > 0 ? 'long' : d < 0 ? 'short' : 'same'; },
      check:st => st.comps.some(p => F.barLength('wire', curOf(st), p[0], p[1]) >= F.BAR*0.9),
      why:() => '磁界は、電流が大きいほど強く、導線に近いほど強い。両方そろうと、いちばん長くなる。' },
  ];
  /* 始めの状態 */
  const start = i => ({ id:i, pred:null, done:false, dir:1, amp:1, comps:LIST[i].comps.map(p => p.slice()) });
  return { LIST, start, zone, ZONES };
})();
if (typeof module !== 'undefined') module.exports = Missions;
