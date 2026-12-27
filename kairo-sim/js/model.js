'use strict';
/* 回路の中身：部品の位置、電流の計算、正誤の判定、導線の通り道、問題。画面に依存しない（test/ から node で確かめる） */
const Model = (() => {
  const TX = 60, GRID = 20, W = 800, H = 560;
  const TYPES = { power:{name:'電源装置',max:1}, bulb:{name:'豆電球',max:3}, switch:{name:'スイッチ',max:2}, resistor:{name:'抵抗器',max:2} };

  const dirOf = (rot, k) => { const s = k ? 1 : -1; return [[s,0],[0,s],[-s,0],[0,-s]][((rot||0)/90)%4]; };
  const termPos = (p, k) => { const [dx,dy] = dirOf(p.rot, k); return { x:p.x+dx*TX, y:p.y+dy*TX, dx, dy }; };
  const vertical = p => (p.rot||0) % 180 !== 0;
  const tid = (id,k) => id+':'+k;

  function groups(c, withSwitch) {
    const par = {}, find = x => par[x]===undefined||par[x]===x ? x : (par[x]=find(par[x]));
    const join = (a,b) => { par[find(a)] = find(b); };
    c.wires.forEach(w => join(tid(w[0],w[1]), tid(w[2],w[3])));
    if (withSwitch) c.parts.forEach(p => { if (p.type==='switch' && p.on) join(tid(p.id,0), tid(p.id,1)); });
    return find;
  }

  /* 電流：導線と閉じたスイッチは、とても小さい抵抗として解く。大きさは見せず、流れる/流れないと向きだけを使う */
  function solve(c) {
    const idx = {}; let n = 0;
    c.parts.forEach(p => { idx[tid(p.id,0)] = n++; idx[tid(p.id,1)] = n++; });
    const A = Array.from({length:n}, (_,i) => { const r = new Array(n+1).fill(0); r[i] = 1e-9; return r; });
    const cond = (a,b,g) => { A[a][a]+=g; A[b][b]+=g; A[a][b]-=g; A[b][a]-=g; };
    c.wires.forEach(w => cond(idx[tid(w[0],w[1])], idx[tid(w[2],w[3])], 1000));
    c.parts.forEach(p => {
      const a = idx[tid(p.id,0)], b = idx[tid(p.id,1)];
      if (p.type==='power') { cond(a,b,1000); A[a][n]+=1000; A[b][n]-=1000; }
      else if (p.type!=='switch') cond(a,b,1);
      else if (p.on) cond(a,b,1000);
    });
    for (let i=0;i<n;i++) {
      let m=i; for (let r=i+1;r<n;r++) if (Math.abs(A[r][i])>Math.abs(A[m][i])) m=r;
      [A[i],A[m]] = [A[m],A[i]];
      for (let r=0;r<n;r++) { if (r===i||!A[r][i]) continue; const f=A[r][i]/A[i][i]; for (let k=i;k<=n;k++) A[r][k]-=f*A[i][k]; }
    }
    const v = A.map((r,i) => r[n]/r[i]), V = (id,k) => v[idx[tid(id,k)]];
    const wireI = c.wires.map(w => (V(w[0],w[1])-V(w[2],w[3]))*1000), partI = {};
    c.parts.forEach(p => {
      const d = V(p.id,0)-V(p.id,1);
      partI[p.id] = p.type==='power' ? d*1000-1000 : p.type==='switch' ? (p.on?d*1000:0) : d;
    });
    const find = groups(c, true);
    const short = c.parts.some(p => p.type==='power' && find(tid(p.id,0))===find(tid(p.id,1)));
    const on = i => Math.abs(i) > (short ? 10 : 0.03);        // ショート中は、近道の流れだけを見せる
    const lit = !short && c.parts.some(p => p.type==='bulb' && on(partI[p.id]));
    const flowing = !short && c.parts.some(p => p.type==='power' && on(partI[p.id]));
    return { wireI, partI, short, lit, flowing, on };
  }

  /* つながり方の形。直列は順番を問わない・並列は枝の順を問わない（電源の向きは judge で見る） */
  function shape(c) {
    const power = c.parts.filter(p => p.type==='power');
    if (power.length !== 1) return null;
    const find = groups(c, false);
    const s = find(tid(power[0].id,0)), t = find(tid(power[0].id,1));
    if (s === t) return null;
    let edges = c.parts.filter(p => p.type!=='power').map(p => ({ a:find(tid(p.id,0)), b:find(tid(p.id,1)), k:'leaf', s:p.type }));
    if (!edges.length || edges.some(e => e.a===e.b)) return null;
    const join = (kind, x, y) => {
      const kids = [x,y].flatMap(e => e.k===kind ? e.kids : [e.s]).sort();
      return { k:kind, kids, s:kind+'('+kids.join(',')+')' };
    };
    for (let changed = true; changed;) {
      changed = false;
      outer: for (let i=0;i<edges.length;i++) for (let j=i+1;j<edges.length;j++) {
        const x=edges[i], y=edges[j];
        if ((x.a===y.a&&x.b===y.b) || (x.a===y.b&&x.b===y.a)) {
          edges.splice(j,1); edges.splice(i,1,{...join('P',x,y), a:x.a, b:x.b}); changed=true; break outer;
        }
      }
      if (changed) continue;
      const at = {};
      edges.forEach(e => { (at[e.a]=at[e.a]||[]).push(e); (at[e.b]=at[e.b]||[]).push(e); });
      for (const node in at) {
        if (node===s || node===t || at[node].length!==2) continue;
        const [x,y] = at[node], a = x.a===node ? x.b : x.a, b = y.a===node ? y.b : y.a;
        if (a===b) continue;
        edges = edges.filter(e => e!==x && e!==y); edges.push({...join('S',x,y), a, b}); changed=true; break;
      }
    }
    if (edges.length!==1) return null;
    const e = edges[0];
    return ((e.a===s&&e.b===t)||(e.a===t&&e.b===s)) ? e.s : null;
  }
  /* 答え合わせ。まちがいのときは、答えを言わない程度の手がかりを返す */
  function judge(mine, answer) {
    const used = new Set(mine.wires.flatMap(w => [tid(w[0],w[1]), tid(w[2],w[3])]));
    const open = mine.parts.flatMap(p => [0,1].map(k => tid(p.id,k))).filter(t => !used.has(t));
    const count = c => Object.keys(TYPES).map(t => c.parts.filter(p => p.type===t).length).join();
    if (count(mine)!==count(answer)) return { ok:false, why:'count' };
    if (open.length) return { ok:false, why:'open', open };
    const a = shape(mine);
    if (!a || a!==shape(answer)) return { ok:false, why:'shape' };
    const plus = c => dirOf(c.parts.find(p => p.type==='power').rot, 0).join();      // 端子0が＋。問題の図と同じ側を向くこと
    return plus(mine)===plus(answer) ? { ok:true } : { ok:false, why:'polarity' };
  }

  /* ---------- 導線の通り道（部品をよけ、ほかの導線とできるだけ重ねず、交わらせない） ---------- */
  const DIRS = [[1,0],[0,1],[-1,0],[0,-1]];
  const NX = W/GRID+1, NY = H/GRID+1;
  function heapPush(h,v){ h.push(v); let i=h.length-1; while(i){const p=(i-1)>>1; if(h[p][0]<=v[0]) break; h[i]=h[p]; i=p;} h[i]=v; }
  function heapPop(h){ const top=h[0], v=h.pop(); if(h.length){ let i=0; for(;;){ let c=2*i+1; if(c>=h.length) break; if(c+1<h.length&&h[c+1][0]<h[c][0]) c++; if(h[c][0]>=v[0]) break; h[i]=h[c]; i=c; } h[i]=v; } return top; }

  function route(c, dia) {
    const find = groups(c, false);
    const cost = new Float32Array(NX*NY);
    const at = (x,y) => y*NX+x;
    c.parts.forEach(p => {
      for (let du=-60; du<=60; du+=GRID) for (let dv=-40; dv<=40; dv+=GRID) {
        const [ox,oy] = vertical(p) ? [dv,du] : [du,dv];
        const x=(p.x+ox)/GRID, y=(p.y+oy)/GRID;
        if (x<0||y<0||x>=NX||y>=NY) continue;
        const u=Math.abs(du), v=Math.abs(dv);
        cost[at(x,y)] = Math.max(cost[at(x,y)], (u<=40&&v<=20) ? 1e6 : (u===60&&v===0) ? 40 : 2.5);
      }
    });
    const edgeUse = new Map(), pointUse = new Map();
    const use = (map,k,v) => { if (!map.has(k)) map.set(k,[]); map.get(k).push(v); };
    const paths = new Array(c.wires.length);
    const ends = c.wires.map(w => [termPos(c.parts.find(p=>p.id===w[0]), w[1]), termPos(c.parts.find(p=>p.id===w[2]), w[3])]);
    const len = ([a,b]) => Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
    const order = c.wires.map((_,i)=>i).sort((i,j) => len(ends[i])-len(ends[j]) || i-j);
    for (const i of order) {
      const [a,b] = ends[i], net = find(tid(c.wires[i][0], c.wires[i][1]));
      const d0 = DIRS.findIndex(d => d[0]===a.dx&&d[1]===a.dy), d1 = DIRS.findIndex(d => d[0]===b.dx&&d[1]===b.dy);
      const sx=a.x/GRID+a.dx, sy=a.y/GRID+a.dy, gx=b.x/GRID+b.dx, gy=b.y/GRID+b.dy;
      const avoid = new Set();                                   // ほかの線の端子は通らない
      c.parts.forEach(p => [0,1].forEach(k => { if (find(tid(p.id,k))===net) return;
        const t=termPos(p,k); avoid.add(at(t.x/GRID,t.y/GRID)); avoid.add(at(t.x/GRID+t.dx,t.y/GRID+t.dy)); }));
      const best = new Float32Array(NX*NY*4).fill(Infinity), from = new Int32Array(NX*NY*4).fill(-1);
      const start = at(sx,sy)*4+d0; best[start]=0;
      const heap=[[0,start]]; let goal=-1, goalCost=Infinity;
      while (heap.length) {
        const [f,state] = heapPop(heap);
        if (f>=goalCost) break;
        const d=state&3, cell=state>>2, x=cell%NX, y=(cell-x)/NX, g=best[state];
        if (x===gx && y===gy && d!==d1) { const total = g + (d===(d1+2)%4 ? 0 : 2); if (total<goalCost) { goalCost=total; goal=state; } }
        for (let nd=0; nd<4; nd++) {
          if (nd===(d+2)%4) continue;
          const nx=x+DIRS[nd][0], ny=y+DIRS[nd][1];
          if (nx<1||ny<1||nx>=NX-1||ny>=NY-1) continue;
          const nc=at(nx,ny);
          if (cost[nc]>=1e6 && !(nx===gx&&ny===gy)) continue;
          let step = 1 + cost[nc] + (avoid.has(nc) ? 80 : 0) + (nd===d ? 0 : dia ? 3 : 1.5);
          const used = edgeUse.get(Math.min(cell,nc)+'-'+Math.max(cell,nc));
          if (used) step += (dia && used.every(n => n===net)) ? -0.4 : 30;
          else { const pts = pointUse.get(nc); if (pts && pts.some(n => !dia || n!==net)) step += 7; }
          const ns=nc*4+nd, ng=g+step;
          if (ng<best[ns]) { best[ns]=ng; from[ns]=state; heapPush(heap, [ng+Math.abs(nx-gx)+Math.abs(ny-gy), ns]); }
        }
      }
      const cells=[];
      for (let s=goal; s>=0; s = s===start ? -1 : from[s]) cells.push(s>>2);
      cells.reverse();
      if (!cells.length) cells.push(at(sx,sy), at(gx,sy), at(gx,gy));      // 囲まれて通れないときの予備
      const pts=[[a.x,a.y], ...cells.map(n => [(n%NX)*GRID, Math.floor(n/NX)*GRID]), [b.x,b.y]];
      const all=[at(a.x/GRID,a.y/GRID), ...cells, at(b.x/GRID,b.y/GRID)];
      for (let k=0;k<all.length;k++) {
        use(pointUse, all[k], net);
        if (k) use(edgeUse, Math.min(all[k-1],all[k])+'-'+Math.max(all[k-1],all[k]), net);
      }
      paths[i] = pts.filter((p,k) => !k || k===pts.length-1 || !((pts[k-1][0]===p[0]&&p[0]===pts[k+1][0]) || (pts[k-1][1]===p[1]&&p[1]===pts[k+1][1])));
    }
    return paths;
  }
  /* 回路図の黒丸：同じ線の集まりが3方向以上に分かれる点 */
  function junctions(c, paths) {
    const find = groups(c, false), nbr = new Map();
    paths.forEach((pts,i) => {
      const net = find(tid(c.wires[i][0], c.wires[i][1]));
      for (let k=1;k<pts.length;k++) {
        const [x0,y0]=pts[k-1], [x1,y1]=pts[k], n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))/GRID;
        for (let s=0;s<n;s++) {
          const p=(x0+(x1-x0)*s/n)+','+(y0+(y1-y0)*s/n), q=(x0+(x1-x0)*(s+1)/n)+','+(y0+(y1-y0)*(s+1)/n);
          for (const [u,v] of [[p,q],[q,p]]) { const key=net+'|'+u; if (!nbr.has(key)) nbr.set(key,new Set()); nbr.get(key).add(v); }
        }
      }
    });
    c.parts.forEach(p => [0,1].forEach(k => {                 // 端子から部品の中へ向かう線も1本と数える
      const t=termPos(p,k), key=find(tid(p.id,k))+'|'+t.x+','+t.y; if (nbr.has(key)) nbr.get(key).add('part');
    }));
    return [...nbr].filter(([,s]) => s.size>=3).map(([k]) => k.split('|')[1].split(',').map(Number));
  }

  /* ---------- 問題（parts: [種類,x,y,向き]、wires: [部品番号,端子,部品番号,端子]） ---------- */
  const mk = (parts, wires) => ({ parts:parts.map(([type,x,y,rot],i) => ({id:i+1,type,x,y,rot:rot||0,on:false})), wires });
  const QUESTIONS = {
    toDia:[
      mk([['power',400,140],['switch',260,400],['bulb',540,400]], [[1,0,2,0],[2,1,3,0],[3,1,1,1]]),
      mk([['power',260,140],['switch',540,140],['bulb',540,400],['bulb',260,400]], [[1,1,2,0],[2,1,3,1],[3,0,4,1],[4,0,1,0]]),
      mk([['power',320,100],['switch',520,100],['bulb',400,260],['bulb',400,400]], [[1,1,2,0],[2,1,3,1],[3,1,4,1],[1,0,3,0],[3,0,4,0]]),
      mk([['power',400,120],['switch',640,280,90],['resistor',520,440],['bulb',260,440]], [[1,1,2,0],[2,1,3,1],[3,0,4,1],[4,0,1,0]]),
      mk([['power',320,100],['switch',520,100],['bulb',400,260],['resistor',400,400]], [[1,1,2,0],[2,1,3,1],[3,1,4,1],[1,0,3,0],[3,0,4,0]]),
      mk([['power',400,100],['switch',520,260],['bulb',300,260],['bulb',400,420]], [[1,0,3,0],[3,1,2,0],[2,1,1,1],[3,0,4,0],[4,1,2,1]]),
    ],
    toReal:[
      mk([['power',400,140],['switch',260,400],['resistor',540,400]], [[1,0,2,0],[2,1,3,0],[3,1,1,1]]),
      mk([['power',400,120],['switch',160,280,90],['bulb',640,280,90],['bulb',400,440]], [[1,0,2,0],[2,1,4,0],[4,1,3,1],[3,0,1,1]]),
      mk([['power',180,280,90],['switch',300,120],['bulb',440,280,90],['bulb',600,280,90]], [[1,0,2,0],[2,1,3,0],[3,0,4,0],[3,1,4,1],[1,1,3,1]]),
      mk([['power',180,280,90],['switch',440,180,90],['bulb',440,400,90],['bulb',600,280,90]], [[1,0,2,0],[2,1,3,0],[3,1,1,1],[2,0,4,0],[3,1,4,1]]),
      mk([['power',260,100],['switch',500,100],['resistor',640,240,90],['bulb',400,340],['bulb',400,460]], [[1,1,2,0],[2,1,3,0],[3,1,4,1],[4,1,5,1],[4,0,5,0],[4,0,1,0]]),
      mk([['power',180,280,90],['switch',360,120],['bulb',360,280,90],['bulb',500,280,90],['bulb',640,280,90]], [[1,0,2,0],[2,1,3,0],[3,0,4,0],[4,0,5,0],[3,1,4,1],[4,1,5,1],[1,1,3,1]]),
    ],
  };
  return { TX, GRID, W, H, TYPES, dirOf, termPos, vertical, groups, solve, shape, judge, route, junctions, QUESTIONS };
})();
if (typeof module !== 'undefined') module.exports = Model;
