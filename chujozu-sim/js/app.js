/* 画面の流れ。状態はここに集める。 */
(function () {
  'use strict';
  const G = window.Geo, Tex = window.Tex;
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const NAMES = ['A', 'B', 'C', 'D', 'E'];
  const ANSWERS = [['flat', '水平'], ['east', '東へ低い'], ['west', '西へ低い'], ['north', '北へ低い'], ['south', '南へ低い']];
  const CHARA = {
    kangei: ['chara/nagira-kangei.webp', 'なぎら'], kashige: ['chara/nagira-kashige.webp', 'なぎら'],
    mizu: ['chara/mizu.webp', '水の精霊'], mahou: ['chara/mahou-b.webp', '魔法使いB'],
    kangaeru: ['chara/nagira-kangaeru.webp', 'なぎら'], hakushu: ['chara/nagira-hakushu.webp', 'なぎら'], uun: ['chara/nagira-uun.webp', 'なぎら'],
  };
  const fresh = () => ({ holes: [], answer: null, align: 'elev', merged: false, compared: false, band: false, seenEW: false,
    sec: { axis: 'ew', ew: 0, ns: 0 }, sawSlope: false }); // sec＝平面でほる断面。「切る」で選んだ所を引きつぐ
  const state = { mountain: 'm1', mode: 'view', m: { m1: fresh(), m2: fresh() }, quiz: null, digView: 'plane', shape: 'rect' }; // shape＝柱状図の形（画面や山を変えても続く）
  const QUIZ = G.quiz();
  const S = () => state.m[state.mountain];
  const M = () => G.MOUNTAINS[state.mountain];
  const answerText = () => (ANSWERS.find(a => a[0] === S().answer) || [])[1];
  const cutLocked = () => state.mountain === 'm2' && !S().answer;

  const big = () => window.innerWidth >= 1600 && window.innerHeight >= 900;       // 電子黒板
  const low = () => window.innerWidth > window.innerHeight && window.innerHeight <= 760; // 高さの低い横画面

  /* そろえて重ねたとき、どの高さまで分かっているか。done＝すき間なく、3本以上で、合わせて35m以上 */
  function coverage(cores) {
    const spans = [];
    for (const s of G.merge(cores)) {
      if (s.gap) continue;
      const last = spans[spans.length - 1];
      if (last && Math.abs(last.bot - s.top) < 1e-6) last.bot = s.bot; else spans.push({ top: s.top, bot: s.bot });
    }
    const total = spans.reduce((a, p) => a + p.top - p.bot, 0);
    return { spans, done: spans.length === 1 && cores.length >= 3 && total >= 35 };
  }
  const rangeText = c => '標高' + c.spans.slice().reverse().map(p => `${p.bot}〜${p.top}m`).join('と');
  /* ２の山は、西から東の順にならべ、目じるしには方角を付ける */
  function boardHoles() {
    const holes = S().holes;
    if (state.mountain !== 'm2') return holes;
    return holes.slice().sort((a, b) => a.x - b.x).map(o => {
      const mk = G.MARKS.find(m => m.x === o.x && m.y === o.y);
      return { ...o, label: mk ? `${o.name} ${mk.label}` : o.name };
    });
  }

  const planeOn = () => state.mode === 'dig' && state.digView === 'plane';
  const section = () => { const c = S().sec; return { axis: c.axis, pos: c[c.axis] }; };
  const marks = () => state.mountain === 'm2' ? G.MARKS : [];

  let world, board, plane, swapTimer, quizRun = 0, autoCut = false;
  const stage = $('#stage'), panel = $('#panel');

  /* ---------- 小道具 ---------- */
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'onclick' || k === 'oninput') el[k] = v;
      else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids) if (c != null && c !== false) el.append(c);
    return el;
  }
  const button = (text, cls, onclick, attrs) => h('button', { class: 'btn ' + (cls || ''), type: 'button', onclick, ...attrs }, text);
  let toastTimer;
  function toast(text) {
    const t = $('#toast'); t.textContent = text; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
  }
  let shown = '';
  function say(who, text) {
    const box = $('#chara');
    box.dataset.who = who || '';
    if (!who) { box.hidden = true; shown = ''; return; }
    const key = who + text;
    box.hidden = false;
    if (key === shown) return;
    shown = key;
    const [src, name] = CHARA[who];
    const img = h('img', { src, alt: name }), p = h('p', {}, text);
    box.replaceChildren(img, p);
  }
  function legend() {
    const box = h('div', { class: 'legend', 'aria-label': '地層の種類' });
    for (const k of ['sand', 'gravel', 'mud', 'ash']) {
      const c = Tex.canvas(48, 36), ctx = c.getContext('2d');
      window.fillLayer(ctx, k, 0, 0, 48, 36, 0.5);
      box.append(h('span', {}, c, G.KINDS[k].name));
    }
    return box;
  }
  const help = text => h('p', { class: 'help' }, text); // せまい画面では省く説明
  const heading = (title, sub) => h('h2', {}, title, sub ? h('small', {}, sub) : null);

  /* ---------- 画面の切りかえ ---------- */
  function setMode(mode) {
    if (state.mode === 'quiz') return leaveQuiz(mode);
    if (mode === 'cut' && cutLocked()) return toast('ほって、標高でそろえて、向きを予想すると切れるようになります');
    if (mode === 'align' && !S().holes.length) return toast('先に「ほる」で、地層の筒をとろう');
    if (mode === 'under' && S().holes.length < 3) return toast('3本以上ほると使えます（今 ' + S().holes.length + '本）');
    if (mode === state.mode) return;
    if (state.mode === 'dig') S().band = false;
    clearFlyers();
    state.mode = mode;
    plane.hover = null;
    world.setMode(mode);
    world.setHoles(S().holes, world.drillJob && world.drillJob.name);
    if (mode === 'align') openBoard();
    else board.cancel();
    if (mode === 'under') enterUnder();
    render();
  }
  /* 「そろえる」：筒が断面の本当の場所と標高に立った所から、横へ動いてならぶ */
  function openBoard() {
    const s = S();
    $('#board').hidden = false;
    if (!s.merged) s.align = 'elev';
    board.set(boardHoles(), s, state.mountain === 'm2' ? '西 ← → 東' : '', { m: M(), sec: section() });
    if (!s.merged) board.intro();
  }
  function setDigView(v) {
    if (state.digView === v) return;
    world.finishDrill(); clearFlyers();
    state.digView = v; plane.hover = null;
    render();
  }
  function setAxis(axis) {
    if (S().sec.axis === axis) return;
    world.finishDrill(); clearFlyers();
    S().sec.axis = axis; plane.hover = null;
    render();
  }
  /* 図にかいた1本の呼び名。長方形で見ているときは「柱状図」 */
  const colName = () => state.shape === 'rect' ? '柱状図' : '地層の筒';
  /* 長方形⇔筒。高さと位置はそのままで、形だけを変える（動いている途中なら、次のこまから） */
  function setShape(v) {
    if (state.shape === v) return;
    state.shape = window.Board.shape = v;
    render();
    if (state.mode === 'align') board.draw();
  }
  /* 「切る」で選んだ向きと場所を、おぼえておく */
  function keepCut() {
    if (autoCut || state.mode !== 'cut') return;
    const c = world.cutState, sec = S().sec;
    sec.axis = c.axis; sec[c.axis] = c.pos;
  }
  /* 3本が一直線のとき：もう1つの向きの断面へ */
  function otherAxis(holes) {
    const same = k => holes.length && holes.every(o => Math.abs(o[k] - holes[0][k]) < 6);
    return same('y') ? 'ns' : same('x') ? 'ew' : S().sec.axis === 'ew' ? 'ns' : 'ew';
  }
  function goDig(view, axis) {
    if (axis) S().sec.axis = axis;
    state.digView = view;
    if (state.mode === 'under' && state.mountain === 'm1') S().band = true;
    if (state.mode === 'dig') render(); else setMode('dig');
  }
  /* 3本以上ほったのに、同じ断面の一直線にならんでいるか */
  const inLine = holes => holes.length >= 3 && ['x', 'y'].some(k => holes.every(o => Math.abs(o[k] - holes[0][k]) < 6));
  function nextSteps(main) {
    const axis = otherAxis(S().holes);
    return h('div', { class: 'row' },
      button((axis === 'ns' ? '南北' : '東西') + 'の断面でほる', main ? 'main' : '', () => goDig('plane', axis)),
      button('立体でほる', '', () => goDig('solid')));
  }
  const pressMountain = () => $$('[data-mountain]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mountain === state.mountain));
  /* 立体の入れかえは、うすい幕の下で行う */
  function swapScene(apply) {
    const fade = $('#fade'); fade.classList.add('on');
    clearTimeout(swapTimer);
    swapTimer = setTimeout(() => {
      if (world.view === 'top') world.setTopView(false, true);
      world.mode = 'view';
      world.setMountain(state.mountain);
      apply();
      fade.classList.remove('on');
    }, 300);
  }
  function loadMountain(id) {
    clearFlyers();
    world.finishDrill();
    S().band = false;
    state.mountain = id; state.mode = 'view'; // 画面の表示はすぐ切りかえ、立体は幕の下で
    pressMountain();
    render();
    swapScene(() => {
      world.setHoles(S().holes);
      Object.assign(world.cam, { theta: state.mountain === 'm1' ? -1.0 : -0.1, phi: 0.95, zoom: 1, tx: 0, ty: 4.6, tz: 0, fov: 34, sh: 0.06, home: 1 });
      world.flyTo({ theta: -0.55, phi: 1.19 }, 1100);
      if (state.mode !== 'view') { const m = state.mode; state.mode = 'view'; setMode(m); }
      else render();
    });
  }
  function setMountain(id) {
    if (state.mode === 'quiz') { state.quiz = null; quizRun++; return loadMountain(id); }
    if (id !== state.mountain) loadMountain(id);
  }
  function enterUnder() {
    const s = S(), cores = s.holes.map(x => x.core);
    const res = G.ashPlane(cores);
    const hidden = state.mountain === 'm2' && !s.answer && !!res.plane; // ２の山は、向きを選ぶまで面を出さない
    world.showUnder(s.holes, cores, !hidden && res.plane ? res : null);
    s.underNote = hidden ? 'hidden' : res.plane ? 'plane' : res.pts.length >= 3 ? 'line' : 'few';
    if (s.underNote === 'few' || s.underNote === 'line') s.underFailed = true;
  }

  /* ---------- ほる ---------- */
  function onTap(x, y) {
    if (state.mode === 'quiz') return toast('数字を押して、答えよう');
    if (state.mode !== 'dig') {
      if (state.mode === 'view' && world.view === 'oblique') toast('ほるときは、下の「ほる」を押そう');
      return;
    }
    const p = world.pickGround(x, y);
    if (p) digAt(p.x, p.y);
  }
  function digAt(x, y) {
    const s = S();
    if (world.drillJob) return toast('今ほっているよ（「とばす」で早送り）');
    // 平面では、目じるしへの寄せは断面の上だけ（plane 側で行う）
    if (!planeOn()) for (const mk of marks()) if (Math.hypot(x - mk.x, y - mk.y) < 11) { x = mk.x; y = mk.y; }
    const near = s.holes.find(o => Math.hypot(o.x - x, o.y - y) < 12);
    if (near) return toast(near.name + '地点' + (planeOn() && !window.Section.onSection(near, section()) ? '（別の断面の穴）' : '') + 'のすぐ近くです。少しはなれた所にしよう');
    if (s.holes.length >= 5) return toast('5本までです。どれか1本を消そう');
    const name = NAMES.find(n => !s.holes.some(o => o.name === n));
    const hole = { name, x, y, core: G.core(M(), x, y) };
    s.holes.push(hole);
    s.holes.sort((a, b) => a.name.localeCompare(b.name));
    s.merged = false; s.compared = false;
    world.setHoles(s.holes, name);
    $('#toast').hidden = true;
    const cb = {
      depth: showDepth,
      done: rect => {
        $('#skipBtn').hidden = true;
        world.setHoles(s.holes);
        if (state.mode === 'dig' && S() === s) { render(); fly(hole, rect); }
        else { render(); }
      },
    };
    if (planeOn() && window.Section.onSection(hole, section())) {
      // 立体と同じ「ほり中」の印を使う（とばす・画面の移動がそのまま働く）
      const job = world.drillJob = { name };
      job.skip = plane.drill(hole, {
        depth: (d, pos) => showDepth(d, pos, true),
        done: rect => { if (world.drillJob === job) world.drillJob = null; cb.done(rect); },
      });
    } else world.drill(hole, hole.core, cb);
    $('#skipBtn').hidden = false;
    render();
  }
  function showDepth(d, pos, flat) {
    const el = $('#depth'), skip = $('#skipBtn');
    if (d === null) { el.hidden = true; if (!world.drillJob) skip.hidden = true; return; }
    const r = stage.getBoundingClientRect(), p = flat ? { x: r.left + pos.x, y: r.top + pos.y } : world.screenOf(pos);
    el.hidden = false; el.textContent = d + 'm';
    el.style.transform = `translate(${Math.round(Math.min(r.width - 40, Math.max(40, p.x - r.left)))}px,${Math.round(Math.max(30, p.y - r.top))}px) translate(-50%,-50%)`;
  }
  /* 面をつくる手がかりが足りないとき（'few'＝本数、'line'＝一直線）。足りていれば null */
  function shortage(s) {
    const done = s.holes.filter(o => !(world.drillJob && world.drillJob.name === o.name)), cores = done.map(o => o.core);
    const res = G.ashPlane(cores);
    if (res.plane) { s.underFailed = false; return null; }
    const usable = cores.filter(c => G.hasAshTop(c)).length;
    if (!(done.length >= 3 || (done.length === 2 && usable < 2) || s.underFailed)) return null;
    return res.pts.length >= 3 ? 'line' : 'few';
  }
  /* 土の筒が、画面の横へ飛んでくる */
  let flyers = [];
  function clearFlyers() { flyers.forEach(f => { f.anim.cancel(); f.el.remove(); }); flyers = []; $$('.slot.arriving').forEach(e => e.classList.remove('arriving')); }
  function fly(hole, from) {
    const slot = panel.querySelector(`.slot[data-name="${hole.name}"]`);
    if (!slot) return;
    const target = slot.querySelector('.col canvas');
    slot.scrollIntoView({ block: 'nearest' });
    const to = target.getBoundingClientRect();
    slot.classList.add('arriving');
    const w = parseFloat(target.style.width), ch = parseFloat(target.style.height);
    const el = window.coreCanvas(hole.core, w, coreHeight());
    el.className = 'fly'; document.body.appendChild(el);
    const k = from.h / ch;
    const start = `translate(${from.x - w * k / 2}px,${from.y}px) scale(${k})`;
    const mid = `translate(${(from.x + to.left) / 2 - w / 2}px,${Math.min(from.y, to.top) - 40}px) scale(${(k + 1) / 2 * 1.12}) rotate(-7deg)`;
    const end = `translate(${to.left}px,${to.top}px) scale(1) rotate(0deg)`;
    const anim = el.animate([{ transform: start }, { transform: mid, offset: 0.5 }, { transform: end }], { duration: 650, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'forwards' });
    const rec = { el, anim };
    flyers.push(rec);
    anim.onfinish = () => { el.remove(); flyers = flyers.filter(f => f !== rec); slot.classList.remove('arriving'); };
  }
  function removeHole(name) {
    const s = S();
    if (world.drillJob && world.drillJob.name === name) world.finishDrill();
    clearFlyers();
    s.holes = s.holes.filter(o => o.name !== name);
    s.merged = false; s.compared = false;
    if (!s.holes.length) s.align = 'elev';
    world.setHoles(s.holes, world.drillJob && world.drillJob.name);
    render();
  }
  const coreHeight = () => {
    if (low()) return Math.round(Math.max(56, window.innerHeight * (state.short ? 0.12 : 0.16)));
    const squeeze = state.short ? 0.72 : 1; // 案内が出ているときは、筒を少し短く
    const tall = window.innerHeight, portrait = window.innerHeight >= window.innerWidth;
    return Math.round(squeeze * (portrait ? Math.max(62, Math.min(230, tall * 0.09)) : Math.max(100, Math.min(340, tall * 0.29))));
  };

  /* ---------- パネル ---------- */
  function render() {
    const mode = state.mode, s = S();
    const keepScroll = panel.scrollTop;
    panel.replaceChildren();
    const flat = planeOn();
    $('#board').hidden = mode !== 'align';
    $('#section').hidden = !flat;
    $('#labels').hidden = flat;
    $('#digSw').hidden = mode !== 'dig';
    $('#shapeSw').hidden = mode !== 'align';
    $$('#shapeSw button').forEach(b => b.setAttribute('aria-pressed', b.dataset.shape === state.shape));
    $('#axisSw').hidden = !flat;
    $('#viewSw').hidden = flat || !(mode === 'view' || mode === 'dig' || mode === 'quiz');
    $('#compass').hidden = mode === 'align' || flat;
    $$('#digSw button').forEach(b => b.setAttribute('aria-pressed', b.dataset.dig === state.digView));
    $$('#axisSw button').forEach(b => b.setAttribute('aria-pressed', b.dataset.axis === s.sec.axis));
    if (flat) { $('#scalebar').hidden = true; if (state.mountain === 'm2' && s.sec.axis === 'ew') s.sawSlope = true; }
    $('#vnote').hidden = false;
    if (mode !== 'dig' && mode !== 'quiz') { $('#depth').hidden = true; $('#skipBtn').hidden = true; }
    $('#resetBtn').hidden = mode === 'quiz';
    $('main').classList.toggle('quizzing', mode === 'quiz');
    $('#quizBtn').textContent = mode === 'quiz' ? 'もどる' : 'もんだい';
    $('#quizBtn').setAttribute('aria-pressed', String(mode === 'quiz'));
    $$('#viewSw button').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === world.view));
    // 火山灰の案内：２の山はいつも。１の山は「地中を見る」から「ほりに行く」と進んだときだけ
    const short = mode === 'dig' && (state.mountain === 'm2' || s.band) ? shortage(s) : null;
    if (mode === 'dig' && !short) s.band = false;
    const more = mode === 'dig' && state.mountain === 'm1' && !short ? moreHeights(s) : null;
    state.short = !!(short || more);
    $('main').classList.toggle('hinting', state.short);
    ({ view: panelView, cut: panelCut, dig: panelDig, align: panelAlign, under: panelUnder, quiz: panelQuiz })[mode](s, short, more);
    world.setHint(short ? G.HINT[state.mountain] : null);
    panel.scrollTop = keepScroll;
    $$('.steps button').forEach(b => {
      const k = b.dataset.mode;
      b.setAttribute('aria-current', k === mode ? 'step' : 'false');
      const off = (k === 'cut' && cutLocked()) || (k === 'align' && !s.holes.length) || (k === 'under' && s.holes.length < 3);
      b.setAttribute('aria-disabled', off);
    });
    labels();
    const q = state.quiz;
    if (mode === 'quiz') world.setFlags(q && !q.locked && q.phase === 'ask' ? [QUIZ[q.i].target] : []);
    else world.setMarks(state.mountain === 'm2' && mode === 'dig');
    if (flat) plane.resize();
  }

  function panelView() {
    panel.append(heading(M().name, '300m四方'),
      h('p', {}, '指でなぞると回ります。2本の指で、大きくしたり小さくしたりできます。'),
      help('「真上」を押すと、地図で見られます。'),
      button(state.mountain === 'm1' ? '中を調べる（切る）' : '中を調べる（ほる）', 'main', () => setMode(state.mountain === 'm1' ? 'cut' : 'dig')));
    if (state.mountain === 'm1') say('kangei', 'この山の地面の下は、どうなっているかな？');
    else say('kangei', 'こんどは別の山だよ。まずは、ほって調べよう。');
  }

  function panelCut(s) {
    const cs = world.cutState, ew = cs.axis === 'ew';
    panel.append(heading('山を切る', cs.done ? '断面' : '場所をきめる'));
    const axis = h('div', { class: 'row' },
      button('東西に切る', '', () => { world.setCutAxis('ew'); keepCut(); render(); }, { 'aria-pressed': String(ew) }),
      button('南北に切る', '', () => { world.setCutAxis('ns'); keepCut(); render(); }, { 'aria-pressed': String(!ew) }));
    const range = h('input', { type: 'range', min: -90, max: 90, step: 1, value: cs.pos, 'aria-label': '切る場所', oninput: e => { s.compared = false; world.clearCompare(); world.setCutPos(+e.target.value); } });
    const pos = h('div', { class: 'cutpos' }, h('label', {}, h('span', {}, ew ? '← 南' : '← 西'), h('span', {}, '切る場所'), h('span', {}, ew ? '北 →' : '東 →')), range);
    const go = cs.done
      // もどし終わってから欄をかき直す
      ? button('もどす', '', () => { s.compared = false; world.uncut(() => { if (state.mode === 'cut') render(); }); render(); })
      : button('ここで切る', 'go', () => {
        keepCut();
        world.cut(() => {
          if (state.mode !== 'cut') return;
          if (state.mountain === 'm2' && world.cutState.axis === 'ew') state.m.m2.seenEW = true;
          labels();
        });
        render();
      });
    panel.append(axis, pos, go);
    if (!cs.done) panel.append(help('黄色の面を指で動かしても、場所を変えられます。'));
    else panel.append(legend());
    if (state.mountain === 'm2' && answerText()) panel.append(h('div', { class: 'pick' }, h('span', {}, 'きみの予想：' + answerText())));
    if (state.mountain === 'm1' && s.compared) {
      panel.append(h('p', {}, '左の筒は、とり出した地層を重ねた1本です。横の点線で、層の高さをくらべよう。'));
      say('mahou', '断面と、同じになっている！');
    } else if (cs.done && state.mountain === 'm1') {
      panel.append(button('ボーリングして調べる', 'main', () => setMode('dig')));
      say('kashige', '本物の山は、切れないよね？');
    } else if (cs.done) {
      say('kashige', ew ? '予想とくらべて、どう？' : '東西にも切ると、どう見える？');
    } else say(null);
  }

  /* １の山で、ほかの高さもほるとよいとき。分かっていれば null */
  function moreHeights(s) {
    const cores = s.holes.filter(o => !(world.drillJob && world.drillJob.name === o.name)).map(o => o.core);
    if (cores.length < 2) return null;
    const c = coverage(cores);
    return c.done ? null : c;
  }
  function panelDig(s, short, more) {
    const n = s.holes.length;
    panel.style.setProperty('--coreh', (coreHeight() + 14) + 'px');
    panel.append(heading('柱状図', 'あと ' + (5 - n) + '本'));
    if (short) {
      const [lo, hi] = G.HINT[state.mountain];
      panel.append(h('div', { class: 'hintbox', role: 'status' },
        h('b', {}, short === 'line' ? '3本が一直線にならんでいるよ。' : 'くらべる手がかりが、まだ足りないよ。'),
        h('span', {}, short === 'line' || inLine(s.holes)
          ? `もう1つの向きの断面か立体で、黄色い帯（地表${lo}〜${hi}m）をほってみよう。`
          : `この高さをほってみよう：黄色い帯（地表${lo}〜${hi}m）`),
        n >= 5 ? h('span', {}, state.mountain === 'm1' ? 'もっとほるときは、×で1本消せるよ。' : '×で1本消すと、ほり直せるよ。') : null));
      if (short === 'line' || inLine(s.holes)) panel.append(nextSteps(false));
    } else if (more) {
      panel.append(h('div', { class: 'hintbox soft', role: 'status' },
        h('b', {}, 'ちがう高さもほってみよう。'),
        h('span', {}, `調べたのは${rangeText(more)}だけ。`),
        n >= 5 && more.spans.length > 1 ? h('span', {}, '×で1本消すと、もう1回ほれるよ。') : null));
    } else {
      if (!n) panel.append(h('p', {}, 'ここでは、ボーリング試料（地層を、筒の形にとり出した物）を調べます。'));
      if (state.mountain === 'm2' && !world.drillJob && n < 3) panel.append(h('p', {}, state.digView === 'plane' ? '目じるしは同じ90mの高さ。北は「南北」に。' : '西・北・東の目じるしは、同じ90mの高さです。'));
      else if (!n) panel.append(h('p', {}, state.digView === 'plane' ? '断面を押すと、そこから真下へ15mほります。' : '山でも地図でも、好きな所を押すと15mほります。'));
    }
    const slots = h('div', { class: 'slots' });
    for (const name of NAMES) {
      const o = s.holes.find(x => x.name === name);
      if (!o || (world.drillJob && world.drillJob.name === name)) {
        slots.append(h('div', { class: 'slot empty' }, name, o ? h('small', {}, 'ほり中') : null));
        continue;
      }
      const del = h('button', { class: 'del', type: 'button', 'aria-label': name + 'の' + colName() + 'を消す', onclick: () => removeHole(name) });
      del.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="ln" d="M6 6l12 12M18 6 6 18"/></svg>';
      const col = h('span', { class: 'col' }, window.coreCanvas(o.core, Math.min(big() ? 76 : 48, slotWidth()), coreHeight(), big() ? 20 : slotWidth() >= 34 ? 10 : 0));
      slots.append(h('div', { class: 'slot', 'data-name': name }, h('b', {}, name), h('small', {}, o.core.ground + 'm'), col, del));
    }
    panel.append(slots);
    if (n && !short) panel.append(help('上が地表、下が地表から15m。名前の下は地表の標高。'));
    // 案内が出ているときは、色の説明を省いて、ボタンが全部見えるようにする（平面は図の中に名前がある）
    if (n && !(short && state.digView === 'plane')) panel.append(legend());
    if (n >= 2) panel.append(button('そろえて、くらべる', 'main', () => setMode('align')));
    if (world.drillJob) say('mizu', 'ほっているよ。何が出るかな？');
    else if (short) say('mizu', '黄色い帯の高さを、ほってみよう');
    else if (more) say('mizu', 'ちがう高さも、ほってみよう');
    else if (n) say('mizu', 'とり出した地層を、順にならべたよ');
    else say('mizu', 'ほりたい所を、押してね');
  }
  const slotWidth = () => Math.floor((panel.clientWidth - 24 - 20) / 5) - 4;

  function setAlign(a) {
    const s = S();
    if (s.align === a && !s.merged) return;
    s.align = a; s.merged = false;
    board.align(a === 'elev');
    render();
  }
  function setMerged(on) {
    const s = S();
    s.merged = on;
    if (on) { s.align = 'elev'; board.stack(sayFound); }
    else board.unstack();
    render();
  }
  /* 重ね終わって、１の山が分かったら */
  function sayFound() {
    const s = S();
    if (state.mode === 'align' && state.mountain === 'm1' && s.merged && !board.busy && coverage(s.holes.map(x => x.core)).done) say('mahou', '山を切らずに分かった！');
  }
  function panelAlign(s) {
    const n = s.holes.length, cores = s.holes.map(x => x.core);
    panel.append(heading('そろえて、くらべる', n + '本'),
      h('div', { class: 'row' },
        button('地表でそろえる', '', () => setAlign('ground'), { 'aria-pressed': String(s.align === 'ground') }),
        button('標高でそろえる', s.align === 'ground' ? 'go' : '', () => setAlign('elev'), { 'aria-pressed': String(s.align === 'elev') })),
      s.merged
        ? h('div', { class: 'row tight' }, button('1本ずつにもどす', '', () => setMerged(false)), button('もう1回見る', '', () => setMerged(true)))
        : button('重ねる', 'main', () => setMerged(true), { disabled: n < 2 }),
      legend());
    say(null);
    if (n < 2) { panel.append(h('p', {}, 'もう1本ほると、くらべられます。'), button('ほりに行く', 'main', () => setMode('dig'))); return; }
    const toDig = () => button('ほりに行く', '', () => setMode('dig'));
    if (state.mountain === 'm1') {
      if (!s.merged) {
        if (s.align === 'ground') panel.append(h('p', {}, '上をそろえると、深さでくらべられます。'));
        else if (window.Board.linked(cores)) panel.append(h('p', {}, '帯でつながった所は、同じ層です。'));
        else panel.append(h('p', {}, 'つながる層が、まだ見えない。間の高さもほってみよう。'), toDig());
        return;
      }
      const c = coverage(cores);
      panel.append(button('断面とくらべる', 'go', compare));
      if (!c.done) panel.append(h('p', {}, `分かったのは${rangeText(c)}だけ。ほかの高さもほってみよう。`), toDig());
      else sayFound(); // 重ね終わってから
      return;
    }
    // ２の山：火山灰の上の面が見える筒が3本あり、地図で一直線でないときだけ、向きを選べる
    const res = G.ashPlane(cores);
    const ask = s.align === 'elev' && !!res.plane;
    if (s.answer) {
      panel.append(h('div', { class: 'pick' }, h('span', {}, 'きみの予想：' + answerText()), h('button', { type: 'button', onclick: () => { s.answer = null; render(); } }, 'えらび直す')),
        button('山を切って、たしかめる', 'go', () => setMode('cut')));
    } else if (ask) {
      const box = h('div', { class: 'choices', role: 'group', 'aria-label': '地層の向きの予想' });
      ANSWERS.forEach(([k, t]) => box.append(button(t, '', () => { s.answer = k; render(); toast('予想できた。山を切れるようになったよ'); })));
      panel.append(box);
      // 平面の断面で傾きを見たあとは、柱状図とのつながりを聞く
      say('kashige', s.sawSlope ? '断面で見えた傾きが、柱状図ではどう見える？' : '地層は、どうなっている？');
    } else if (s.align === 'ground') panel.append(h('p', {}, '上をそろえると、深さでくらべられます。標高でもそろえてみよう。'));
    else {
      const k = res.pts.length;
      const line = inLine(s.holes);
      panel.append(h('p', {}, line ? '3本が一直線にならんでいると、向きは決まらない。もう1つの向きの断面か、立体でもほってみよう。'
        : k >= 3 ? '3本が一直線にならんでいると、向きは決まらない。ずらした所もほってみよう。'
          : k === 2 ? '2本では向きが決まらない。もう1か所ほってみよう。'
            : '向きを決めるには、火山灰の上の面が見える' + colName() + 'が3本いるよ。ほかの場所もほってみよう。'), line || k >= 3 ? nextSteps(true) : toDig());
    }
  }
  function compare() {
    const s = S(), col = G.merge(s.holes.map(x => x.core));
    setMode('cut');
    autoCut = true;
    world.setCutAxis('ew');
    world.setCutPos(0);
    autoCut = false;
    world.cut(() => {
      if (state.mode !== 'cut') return;
      s.compared = true; world.showCompare(col); render();
    });
    render();
  }

  function panelUnder(s) {
    panel.append(heading('地中を見る', s.holes.length + '本'),
      h('p', {}, '地層の筒が、ほった場所と高さに立っています。'),
      h('div', { class: 'row' },
        button('ななめから', '', () => world.lookSlant()),
        button('真横から', '', () => world.lookSide())),
      legend());
    if (s.underNote === 'plane') { panel.append(h('p', {}, '火山灰の層の上の面を、つないでいます。「真横から」で、西はしと東はしの高さも見てみよう。')); say('mahou', '火山灰を、面でつないでみたよ。'); }
    else {
      say(null);
      if (s.underNote === 'few') panel.append(h('p', {}, '火山灰の上の面が見える地層の筒が3本あると、面でつなげます。'));
      if (s.underNote === 'line') panel.append(h('p', {}, '3本が一直線にならぶと、面が決まりません。もう1つの向きの断面か、立体でもほってみよう。'), nextSteps(true));
      if (s.underNote === 'few' && inLine(s.holes)) panel.append(h('p', {}, 'もう1つの向きの断面か、立体でもほってみよう。'), nextSteps(true));
      else if (s.underNote === 'few') panel.append(button('ほりに行く', 'main', () => { if (state.mountain === 'm1') s.band = true; setMode('dig'); }));
      if (s.underNote === 'hidden') panel.append(h('p', {}, '地層の向きを予想すると、面でつなげます。'), button('そろえて予想する', 'main', () => setMode('align')));
    }
  }

  /* ---------- 予想してほる ---------- */
  const quizLocked = i => QUIZ[i].mountain === 'm2' && !state.m.m2.seenEW;
  const ashTop = (mountain, p) => { const c = G.core(G.MOUNTAINS[mountain], p.x, p.y); return c.ground - G.ashDepth(c); };
  const quizHole = (mountain, p) => ({ name: p.name, x: p.x, y: p.y, core: G.core(G.MOUNTAINS[mountain], p.x, p.y) });

  function openQuiz(i) {
    quizRun++;
    world.finishDrill(); clearFlyers(); board.cancel();
    const locked = quizLocked(i), q = QUIZ[i];
    state.quiz = { i, locked, phase: 'ask', pick: null, back: state.quiz ? state.quiz.back : state.mountain };
    state.mode = 'quiz';
    if (!locked) state.mountain = q.mountain;
    pressMountain();
    $('#toast').hidden = true;
    render();
    panel.scrollTop = 0;
    if (locked) { world.setHoles([]); return; }
    swapScene(() => {
      world.setMode('quiz');
      world.setHoles(q.clues.map(c => quizHole(q.mountain, c)));
      const theta = Math.max(-1, Math.min(0.55, Math.atan2(q.target.x, -q.target.y)));
      Object.assign(world.cam, { theta: theta - 0.35, phi: 0.95, zoom: 1, tx: 0, ty: 4.6, tz: 0, fov: 34, sh: 0.06, home: 1 });
      world.flyTo({ theta, phi: 0.84 }, 1100);
      render();
    });
  }
  function leaveQuiz(mode) {
    const back = state.quiz ? state.quiz.back : state.mountain;
    quizRun++; state.quiz = null;
    loadMountain(back);
    if (mode && mode !== 'view') setMode(mode);
  }
  function answerQuiz(n) {
    const z = state.quiz;
    if (!z || z.locked || z.phase !== 'ask' || $('#fade').classList.contains('on')) return;
    const q = QUIZ[z.i], run = quizRun, hole = quizHole(q.mountain, q.target);
    const all = q.clues.map(c => quizHole(q.mountain, c)).concat(hole);
    z.phase = 'drill'; z.pick = n;
    $('#toast').hidden = true;
    world.setHoles(all, hole.name);
    world.drill(hole, hole.core, {
      depth: showDepth,
      done: () => {
        if (run !== quizRun || state.mode !== 'quiz') return;
        $('#skipBtn').hidden = true;
        z.phase = 'result';
        world.setHoles(all);
        render();
        panel.scrollTop = 0;
      },
    });
    $('#skipBtn').hidden = false;
    render();
  }
  /* 答えのたしかめ方。数は data.js の筒から出す */
  function quizReason(i) {
    const q = QUIZ[i], t = q.target, answer = G.quizAnswer(q), top = t.ground - answer;
    const clue = q.clues.map(c => ({ c, depth: G.ashDepth(G.core(G.MOUNTAINS[q.mountain], c.x, c.y)), top: ashTop(q.mountain, c) }));
    const from = k => `${clue[k].c.name}の${colName()}：${clue[k].c.ground}−${clue[k].depth}＝${clue[k].top}m`;
    const formula = `地表${t.ground}m − 火山灰の上の面${top}m ＝ ${answer}m`;
    if (q.mountain === 'm1') return { look: `手がかりの${colName()}で、火山灰の上の面の標高を出そう。`, lines: [from(0), '１の山の火山灰は、どこでも同じ高さ。', formula] };
    if (t.x !== 0) return { look: '西と北で、火山灰の上の面の標高をくらべよう。', lines: [from(0), from(1), `東へ同じだけ進むと、また${clue[0].top - clue[1].top}m低くなる。`, formula] };
    return { look: `「ここ」は北の${colName()}のまっすぐ南。東西の位置が同じ${state.shape === 'rect' ? '柱状図' : '筒'}を見よう。`, lines: [from(1), '南北に動いても、火山灰の高さは同じ。', formula] };
  }
  function panelQuiz() {
    const z = state.quiz;
    if (!z) return;
    const q = QUIZ[z.i];
    panel.append(heading('予想してほる', `第${z.i + 1}問／${QUIZ.length}`));
    const tabs = h('div', { class: 'qtabs', role: 'group', 'aria-label': '問題をえらぶ' });
    QUIZ.forEach((_, i) => tabs.append(button(String(i + 1), quizLocked(i) ? 'locked' : '', () => openQuiz(i), { 'aria-pressed': String(i === z.i), 'aria-label': `第${i + 1}問` + (quizLocked(i) ? '（まだ開かない）' : '') })));
    panel.append(tabs);
    if (z.locked) {
      const ready = !!state.m.m2.answer;
      panel.append(h('p', {}, '第3問と第4問は、２の山を東西に切って、断面を見ると開きます。'),
        h('p', {}, ready ? '「切る」で「東西に切る」→「ここで切る」を押そう。' : 'まず、ほって標高でそろえ、向きを予想しよう。そのあと東西に切るよ。'),
        button(ready ? '２の山を切りに行く' : '２の山を調べに行く', 'main', () => { state.quiz.back = 'm2'; leaveQuiz(ready ? 'cut' : 'dig'); }));
      say('kashige', '先に、２の山を調べてみよう。');
      return;
    }
    panel.append(h('p', { class: 'premise' }, q.mountain === 'm1' ? '１の山の地層は水平です。' : '２の山の地層は東へ低くなっています。南北では同じ高さです。'));
    if (z.i === 0 && z.phase === 'ask') panel.append(help(state.shape === 'rect' ? '柱状図は、ボーリング試料（地層を、筒の形にとり出した物）のようすをかいた図です。' : '地層の筒は、ボーリング試料（地層を、筒の形にとり出した物）です。'));
    const done = z.phase === 'result', ch = low() ? 56 : window.innerWidth > window.innerHeight && window.innerHeight <= 840 ? 76 : Math.round(Math.max(56, Math.min(190, window.innerHeight * (window.innerHeight >= window.innerWidth ? 0.07 : window.innerHeight < 900 ? 0.115 : 0.17))));
    const col = (p, hidden, here) => {
      const core = G.core(G.MOUNTAINS[q.mountain], p.x, p.y), depth = G.ashDepth(core);
      return h('div', { class: 'qcol' + (here ? ' here' : '') },
        h('b', {}, p.name), h('small', {}, '地表' + p.ground + 'm'),
        hidden ? h('span', { class: 'unknown', style: `height:${ch}px` }, '？') : h('span', { class: 'col' }, window.coreCanvas(core, big() ? 76 : 40, ch, big() ? 20 : 10)),
        h('small', { class: 'ashat' }, hidden ? '火山灰は？' : `火山灰 ${depth}mから`));
    };
    const cols = h('div', { class: 'qcols' + (q.clues.length === 1 ? ' two' : '') });
    q.clues.forEach(c => cols.append(col(c, false, false)));
    cols.append(col(q.target, !done, true));
    panel.append(cols);
    if (z.phase === 'ask') {
      panel.append(h('p', { class: 'ask' }, 'ここをほると、火山灰は地表から何mで出る？'));
      const pad = h('div', { class: 'pad', role: 'group', 'aria-label': '答え（m）' });
      for (let n = 0; n <= G.DEPTH; n++) pad.append(button(n + 'm', '', () => answerQuiz(n)));
      panel.append(pad, help('数字を押すと、ほって確かめます。'));
      say(z.i % 2 ? 'kashige' : 'kangaeru', z.i < 2 ? `手がかりの${colName()}から、考えてみよう。` : `2本の${colName()}を、くらべてみよう。`);
      return;
    }
    if (z.phase === 'drill') {
      panel.append(h('p', { class: 'ask' }, `きみの予想：${z.pick}m。ほって確かめるよ。`));
      say('kangaeru', 'さて、何mで出るかな？');
      return;
    }
    const answer = G.quizAnswer(q), ok = z.pick === answer, why = quizReason(z.i);
    const near = Math.abs(z.pick - answer) === 1; // 「おしい」は1mちがいだけ
    const asClue = q.clues.some(c => G.ashDepth(G.core(G.MOUNTAINS[q.mountain], c.x, c.y)) === z.pick);
    const box = h('div', { class: 'result ' + (ok ? 'ok' : 'ng'), role: 'status' },
      h('b', {}, ok ? `正解！ ${answer}mで出た。` : near ? `おしい。予想は${z.pick}m、出たのは${answer}m。` : `予想は${z.pick}m。出たのは${answer}mだったよ。`),
      ok ? null : h('span', {}, asClue ? '深さは同じかな？ 地表の高さがちがうよ。' : '見る所：' + why.look));
    why.lines.forEach((t, i) => box.append(h('span', { class: i === why.lines.length - 1 ? 'formula' : '' }, t)));
    const next = z.i < QUIZ.length - 1 ? button('次の問題', 'main', () => openQuiz(z.i + 1)) : button('山にもどる', 'main', () => leaveQuiz());
    panel.append(box, h('div', { class: 'row' }, button('もう一度', '', () => openQuiz(z.i)), next));
    if (ok) say('hakushu', 'すごい！ 考えた通りだね。');
    else say('uun', '式の数を、いっしょに見てみよう。');
  }

  /* ---------- 立体の上の札 ---------- */
  function labels() {
    const list = [], mode = state.mode, s = S(), m = M();
    const top = () => world.uniforms.uMap.value > 0.75;
    const V = (x, y, z) => world.groundPos(x, y, z);
    const quiet = () => !world.drillJob; // ほっている間は、やぐらと深さの札だけにする
    const narrow = stage.clientWidth < 500;
    if (mode === 'view' || mode === 'dig' || mode === 'under' || mode === 'quiz') {
      // 方角の札は、台のふちに。山のかげになる向きは消す
      // 地中を見るときは土台がないので、手前の西と東だけ
      if (mode === 'under') for (const [t, x] of [['西', -1], ['東', 1]]) list.push({ html: t, cls: 'dir', pos: new THREE.Vector3(x * 12, window.WorldUtil.Y(44), 14), when: () => world.cam.phi > 1.45 });
      else for (const [t, x, y] of [['北', 0, 1], ['南', 0, -1], ['東', 1, 0], ['西', -1, 0]]) {
        const pos = new THREE.Vector3(x * 16.3, -0.45, -y * 16.3);
        list.push({ html: t, cls: 'dir', pos, when: () => quiet() && (world.uniforms.uMap.value > 0.5 || !world.hiddenByMountain(pos)) });
      }
      // 等高線の数字（地図になったら出る）
      for (const [elev, ang] of [[50, -1.9], [60, -1.75], [70, -1.62], [80, -1.5], [90, -1.38]]) {
        let r = 0; while (r < 149 && m.height(r * Math.cos(ang), r * Math.sin(ang)) > elev) r += 0.5;
        list.push({ html: elev + 'm', cls: 'contour', pos: V(r * Math.cos(ang), r * Math.sin(ang), 0.1), when: () => mode !== 'under' && top() });
      }
    }
    if (mode === 'view' || mode === 'dig') for (const o of s.holes) {
      if (world.drillJob && world.drillJob.name === o.name) continue;
      // せまい画面では記号だけにして、穴と線で結ぶ
      list.push(narrow ? { html: `<b>${o.name}</b>`, cls: 'hole lead only', lead: 16, pos: V(o.x, o.y, 0.1), anchor: 'bottom', when: quiet }
        : { html: `<b>${o.name}</b>${o.core.ground}m`, cls: 'hole', pos: V(o.x, o.y, 1.55), anchor: 'bottom', when: quiet });
    }
    if (mode === 'dig' && state.mountain === 'm2') for (const mk of G.MARKS) {
      if (s.holes.some(o => o.x === mk.x && o.y === mk.y)) continue;
      list.push({ html: mk.label, cls: 'mark', pos: V(mk.x, mk.y, 2.2), anchor: 'bottom', click: () => digAt(mk.x, mk.y), when: quiet });
    }
    // 地中：札から本当の地表の高さへ、引き出し線を下ろす
    if (mode === 'under') for (const o of s.holes) list.push({ html: `<b>${o.name}</b>地表${o.core.ground}m`, cls: 'hole lead', lead: narrow ? 26 : 40, pos: window.WorldUtil.toW(o.x, o.y, o.core.ground), anchor: 'bottom' });
    if (mode === 'under') {
      world.gridAnchors().forEach(n => list.push({ html: n.text, cls: 'grid', pos: n.pos }));
      (world.planeEnds || []).forEach(n => list.push({ html: n.text, cls: 'end', pos: n.pos, anchor: n.side, when: () => world.ashDone }));
    }
    if (mode === 'quiz' && state.quiz && !state.quiz.locked) {
      const z = state.quiz, q = QUIZ[z.i];
      for (const c of q.clues) list.push({ html: `${c.name}　地表${c.ground}m`, cls: 'hole clue', pos: V(c.x, c.y, 1.55), anchor: 'bottom', when: quiet });
      list.push({ html: `ここ${z.phase === 'ask' ? 'をほる' : ''}　地表${q.target.ground}m`, cls: 'mark', pos: V(q.target.x, q.target.y, 2.2), anchor: 'bottom', when: quiet });
    }
    if (mode === 'cut' && world.cutState.done && world.sectionCols) {
      const a = world.sectionAnchors(), ready = () => world.cutState.t > 0.9;
      a.names.forEach(n => list.push({ html: G.KINDS[n.kind].name, cls: 'layer', pos: n.pos, when: ready }));
      a.ticks.forEach(n => list.push({ html: n.text, cls: 'tick', pos: n.pos, when: ready }));
      a.ends.forEach(n => list.push({ html: n.text, cls: 'dir', pos: n.pos, when: ready }));
      if (world.compareTop) list.push({ html: '重ねた1本', cls: '', pos: world.compareTop, anchor: 'bottom' });
    }
    world.setLabels(list);
  }
  function onRender() {
    const c = world.cam;
    $('#needle').setAttribute('transform', `rotate(${c.theta * 180 / Math.PI})`);
    const bar = $('#scalebar'), show = !planeOn() && world.uniforms.uMap.value > 0.9 && (state.mode === 'view' || state.mode === 'dig' || state.mode === 'quiz');
    bar.hidden = !show;
    if (show) {
      const a = world.screenOf(new THREE.Vector3(-5, 4, 0)), b = world.screenOf(new THREE.Vector3(5, 4, 0));
      bar.querySelector('i').style.width = Math.hypot(a.x - b.x, a.y - b.y) + 'px';
    }
  }

  /* ---------- はじめる ---------- */
  function fail() { $('#nogl').hidden = false; }
  function init() {
    try {
      if (!window.THREE) throw new Error('no three');
      const c = document.createElement('canvas');
      if (!(c.getContext('webgl2') || c.getContext('webgl'))) throw new Error('no webgl');
      world = new window.World(stage, $('#labels'));
    } catch (e) { console.warn(e); return fail(); }
    board = new window.Board($('#board'));
    plane = new window.Section($('#section'), () => ({
      m: M(), sec: section(), holes: S().holes, marks: marks(),
      drilling: world.drillJob && world.drillJob.name,
      hint: world.hint ? G.HINT[state.mountain] : null,
    }));
    plane.onDig = p => digAt(p.x, p.y);
    world.onTap = onTap;
    world.onRender = onRender;
    world.onCutChange = () => { if (state.mode === 'cut') { keepCut(); labels(); } };
    $$('#digSw button').forEach(b => b.onclick = () => setDigView(b.dataset.dig));
    $$('#axisSw button').forEach(b => b.onclick = () => setAxis(b.dataset.axis));
    $$('#shapeSw button').forEach(b => b.onclick = () => setShape(b.dataset.shape));
    world.resize();
    world.setMountain('m1');
    Object.assign(world.cam, { theta: -1.35, phi: 0.8, zoom: 1.25 });
    world.flyTo({ theta: -0.55, phi: 1.19, zoom: 1 }, 2200);

    $$('.steps button').forEach(b => b.onclick = () => setMode(b.dataset.mode));
    $$('[data-mountain]').forEach(b => b.onclick = () => setMountain(b.dataset.mountain));
    $$('#viewSw button').forEach(b => b.onclick = () => {
      world.finishDrill();
      world.setTopView(b.dataset.view === 'top');
      render();
    });
    $('#skipBtn').onclick = () => world.finishDrill();
    $('#quizBtn').onclick = () => {
      if (state.mode === 'quiz') return leaveQuiz();
      openQuiz(0);
    };
    $('#resetBtn').onclick = () => {
      const s = S();
      if ((s.holes.length || s.answer) && !window.confirm(M().name + 'の、ほった' + colName() + 'と予想を消します。よいですか？')) return;
      world.finishDrill(); clearFlyers();
      state.m[state.mountain] = fresh();
      state.digView = 'plane'; board.cancel();
      state.shape = window.Board.shape = 'rect';
      world.setTopView(false);
      state.mode = 'x'; setMode('view');
      world.setHoles([]);
      world.resetCut();
      render();
    };
    let raf = 0;
    const onResize = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { clearFlyers(); world.resize(); if (state.mode === 'align') board.resize(); if (planeOn()) plane.resize(); render(); }); };
    new ResizeObserver(onResize).observe(stage);
    render();
    // 画面の確認のための入口
    window.__app = { state, world, board, plane, digAt, setMode, setMountain, setDigView, setAxis, setShape, render, openQuiz, answerQuiz };
  }
  init();
})();
