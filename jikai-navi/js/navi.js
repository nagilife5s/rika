'use strict';
/* 第23時「磁界の見える化」の実験ナビ。
   鉄粉の模様と方位磁針の向きは、ここではかかない（結果は自分の実験で見る）。何もどこにも送らない */
const $ = id => document.getElementById(id);
const INK = '#101733';
const t = (x, y, s, size=18, color='#fff', extra='') => `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="${size}" font-weight="700" fill="${color}" ${extra}>${s}</text>`;
const halo = 'paint-order="stroke" stroke="#14413B" stroke-width="5"';
const svg = (body, vb, label) => `<svg viewBox="${vb}" role="img" aria-label="${label}">${body}</svg>`;

/* ---------- 絵の部品（机を真上から見た形） ---------- */
const magnet = (x, y, s=1) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-86" y="-18" width="180" height="44" rx="5" fill="#000" opacity=".22"/>
  <rect x="-90" y="-22" width="90" height="44" fill="#E5484D"/><rect x="0" y="-22" width="90" height="44" fill="#3D6BE0"/><rect x="-90" y="-22" width="180" height="44" rx="3" fill="none" stroke="${INK}" stroke-width="3"/>
  ${t(-66,1,'N',26)}${t(66,1,'S',26)}</g>`;
/* 紙。下の磁石は、点線で見せる */
const paper = `<rect x="66" y="56" width="368" height="228" rx="6" fill="#000" opacity=".2"/><rect x="60" y="50" width="368" height="228" rx="6" fill="#FFFDF6" stroke="#8A93B5" stroke-width="3"/>`;
const hidden = `<rect x="154" y="142" width="180" height="44" rx="3" fill="#C9D2E2" opacity=".55" stroke="#4C5578" stroke-width="2.5" stroke-dasharray="7 6"/>${t(176,164,'N',22,'#8C0F22')}${t(312,164,'S',22,'#1F3C8C')}`;
/* 鉄粉の点。かたよりなく散らす（模様はかかない） */
function filings() {
  let h = '', seed = 7;
  const rnd = () => (seed = (seed*16807) % 2147483647) / 2147483647;
  for (let j = 0; j < 10; j++) for (let i = 0; i < 16; i++) {
    const x = 72 + i*22 + rnd()*16, y = 62 + j*21 + rnd()*14, a = rnd()*180;
    h += `<path d="M-3.5 0H3.5" stroke="#3A3F52" stroke-width="2.6" stroke-linecap="round" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(0)})"/>`;
  }
  return h;
}
/* 針をかかない方位磁針 */
const compass = (x, y, label='？', r=23) => `<circle cx="${x+2}" cy="${y+4}" r="${r}" fill="#000" opacity=".25"/><circle cx="${x}" cy="${y}" r="${r}" fill="#FFFDF6" stroke="#8A93B5" stroke-width="4"/>${t(x,y+1,label,r*.9,INK)}`;
const bottle = (x, y, turn=0) => `<g transform="translate(${x} ${y})"><rect x="-24" y="-30" width="48" height="60" rx="10" fill="#C9D2E2" stroke="${INK}" stroke-width="3"/><rect x="-18" y="-44" width="36" height="16" rx="4" fill="#5C6478" stroke="${INK}" stroke-width="3"/>${t(0,4,'鉄粉',15,INK, turn ? `transform="rotate(${-turn} 0 4)"` : '')}</g>`;
const SPOTS = [[108,164],[150,96],[244,88],[340,96],[384,164],[244,242]];

