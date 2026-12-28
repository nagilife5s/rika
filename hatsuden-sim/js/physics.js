'use strict';
/* 発電ラボの計算。検流計の針も波形も発光ダイオードも、ここの「誘導起電力」1つから出す。
   回路の抵抗は同じとして、電流の大きさは起電力に比例（大きい・小さいだけを見る。単位は出さない）。
   約束：
   ・画面1は、コイルの軸が上下。下向きの磁束を＋。画面2は、軸が左右。右向きの磁束を＋。
   ・起電力 e = −（磁束×巻数の変化）÷時間。e>0 は、＋の軸に右ねじを当てた向きに電流を流そうとする。
   ・コイルの巻き方は、e>0 の時に電流が検流計の＋の端子に入る向き（＝針は右）。 */
const Physics = (() => {
  const COIL = { R:90, H:110 };
  const MAGNET = { L:150, W:48 };
  const TRAVEL = { top:-215, bottom:-10, min:-225 };     // 磁石の中心の高さ（下が＋）。コイルの中心より下へは行かない
  const DEG_MAX = 60;

  /* 棒磁石がコイルをつらぬく磁束（端の磁極2つの式＝ソレノイドと同じ形）。コイルの高さの分は平均する */
  function flux(yc) {
    const f = u => u/Math.hypot(u, COIL.R);
    let sum = 0;
    for (let k = 0; k < 9; k++) {
      const y = -COIL.H/2 + COIL.H*k/8;
      sum += (f(y - (yc - MAGNET.L/2)) - f(y - (yc + MAGNET.L/2)))/2;
    }
    return sum/9;
  }
  /* pole は下の端の極。N が下なら磁束は下向き */
  const linkage = (yc, turns, pole) => (pole === 'N' ? 1 : -1) * (turns/250) * flux(yc);
  const emf = (y0, y1, dt, turns, pole) => y0 === y1 ? 0 : -(linkage(y1, turns, pole) - linkage(y0, turns, pole))/dt;

  /* 自動の動き：入れる T秒 → 止める → 出す T秒。「ゆっくり」は「速く」の2倍の時間 */
  const AUTO = { slow:1.8, fast:0.9, hold:0.8 };
  const ease = u => (1 - Math.cos(Math.PI*Math.max(0, Math.min(1, u))))/2;
  const span = TRAVEL.bottom - TRAVEL.top;
  const autoIn  = (t, T) => TRAVEL.top + span*ease(t/T);
  const autoOut = (t, T) => TRAVEL.bottom - span*ease(t/T);
  const autoY = (t, T) => t < T + AUTO.hold ? autoIn(t, T) : autoOut(t - T - AUTO.hold, T);
  const autoLength = T => 2*T + AUTO.hold;

  /* 針の角度（度）。＋は右。500回を速く動かした時が、目もりのはしの手前になる大きさ */
  const peak = (() => { let m = 0; const dt = 1/240;
    for (let t = 0; t < AUTO.fast; t += dt) m = Math.max(m, Math.abs(emf(autoIn(t, AUTO.fast), autoIn(t+dt, AUTO.fast), dt, 500, 'N')));
    return m; })();
  const needle = e => Math.max(-DEG_MAX, Math.min(DEG_MAX, e*50/peak));

  /* 画面2：回る棒磁石。θ=0 で N極がコイル（右）を向く */
  const SPEEDS = [0, 0.25, 0.5];                         // 1秒あたりの回転数（画面）。実物よりずっとおそい
  const genLinkage = th => Math.cos(th);
  const genEmf = (th, hz) => hz ? Math.sin(th) * 2*Math.PI*hz : 0;   // −d(cos θ)/dt
  const genLevel = e => e/(2*Math.PI*SPEEDS[2]);          // 「速く」のいちばん大きい所が 1
  const dc = () => 0.7;                                  // 電池：向きも大きさも一定（発電機と大きさは比べない）
  const MAINS = { east:50, west:60 };                    // コンセントの周波数（Hz）

  const sign = v => v > 1e-9 ? 1 : v < -1e-9 ? -1 : 0;
  const galvo = e => sign(e) > 0 ? '右' : sign(e) < 0 ? '左' : 'ふれない';
  /* 発光ダイオード①は ＋の向き、②は逆向きの電流だけを通す */
  const led = i => sign(i) > 0 ? 1 : sign(i) < 0 ? 2 : 0;
  /* 手前の面の導線を流れる向き（図の矢印） */
  const frontDir = (e, axis) => !sign(e) ? null : axis === 'vertical' ? (e > 0 ? 'left' : 'right') : (e > 0 ? 'down' : 'up');
  /* 誘導電流がコイルの中につくる磁界の向き（画面1） */
  const inducedField = e => !sign(e) ? null : e > 0 ? 'down' : 'up';

  return { MAINS, COIL, MAGNET, TRAVEL, DEG_MAX, AUTO, SPEEDS, flux, linkage, emf, autoIn, autoOut, autoY, autoLength, needle, genLinkage, genEmf, genLevel, dc, sign, galvo, led, frontDir, inducedField };
})();
if (typeof module !== 'undefined') module.exports = Physics;
