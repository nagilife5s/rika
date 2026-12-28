'use strict';
/* 絵（すべてSVG）。机を真上から見た部品、クリップ、電気用図記号。ナビでも使う */
const Art = (() => {
  const INK = '#1B2340';
  const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <linearGradient id="gBox" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6C84C4"/><stop offset=".55" stop-color="#465C98"/><stop offset="1" stop-color="#32436F"/></linearGradient>
    <linearGradient id="gBase" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#C9D2E2"/></linearGradient>
    <linearGradient id="gBrass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF0B8"/><stop offset=".5" stop-color="#D9A93B"/><stop offset="1" stop-color="#96691A"/></linearGradient>
    <linearGradient id="gSteel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FAFCFF"/><stop offset=".5" stop-color="#AEB8C9"/><stop offset="1" stop-color="#6E7890"/></linearGradient>
    <linearGradient id="gCeramic" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FBE3B8"/><stop offset=".5" stop-color="#E2B87A"/><stop offset="1" stop-color="#B08348"/></linearGradient>
    <radialGradient id="gKnob" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#7C879E"/></radialGradient>
    <radialGradient id="gGlass" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".6" stop-color="#DCE9F5"/><stop offset="1" stop-color="#9DB4CE"/></radialGradient>
    <radialGradient id="gLit" cx=".5" cy=".5" r=".55"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".45" stop-color="#FFF07A"/><stop offset="1" stop-color="#FFB319"/></radialGradient>
    <radialGradient id="gHalo"><stop offset="0" stop-color="#FFF3A0" stop-opacity=".95"/><stop offset=".45" stop-color="#FFCB3D" stop-opacity=".55"/><stop offset="1" stop-color="#FFB319" stop-opacity="0"/></radialGradient>
  </defs></svg>`;

  const shadow = (w,h,r=12) => `<rect x="${-w/2+4}" y="${-h/2+6}" width="${w}" height="${h}" rx="${r}" fill="#000" opacity=".22"/>`;
  const slab = (w,h,fill,r=12) => `<rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${INK}" stroke-width="2.5"/><rect x="${-w/2+5}" y="${-h/2+3}" width="${w-10}" height="${h*0.2}" rx="${h*0.1}" fill="#fff" opacity=".35"/>`;
  const rail = (a,b) => `<path d="M${a} 0H${b}" stroke="#6E7890" stroke-width="7"/><path d="M${a} -1.5H${b}" stroke="#E8EDF6" stroke-width="2.5"/>`;
  /* 部品を回しても読めるように、文字は逆向きに回す */
  const label = (x,y,rot,str,size=13,color=INK) => `<g transform="translate(${x} ${y}) rotate(${-rot})"><text y="${size*0.36}" text-anchor="middle" font-size="${size}" font-weight="700" fill="${color}">${str}</text></g>`;

  function part(p, opt={}) {
    const rot = p.rot||0, lit = opt.lit;
    if (p.type==='power') return `${shadow(92,60)}${rail(-60,-44)}${rail(44,60)}${slab(92,60,'url(#gBox)')}
      <rect x="-34" y="-23" width="42" height="17" rx="3" fill="#0D1A2E" stroke="${INK}"/><rect x="-29" y="-19" width="8" height="9" fill="#5CF0B0" opacity=".85"/><rect x="-18" y="-19" width="8" height="9" fill="#5CF0B0" opacity=".85"/>
      <circle cx="25" cy="-14" r="11" fill="url(#gKnob)" stroke="${INK}" stroke-width="2"/><path d="M25 -14l5 -7" stroke="${INK}" stroke-width="2.5"/>
      <circle cx="-32" cy="13" r="10" fill="#E5484D" stroke="#fff" stroke-width="2"/>${label(-32,13,rot,'＋',15,'#fff')}
      <circle cx="32" cy="13" r="10" fill="#14182B" stroke="#fff" stroke-width="2"/>${label(32,13,rot,'−',15,'#fff')}
      ${label(0,14,rot,'電源',13,'#fff')}`;
    if (p.type==='bulb') return `${lit?'<circle r="84" fill="url(#gHalo)" class="halo"/>':''}${shadow(88,40)}${rail(-60,-38)}${rail(38,60)}${slab(88,40,'url(#gBase)')}
      <circle cx="-34" r="5" fill="url(#gBrass)" stroke="${INK}"/><circle cx="34" r="5" fill="url(#gBrass)" stroke="${INK}"/>
      <circle cx="3" cy="5" r="27" fill="#000" opacity=".2"/><circle r="27" fill="url(#gSteel)" stroke="${INK}" stroke-width="2.5"/>
      <circle r="21" fill="url(#${lit?'gLit':'gGlass'})" stroke="${lit?'#C97A00':'#6E86A8'}" stroke-width="1.5"/>
      <path d="M-13 5L-8 -5L-3 5L2 -5L7 5L13 -3" fill="none" stroke="${lit?'#B45309':'#7B8499'}" stroke-width="2.4" stroke-linejoin="round"/>
      <ellipse cx="-8" cy="-10" rx="7" ry="4" fill="#fff" opacity=".85" transform="rotate(-35 -8 -10)"/>
      ${lit?`<g stroke="#FFC02E" stroke-width="4.5" stroke-linecap="round" class="rays">${[22,67,112,157,202,247,292,337].map(a=>`<path d="M33 0H44" transform="rotate(${a})"/>`).join('')}</g>`:''}`;
    if (p.type==='switch') return `${shadow(92,44)}${slab(92,44,'url(#gBase)')}${rail(-60,-30)}${rail(30,60)}
      <rect x="20" y="-9" width="16" height="18" rx="3" fill="url(#gBrass)" stroke="${INK}" stroke-width="2"/>
      <g transform="translate(-28 0) rotate(${p.on?0:-32})">${p.on?'':'<path d="M8 10H46" stroke="#000" stroke-width="8" opacity=".18" stroke-linecap="round"/>'}
        <path d="M0 0H56" stroke="#5C6478" stroke-width="10" stroke-linecap="round"/><path d="M0 -1H56" stroke="#D5DCE8" stroke-width="5" stroke-linecap="round"/>
        <rect x="38" y="-10" width="26" height="20" rx="9" fill="#232B45" stroke="${INK}" stroke-width="2"/><rect x="42" y="-7" width="18" height="5" rx="2.5" fill="#fff" opacity=".3"/></g>
      <circle cx="-28" r="9" fill="url(#gBrass)" stroke="${INK}" stroke-width="2"/>
      ${label(0,14,rot,p.on?'入':'切',14,p.on?'#0E7A45':INK)}`;
    return `${shadow(92,40)}${slab(92,40,'url(#gBase)')}${rail(-60,-28)}${rail(28,60)}
      <rect x="-29" y="-13" width="58" height="26" rx="12" fill="url(#gCeramic)" stroke="${INK}" stroke-width="2.5"/>
      ${[[-16,'#8A4B1F'],[-5,'#1D2233'],[6,'#1D2233'],[17,'#C9A227']].map(([x,c])=>`<rect x="${x}" y="-11.5" width="5" height="23" fill="${c}"/>`).join('')}
      <rect x="-24" y="-10" width="48" height="5" rx="2.5" fill="#fff" opacity=".4"/>`;
  }
  /* 電気用図記号（教科書） */
  function symbol(type, color=INK) {
    const s = `stroke="${color}" stroke-width="3.5" fill="none" stroke-linecap="round"`;
    const lead = (a,b) => `<path d="M${a} 0H${b}" ${s}/>`;
    if (type==='power') return `${lead(-60,-7)}${lead(7,60)}<path d="M-7 -26V26" ${s}/><path d="M7 -13V13" stroke="${color}" stroke-width="7"/>`;
    if (type==='bulb') return `${lead(-60,-22)}${lead(22,60)}<circle r="22" ${s}/><path d="M-15.5 -15.5L15.5 15.5M15.5 -15.5L-15.5 15.5" ${s}/>`;
    if (type==='switch') return `${lead(-60,-22)}${lead(22,60)}<path d="M-22 0L20 -21" ${s}/>`;
    return `${lead(-60,-32)}${lead(32,60)}<rect x="-32" y="-12" width="64" height="24" stroke="${color}" stroke-width="3.5" fill="none"/>`;
  }
  /* 端子に付くクリップ。(x,y)が端子、(dx,dy)が導線の出る向き。banana は電源装置用 */
  function clip(x, y, dx, dy, color, banana) {
    const a = dx===1?0 : dy===1?90 : dx===-1?180 : 270;
    if (banana) return `<g transform="translate(${x} ${y}) rotate(${a})" pointer-events="none"><rect x="-5" y="-4" width="14" height="8" rx="3" fill="url(#gBrass)" stroke="${INK}" stroke-width="1.5"/>
      <rect x="6" y="-8" width="22" height="16" rx="6" fill="${color}" stroke="${INK}" stroke-width="2"/><path d="M11 -4H23" stroke="#fff" stroke-width="2.5" opacity=".45" stroke-linecap="round"/></g>`;
    return `<g transform="translate(${x} ${y}) rotate(${a})" pointer-events="none"><path d="M-8 -3L12 -9V-1L-8 0ZM-8 3L12 9V1L-8 0Z" fill="#C3CCDC" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
      <rect x="10" y="-9" width="20" height="18" rx="7" fill="${color}" stroke="${INK}" stroke-width="2"/><path d="M15 -5H25" stroke="#fff" stroke-width="2.5" opacity=".45" stroke-linecap="round"/></g>`;
  }
  return { INK, DEFS, part, symbol, clip, label };
})();
