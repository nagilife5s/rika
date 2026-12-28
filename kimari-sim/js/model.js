'use strict';
/* きまりラボの中身：電流と電圧の計算、式の判定、問題。画面に依存しない（test/ から node で確かめる）
   単位は、電流 mA・電圧 mV の整数。抵抗の計算は生徒には見せない（第15時から） */
const Model = (() => {
  const SOURCE = 3000;                                   // 電源は 3V（電流は最大 450mA＝500mA端子で読める）
  const PAIRS = [[10,20],[20,30],[10,30]];   // [抵抗器a, 抵抗器b]。いつも b を大きくする（ワークシートの「bのほうが流れにくい」と合わせる）
  const KEYS = ['I-s','I-p','V-s','V-p'];
  const TERMS = { 'I-s':['A','B','C'], 'I-p':['D','E','F','G'], 'V-s':['all','a','b'], 'V-p':['all','a','b'] };
  const POINTS = { 'I-s':['A','B','C'], 'I-p':['D','E','F','G'], 'V-s':['a','b','all'], 'V-p':['a','b','all'] };
  const RULES = { 'I-s':['=','='], 'I-p':['=','+','='], 'V-s':['=','+'], 'V-p':['=','='] };

  function solve(conn, a, b) {
    if (conn === 's') {
      const i = SOURCE/(a+b);                            // mV÷Ω＝mA
      return { mA:{A:i,B:i,C:i}, mV:{a:i*a, b:i*b, all:SOURCE}, total:i, ia:i, ib:i };
    }
    const ia = SOURCE/a, ib = SOURCE/b;
    return { mA:{D:ia+ib, E:ia, F:ib, G:ia+ib}, mV:{a:SOURCE, b:SOURCE, all:SOURCE}, total:ia+ib, ia, ib };
  }
  const values = (key, a, b) => solve(key[2], a, b)[key[0]==='I' ? 'mA' : 'mV'];
  const fmt = (q, v) => q==='I' ? Math.round(v)+'mA' : (Math.round(v/10)/100).toFixed(2)+'V';
  const divOf = (q, v) => q==='I' ? v/10 : v/100;        // 500mA端子は1目もり10mA、3V端子は0.1V

  /* 生徒がつくった式（項の順は TERMS、すき間に '=' か '+'）。＝で区切った組の和が全部同じなら成り立つ */
  function judge(key, ops, vals) {
    const terms = TERMS[key];
    if (ops.length !== terms.length-1 || ops.some(o => o!=='=' && o!=='+')) return { ok:false, why:'blank' };
    const sides = [[terms[0]]];
    ops.forEach((o,i) => { if (o==='=') sides.push([terms[i+1]]); else sides[sides.length-1].push(terms[i+1]); });
    if (sides.length < 2) return { ok:false, why:'noeq', sides };
    const sums = sides.map(s => s.reduce((n,t) => n+vals[t], 0));
    const ok = sums.every(n => Math.abs(n-sums[0]) < 0.5);
    return ok ? { ok, sides, sums } : { ok, why:'differ', sides, sums };
  }

  /* 問題：given の値から ask の値を求める。値は問題ごとの回路のもの（きまりだけで解ける） */
  const P = (conn, given, ask, answer, unit) => ({ conn, given, ask, answer, unit });
  const QUESTIONS = {
    I:[
      P('s', {A:'150mA'}, 'C', 150, 'mA'),
      P('s', {B:'0.4A'}, 'A', 0.4, 'A'),
      P('p', {E:'300mA', F:'200mA'}, 'D', 500, 'mA'),
      P('p', {D:'600mA', F:'150mA'}, 'E', 450, 'mA'),
      P('p', {G:'0.9A', E:'0.6A'}, 'F', 0.3, 'A'),
      P('p', {E:'250mA', F:'0.15A'}, 'G', 400, 'mA'),
    ],
    V:[
      P('s', {a:'2V', b:'4V'}, 'all', 6, 'V'),
      P('s', {all:'9V', a:'3V'}, 'b', 6, 'V'),
      P('p', {all:'5V'}, 'a', 5, 'V'),
      P('p', {a:'1.5V'}, 'b', 1.5, 'V'),
      P('s', {all:'3V', b:'1.8V'}, 'a', 1.2, 'V'),
      P('p', {b:'6V'}, 'all', 6, 'V'),
    ],
  };
  const isRight = (q, text) => /^\d*\.?\d+$|^\d+\.$/.test(text) && Math.abs(parseFloat(text)-q.answer) < 1e-9;
  return { SOURCE, PAIRS, KEYS, TERMS, POINTS, RULES, solve, values, fmt, divOf, judge, QUESTIONS, isRight };
})();
if (typeof module !== 'undefined') module.exports = Model;
