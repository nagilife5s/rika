'use strict';
/* jikai-navi/js/navi.js の部品と動きを写したもの（元は変えていない） */
/* ---------- 部品 ---------- */
const list = a => `<ol class="do">${a.map((x,i) => { const id = state.i+':'+i; return `<li><button data-s="${id}" aria-pressed="${!!state.s[id]}"><i>${state.s[id] ? '✓' : i+1}</i><span>${x}</span></button></li>`; }).join('')}</ol>`;
const checks = (key, a) => `<div class="checks">${a.map((x,i) => { const id = key+i, on = !!state.c[id]; return `<button class="chk" data-c="${id}" aria-pressed="${on}"><span class="box">${on ? '✓' : ''}</span><span>${x}</span></button>`; }).join('')}</div>`;
const allOn = (key, n) => Array.from({length:n}, (_,i) => state.c[key+i]).every(Boolean);
/* 1つの手順の画面：安全（この画面の操作の分）→ 図と、することの番号 */
const stepPage = (warn, fig, caption, steps) => `<p class="warn">${warn}</p><div class="step"><div><figure class="fig">${fig}<figcaption>${caption}</figcaption></figure></div><div><div class="card">${list(steps)}</div></div></div>`;

const PAGE_LIST = PAGES();
/* ---------- 動き ---------- */
const fresh = () => ({ i:0, c:{}, s:{}, seen:{0:true} });
let state = fresh();
try { state = Object.assign(state, JSON.parse(sessionStorage.getItem(STORE) || '{}')); } catch (e) {}
const save = () => { try { sessionStorage.setItem(STORE, JSON.stringify(state)); } catch (e) {} };
const SAFE = 1;                                  // 安全の手順の番号
const limit = i => (i > SAFE && !allOn('safe',SAFE_N)) ? SAFE : i;   // 安全を確かめるまで、先へは進めない
let shown = -1;
/* 緑の✓：安全と片づけは、全部確かめた時だけ。ほかは、開いた手順 */
const done = (p, i) => p.need ? allOn(p.need, p.n) : !!state.seen[i];
function rail() {
  $('rail').innerHTML = PAGE_LIST.map((p,i) => `<button data-go="${i}" class="${done(p, i) && i !== state.i ? 'seen' : ''}" ${i === state.i ? 'aria-current="step"' : ''} aria-label="${i+1}　${p.t}"><b>${i+1}</b><span>${p.tab}</span></button>`).join('');
}
function render(dir) {
  const P = PAGE_LIST[state.i], moved = shown !== state.i; shown = state.i;
  const top = $('main').scrollTop;
  rail();
  $('main').innerHTML = `<div class="page${moved ? (dir < 0 ? ' back' : '') : '" style="animation:none'}"><h2>${P.t}</h2>${P.h()}</div>`;
  $('main').scrollTop = moved ? 0 : top;
  if (moved) $('chara').innerHTML = P.who.map(([f,alt,pose]) => `<img src="chara/${pose && ART[pose] || f}.webp" alt="${alt}">`).join('') + `<p class="say${P.warnSay ? ' warn' : ''}">${P.say}</p>`;
  $('back').disabled = state.i === 0;
  $('next').disabled = state.i === PAGE_LIST.length-1;
  const marks = [...$('main').querySelectorAll('[data-s],[data-c]')];
  $('next').classList.toggle('ready', marks.length > 0 && marks.every(m => m.getAttribute('aria-pressed') === 'true'));
  save();
}
const say = text => { $('chara').querySelector('.say').textContent = text; };
function go(i) {
  i = Math.max(0, Math.min(PAGE_LIST.length-1, i)); if (i === state.i) return;
  const to = limit(i), dir = to - state.i;
  if (to !== i) {
    if (state.i !== SAFE) { state.i = SAFE; state.seen[SAFE] = true; render(dir); }
    Sound.play('ng'); say(`${SAFE_N}つ全部を確かめてから進もう。`);
    $('main').querySelectorAll('.chk[aria-pressed="false"]').forEach(b => b.classList.add('miss'));
    return;
  }
  state.i = to; state.seen[to] = true; Sound.play('tap'); render(dir);
}
$('back').addEventListener('click', () => go(state.i-1));
$('next').addEventListener('click', () => go(state.i+1));
$('rail').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) go(+b.dataset.go); });
$('main').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset, P = PAGE_LIST[state.i];
  if (d.reset) restart(b);
  else if (d.s) { state.s[d.s] = !state.s[d.s]; Sound.play(state.s[d.s] ? 'snap' : 'undo'); render(); }
  else if (d.c) {
    say(P.say);
    state.c[d.c] = !state.c[d.c];
    Sound.play(state.c[d.c] ? (allOn(P.need,P.n) ? (P.need === 'tidy' ? 'clear' : 'ok') : 'snap') : 'undo');
    render();
    if (P.need === 'tidy' && allOn('tidy',4)) $('main').scrollTop = $('main').scrollHeight;
  }
});
/* 横にはらうと、前後の手順へ */
let touch = null;
$('main').addEventListener('pointerdown', e => { touch = e.pointerType === 'touch' ? [e.clientX, e.clientY] : null; });
$('main').addEventListener('pointerup', e => {
  if (!touch) return; const dx = e.clientX-touch[0], dy = e.clientY-touch[1]; touch = null;
  if (Math.abs(dx) > 90 && Math.abs(dy) < 50) go(state.i + (dx < 0 ? 1 : -1));
});
$('main').style.touchAction = 'pan-y';
window.addEventListener('keydown', e => { if (e.key === 'ArrowRight') go(state.i+1); else if (e.key === 'ArrowLeft') go(state.i-1); });
const soundLabel = () => { $('soundBtn').textContent = Sound.on ? '🔊 音あり' : '🔇 音なし'; };
$('soundBtn').addEventListener('click', () => { Sound.toggle(); soundLabel(); }); soundLabel();
let armed = null;
function restart(b) {
  if (!armed) { b.textContent = 'もう一度押す'; Sound.play('tap'); armed = setTimeout(() => { armed = null; b.textContent = 'はじめから'; }, 3000); return; }
  clearTimeout(armed); armed = null; b.textContent = 'はじめから'; state = fresh(); shown = -1; render();
}
$('resetBtn').addEventListener('click', () => restart($('resetBtn')));
/* 確認用：#s=4（安全を確かめていないと、安全の画面まで） */
{ const n = +new URLSearchParams(location.hash.slice(1)).get('s');
  if (n > 0) state.i = Math.min(PAGE_LIST.length, n) - 1;
  state.i = limit(state.i); state.seen[state.i] = true; }
render();
