'use strict';
/* 第28時「電磁誘導」の実験ナビ（絵と手順）。
   針のふれる向きや大きさは、ここではかかない（結果は自分の実験で見る）。何もどこにも送らない */
const $ = id => document.getElementById(id);
const INK = '#101733';
const t = (x, y, s, size=18, color='#fff', extra='') => `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="${size}" font-weight="700" fill="${color}" ${extra}>${s}</text>`;
const halo = 'paint-order="stroke" stroke="#14413B" stroke-width="5"';
const svg = (body, vb, label) => `<svg viewBox="${vb}" role="img" aria-label="${label}">${body}</svg>`;

/* ---------- 絵の部品（横から見た形） ---------- */
const wire = d => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#F4B35E" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>`;
const magnet = (x, y, low) => { const up = low === 'N' ? 'S' : 'N', col = p => p === 'N' ? '#E5484D' : '#3D6BE0';
  return `<g transform="translate(${x} ${y})"><rect x="-19" y="-58" width="38" height="58" fill="${col(up)}"/><rect x="-19" y="0" width="38" height="58" fill="${col(low)}"/><rect x="-19" y="-58" width="38" height="116" rx="3" fill="none" stroke="${INK}" stroke-width="3"/>${t(0,-36,up,23)}${t(0,36,low,23)}</g>`; };
/* コイル：まき数が多いほど、線が多く見える */
function coil(x, y, turns) {
  const n = turns === 500 ? 9 : 5, h = 74, w = 62;
  let s = `<rect x="${x-w-6}" y="${y-h/2-8}" width="${(w+6)*2}" height="${h+16}" rx="12" fill="#fff" opacity=".1"/>`;
  for (let k = 0; k < n; k++) { const yy = y - h/2 + h*k/(n-1); s += wire(`M${x-w} ${yy}Q${x} ${yy+24} ${x+w} ${yy}`); }
  return s + t(x, y+h/2+40, `コイル${turns}回`, 20, '#FFE08A', halo);
}
/* 針をかかない検流計 */
const meter = (x, y) => `<g transform="translate(${x} ${y})"><rect x="-72" y="-78" width="144" height="136" rx="12" fill="#2B3557" stroke="#fff" stroke-width="3"/>
  <path d="M-62 14V-44Q0 -92 62 -44V14Z" fill="#FFFDF6"/><path d="M0 -46V-36" stroke="${INK}" stroke-width="4"/>${t(0,-13,'？',32,INK)}${t(0,-56,'0',14,INK)}
  ${t(0,30,'検流計',16)}<circle cx="-30" cy="46" r="6" fill="${INK}" stroke="#fff" stroke-width="2"/><circle cx="30" cy="46" r="6" fill="#E5484D" stroke="#fff" stroke-width="2"/>${t(-48,46,'−',18)}${t(48,46,'＋',18)}</g>`;
const circuit = turns => wire('M180 205H250V300H340V268') + wire('M180 242H220V316H400V268') + meter(370, 222) + coil(118, 222, turns);
const arrow = (x, y1, y2, label) => { const d = y2 > y1 ? 1 : -1;
  return `<path d="M${x} ${y1}V${y2}" stroke="#FFD45C" stroke-width="8" stroke-linecap="round" fill="none"/><path d="M${x-13} ${y2-14*d}L${x} ${y2+3*d}L${x+13} ${y2-14*d}" stroke="#FFD45C" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>${label ? t(x, Math.max(y1,y2)+28, label, 20, '#FFE08A', halo) : ''}`; };
/* N極・S極の手順：入れる・止める・出す の3コマ */
const moves = pole => svg(`${circuit(250)}${magnet(118, 90, pole)}
  ${arrow(62, 40, 112, '')}${t(46, 140, '① 入れる', 19, '#FFE08A', halo)}
  ${t(300, 40, '② 中で止める', 19, '#FFE08A', halo)}
  ${arrow(178, 138, 66, '')}${t(252, 122, '③ 出す', 19, '#FFE08A', halo)}
  ${t(380, 112, '針を見る', 20, '#fff', halo)}`, '0 0 460 340', `${pole}極を下にした棒磁石を、検流計につないだコイルに入れる、止める、出す`);