const FIG = {
  sprinkle: svg(paper + hidden + filings() + `<g transform="translate(386 34) rotate(-130)">${bottle(0,0,-130)}</g>
    <g stroke="#3A3F52" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 9" fill="none"><path d="M358 58q-24 10-36 44M366 68q-12 14-14 40M348 52q-30 8-50 32"/></g>${t(244,304,'点線は、紙の下の棒磁石',17,'#fff',halo)}`,
    '0 0 488 320', '棒磁石の上に紙を置き、鉄粉をうすくまく'),
  tap: svg(paper + hidden + filings() + `<g fill="none" stroke="#FF9D3C" stroke-width="5" stroke-linecap="round"><path d="M404 236q-14 6-18 20M392 220q-26 10-32 38"/></g>
    <g transform="translate(426 272) rotate(-40)"><rect x="-16" y="-4" width="32" height="70" rx="16" fill="#FFCFA6" stroke="${INK}" stroke-width="3"/><rect x="-9" y="2" width="18" height="16" rx="8" fill="#FFE5D0"/></g>
    ${t(226,304,'紙のはしを、指で軽くトントン',17,'#fff',halo)}`, '0 0 488 320', '紙のはしを指で軽くたたく'),
  photo: svg(`<path d="M0 268H488" stroke="#C9D2E2" stroke-width="5"/>
    <rect x="150" y="238" width="188" height="30" rx="3" fill="#8A93B5" stroke="${INK}" stroke-width="3"/>${t(196,253,'N',20)}${t(292,253,'S',20)}
    <rect x="94" y="230" width="300" height="9" fill="#FFFDF6" stroke="#4C5578" stroke-width="2"/>
    <g transform="translate(244 62)"><rect x="-70" y="-34" width="140" height="52" rx="9" fill="#232B45" stroke="#fff" stroke-width="3"/><circle cx="0" cy="18" r="8" fill="#8FD3FF" stroke="${INK}" stroke-width="3"/>${t(0,-9,'タブレット',20)}</g>
    <path d="M232 92L120 226M256 92L368 226" stroke="#FFE08A" stroke-width="3" stroke-dasharray="8 8" fill="none"/>
    <g stroke="#FF9D3C" stroke-width="5" fill="none" stroke-linecap="round"><path d="M430 62V224M418 76L430 60L442 76M418 210L430 226L442 210"/></g>
    ${t(400,42,'はなす',22,'#FFD45C',halo)}${t(244,162,'真上から',22,'#fff',halo)}${t(244,296,'紙の下の磁石',17,'#fff',halo)}`, '0 0 488 320', 'タブレットを磁石からはなして、真上から写真をとる'),
  swap: svg(`<g transform="translate(14 0)">${t(108,28,'① 鉄粉をもどす',20,'#FFE08A',halo)}
    <path d="M24 108Q108 160 192 108L184 132Q108 188 32 132Z" fill="#FFFDF6" stroke="#8A93B5" stroke-width="3"/>
    <g stroke="#3A3F52" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 8"><path d="M56 128Q108 158 160 128M70 140Q108 164 146 140"/></g>
    <path d="M108 100V56M94 70L108 54L122 70" stroke="#FF9D3C" stroke-width="6" fill="none" stroke-linecap="round"/>
    <path d="M108 172V196M98 186L108 198L118 186" stroke="#FF9D3C" stroke-width="5" fill="none" stroke-linecap="round"/>
    ${bottle(108,250)}</g>
    <path d="M244 20V300" stroke="#fff" stroke-width="2" stroke-dasharray="6 8" opacity=".6"/>
    ${t(366,28,'② 新しい紙',20,'#FFE08A',halo)}
    <rect x="276" y="62" width="180" height="128" rx="6" fill="#FFFDF6" stroke="#8A93B5" stroke-width="3"/>
    <path d="M366 202V226M356 216L366 228L376 216" stroke="#FF9D3C" stroke-width="5" fill="none" stroke-linecap="round"/>
    ${magnet(366,262,.82)}`, '0 0 488 320', '紙を持ち上げて磁石からはなし、鉄粉を容器にもどしてから、新しい紙をのせる'),
  compass: svg(paper + hidden + SPOTS.map(([x,y]) => compass(x,y)).join('') + t(244,304,'新しい紙の上に置く（場所は変えてよい）',19,'#fff',halo), '0 0 488 320', '新しい紙の上で、磁石のまわりに方位磁針を置く'),
  record: svg(`<rect x="66" y="26" width="368" height="276" rx="6" fill="#000" opacity=".2"/><rect x="60" y="20" width="368" height="276" rx="6" fill="#FFFDF6" stroke="#8A93B5" stroke-width="3"/>
    ${t(244,44,'記録',20,INK)}${magnet(244,166,1)}
    <circle cx="150" cy="96" r="23" fill="none" stroke="#8A93B5" stroke-width="3" stroke-dasharray="6 5"/>${t(150,134,'○をかいて…',15,'#4C5578')}
    <g transform="translate(382 232) rotate(40)"><rect x="-9" y="-56" width="18" height="84" fill="#FFC83D" stroke="${INK}" stroke-width="3"/><path d="M-9 28L0 50L9 28Z" fill="#F3D2A0" stroke="${INK}" stroke-width="3"/><path d="M-3 43L0 50L3 43Z" fill="${INK}"/></g>`,
    '0 0 488 320', 'ワークシートに、模様と針の向きをかく'),
};
const toolSvg = body => svg(body, '-70 -50 140 100', '');
const sheet = (x, y) => `<rect x="${x}" y="${y}" width="84" height="60" rx="5" fill="#FFFDF6" stroke="${INK}" stroke-width="3"/>`;
const TOOLS = [
  ['棒磁石', '1本', toolSvg(magnet(0,0,.68))],
  ['紙', '2枚', toolSvg(sheet(-50,-38) + sheet(-34,-24))],
  ['鉄粉', '容器1つ', toolSvg(bottle(0,6))],
  ['方位磁針', '6個', toolSvg([-40,0,40].map(x => compass(x,-20,'',16) + compass(x,20,'',16)).join(''))],
  ['タブレット', '写真をとる', toolSvg(`<rect x="-52" y="-36" width="104" height="72" rx="10" fill="#232B45" stroke="${INK}" stroke-width="3"/><rect x="-42" y="-28" width="84" height="56" rx="3" fill="#8FD3FF"/><circle cx="46" cy="0" r="3" fill="#fff"/>`)],
  ['保護めがね', '1人1つ', toolSvg(`<path d="M-58 -16Q0 -30 58 -16L52 18Q30 30 12 18L0 6L-12 18Q-30 30 -52 18Z" fill="#BFE6FF" fill-opacity=".8" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M-58 -10L-68 -4M58 -10L68 -4" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M-40 -12l-6 14M22 -14l-6 14" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`)],
  ['ワークシート', 'えんぴつも', toolSvg(`<rect x="-30" y="-40" width="56" height="80" rx="4" fill="#FFFDF6" stroke="${INK}" stroke-width="3"/><path d="M-20 -24H16M-20 -10H16M-20 4H16" stroke="#8A93B5" stroke-width="3"/><path d="M38 -28L22 30" stroke="#FFC83D" stroke-width="10" stroke-linecap="round"/>`)],
];
const SAFE_N = 5;                                // 安全で確かめる数
const tools = small => `<div class="tools">${TOOLS.map(([n, d, pic]) => `<div class="tool">${pic}${n}${small ? `<small>${d}</small>` : ''}</div>`).join('')}</div>`;

