'use strict';
/* 計算と判定。画面に依存しない（test/ から node で確かめる） */
const Model = (() => {
  const RES = [10, 20, 30];                 // 抵抗器〔Ω〕
  const VOLTS = [0, 1, 2, 3, 4, 5];         // 1個の回路のつまみ〔V〕
  const TWO_VOLTS = [3, 6];                 // 2個の回路のつまみ〔V〕（12Vは、10Ω並列で電流が大きすぎる）
  /* 2個の組み合わせ。並列は全体の抵抗が整数になる組だけ */
  const PAIRS = { series:[[10,20],[20,30],[10,30]], parallel:[[10,10],[20,30],[30,30]] };
  const round = x => Math.round(x*1e9)/1e9;
  const current = (v, r) => round(v/r);
  const total = (kind, r1, r2) => round(kind==='series' ? r1+r2 : r1*r2/(r1+r2));
  const two = (kind, v, r1, r2) => {
    const R = total(kind,r1,r2), I = current(v,R);
    return kind==='series' ? { R, I, i1:I, i2:I } : { R, I, i1:current(v,r1), i2:current(v,r2) };
  };
  /* 表示：小数第3位まで（いらない0はつけない） */
  const fmt = x => String(Math.round(x*1000)/1000);
  /* 答え合わせ：0.3 と 0.30 と .3 は同じ */
  const sameNumber = (input, ans) => input!=='' && input!=='.' && isFinite(Number(input)) && Math.abs(Number(input)-ans) <= 1e-9*Math.max(1,ans);

  /* 予想と結果：全体の抵抗は、2つの抵抗器より 大きい／2つの間／小さい */
  const relation = (kind, r1, r2) => { const R=total(kind,r1,r2); return R>Math.max(r1,r2) ? 'big' : R<Math.min(r1,r2) ? 'small' : 'between'; };
  /* 式の表示：分数は上下に重ね、R1・R2 の数字は下付きにする（ワークシートと同じ書き方） */
  const mathHTML = s => s.replace(/1\/(R[12]?|\d+)/g, '<span class="frac"><span>1</span><span>$1</span></span>').replace(/R([12])(?!\d)/g, 'R<sub>$1</sub>');

  /* グラフの線の判定。points=[{v,i}]、a・b=生徒が引いた線の2点 */
  /* 点からのずれの許し〔A〕：値の5%。小さい電流でも0.009Aまで。指で引く線なので、少しのずれはよい */
  const tolAt = i => Math.max(0.009, 0.05*i);
  const TOL0 = 0.01;                                  // 原点からのずれの許し〔A〕
  function judgeLine(points, a, b) {
    if (new Set(points.map(p=>p.v)).size < 3) return { ok:false, why:'few' };
    if (Math.abs(b.v-a.v) < 0.5) return { ok:false, why:'short' };
    const m = (b.i-a.i)/(b.v-a.v), c = a.i - m*a.v;
    const miss = points.some(p => Math.abs(p.i-(m*p.v+c)) > tolAt(p.i));
    if (Math.abs(c) > TOL0) return { ok:false, why:'origin' };
    return miss ? { ok:false, why:'miss' } : { ok:true, slope:m };
  }

  /* 問題。f は式の選び方（0番目が正しい式。画面では並べかえる） */
  const F = { V:['V＝R×I','V＝R÷I','V＝I÷R'], I:['I＝V÷R','I＝V×R','I＝R÷V'], R:['R＝V÷I','R＝V×I','R＝I÷V'],
    S:['R＝R1＋R2','R＝R1×R2','1/R＝1/R1＋1/R2'], P:['1/R＝1/R1＋1/R2','R＝R1＋R2','R＝R1×R2'],
    SI:['I＝V÷(R1＋R2)','I＝V×(R1＋R2)','I＝V÷R1＋V÷R2'], PI:['I＝V÷R1＋V÷R2','I＝V÷(R1＋R2)','I＝V×(R1＋R2)'] };
  const q = (group, text, f, ans, unit, x={}) => ({ group, text, f:F[f], ans, unit, ...x });
  const QUIZ = [
    q('law','10Ωの抵抗器に0.3Aの電流が流れている。加わる電圧は何V？','V',3,'V'),
    q('law','20Ωの抵抗器に0.5Aの電流が流れている。加わる電圧は何V？','V',10,'V'),
    q('law','30Ωの抵抗器に200mAの電流が流れている。加わる電圧は何V？','V',6,'V',{ ma:true }),
    q('law','20Ωの抵抗器に6Vの電圧を加える。流れる電流は何A？','I',0.3,'A'),
    q('law','30Ωの抵抗器に9Vの電圧を加える。流れる電流は何A？','I',0.3,'A'),
    q('law','60Ωの抵抗器に3Vの電圧を加える。流れる電流は何mA？','I',50,'mA',{ ma:true }),
    q('law','12Vの電圧を加えると0.4Aの電流が流れた。抵抗は何Ω？','R',30,'Ω'),
    q('law','5Vの電圧を加えると0.1Aの電流が流れた。抵抗は何Ω？','R',50,'Ω'),
    q('law','6Vの電圧を加えると150mAの電流が流れた。抵抗は何Ω？','R',40,'Ω',{ ma:true }),
    q('comp','10Ωと20Ωの抵抗器を直列につなぐ。全体の抵抗は何Ω？','S',30,'Ω'),
    q('comp','15Ωと25Ωの抵抗器を直列につなぐ。全体の抵抗は何Ω？','S',40,'Ω'),
    q('comp','10Ωと10Ωの抵抗器を並列につなぐ。全体の抵抗は何Ω？','P',5,'Ω'),
    q('comp','20Ωと30Ωの抵抗器を並列につなぐ。全体の抵抗は何Ω？','P',12,'Ω'),
    q('comp','10Ωと20Ωの抵抗器を直列につなぎ、全体に6Vを加える。回路を流れる電流は何A？','SI',0.2,'A'),
    q('comp','20Ωと30Ωの抵抗器を並列につなぎ、全体に6Vを加える。全体の電流は何A？','PI',0.5,'A'),
  ];
  /* まちがいの手がかり */
  function hint(qz, input) {
    if (input==='' || input==='.') return 'empty';
    const x = Number(input);
    if (qz.ma && [1000, 0.001].some(k => Math.abs(x-qz.ans*k) <= 1e-9*Math.max(1,qz.ans*k))) return 'ma';
    if (qz.f[0]==='1/R＝1/R1＋1/R2' && Math.abs(x-1/qz.ans) <= 0.002) return 'inverse';
    return 'calc';
  }
  return { RES, VOLTS, TWO_VOLTS, PAIRS, current, total, two, fmt, sameNumber, relation, mathHTML, tolAt, judgeLine, QUIZ, hint };
})();
if (typeof module !== 'undefined') module.exports = Model;