const FIG = {
  n: moves('N'),
  s: moves('S'),
  speed: svg(`<g>${coil(120, 196, 250)}${magnet(120, 76, 'N')}${arrow(64, 40, 108, '')}${t(120, 320, 'ゆっくり', 24, '#FFE08A', halo)}</g>
    <path d="M230 20V330" stroke="#fff" stroke-width="2" stroke-dasharray="6 8" opacity=".6"/>
    <g>${coil(340, 196, 250)}${magnet(340, 76, 'N')}${arrow(284, 30, 130, '')}<path d="M262 40v34M274 28v24" stroke="#fff" stroke-width="4" stroke-linecap="round"/>${t(340, 320, '速く', 24, '#FFE08A', halo)}</g>`,
    '0 0 460 340', '同じコイルと同じ磁石で、ゆっくり入れる場合と、速く入れる場合'),
  turns: svg(`<g>${coil(120, 196, 250)}${magnet(120, 76, 'N')}${arrow(64, 40, 108, '')}</g>
    <path d="M230 20V330" stroke="#fff" stroke-width="2" stroke-dasharray="6 8" opacity=".6"/>
    <g>${coil(340, 196, 500)}${magnet(340, 76, 'N')}${arrow(284, 40, 108, '')}</g>
    ${t(230, 312, '同じ磁石・同じ速さ', 20, '#fff', halo)}`, '0 0 460 340', '250回と500回のコイルに、同じ磁石を同じ速さで入れる'),
};

const toolSvg = body => svg(body, '-70 -50 140 100', '');
const coilIcon = n => Array.from({length:n}, (_,k) => `<ellipse cx="${-28 + k*56/(n-1)}" cy="0" rx="13" ry="34" fill="none" stroke="#C9772F" stroke-width="${n > 6 ? 4 : 6}"/>`).join('');
const TOOLS = [
  ['棒磁石', '班に1本', toolSvg(`<rect x="-58" y="-19" width="58" height="38" fill="#E5484D"/><rect x="0" y="-19" width="58" height="38" fill="#3D6BE0"/><rect x="-58" y="-19" width="116" height="38" rx="3" fill="none" stroke="${INK}" stroke-width="3"/>${t(-30,1,'N',23)}${t(30,1,'S',23)}`)],
  ['コイル250回', '班に1つ', toolSvg(coilIcon(5))],
  ['コイル500回', '班に1つ', toolSvg(coilIcon(9))],
  ['検流計', '班に1つ', toolSvg(`<g transform="translate(0 8) scale(.66)">${meter(0,0)}</g>`)],
  ['導線', '2本', toolSvg(wire('M-52 -18C-10 -46 14 14 52 -12') + wire('M-52 24C-20 -4 20 50 52 18'))],
  ['ワークシート', 'えんぴつも', toolSvg(`<rect x="-30" y="-40" width="56" height="80" rx="4" fill="#FFFDF6" stroke="${INK}" stroke-width="3"/><path d="M-20 -24H16M-20 -10H16M-20 4H16" stroke="#8A93B5" stroke-width="3"/><path d="M38 -28L22 30" stroke="#FFC83D" stroke-width="10" stroke-linecap="round"/>`)],
];
const SAFE_N = 4;                                // 安全で確かめる数
const STORE = 'yuudou.navi';
const tools = small => `<div class="tools">${TOOLS.map(([n, d, pic]) => `<div class="tool">${pic}${n}${small ? `<small>${d}</small>` : ''}</div>`).join('')}</div>`;

