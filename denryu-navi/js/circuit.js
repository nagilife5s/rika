'use strict';
/* 回路の絵（SVG）。きまりラボと実験ナビで使う（ナビには写し）。
   電流＝上から見た回路、電圧＝高さで見る回路（たて位置が電気の高さ）。水で見る版もここ。
   描くだけで、値の計算はしない（高さに使う mV は呼ぶ側が渡す） */
const Circuit = (() => {
  const INK = '#101733', VW = 800, VH = 500, HI = 90, LO = 420;
  const d = pts => 'M' + pts.map(p => p.join(' ')).join('L');
  const t = (x,y,s,size=18,color='#fff',extra='') => `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="${size}" font-weight="700" fill="${color}" ${extra}>${s}</text>`;
  const halo = 'paint-order="stroke" stroke="#14413B" stroke-width="5"';

  /* ---------- 形（導線の通り道と、部品・測る点の場所） ---------- */
  function layout(q, conn, mv, known=true) {
    if (q === 'I') {
      if (conn === 's') return {
        paths:{ main:[[110,250],[110,90],[660,90],[660,410],[110,410],[110,250]] },
        power:[110,250], res:{ a:{x:660,y:215,v:true,lx:585,ly:215}, b:{x:450,y:410,v:false,lx:450,ly:462} },
        pts:{ A:{x:350,y:90,tx:350,ty:40,dir:[1,0],nx:440,ny:62}, B:{x:660,y:335,tx:560,ty:335,dir:[0,1],nx:712,ny:335}, C:{x:250,y:410,tx:250,ty:462,dir:[-1,0],nx:325,ny:384} },
      };
      return {
        paths:{ pre:[[110,250],[110,90],[470,90]], a:[[470,90],[470,410]], b:[[470,90],[720,90],[720,410],[470,410]], post:[[470,410],[110,410],[110,250]] },
        power:[110,250], nodes:[[470,90],[470,410]], res:{ a:{x:470,y:295,v:true,lx:395,ly:295}, b:{x:720,y:295,v:true,lx:645,ly:295} },
        pts:{ D:{x:290,y:90,tx:290,ty:40,dir:[1,0],nx:380,ny:62}, E:{x:470,y:180,tx:380,ty:180,dir:[0,1],nx:520,ny:180}, F:{x:720,y:180,tx:628,ty:180,dir:[0,1],nx:770,ny:180}, G:{x:290,y:410,tx:290,ty:462,dir:[-1,0],nx:365,ny:384} },
      };
    }
    const y = v => LO - v/3000*(LO-HI);
    /* 直列で全部はかる前は、ふつうの回路図。段差（値の大小）は見せない */
    if (conn === 's' && !known) return {
      paths:{ main:[[120,255],[120,HI],[310,HI],[310,LO],[120,LO],[120,255]] },
      power:[120,255], res:{ a:{x:310,y:172,v:true,lx:250,ly:172,len:64}, b:{x:310,y:338,v:true,lx:250,ly:338,len:64} },
      pts:{ a:{x:362,y1:115,y2:230,from:310,tx:450,ty:172,label:'Va'}, b:{x:362,y1:280,y2:395,from:310,tx:450,ty:338,label:'Vb'},
            all:{x:737,y1:HI,y2:LO,from:310,tx:737,ty:190,label:'V'} },
    };
    if (conn === 's') {
      const m = y(mv.all - mv.a), ma = (HI+m)/2, mb = (m+LO)/2;
      return {
        height:true, mid:m,
        paths:{ main:[[120,255],[120,HI],[310,HI],[310,m],[510,m],[510,LO],[120,LO],[120,255]] },
        power:[120,255], res:{ a:{x:310,y:ma,v:true,lx:250,ly:ma,len:Math.min(64,(m-HI)*.62)}, b:{x:510,y:mb,v:true,lx:450,ly:mb,len:Math.min(64,(LO-m)*.62)} },
        pts:{ a:{x:362,y1:HI,y2:m,from:310,tx:450,ty:ma,label:'Va'}, b:{x:562,y1:m,y2:LO,from:510,tx:650,ty:mb,label:'Vb'},
              all:{x:737,y1:HI,y2:LO,from:310,from2:510,tx:737,ty:190,label:'V'} },
      };
    }
    return {
      height:known, nodeNames:['ア','イ'],     // 枝分かれする点。アが電源の＋側（ワークシートと同じ）
      paths:{ pre:[[120,255],[120,HI],[310,HI]], a:[[310,HI],[310,LO]], b:[[310,HI],[510,HI],[510,LO],[310,LO]], post:[[310,LO],[120,LO],[120,255]] },
      power:[120,255], nodes:[[310,HI],[310,LO]], res:{ a:{x:310,y:310,v:true,lx:248,ly:310}, b:{x:510,y:310,v:true,lx:448,ly:310} },
      pts:{ a:{x:362,y1:HI,y2:LO,from:310,tx:450,ty:200,label:'Va'}, b:{x:562,y1:HI,y2:LO,from:510,tx:640,ty:200,label:'Vb'},
            all:{x:737,y1:HI,y2:LO,from:510,tx:742,ty:140,label:'V'} },
    };
  }

  /* ---------- 部品 ---------- */
  const cable = path => `<path d="${path}" transform="translate(3 5)" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="10" stroke-linejoin="round"/><path d="${path}" fill="none" stroke="${INK}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><path d="${path}" fill="none" stroke="#E4E9F5" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`;
  function power([x,y]) {   // 上が＋（長い線）
    return `<rect x="${x-34}" y="${y-30}" width="68" height="60" rx="12" fill="#2F4380" stroke="#fff" stroke-width="2"/>
      <path d="M${x} ${y-30}V${y-9}M${x} ${y+9}V${y+30}" stroke="#fff" stroke-width="4"/>
      <path d="M${x-24} ${y-9}H${x+24}" stroke="#fff" stroke-width="4"/><path d="M${x-12} ${y+9}H${x+12}" stroke="#fff" stroke-width="9"/>
      ${t(x-52,y-18,'＋',24,'#FFB3B8',halo)}${t(x-52,y+18,'−',24,'#C9D6FF',halo)}${t(x,y+52,'電源',18,'#fff',halo)}`;
  }
  function resistor(r, name, ohm) {
    const len = r.len || 70, w = 30;
    const box = r.v ? `x="${r.x-w/2}" y="${r.y-len/2}" width="${w}" height="${len}"` : `x="${r.x-len/2}" y="${r.y-w/2}" width="${len}" height="${w}"`;
    const label = r.v ? t(r.lx,r.ly-12,'抵抗器'+name,18,'#fff',halo)+(ohm?t(r.lx,r.ly+13,ohm+'Ω',20,'#FFE08A',halo):'')
                      : t(r.lx,r.ly,'抵抗器'+name+(ohm?'　'+ohm+'Ω':''),18,'#fff',halo);
    return `<rect ${box} rx="3" fill="url(#gCeramic)" stroke="${INK}" stroke-width="3.5"/>${label}`;
  }
  const node = ([x,y]) => `<circle cx="${x}" cy="${y}" r="10" fill="#fff" stroke="${INK}" stroke-width="3"/>`;
  const meterDot = (x,y,letter) => `<circle cx="${x}" cy="${y}" r="21" fill="#fff" stroke="${INK}" stroke-width="3.5"/>${t(x,y+1,letter,24,INK)}`;
  /* 値の札。st: 'todo'＝まだ（光る）、'done'＝はかった、'sel'＝今見ている、'plain'＝問題で分かっている値、'ask'＝聞かれている値 */
  function pill(x, y, text, st) {
    const w = Math.max(108, String(text).length*16+30), fill = st==='todo'?'#FFF3CC' : st==='ask'?'#FFD45C' : '#fff';
    const stroke = st==='sel'?'#FF7A1A' : st==='todo'||st==='ask'?'#FF9D3C' : '#4A68E8';
    return `<rect class="${st==='todo'?'blink':''}" x="${x-w/2}" y="${y-23}" width="${w}" height="46" rx="23" fill="${fill}" stroke="${stroke}" stroke-width="${st==='sel'?6:3.5}"/>${t(x,y+1,text,23,INK)}`;
  }
  const glow = (x,y,r=30) => `<circle class="pulse" cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#FFD45C" stroke-width="5" pointer-events="none"/>`;

  /* 電流の測る点。はかった点は、道に電流計が入る（直列につなぐ） */
  function ammeterPoint(name, p, value, st) {
    const measured = st==='done'||st==='sel', [dx,dy] = p.dir||[1,0];
    /* 値の札と点を線で結ぶ（どの点の値か分かるように） */
    let h = value===null ? '' : `<path d="M${p.tx} ${p.ty}L${p.x} ${p.y}" stroke="#FFD45C" stroke-width="4" stroke-linecap="round"/>`;
    if (measured) {
      const off = 27;   // ＋端子（赤）は、電源の＋側（流れの手前）
      h += `<circle cx="${p.x-dx*off}" cy="${p.y-dy*off}" r="6" fill="#E5484D" stroke="#fff" stroke-width="2"/><circle cx="${p.x+dx*off}" cy="${p.y+dy*off}" r="6" fill="#20242F" stroke="#fff" stroke-width="2"/>${meterDot(p.x,p.y,'A')}`;
    } else h += `${st==='todo'?glow(p.x,p.y,26):''}<circle cx="${p.x}" cy="${p.y}" r="16" fill="${st==='ask'?'#FFD45C':'#4A68E8'}" stroke="#fff" stroke-width="4"/>`;
    h += t(p.nx, p.ny, name+'点', 19, '#FFE08A', halo);
    if (value!==null) h += pill(p.tx, p.ty, value, st);
    return h;
  }
  /* 電圧の測る所。はかった所は、両はしから電圧計がつながる（並列につなぐ） */
  function voltPoint(p, value, st, known) {
    const measured = st==='done'||st==='sel', {x,y1,y2,from,from2=from} = p, my = (y1+y2)/2;
    let h = known ? `<path d="M${from} ${y1}H${x}M${from2} ${y2}H${x}" stroke="#fff" stroke-width="2" stroke-dasharray="5 6" opacity=".55"/>` : '';
    if (measured) {
      h += `<path d="M${from} ${y1}Q${x} ${y1} ${x} ${my}" fill="none" stroke="#FF5A6E" stroke-width="5"/><path d="M${from2} ${y2}Q${x} ${y2} ${x} ${my}" fill="none" stroke="#141B30" stroke-width="5"/><circle cx="${from}" cy="${y1}" r="7" fill="#E5484D" stroke="#fff" stroke-width="2"/><circle cx="${from2}" cy="${y2}" r="7" fill="#20242F" stroke="#fff" stroke-width="2"/>${meterDot(x,my,'V')}`;
    } else if (!known) {                  // はかる前は、矢印の長さを見せず、つなぐ2点だけを示す
      h += `<path d="M${from} ${y1}Q${x} ${y1} ${x} ${my}Q${x} ${y2} ${from2} ${y2}" fill="none" stroke="#FFD45C" stroke-width="3" stroke-dasharray="7 7"/><circle cx="${from}" cy="${y1}" r="7" fill="#FFD45C" stroke="#fff" stroke-width="2"/><circle cx="${from2}" cy="${y2}" r="7" fill="#FFD45C" stroke="#fff" stroke-width="2"/><circle cx="${x}" cy="${my}" r="17" fill="#4A68E8" stroke="#fff" stroke-width="3"/>${t(x,my+1,'V',19,'#fff')}`;
    } else {
      const c = st==='plain'?'#fff':'#FFD45C';
      h += `<path d="M${x} ${y1+6}V${y2-6}" stroke="${c}" stroke-width="5"/><path d="M${x-9} ${y1+17}L${x} ${y1+4}L${x+9} ${y1+17}M${x-9} ${y2-17}L${x} ${y2-4}L${x+9} ${y2-17}" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    if (value!==null) h += t(p.tx, p.ty-38, p.label, 19, '#FFE08A', halo)+pill(p.tx, p.ty, value, st);
    return h;
  }
  /* 指で押せる広さ（点と値の札をまとめて） */
  function hit(name, p, volt, aria, res) {
    const x1 = Math.min(p.x-30, p.tx-55), x2 = Math.max(p.x+30, p.tx+55);
    const y1 = volt ? p.ty-52 : Math.min(p.y-30, p.ty-26), y2 = volt ? p.ty+30 : Math.max(p.y+30, p.ty+26);
    return `<g class="pt" data-pt="${name}" role="button" tabindex="0" aria-label="${aria}"><rect x="${x1}" y="${y1}" width="${x2-x1}" height="${y2-y1}" rx="18" fill="transparent"/>`+(volt?`<circle cx="${p.x}" cy="${(p.y1+p.y2)/2}" r="30" fill="transparent"/>`:'')+(res?`<rect x="${res.x-34}" y="${res.y-42}" width="68" height="84" fill="transparent"/>`:'');
  }

  /* ---------- 水で見る ---------- */
  /* 合流点が切れて見えないように、ふちを全部かいてから水をかく */
  const channels = (list, w) => [['#0A2C55',9],['#3FA9F5',0]].map(([c,add]) => list.map(([k,p]) => `<path d="${p}" fill="none" stroke="${c}" stroke-width="${w(k)+add}" stroke-linejoin="round" stroke-linecap="round"/>`).join('')).join('');
  const streak = (path, w, move) => `<path class="stream${move?'':' still'}" d="${path}" fill="none" stroke="#E5F6FF" stroke-width="${Math.max(3,w*.22)}" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>`;
  function wheel(x,y,move) {
    return `<g transform="translate(${x} ${y})"><g class="${move?'wheel':''}"><circle r="27" fill="none" stroke="#C98A45" stroke-width="8"/>${[0,45,90,135,180,225,270,315].map(a=>`<path d="M0 0H35" stroke="#C98A45" stroke-width="7" transform="rotate(${a})"/>`).join('')}<circle r="8" fill="#6B4527"/></g></g>`;
  }
  const pump = ([x,y],move) => `<rect x="${x-34}" y="${y-34}" width="68" height="68" rx="16" fill="#D9661A" stroke="#fff" stroke-width="3"/><g transform="translate(${x} ${y})"><g class="${move?'wheel':''}">${[0,90,180,270].map(a=>`<path d="M0 0Q14 -6 22 4" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" transform="rotate(${a})"/>`).join('')}</g></g>${t(x,y+54,'ポンプ',18,'#fff',halo)}`;

  /* o: { q:'I'|'V', conn:'s'|'p', ohm:{a,b}, mv（電圧の高さ用）, amount:{total,ia,ib}（水の太さと点の量用）,
         known（この回路を全部はかった。false の間は、太さ・点・高さで値の大小を見せない）,
         water, move, point(name) -> {value:文字|null, st, aria, tap} } */
  const SPRITES = '<g id="sprites" pointer-events="none"></g>';
  function draw(o) {
    const known = o.known!==false, L = layout(o.q, o.conn, o.mv, known), all = Object.keys(L.paths).map(k => [k, d(L.paths[k])]);
    const A = known ? o.amount : null, total = A ? A.total : 1;
    const amount = k => !A ? total : k==='a' ? A.ia : k==='b' ? A.ib : total;
    let h = '';
    if (o.water) {
      if (L.height) {
        const block = (x1,x2,y) => `<rect x="${x1}" y="${y}" width="${x2-x1}" height="${LO-y}" fill="#7A6450"/><rect x="${x1}" y="${y+6}" width="${x2-x1}" height="10" fill="#4F9A58"/>`;
        h += o.conn==='s' ? block(160,310,HI)+block(310,510,L.mid) : block(160,310,HI);
        h += channels(all, () => 22)+all.map(([k,p]) => streak(p,22,o.move)).join('');
        for (const n of ['a','b']) {
          const x = L.res[n].x, p = L.pts[n], fall = `M${x} ${p.y1+4}V${p.y2-4}`;
          h += `<path d="${fall}" stroke="#A8DCFF" stroke-width="30"/>`+[-9,0,9].map((dx,i) => `<path class="fall${o.move?'':' still'}" d="${fall}" transform="translate(${dx} 0)" stroke="#fff" stroke-width="4" style="animation-delay:${-i*.17}s"/>`).join('')+`<ellipse cx="${x}" cy="${p.y2}" rx="30" ry="9" fill="#E5F6FF"/>`;
          h += t(L.res[n].lx,L.res[n].ly-12,'滝 '+n,20,'#fff',halo)+t(L.res[n].lx,L.res[n].ly+13,'抵抗器'+n,14,'#CDEBFF',halo);
        }
      } else if (o.q==='V') {                       // はかる前の滝は、高さを見せない
        h += channels(all, () => 22)+all.map(([k,p]) => streak(p,22,o.move)).join('');
        for (const n of ['a','b']) { const r = L.res[n];
          h += `<rect x="${r.x-42}" y="${r.y-34}" width="84" height="68" rx="14" fill="#1F5F99" stroke="#fff" stroke-width="3"/>`+t(r.x,r.y-12,'滝 '+n,19,'#fff')+t(r.x,r.y+14,'高さ？',17,'#FFE08A'); }
      } else {
        const w = k => known ? Math.max(8, 38*amount(k)/total) : 22;
        h += channels(all, w)+all.map(([k,p]) => streak(p,w(k),o.move)).join('')+SPRITES;
        for (const n of ['a','b']) { const r = L.res[n]; h += wheel(r.x,r.y,o.move) + (r.v ? t(r.lx,r.ly-12,'水車 '+n,19,'#fff',halo)+t(r.lx,r.ly+13,'抵抗器'+n,14,'#CDEBFF',halo) : t(r.lx,r.ly,'水車 '+n+'（抵抗器'+n+'）',17,'#fff',halo)); }
      }
      h += pump(L.power,o.move);
    } else {
      h += all.map(([k,p]) => cable(p)).join('');
      /* 電流の点：同じ速さで、点の多さが電流の量 */
      if (o.q==='I' && A) h += all.map(([k,p]) => { const gap = Math.round(6000/amount(k));
        return ['#B45309',12,'#FFE75A',8].reduce((s,_,i,c) => i%2 ? s : s+`<path class="dots${o.move?'':' still'}" d="${p}" style="--gap:${-gap}px;animation-duration:${gap/34}s" fill="none" stroke="${c[i]}" stroke-width="${c[i+1]}" stroke-linecap="round" stroke-dasharray="0.1 ${gap-0.1}"/>`, ''); }).join('');
      h += SPRITES + power(L.power);
      if (L.nodes) h += L.nodes.map(node).join('');
      h += resistor(L.res.a,'a',o.ohm&&o.ohm.a)+resistor(L.res.b,'b',o.ohm&&o.ohm.b);
      if (L.height) h += `<path d="M34 ${LO}V${HI+6}M25 ${HI+22}L34 ${HI+6}L43 ${HI+22}" fill="none" stroke="#FFD45C" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>${t(36,HI-20,'高い',18,'#FFD45C',halo)}${t(36,LO+22,'低い',18,'#FFD45C',halo)}`;
    }
    if (o.water && o.q==='V') h += SPRITES;
    if (L.nodeNames) h += t(310,HI-24,L.nodeNames[0],24,'#FFE08A',halo)+t(310,LO+28,L.nodeNames[1],24,'#FFE08A',halo);
    for (const [name,p] of Object.entries(L.pts)) {
      const s = o.point(name); if (!s) continue;
      const volt = o.q==='V';
      const body = volt ? voltPoint(p, s.value, s.st, known) : ammeterPoint(name, p, s.value, s.st);
      h += s.tap===false ? body : hit(name,p,volt,s.aria,volt&&L.res[name])+body+'</g>';
    }
    return h;
  }

  /* ---------- 問題（電圧）の回路図：2つの抵抗器を横向きに置く ---------- */
  function voltQuiz(conn, label) {
    const ink = '#1B2340', w = p => `<path d="${p}" fill="none" stroke="${ink}" stroke-width="4" stroke-linejoin="round"/>`;
    const res = (x,y,n) => `<rect x="${x-34}" y="${y-13}" width="68" height="26" fill="#fff" stroke="${ink}" stroke-width="4"/>${t(x,y-30,n,22,ink)}`;
    const dot = (x,y,n) => `<circle cx="${x}" cy="${y}" r="7" fill="${ink}"/>${t(x,y-22,n,22,ink)}`;
    const src = y => `<rect x="284" y="${y-28}" width="32" height="56" fill="#FFFDF6"/><path d="M290 ${y-26}V${y+26}" stroke="${ink}" stroke-width="4"/><path d="M308 ${y-13}V${y+13}" stroke="${ink}" stroke-width="10"/>${t(266,y-18,'＋',22,ink)}${t(334,y-18,'−',22,ink)}`;
    const br = (x1,x2,y,n) => { const s = label(n), ask = s.st==='ask', m = (x1+x2)/2;
      return `<path d="M${x1} ${y-12}V${y}H${x2}V${y-12}" fill="none" stroke="#3D5BE0" stroke-width="3"/><rect x="${m-70}" y="${y+5}" width="140" height="40" rx="20" fill="${ask?'#FFD45C':'#EEF1FF'}" stroke="${ask?'#FF9D3C':'#3D5BE0'}" stroke-width="3"/>${t(m,y+26,s.name+'　'+s.value,22,ink)}`; };
    if (conn==='s') return w('M290 70H70V190H530V70H308')+src(70)+res(200,190,'a')+res(400,190,'b')+br(130,270,225,'a')+br(330,470,225,'b')+br(110,490,310,'all');
    return w('M290 45H70V175H530V45H308')+w('M140 175V280H460V175')+src(45)+res(300,175,'a')+res(300,280,'b')+dot(140,175,'ア')+dot(460,175,'イ')+br(225,375,197,'a')+br(225,375,302,'b')+br(140,460,385,'all');
  }

  /* 道に沿った位置（0〜1） */
  function along(pts, f) {
    const seg = pts.slice(1).map((p,i) => Math.hypot(p[0]-pts[i][0], p[1]-pts[i][1]));
    let rest = seg.reduce((a,b) => a+b, 0) * Math.max(0, Math.min(1, f));
    for (let i=0;i<seg.length;i++) { if (rest<=seg[i]) { const k = seg[i] ? rest/seg[i] : 0; return [pts[i][0]+(pts[i+1][0]-pts[i][0])*k, pts[i][1]+(pts[i+1][1]-pts[i][1])*k]; } rest -= seg[i]; }
    return pts[pts.length-1];
  }
  const length = pts => pts.slice(1).reduce((n,p,i) => n+Math.hypot(p[0]-pts[i][0], p[1]-pts[i][1]), 0);
  return { VW, VH, draw, layout, voltQuiz, along, length, pill, t };
})();
if (typeof module !== 'undefined') module.exports = Circuit;