/* ---------- 部品 ---------- */
const list = a => `<ol class="do">${a.map((x,i) => { const id = state.i+':'+i; return `<li><button data-s="${id}" aria-pressed="${!!state.s[id]}"><i>${state.s[id] ? '✓' : i+1}</i><span>${x}</span></button></li>`; }).join('')}</ol>`;
const checks = (key, a) => `<div class="checks">${a.map((x,i) => { const id = key+i, on = !!state.c[id]; return `<button class="chk" data-c="${id}" aria-pressed="${on}"><span class="box">${on ? '✓' : ''}</span><span>${x}</span></button>`; }).join('')}</div>`;
const allOn = (key, n) => Array.from({length:n}, (_,i) => state.c[key+i]).every(Boolean);
/* 1つの手順の画面：安全（この画面の操作の分）→ 図と、することの番号 */
const stepPage = (warn, fig, caption, steps) => `<p class="warn">${warn}</p><div class="step"><div><figure class="fig">${fig}<figcaption>${caption}</figcaption></figure></div><div><div class="card">${list(steps)}</div></div></div>`;

/* 場面に合わせた絵（Codex 作） */
const ART = { kangaeru:'mage-b-kangaeru', nozoku:'fire-houijishin' };
const GOGGLES = '保護めがねは、鉄粉を容器にもどすまで、はずさない。';
const EYES = '目に入ったら、こすらず先生へ。';
const PAGES = [
  { tab:'道具', t:'道具をそろえよう', who:[['clip','なぎらと魔法使いB']], say:'ふれてないのに動いた？',
    h:() => tools(true) + `<p class="warn">磁石は、タブレット・時計・カードに近づけない。<br>${GOGGLES}</p>
      <p class="key">今日の問い：見えない磁石の力を、どうすれば見えるようにできる？</p>` },
  { tab:'安全', t:'安全を確かめよう', who:[['nagira-yubisashi','なぎら']], say:'始める前に、確かめて。', warnSay:true, need:'safe', n:SAFE_N,
    h:() => `<p class="warn"><big>鉄粉に顔を近づけない。ふかない。</big>目に入ったら、こすらないで、すぐ先生をよぶ。</p>` + checks('safe', [
      '保護めがねをかける。鉄粉を容器にもどすまで、はずさない', '鉄粉に顔を近づけない。息でふかない', '鉄粉のついた手で、目をさわらない', '磁石は、紙ごしに使う（鉄粉を直接つけない）', '磁石を、タブレット・時計・カードに近づけない']) },
  { tab:'まく', t:'鉄粉をまこう', who:[['nagira-jikken','なぎら']], say:'うすく、ぜんたいに。',
    h:() => stepPage(`高い所からまかない。顔を近づけない。ふかない。<br>${EYES}<br>${GOGGLES}`, FIG.sprinkle, 'まく前に、磁石の上に紙を置く', [
      '机の上に棒磁石を置く', 'その上に、紙をかぶせて、平らにする', '鉄粉を、紙全体に<b>うすく</b>まく']) },
  { tab:'たたく', t:'軽くたたこう', who:[['mage-b','魔法使いB','kangaeru']], say:'魔法じゃないのに、なぜ動く？',
    h:() => stepPage(`強くたたかない（鉄粉がまい上がる）。顔を近づけない。<br>${EYES}<br>${GOGGLES}`, FIG.tap, 'たたきながら、鉄粉の動きを見る', [
      '紙が動かないように、そっと手をそえる', '紙のはしを、指で軽く数回たたく', '鉄粉がどう並んだか、班で見る']) },
  { tab:'写真', t:'模様を写真にとろう', who:[['nagira-shita','なぎら']], say:'真上から、そっと。',
    h:() => stepPage(`タブレットは磁石に近づけない。磁石からはなして、上からとる。<br>${GOGGLES}`, FIG.photo, '磁石からはなして、真上から', [
      'タブレットを、紙の真上に、はなして持つ', '模様の全体が入るようにして、写真をとる', 'ぶれていないか、磁石からはなれた所で確かめる']) },
  { tab:'紙かえ', t:'鉄粉をもどして、紙をかえよう', who:[['nagira-setsumei','なぎら']], say:'こぼさないように、両手で。',
    h:() => stepPage(`ふかない。手ではらわない。こぼれたら先生に知らせる。<br>${EYES}<br>${GOGGLES}`, FIG.swap, '鉄粉を全部もどしてから、新しい紙', [
      '紙を両手で持ち上げて、磁石から<b>はなす</b>', 'はなれた所で紙を折り、鉄粉を容器にもどして、ふたをしめる', '磁石の上に、<b>新しい紙</b>を置く']) },
  { tab:'方位磁針', t:'方位磁針を置こう', who:[['fire','火の精霊','nozoku']], say:'針の向きを見て！',
    h:() => stepPage('磁石は新しい紙の下に置いたまま。方位磁針を磁石に直接くっつけない。', FIG.compass, '「？」の所の針は、どちらをさすかな', [
      '置く前に、針の向きを予想する', '新しい紙の上で、磁石のまわりに方位磁針を置く', '針が止まってから、N極（色のついた側）の向きを見る']) },
  { tab:'記録', t:'見たとおりに記録しよう', who:[['fire','火の精霊','nozoku']], say:'針の向きを見て！',
    h:() => stepPage('写真を見る時も、タブレットを磁石に近づけない。', FIG.record, '写真と方位磁針を見て、ワークシートへ', [
      '鉄粉の模様は、写真を見て、線でかく', '方位磁針の場所に○をかき、N極の向きを矢印でかく', '線がこい所は、どこだったかを書く']) },
  { tab:'片づけ', t:'片づけよう', cls:() => allOn('tidy',4) ? ' cleared' : '', who:[['nagira-otsukare','なぎら']], say:'おつかれさま！', need:'tidy', n:4,
    h:() => `<p class="warn">磁石と方位磁針は、はなして片づける。こぼれた鉄粉は、ふかないで先生に知らせる。</p>` + tools(false) + checks('tidy', [
      '方位磁針を、磁石からはなして集める', '紙を外して、磁石をもとの場所へもどす', '鉄粉の容器のふたと、道具の数を確かめる', '手を洗って、保護めがねをもどす']) +
      (allOn('tidy',4) ? `<p class="done">実験クリア！</p><div class="party"><img src="chara/mage-b.webp" alt="魔法使いB"><img src="chara/nagira-ok.webp" alt="なぎら"><img src="chara/fire.webp" alt="火の精霊"></div>` : '') + `<button class="pill again" data-reset>はじめから</button>` },
];