/* 場面に合わせた絵 */
const ART = {};
const NOPOWER = '検流計に、電池や電源をつながない。';
const OWN = '班によって向きがちがうことがある。自分の班の向きをかこう';
/* スマホは上の「はじめから」が出ないので、片づけの下に置く */
const AGAIN = '<button class="again" data-reset="1">はじめから</button>';
const PAGES = () => [
  { tab:'道具', t:'道具をそろえよう', who:[['mage-b-kangaeru','魔法使いB'],['nagira-kangaeru','なぎら']], say:'電池がないのに、電流が？',
    h:() => tools(true) + `<p class="warn">${NOPOWER}<br>磁石は、落とさない。タブレット・時計・カードに近づけない。</p>
      <p class="key">今日の問い：電池なしで、コイルに電流を流せる？</p>` },
  { tab:'安全', t:'安全を確かめよう', who:[['nagira-yubisashi','なぎら']], say:'始める前に、確かめて。', warnSay:true, need:'safe', n:SAFE_N,
    h:() => `<p class="warn"><big>${NOPOWER}</big>つなぐのは、コイルだけ。</p>` + checks('safe', [
      '検流計には、電池や電源をつながない', '磁石を落とさない。机の上で、ひくい所で使う', '磁石を、タブレット・時計・カードに近づけない', 'コイルと検流計は、机のふちに置かない']) },
  { tab:'N極', t:'N極を入れる・止める・出す', who:[['nagira-jikken','なぎら']], say:'1つずつ、針を見よう。',
    h:() => stepPage(`${NOPOWER}磁石は落とさない。`, FIG.n, '磁石は検流計からはなして使う<br>' + OWN, [
      'コイル250回を、検流計につなぐ', '磁石が遠い時に、針が<b>0</b>をさすことを確かめる', 'N極を下にして、コイルに<b>入れる</b>。針の向きを見る',
      'コイルの中で<b>止める</b>。針を見る', 'コイルから<b>出す</b>。針の向きを見て、記録する']) },
  { tab:'S極', t:'S極でも同じように調べる', who:[['fire','火の精霊']], say:'針の向きを見て！',
    h:() => stepPage('磁石の向きを変える時も、落とさない。', FIG.s, 'N極の時と、同じ動かし方で<br>' + OWN, [
      'コイルと検流計は、そのままにする', 'S極を下にして、<b>入れる</b>・<b>止める</b>・<b>出す</b>', '針の向きを記録して、N極の時と比べる']) },
  { tab:'速さ', t:'動かす速さを変える', who:[['fire-kenryuukei','火の精霊']], say:'ふれる大きさを見て！',
    h:() => stepPage('速く動かす時も、磁石をコイルや机にぶつけない。', FIG.speed, '速さのほかは、変えない', [
      '<b>速さをくらべる時は、巻数と磁石を同じにする</b>', 'コイル250回に、N極をゆっくり入れる', '同じ所から同じ所まで、速く入れる', '針のふれの大きさを比べて、記録する']) },
  { tab:'巻数', t:'コイルの巻数を変える', who:[['nagira-setsumei','なぎら']], say:'変えるのは、1つだけ。',
    h:() => stepPage(`つなぎかえる時も、${NOPOWER}磁石は、はなして置く。`, FIG.turns, '巻数のほかは、変えない', [
      '<b>巻数をくらべる時は、速さと磁石を同じにする</b>', 'コイル250回に、N極を入れて、針を見る', '検流計につなぐコイルを、コイル500回にかえる', '同じ磁石を、同じ速さで入れて、ふれの大きさを比べて、記録する']) },
  { tab:'片づけ', t:'片づけよう', who:[['nagira-otsukare','なぎら']], say:'おつかれさま！', need:'tidy', n:4,
    h:() => `<p class="warn">磁石は、検流計やタブレットからはなして片づける。落とさない。</p>` + tools(false) + checks('tidy', [
      'コイルから導線を外す（コードを引っぱらず、先を持つ）', '磁石を、もとの場所へもどす', '道具の数を確かめる', 'ワークシートに、気づいたことを書いた']) +
      (allOn('tidy',4) ? `<p class="done">実験クリア！</p><div class="party"><img src="chara/mage-b.webp" alt="魔法使いB"><img src="chara/nagira-ok.webp" alt="なぎら"><img src="chara/fire.webp" alt="火の精霊"></div>` : '') + AGAIN },
];
