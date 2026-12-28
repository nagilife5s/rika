'use strict';
/* 回路の計算・針のふれ・正誤の判定・問題。画面に依存しない（test/ から node で確かめる） */
const Model = (() => {
  /* −端子は学校のメーターに合わせる。full は「いちばん右」、divs は0からいちばん右までの目もりの数 */
  const METERS = {
    A: { name:'電流計', divs:50, ranges:{ A50:{label:'50mA',full:50,unit:'mA',digits:1}, A500:{label:'500mA',full:500,unit:'mA',digits:0}, A5:{label:'5A',full:5,unit:'A',digits:2} } },
    V: { name:'電圧計', divs:30, ranges:{ V300:{label:'300V',full:300,unit:'V',digits:0}, V15:{label:'15V',full:15,unit:'V',digits:2}, V3:{label:'3V',full:3,unit:'V',digits:2} } },
  };
  const RES = { small:20, large:200 };          // 抵抗器の値（画面には出さない）
  const meterOf = t => t==='A+'||t in METERS.A.ranges ? 'A' : t==='V+'||t in METERS.V.ranges ? 'V' : null;
  /* いま導線がつながっている −端子（1つだけ） */
  const minusOf = (c, m) => Object.keys(METERS[m].ranges).find(k => c.wires.some(w => w[0]===k || w[1]===k)) || null;
  const wired = (c, t) => c.wires.some(w => w[0]===t || w[1]===t);
  const resistors = c => c.two ? ['r1','r2'] : ['r1'];
  const terms = c => ['p+','p-','s1','s2', ...resistors(c).flatMap(r => [r+'a', r+'b']), 'A+','A5','A500','A50','V+','V300','V15','V3'];

  function union(pairs) {
    const par = {}, find = x => par[x]===undefined||par[x]===x ? x : (par[x]=find(par[x]));
    pairs.forEach(([a,b]) => { par[find(a)] = find(b); });
    return find;
  }

  /* 電流と電圧。電流計はとても小さい抵抗、電圧計はとても大きい抵抗 */
  function solve(c, on = c.on) {
    const T = terms(c), ix = Object.fromEntries(T.map((t,i) => [t,i])), n = T.length;
    const M = Array.from({length:n}, (_,i) => { const r = new Array(n+1).fill(0); r[i] = 1e-9; return r; });
    const cond = (a,b,g) => { const i=ix[a], j=ix[b]; M[i][i]+=g; M[j][j]+=g; M[i][j]-=g; M[j][i]-=g; };
    c.wires.forEach(([a,b]) => cond(a,b,1e6));
    const E = c.volt, gi = 100;                              // 電源装置（内部の抵抗 0.01Ω）
    cond('p+','p-',gi); M[ix['p+']][n] += E*gi; M[ix['p-']][n] -= E*gi;
    if (on) cond('s1','s2',1e6);
    resistors(c).forEach(r => cond(r+'a', r+'b', 1/(c.res ? c.res[r] : RES.small)));
    const mA = minusOf(c,'A'), mV = minusOf(c,'V');
    if (mA) cond('A+', mA, 100);
    if (mV) cond('V+', mV, 1e-6);
    for (let i=0;i<n;i++) {
      let m=i; for (let r=i+1;r<n;r++) if (Math.abs(M[r][i])>Math.abs(M[m][i])) m=r;
      [M[i],M[m]] = [M[m],M[i]];
      for (let r=0;r<n;r++) { if (r===i||!M[r][i]) continue; const f=M[r][i]/M[i][i]; for (let k=i;k<=n;k++) M[r][k]-=f*M[i][k]; }
    }
    const V = t => M[ix[t]][n]/M[ix[t]][ix[t]];
    const clean = x => Math.abs(x)<5e-6 ? 0 : x;
    const ammeter = mA && wired(c,'A+') ? { range:mA, value:clean((V('A+')-V(mA))*100) } : null;       // A
    const voltmeter = mV && wired(c,'V+') ? { range:mV, value:clean((V('V+')-V(mV))) } : null;          // V
    const res = Object.fromEntries(resistors(c).map(r => [r, { i:clean((V(r+'a')-V(r+'b'))/(c.res ? c.res[r] : RES.small)), v:V(r+'a')-V(r+'b') }]));
    const flow = c.wires.map(([a,b]) => (V(a)-V(b))*1e6);
    return { ammeter, voltmeter, res, flow, V, danger: danger(c), over: {} };
  }
  /* 「実物では危険」：抵抗器を通らずに、電源の＋と−が導線・スイッチ・電流計だけでつながる（スイッチは入れたとして調べる） */
  function danger(c) {
    const mA = minusOf(c,'A'), pairs = [...c.wires, ['s1','s2']];
    if (mA && wired(c,'A+')) {                              // 電流計が、抵抗器の両はしをまたいでいる（並列）
      const f = union(pairs), a = f('A+'), b = f(mA);
      if (resistors(c).some(r => { const x=f(r+'a'), y=f(r+'b'); return x!==y && ((a===x&&b===y)||(a===y&&b===x)); })) return true;
    }
    if (mA) pairs.push(['A+', mA]);
    const find = union(pairs);
    return find('p+')===find('p-');
  }
  /* 針の位置（最小目もりの数。0より左は −、いちばん右は divs） */
  function needle(kind, reading) {
    if (!reading) return { div:0, over:false, back:false };
    const M = METERS[kind], R = M.ranges[reading.range];
    const value = kind==='A' && R.unit==='mA' ? reading.value*1000 : reading.value;
    const d = value / R.full * M.divs;
    return { div: Math.max(-12, Math.min(M.divs+3, d)), over: d > M.divs+0.05, back: d < -0.05 };
  }
  /* −端子の大きさ（A または V） */
  const fullOf = (kind, range) => { const R = METERS[kind].ranges[range]; return R.unit==='mA' ? R.full/1000 : R.full; };
  /* 1つ小さい −端子にかえても、最大の値をこえないなら、その端子。なければ null。
     最大の値ぎりぎり（98%より上）は、針がはしに当たるので、すすめない */
  function smaller(kind, range, abs) {
    const next = Object.keys(METERS[kind].ranges).filter(k => fullOf(kind,k) < fullOf(kind,range))
      .sort((a,b) => fullOf(kind,b)-fullOf(kind,a))[0];
    return next && abs <= fullOf(kind,next)*0.98 ? next : null;
  }
  /* その −端子のままでよいか：振り切れず、小さい端子にかえる必要もない */
  const goodRange = (kind, range, abs) => abs <= fullOf(kind,range)*1.0005 && !smaller(kind,range,abs);

  /* kind のメーターが、抵抗器 target を正しくはかれるつなぎ方か（スイッチは入れたとして調べる） */
  function measures(c, kind, target) {
    const mm = minusOf(c,kind), plus = kind+'+';
    if (!mm || !wired(c,plus)) return { ok:false, why:'none' };
    if (danger(c)) return { ok:false, why:'danger' };
    const s = solve(c, true), r = s.res[target];
    if (kind==='A') {
      const i = s.ammeter.value;
      if (Math.abs(r.i)<0.001 || Math.abs(i)<0.001 || Math.abs(Math.abs(i)-Math.abs(r.i))>Math.abs(r.i)*0.01) return { ok:false, why:'place' };
      return i>0 ? { ok:true, range:mm } : { ok:false, why:'reverse' };
    }
    const find = union(c.wires), ends = [find(target+'a'), find(target+'b')], p = find(plus), m = find(mm);
    if (!((p===ends[0]&&m===ends[1]) || (p===ends[1]&&m===ends[0]))) return { ok:false, why:'place' };
    if (Math.abs(r.i)<0.001) return { ok:false, why:'open' };
    return s.voltmeter.value>0 ? { ok:true, range:mm } : { ok:false, why:'reverse' };
  }

  /* つなぎ方の問題。大きさは予想できないので、いちばん大きい −端子を使う */
  const WIRING = [
    { text:'抵抗器を流れる電流をはかれるように、電流計をつなごう。電流の大きさは予想できないよ。', need:{A:'r1'} },
    { text:'抵抗器に加わる電圧をはかれるように、電圧計をつなごう。電圧の大きさは予想できないよ。', need:{V:'r1'} },
    { text:'抵抗器の電流と電圧を、同時にはかれるようにつなごう。大きさは予想できないよ。', need:{A:'r1',V:'r1'} },
    { text:'抵抗器アとイがあるよ。イに流れる電流と、イに加わる電圧を、同時にはかれるようにつなごう。大きさは予想できないよ。', need:{A:'r2',V:'r2'}, two:true },
  ];
  const SAFE = { A:'A5', V:'V300' };
  function judge(q, c) {
    if (danger(c)) return { ok:false, why:'danger' };
    for (const [kind,target] of Object.entries(q.need)) {
      const m = measures(c, kind, target);
      if (!m.ok) return { ok:false, why:m.why, kind };
      if (m.range!==SAFE[kind]) return { ok:false, why:'range', kind };
    }
    for (const kind of ['A','V']) {                        // 使わないメーターを、おかしな所につないでいないか
      if (q.need[kind] || !minusOf(c,kind) || !wired(c,kind+'+')) continue;
      if (!resistors(c).some(r => measures(c, kind, r).ok)) return { ok:false, why:'extra', kind };
    }
    return { ok:true };
  }

  /* 目もりを読む問題。value は答え（unit の単位）、最小目もりの10分の1の位まで */
  const READING = [
    ['A','A500',300], ['A','A5',1.40], ['A','A500',245], ['A','A50',32.5], ['A','A5',3.65],
    ['V','V3',1.70], ['V','V15',6.50], ['V','V3',2.46], ['V','V15',11.25], ['V','V300',180],
  ].map(([kind,range,value]) => ({ kind, range, value }));
  const minor = (kind,range) => METERS[kind].ranges[range].full / METERS[kind].divs;       // 1目もりの大きさ
  const tolerance = (kind,range) => minor(kind,range)/10;                                  // 許す誤差：±(1目もりの10分の1)
  const divOf = q => q.value / minor(q.kind,q.range);
  function checkReading(q, input) {
    const x = Number(input), t = tolerance(q.kind,q.range);
    if (input==='' || !isFinite(x)) return { ok:false, why:'empty' };
    if (Math.abs(x-q.value) <= t*1.0001) return { ok:true };
    if (Math.abs(x-q.value) <= minor(q.kind,q.range)*1.0001) return { ok:false, why:'fine' };
    const other = Object.values(METERS[q.kind].ranges).some(R => {       // ほかの端子の目もりで読んでいる
      const v = divOf(q) * R.full / METERS[q.kind].divs;
      return Math.abs(x-v) <= R.full/METERS[q.kind].divs*0.2 || Math.abs(x*(R.unit==='mA'?1:1000)-v) < 1e-9;
    }) || [10,100,1000,0.1,0.01,0.001].some(k => Math.abs(x*k-q.value) <= t*1.0001);
    return { ok:false, why: other ? 'range' : 'scale' };
  }

  return { METERS, RES, meterOf, minusOf, terms, solve, danger, needle, smaller, goodRange, measures, WIRING, judge, READING, minor, tolerance, divOf, checkReading };
})();
if (typeof module !== 'undefined') module.exports = Model;
