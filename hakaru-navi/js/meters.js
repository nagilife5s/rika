'use strict';
/* hakaru-navi/js/meters.js の写し（見た目をそろえる）。angle を外に出しただけ。
   電流計・電圧計の絵。端子は左から −（大・中・小）、＋。目もりは上下2段で、0の左にも10目もり（教科書の図） */
const Meters = (() => {
  const INK = '#14182B';
  const P = {
    A: { letter:'A', minus:[['A50','50mA'],['A500','500mA'],['A5','5A']], plus:'A+', divs:50, major:10, top:[[-10,'1'],[0,'0'],[10,'1'],[20,'2'],[30,'3'],[40,'4'],[50,'5']], low:[[-10,'10'],[0,'0'],[10,'10'],[20,'20'],[30,'30'],[40,'40'],[50,'50']] },
    V: { letter:'V', minus:[['V300','300V'],['V15','15V'],['V3','3V']], plus:'V+', divs:30, major:10, top:[[-10,'5'],[0,'0'],[10,'5'],[20,'10'],[30,'15']], low:[[-10,'1'],[0,'0'],[10,'1'],[20,'2'],[30,'3']] },
  };
  const angle = (kind, d) => -46 + (d+10)/(P[kind].divs+10)*92;
  const at = (cx, cy, r, deg) => [cx + r*Math.sin(deg*Math.PI/180), cy - r*Math.cos(deg*Math.PI/180)];
  /* 目もり盤と針。viewBox 0 0 320 190 */
  function face(kind, div, label='') {
    const M = P[kind], cx = 160, cy = 190, R = 138;
    let h = `<rect x="3" y="3" width="314" height="184" rx="10" fill="#fff" stroke="${INK}" stroke-width="3"/>`;
    for (let d=-10; d<=M.divs; d++) {
      const a = angle(kind,d), big = d%M.major===0, mid = d%5===0;
      const [x0,y0] = at(cx,cy,R,a), [x1,y1] = at(cx,cy,R+(big?15:mid?11:7),a);
      h += `<path d="M${x0} ${y0}L${x1} ${y1}" stroke="${INK}" stroke-width="${big?2:1.1}"/>`;
    }
    const [sx,sy] = at(cx,cy,R,angle(kind,-10)), [ex,ey] = at(cx,cy,R,angle(kind,M.divs));
    h += `<path d="M${sx} ${sy}A${R} ${R} 0 0 1 ${ex} ${ey}" fill="none" stroke="${INK}" stroke-width="1.6"/>`;
    const num = (list, r, size) => list.map(([d,t]) => { const a=angle(kind,d), [x,y]=at(cx,cy,r,a); return `<text transform="translate(${x} ${y}) rotate(${a})" text-anchor="middle" dominant-baseline="central" font-size="${size}" fill="${INK}">${t}</text>`; }).join('');
    const figures = num(M.top, R+26, 16) + num(M.low, R-15, 15);
    const sign = (d, t) => { const a=angle(kind,d), [x,y]=at(cx,cy,R+4,a); return `<text x="${x}" y="${y+5}" text-anchor="middle" font-size="20" fill="${INK}">${t}</text>`; };
    h += sign(-14.5,'−') + sign(M.divs+4.5,'＋');
    h += `<text x="${cx}" y="${cy-72}" text-anchor="middle" font-size="34" fill="${INK}">${M.letter}</text><path d="M${cx-14} ${cy-64}h28" stroke="${INK}" stroke-width="3"/>`;
    h += `<g class="${div>=M.divs+3||div<=-12?'pinned':''}"><g class="needle" data-k="${kind}" style="transform:rotate(${angle(kind,div)}deg);transform-origin:${cx}px ${cy}px"><path d="M${cx} ${cy}V${cy-R-14}" stroke="#C8102E" stroke-width="2.6"/></g></g>`;
    h += `<g paint-order="stroke" stroke="#fff" stroke-width="4">${figures}</g>`;
    h += `<path d="M${cx-30} ${cy-2}a30 22 0 0 1 60 0Z" fill="${INK}"/>`;
    return h;
  }
  const faceSVG = (kind, div, label) => `<svg class="face" viewBox="0 0 320 190" role="img" aria-label="${label||P[kind].letter+'の目もり'}">${face(kind,div)}</svg>`;
  /* 机の上のメーター本体。中心が(0,0)、幅300×高さ180。端子の位置は posts() */
  const posts = kind => [...P[kind].minus, [P[kind].plus,'＋']].map(([id,label],i) => ({ id, label, x:-105+i*70, y:-96, plus:i===3 }));
  function body(kind, div) {
    return `<rect x="-146" y="-80" width="300" height="180" rx="16" fill="#000" opacity=".22"/>
      <rect x="-150" y="-86" width="300" height="180" rx="16" fill="url(#gBase)" stroke="${INK}" stroke-width="3"/>
      <svg x="-112" y="-50" width="224" height="133" viewBox="0 0 320 190">${face(kind,div)}</svg>
      ${posts(kind).map(p => `<rect x="${p.x-12}" y="${p.y-18}" width="24" height="30" rx="5" fill="${p.plus?'#E5484D':'#20242F'}" stroke="${INK}" stroke-width="2.5"/><path d="M${p.x-7} ${p.y-12}v18M${p.x} ${p.y-12}v18M${p.x+7} ${p.y-12}v18" stroke="#fff" stroke-width="1.5" opacity=".35"/>
      <text x="${p.x}" y="${p.y+31}" text-anchor="middle" font-size="15" font-weight="700" fill="${INK}">${p.label}</text>`).join('')}`;
  }
  const tip = (kind, div) => at(160, 190, 146, angle(kind,div));
  const rest = kind => `rotate(${angle(kind,0)}deg)`;
  return { face, faceSVG, body, posts, tip, rest, angle, P };
})();
