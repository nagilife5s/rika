'use strict';
/* 力の向きの計算。電気ブランコもモーターも、ここの force(I, B) だけから力を出す。
   座標は右手系：x＝右、y＝上、z＝画面の手前。強さは相対値（実物の値ではない）。 */
const Force = (() => {
  /* F = I × B */
  const force = (I, B) => [I[1]*B[2] - I[2]*B[1], I[2]*B[0] - I[0]*B[2], I[0]*B[1] - I[1]*B[0]];

  /* ---------- 電気ブランコ ----------
     x＝磁石の腕の向き（＋は曲がった方＝ア）、z＝コイルの下の辺の向き（＋は手前）。
     cur：±1・±2・0（＋は、手前の導線を下向きに流れる。大きさ 1＝小、2＝大）
     mag：＋1＝N極が上、−1＝S極が上 */
  const swing = (cur, mag) => {
    const I = [0, 0, -cur], B = [0, -mag, 0];        // 下の辺の電流は、手前→奥。磁界は N→S
    return { I, B, F: force(I, B) };
  };
  const swingSide = (cur, mag) => { const x = swing(cur, mag).F[0]; return x > 0 ? 'ア' : x < 0 ? 'イ' : null; };
  /* ふれる角度（ラジアン。＋はア）。実物より見やすい大きさ */
  const swingAngle = (cur, mag) => swing(cur, mag).F[0] * 7 * Math.PI/180;

  /* ---------- モーター（軸の正面から） ----------
     φ：辺Aの位置の角度（右が0、左回りが＋）。cur＞0 は、整流子が右の辺を「手前向き（●）」にする向き。
     mag：＋1＝N極が左、−1＝N極が右 */
  const GAP = Math.sin(10*Math.PI/180);              // 整流子のすき間（左右 10° ずつ）
  const sideCurrent = (phi, cur, commutator) => {    // 辺Aの電流。辺Bは、つねに逆向き
    if (!commutator) return cur;
    const c = Math.cos(phi);
    return Math.abs(c) < GAP ? 0 : cur*Math.sign(c);
  };
  const motor = (phi, cur, mag, commutator) => {
    const i = sideCurrent(phi, cur, commutator), B = [mag, 0, 0];
    const sides = [[phi, i], [phi + Math.PI, -i]].map(([a, current]) => ({ pos:[Math.cos(a), Math.sin(a), 0], current, F: force([0, 0, current], B) }));
    const torque = sides.reduce((s, p) => s + p.pos[0]*p.F[1] - p.pos[1]*p.F[0], 0);   // ＋は左回り
    return { B, sides, torque };
  };

  /* 回転の進み方（見せるための速さ。実物よりおそい） */
  const K = 2, DAMP = 1.6;
  function advance(s, sec, cur, mag, commutator) {
    for (let t = 0; t < sec - 1e-9; t += 0.01) {
      s.omega += (K*motor(s.phi, cur, mag, commutator).torque - DAMP*s.omega)*0.01;
      s.phi += s.omega*0.01;
    }
    return s;
  }
  /* 1コマ送り：整流子ありは30°ずつ。なしは、時間を区切って同じ計算で進める */
  function step(s, cur, mag, commutator) {
    if (!cur) return s;
    if (commutator) { s.phi += Math.sign(cur*mag)*Math.PI/6; s.omega = 0; return s; }
    return advance(s, 0.4, cur, mag, commutator);
  }

  /* 整流子なしで「止まった」と言えるのは、安定な位置（少しずれても戻る所）だけ */
  const atLevel = phi => Math.abs(Math.cos(phi)) < 0.1;
  const stable = (phi, cur, mag) => Math.sin(phi)*cur*mag > 0;
  const settled = (s, cur, mag) => Math.abs(s.omega) < 0.1 && atLevel(s.phi) && stable(s.phi, cur, mag);
  /* 不安定な位置（少しずれると離れていく）で止まっている時は、少しだけずらす */
  const nudge = (s, cur, mag) => { if (cur && !s.omega && atLevel(s.phi) && !stable(s.phi, cur, mag)) s.phi += 0.2*Math.sign(cur*mag); return s; };
  /* 半回転する：回る向きの、次に横向きになる角度（辺Aが左か右） */
  const halfTarget = (phi, cur, mag) => (cur*mag > 0 ? Math.floor(phi/Math.PI + 1e-6) + 1 : Math.ceil(phi/Math.PI - 1e-6) - 1)*Math.PI;

  return { stable, settled, nudge, halfTarget, force, swing, swingSide, swingAngle, GAP, sideCurrent, motor, advance, step };
})();
if (typeof module !== 'undefined') module.exports = Force;