/* ---------- 動き ---------- */
const STORE = 'jikai.navi2';
const fresh = () => ({ i:0, c:{}, s:{}, seen:{0:true} });
let state = fresh();
try { state = Object.assign(state, JSON.parse(sessionStorage.getItem(STORE) || '{}')); } catch (e) {}
const save = () => { try { sessionStorage.setItem(STORE, JSON.stringify(state)); } catch (e) {} };
const SAFE = 1;                                  // 安全の手順の番号
const limit = i => (i > SAFE && !allOn('safe',SAFE_N)) ? SAFE : i;   // 安全を確かめるまで、先へは進めない
let shown = -1;
function rail() {
  const done = (p, i) => p.need ? allOn(p.need, p.n) : state.seen[i];   // 安全・片づけは、全部チェックした時だけ ✓
  $('rail').innerHTML = PAGES.map((p,i) => `<button data-go="${i}" class="${done(p,i) && i !== state.i ? 'seen' : ''}" ${i === state.i ? 'aria-current="step"' : ''} aria-label="${i+1}　${p.t}"><b>${i+1}</b><span>${p.tab}</span></button>`).join('');
}
function render(dir) {
  const P = PAGES[state.i], moved = shown !== state.i; shown = state.i;
  const top = $('main').scrollTop;
  rail();
  $('main').innerHTML = `<div class="page${P.cls ? P.cls() : ''}${moved ? (dir < 0 ? ' back' : '') : '" style="animation:none'}"><h2>${P.t}</h2>${P.h()}</div>`;
  $('main').scrollTop = moved ? 0 : top;
  if (moved) $('chara').innerHTML = P.who.map(([f,alt,pose]) => `<img src="chara/${pose && ART[pose] || f}.webp" alt="${alt}">`).join('') + `<p class="say${P.warnSay ? ' warn' : ''}">${P.say}</p>`;
  $('back').disabled = state.i === 0;
  $('next').disabled = state.i === PAGES.length-1;
  const marks = [...$('main').querySelectorAll('[data-s],[data-c]')];
  $('next').classList.toggle('ready', marks.length > 0 && marks.every(m => m.getAttribute('aria-pressed') === 'true'));
  save();
}
const say = text => { $('chara').querySelector('.say').textContent = text; };
function go(i) {
  i = Math.max(0, Math.min(PAGES.length-1, i)); if (i === state.i) return;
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
  const d = b.dataset, P = PAGES[state.i];
  if ('reset' in d) reset(b);
  else if (d.s) { state.s[d.s] = !state.s[d.s]; Sound.play(state.s[d.s] ? 'snap' : 'undo'); render(); }
  else if (d.c) {
    say(P.say);
    state.c[d.c] = !state.c[d.c];
    Sound.play(state.c[d.c] ? (allOn(P.need,P.n) ? (P.need === 'tidy' ? 'clear' : 'ok') : 'snap') : 'undo');
    render();
    /* クリアした時は、注意が上にかくれない分だけ下を見せる */
    if (P.need === 'tidy' && allOn('tidy',4)) $('main').querySelector('.party').scrollIntoView({ block:'nearest' });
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
/* 「はじめから」は、2回押すと消える（上の帯と、片づけの画面の下） */
let armed = null;
function reset(b) {
  if (!armed || armed.b !== b) {
    disarm(); b.textContent = 'もう一度押す'; Sound.play('tap'); armed = { b, timer:setTimeout(disarm, 3000) }; return;
  }
  disarm(); state = fresh(); shown = -1; render();
}
function disarm() { if (!armed) return; clearTimeout(armed.timer); armed.b.textContent = 'はじめから'; armed = null; }
$('resetBtn').addEventListener('click', () => reset($('resetBtn')));
/* 確認用：#s=4（安全を確かめていないと、安全の画面まで） */
{ const n = +new URLSearchParams(location.hash.slice(1)).get('s');
  if (n > 0) state.i = Math.min(PAGES.length, n) - 1;
  state.i = limit(state.i); state.seen[state.i] = true; }
render();
