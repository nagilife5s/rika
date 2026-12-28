'use strict';
/* 第24時「コイルの磁界」の実験ナビ（絵と手順）。
   方位磁針の針の向きは、ここではかかない（結果は自分の実験で見る）。電流や電圧の数字は入れない。何もどこにも送らない */
const $ = id => document.getElementById(id);
const INK = '#101733';
const t = (x, y, s, size=18, color='#fff', extra='') => `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="${size}" font-weight="700" fill="${color}" ${extra}>${s}</text>`;
const halo = 'paint-order="stroke" stroke="#14413B" stroke-width="5"';
const svg = (body, vb, label) => `<svg viewBox="${vb}" role="img" aria-label="${label}">${body}</svg>`;

/* ---------- 絵の部品 ---------- */
const wire = (d, w=5) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w+4}" stroke-linejoin="round" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#F4B35E" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
const head = (x, y, deg, s=11) => `<path class="flow" d="M${s} 0L${-s*.8} ${s*.8}L${-s*.8} ${-s*.8}Z" fill="#FFE066" stroke="${INK}" stroke-width="2.5" transform="translate(${x} ${y}) rotate(${deg})"/>`;
/* 針をかかない方位磁針 */
const compass = (x, y, r=21) => `<circle cx="${x+2}" cy="${y+3}" r="${r}" fill="#000" opacity=".25"/><circle cx="${x}" cy="${y}" r="${r}" fill="#FFFDF6" stroke="#8A93B5" stroke-width="3.5"/>${t(x,y+1,'？',r,INK)}`;
const box = (x, y, w, h, name, inner='', fill='#2B3557') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="${fill}" stroke="#fff" stroke-width="3"/>${inner}${t(x+w/2, 338, name, 26, '#fff', halo)}`;
const dot = (x, y, c='#101733') => `<circle cx="${x}" cy="${y}" r="6" fill="${c}" stroke="#fff" stroke-width="2"/>`;
/* 電源装置・スイッチ・抵抗器・電流計（直列）。電流は 電源の＋ → スイッチ → 抵抗器 → 電流計の＋ → −端子 → 調べる物 → 電源の− */
const devices = on => wire('M128 292H168') + wire('M222 292H262') + wire('M326 292H366') +
  box(48, 266, 80, 52, '電源装置', dot(48,292)+dot(128,292,'#E5484D')+t(70,292,'−',30)+t(105,292,'＋',28)) +
  box(168, 266, 54, 52, 'スイッチ', `${dot(180,292)}${dot(210,292)}<path data-sw="${on ? 'closed' : 'open'}" d="M180 292L${on ? '210 292' : '204 272'}" stroke="#FFE066" stroke-width="5" stroke-linecap="round"/>`) +
  box(262, 276, 64, 32, '抵抗器', '<path d="M270 292l6 -9l8 18l8 -18l8 18l8 -18l6 9" fill="none" stroke="#FFE066" stroke-width="3"/>') +
  box(366, 266, 74, 52, '電流計', `${dot(366,292,'#E5484D')}${dot(440,292)}${t(383,292,'＋',23)}${t(424,292,'−',26)}${t(403,292,'A',27)}`) +
  (on ? head(148, 292, 0, 9) + head(242, 292, 0, 9) + head(346, 292, 0, 9) : '');

/* 導線1本：厚紙の穴に通して立てる。reverse で、はしのつなぎ先を入れかえる。on（電流が流れている図）の時だけ矢印 */
function straight(reverse, on) {
  const right = reverse ? 214 : 28, left = reverse ? 28 : 214;
  const board = `<path d="M120 96H390L350 178H80Z" fill="#000" opacity=".2" transform="translate(5 6)"/><path d="M120 96H390L350 178H80Z" fill="#FFFDF6" stroke="#8A93B5" stroke-width="3"/>`;
  /* 厚紙をのせる台（線より後ろ） */
  const stand = [104, 326].map(x => `<path d="M${x} 178V240" stroke="#AEB8D6" stroke-width="12"/><path d="M${x-20} 242H${x+20}" stroke="#AEB8D6" stroke-width="9" stroke-linecap="round"/>`).join('') + t(366, 234, '台', 26, '#fff', halo);
  return stand + wire(`M48 292H22V${left}H236V${reverse ? 130 : 138}`) + wire(`M440 292H466V${right}H236V${reverse ? 138 : 130}`) + board +
    wire('M236 134V28', 7) + `<ellipse cx="236" cy="136" rx="9" ry="4" fill="${INK}"/>` +
    [[150,138],[186,110],[286,112],[322,140],[196,161],[280,161]].map(([x,y]) => compass(x,y,17)).join('') +
    t(416, 158, '厚紙', 26, '#fff', halo) +
    (on ? head(236, 62, reverse ? -90 : 90, 16) + t(350, 56, `電流の向き ${reverse ? '↑' : '↓'}`, 25, '#FFE08A', halo) +
      head(22, 254, 90, 9) + head(466, 254, -90, 9) : '');
}
/* コイル */
function solenoid(reverse, on) {
  let back = '', front = '';
  for (let k = 0; k < 7; k++) { const x = 160 + k*24;
    back += `<path d="M${x+12} 150L${x+24} 74" stroke="#B9813F" stroke-width="4" stroke-dasharray="7 6" fill="none"/>`;
    front += wire(`M${x} 74L${x+12} 150`, 6); }
  const lead = reverse ? wire('M160 74H140V226H466V292H440') + wire('M328 74H350V8H22V292H48')   /* 右のはしは上を回して、線を交差させない */
                       : wire('M160 74H140V200H22V292H48') + wire('M328 74H350V200H466V292H440');
  return lead + `<rect x="150" y="66" width="188" height="92" rx="12" fill="#fff" opacity=".1"/>` + back + front +
    compass(244,112,21) + compass(96,112,21) + compass(394,112,21) + compass(244,38,21) + compass(244,176,19) +
    (on ? head(reverse ? 400 : 406, reverse ? 226 : 200, reverse ? 0 : 180, 10) + head(80, 200, reverse ? 0 : 180, 10) : '') +
    t(244, 250, 'コイル', 28, '#fff', halo);
}
const swapMark = `<g fill="none" stroke="#FF9D3C" stroke-width="5" stroke-linecap="round"><path d="M52 40q32 -26 64 0M116 66q-32 26 -64 0"/><path d="M118 24l-2 17l-16 -3M50 82l2 -17l16 3"/></g>`;
const FIG = {
  wire: svg(devices(true) + straight(false, true), '0 0 488 358', '電源装置、スイッチ、抵抗器、電流計、厚紙に通した導線を直列につないだ回路。まわりに方位磁針を置く'),
  wireRev: svg(devices(false) + straight(true, false) + `<g transform="translate(-16 9)">${swapMark}</g>` + t(166, 63, '入れかえる', 24, '#FFD45C', halo), '0 0 488 358', '導線の両はしのつなぎ先を入れかえて、電流の向きを逆にする'),
  coil: svg(devices(true) + solenoid(false, true), '0 0 488 358', '導線の代わりにコイルをつなぎ、中と外に方位磁針を置く'),
  coilRev: svg(devices(false) + solenoid(true, false) + `<g transform="translate(-20 -12)">${swapMark}</g>` + t(81, 160, '入れかえる', 20, '#FFD45C', halo), '0 0 488 358', 'コイルの両はしのつなぎ先を入れかえて、電流の向きを逆にする'),
};

const toolSvg = body => svg(body, '-70 -50 140 100', '');
const TOOLS = [
  ['電源装置', '班に1つ', toolSvg(`<rect x="-54" y="-34" width="108" height="68" rx="8" fill="#2B3557" stroke="${INK}" stroke-width="3"/><circle cx="-22" cy="-6" r="15" fill="#C9D2E2" stroke="${INK}" stroke-width="3"/><path d="M-22 -6l8 -9" stroke="${INK}" stroke-width="4"/><circle cx="14" cy="18" r="7" fill="${INK}" stroke="#fff" stroke-width="2"/><circle cx="36" cy="18" r="7" fill="#E5484D" stroke="#fff" stroke-width="2"/>`)],
  ['スイッチ', '1つ', toolSvg(`<rect x="-48" y="6" width="96" height="22" rx="5" fill="#5C6478" stroke="${INK}" stroke-width="3"/><circle cx="-28" cy="4" r="7" fill="#FFC83D" stroke="${INK}" stroke-width="3"/><circle cx="28" cy="4" r="7" fill="#FFC83D" stroke="${INK}" stroke-width="3"/><path d="M-28 4L20 -30" stroke="#C9772F" stroke-width="8" stroke-linecap="round"/>`)],
  ['抵抗器', '必ず入れる', toolSvg(`<path d="M-60 0H-34M34 0H60" stroke="${INK}" stroke-width="5"/><rect x="-36" y="-17" width="72" height="34" rx="10" fill="#E9C58F" stroke="${INK}" stroke-width="3"/><path d="M-16 -17V17M0 -17V17M18 -17V17" stroke="#8C4A1F" stroke-width="6"/>`)],
  ['電流計', '1つ', toolSvg(`<rect x="-44" y="-38" width="88" height="76" rx="9" fill="#2B3557" stroke="${INK}" stroke-width="3"/><path d="M-36 6V-20Q0 -42 36 -20V6Z" fill="#FFFDF6"/>${t(0,-8,'A',24,INK)}<circle cx="-20" cy="22" r="6" fill="#E5484D" stroke="#fff" stroke-width="2"/><circle cx="20" cy="22" r="6" fill="${INK}" stroke="#fff" stroke-width="2"/>`)],
  ['導線', 'つなぐ用も', toolSvg(wire('M-52 -18C-10 -46 14 14 52 -12') + wire('M-52 24C-20 -4 20 50 52 18'))],
  ['コイル', VALUES.turns, toolSvg([0,1,2,3,4,5].map(k => `<ellipse cx="${-30+k*12}" cy="0" rx="12" ry="32" fill="none" stroke="#C9772F" stroke-width="5"/>`).join(''))],
  ['方位磁針', '6個', toolSvg([-40,0,40].map(x => `<circle cx="${x}" cy="-20" r="16" fill="#FFFDF6" stroke="#8A93B5" stroke-width="4"/><circle cx="${x}" cy="20" r="16" fill="#FFFDF6" stroke="#8A93B5" stroke-width="4"/>`).join(''))],
  ['厚紙', '穴のあるもの', toolSvg(`<path d="M-30 -24H56L30 28H-56Z" fill="#FFFDF6" stroke="${INK}" stroke-width="3"/><ellipse cx="0" cy="2" rx="8" ry="5" fill="${INK}"/>`)],
  ['スタンドなど（厚紙を水平に固定する台）', '1組', toolSvg(`<path d="M-58 -18H58" stroke="#FFFDF6" stroke-width="10"/><path d="M-38 -12V30M38 -12V30" stroke="#AEB8D6" stroke-width="9"/><path d="M-54 33H-22M22 33H54" stroke="#5C6478" stroke-width="9" stroke-linecap="round"/>`)],
  ['ワークシート', 'えんぴつも', toolSvg(`<rect x="-30" y="-40" width="56" height="80" rx="4" fill="#FFFDF6" stroke="${INK}" stroke-width="3"/><path d="M-20 -24H16M-20 -10H16M-20 4H16" stroke="#8A93B5" stroke-width="3"/><path d="M38 -28L22 30" stroke="#FFC83D" stroke-width="10" stroke-linecap="round"/>`)],
];
const SAFE_N = 5;
const STORE = 'coil.navi';
const tools = small => `<div class="tools">${TOOLS.map(([n, d, pic]) => `<div class="tool">${pic}${n}${small ? `<small>${d}</small>` : ''}</div>`).join('')}</div>`;

const ART = {};
const ONCE = '電流は、見る間だけ。見たら、すぐスイッチを切る。';
/* 第26時ナビと同じ言い方 */
const OFF = 'スイッチと電源装置を<b>切る</b>';
const ON = '電源装置を入れる（電圧はそのまま）';
const LOOK = 'スイッチを入れて、針を見る。<b>すぐ切る</b>';
/* スマホは上の「はじめから」が出ないので、片づけの下に置く */
const AGAIN = '<button class="again" data-reset="1">はじめから</button>';
const PAGES = () => [
  { tab:'道具', t:'道具をそろえよう', who:[['mage-b-kangaeru','魔法使いB'],['nagira-kangaeru','なぎら']], say:'電流にも、磁界が？',
    h:() => tools(true) + `<p class="warn">電源装置のスイッチは、まだ入れない。<br>抵抗器を、必ず入れる。</p>
      <p class="key">今日の問い：電流のまわりにも、磁界はできる？</p>` },
  { tab:'安全', t:'安全を確かめよう', who:[['nagira-yubisashi','なぎら']], say:'始める前に、確かめて。', warnSay:true, need:'safe', n:SAFE_N,
    h:() => `<p class="warn"><big>抵抗器を必ず入れる。</big>${ONCE}</p>` + checks('safe', [
      '抵抗器を必ず入れる。電源装置に、導線だけをつながない', '電流は見る間だけ流す。電流計の針がふりきれる・逆にふれる時は、すぐ切る', 'つなぎかえる時は、スイッチと電源装置を切ってから', 'コイルと抵抗器は熱くなる。熱い時は、さわらない', 'ぬれた手でさわらない。こげたにおいがしたら、すぐ電源を切り、先生をよぶ']) },
  { tab:'導線', t:'導線1本のまわりを調べる', who:[['nagira-jikken','なぎら']], say:'流す前の針も、見ておこう。',
    h:() => stepPage(`抵抗器を必ず入れる。${ONCE}`, FIG.wire, 'スイッチを入れた時の図。全部を直列に（電流計の−端子は、まず5A）。矢印は電流の向き', [
      '厚紙を水平に固定し、導線をまっすぐ通す',
      `電源装置の電源を切り、電圧のつまみを0、スイッチを開いて、回路をつなぐ。抵抗器は<b>${VALUES.resistor}</b>（電流計の−端子は、まず<b>5A</b>）`,
      '導線のまわりに方位磁針を置き、流す前の向きを見る',
      `電源装置を入れ、電圧を0から<b>${VALUES.volt}</b>にする`, LOOK, '針の向きを、ワークシートにかく']) },
  { tab:'逆', t:'電流の向きを逆にする', who:[['fire-houijishin','火の精霊']], say:'針の向きを見て！',
    h:() => stepPage(`<b>スイッチと電源装置を切ってから</b>、つなぎかえる。${ONCE}`, FIG.wireRev, 'つなぎかえる時は、スイッチと電源装置を切る。電流計の＋と−は、そのまま', [
      OFF, '<b>導線の両はし</b>の、つなぎ先を入れかえる', ON, LOOK, 'さっきの向きと比べて、記録する']) },
  { tab:'コイル', t:'コイルの磁界を調べる', who:[['fire-houijishin','火の精霊']], say:'中と外、どちらも見て！',
    h:() => stepPage(`コイルは熱くなる。${ONCE}`, FIG.coil, 'スイッチを入れた時の図。コイルの中と、まわりを調べる', [
      OFF, `導線を、コイル（<b>${VALUES.turns}</b>）にかえる`, 'コイルの中、両はしの外、横（図の上下）に、方位磁針を置く', ON, LOOK, '針の向きを、ワークシートにかく']) },
  { tab:'逆・大', t:'逆にする・大きくする', who:[['nagira-setsumei','なぎら']], say:'変えるのは、1つずつ。',
    h:() => stepPage(`電流を大きくすると、もっと熱くなる。<b>電流計の針がふりきれたら、すぐ切る。</b>${ONCE}`, FIG.coilRev, 'つなぎかえる時は、スイッチと電源装置を切る', [
      OFF, '<b>コイルの両はし</b>の、つなぎ先を入れかえる', ON, LOOK + '。記録する',
      `次は、スイッチを開いたまま、電圧を<b>${VALUES.voltBig}</b>まで上げる`,
      'スイッチを入れて、針の動き方を見る。電流計の針がふりきれたら、すぐ切る。見たら、<b>すぐ切る</b>。記録する']) },
  { tab:'片づけ', t:'片づけよう', who:[['nagira-otsukare','なぎら']], say:'おつかれさま！', need:'tidy', n:4,
    h:() => `<p class="warn">先に電源を切る。コイルと抵抗器が熱い時は、冷めるまで待つ。</p>` + tools(false) + checks('tidy', [
      '電圧を0にして、スイッチと電源装置を切った', '冷めているのを確かめて、導線を外した（コードを引っぱらず、先を持つ）', 'コイルと抵抗器を、もとの場所へもどした', '道具の数を確かめた']) +
      (allOn('tidy',4) ? `<p class="done">実験クリア！</p><div class="party"><img src="chara/mage-b.webp" alt="魔法使いB"><img src="chara/nagira-ok.webp" alt="なぎら"><img src="chara/fire.webp" alt="火の精霊"></div>` : '') + AGAIN },
];
