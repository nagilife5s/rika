'use strict';
if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x,y,w,h,r) { r = Math.min(Array.isArray(r)?r[0]:(r||0), Math.abs(w)/2, Math.abs(h)/2); this.moveTo(x+r,y); this.arcTo(x+w,y,x+w,y+h,r); this.arcTo(x+w,y+h,x,y+h,r); this.arcTo(x,y+h,x,y,r); this.arcTo(x,y,x+w,y,r); this.closePath(); };   // 古いiPad（iPadOS 15以前）用
/* 部屋と家電と粒を描く。字はすべてHTML側に置き、ここでは形だけ描く */
const Scene = (() => {
  const APPS = {
    led:  {n:'LED電球', w:10,   pipe:8,  dur:2.6, mix:{light:.4, heat:.6},                 emit:[0,-128]},
    fan:  {n:'扇風機',  w:40,   pipe:13, dur:2.2, mix:{heat:.2, sound:.1, move:.7},        emit:[0,-104]},
    tv:   {n:'テレビ',  w:100,  pipe:20, dur:1.8, mix:{light:.3, heat:.6, sound:.1},       emit:[30,-82]},
    dryer:{n:'ドライヤー',w:1200,pipe:30, dur:1.3, mix:{heat:.88, sound:.04, move:.08},    emit:[34,-112]},
  };
  const KINDS = {light:{n:'光',c:'#FFE14D'}, heat:{n:'熱',c:'#FF6B4A'}, sound:{n:'音',c:'#C79BFF'}, move:{n:'運動',c:'#4BE39A'}};
  const ORDER = ['light','heat','sound','move'];
  const INK = '#141A3C';

  function rr(g,x,y,w,h,r,fill,stroke=INK,lw=3){
    g.beginPath(); g.roundRect(x,y,w,h,r);
    if(fill){g.fillStyle=fill; g.fill();}
    if(stroke){g.strokeStyle=stroke; g.lineWidth=lw; g.stroke();}
  }
  function circ(g,x,y,r,fill,stroke=INK,lw=3){
    g.beginPath(); g.arc(x,y,r,0,7);
    if(fill){g.fillStyle=fill; g.fill();}
    if(stroke){g.strokeStyle=stroke; g.lineWidth=lw; g.stroke();}
  }
  const grad = (g,x0,y0,x1,y1,a,b) => { const k=g.createLinearGradient(x0,y0,x1,y1); k.addColorStop(0,a); k.addColorStop(1,b); return k; };
  function glow(g,x,y,r,color,alpha){
    const k=g.createRadialGradient(x,y,0,x,y,r); k.addColorStop(0,color); k.addColorStop(1,'rgba(0,0,0,0)');
    g.globalAlpha=alpha; g.fillStyle=k; g.fillRect(x-r,y-r,r*2,r*2); g.globalAlpha=1;
  }

  /* 家電の絵。原点は家電の足もと。p：働きぐあい(0〜1)、a：動きの時計 */
  function appliance(g,key,p,a){
    g.lineJoin='round'; g.lineCap='round';
    if(!key){
      g.setLineDash([9,8]); rr(g,-52,-124,104,112,20,'rgba(255,255,255,.08)','#DCE2FF',4); g.setLineDash([]);
      g.strokeStyle='#DCE2FF'; g.lineWidth=10; g.beginPath(); g.arc(0,-84,18,Math.PI,Math.PI*2.35); g.quadraticCurveTo(0,-62,0,-52); g.stroke(); circ(g,0,-32,7,'#DCE2FF',null);
      return;
    }
    if(key==='led'){
      rr(g,-36,-12,72,14,7,grad(g,0,-12,0,2,'#EDF0FA','#9AA3C4'));
      rr(g,-6,-90,12,80,5,'#C6CCE4');
      rr(g,-17,-108,34,22,6,grad(g,-17,0,17,0,'#F2F4FA','#8E97B8'));
      if(p) glow(g,0,-136,90,'rgba(255,230,120,1)',p*.9);
      /* 放熱部 → 発光素子の基板 → 半球のカバー */
      g.beginPath(); g.moveTo(-17,-108); g.lineTo(-34,-138); g.lineTo(34,-138); g.lineTo(17,-108); g.closePath();
      g.fillStyle=grad(g,-34,0,34,0,'#FFFFFF','#B9C1DC'); g.fill(); g.strokeStyle=INK; g.lineWidth=3; g.stroke();
      g.strokeStyle='#8E97B8'; g.lineWidth=2; [-16,0,16].forEach(x=>{g.beginPath(); g.moveTo(x*.55,-112); g.lineTo(x,-134); g.stroke();});
      g.beginPath(); g.arc(0,-138,36,Math.PI,0); g.closePath(); g.fillStyle=p>.5?'#FFF6B0':'#D9E1F2'; g.fill(); g.strokeStyle=INK; g.lineWidth=3; g.stroke();
      rr(g,-27,-147,54,8,3,'#4E8F6A',INK,2);
      [-19,-6.5,6.5,19].forEach(x=>rr(g,x-4,-154,8,7,2,p>.5?'#FFC21A':'#FFE9A8',INK,1.5));
      g.strokeStyle='rgba(255,255,255,.9)'; g.lineWidth=4; g.beginPath(); g.arc(0,-138,28,3.6,4.3); g.stroke();
    } else if(key==='fan'){
      rr(g,-44,-14,88,16,8,grad(g,0,-14,0,2,'#F4F6FF','#A9B2D6'));
      rr(g,-7,-66,14,54,4,'#C6CCE4');
      circ(g,0,-7,3.5,p?'#4BE39A':'#59628C',null);
      circ(g,0,-108,54,'rgba(190,215,255,.18)','#DCE2FF',4);
      g.save(); g.translate(0,-108); g.rotate(p?a*11:.4);
      for(let i=0;i<3;i++){ g.rotate(Math.PI*2/3); g.beginPath(); g.moveTo(0,0); g.bezierCurveTo(-32,-12,-26,-52,2,-46); g.bezierCurveTo(22,-40,14,-14,0,0); g.fillStyle=grad(g,-20,-45,10,0,'#BFF0FF','#4F9BE8'); g.fill(); g.strokeStyle=INK; g.lineWidth=2.5; g.stroke(); }
      g.restore();
      g.strokeStyle='rgba(220,226,255,.55)'; g.lineWidth=2; [20,37].forEach(r=>{g.beginPath(); g.arc(0,-108,r,0,7); g.stroke();});
      circ(g,0,-108,11,'#FFD45C');
    } else if(key==='tv'){
      rr(g,-70,-22,140,22,6,grad(g,0,-22,0,0,'#B07846','#6E4527'));
      rr(g,-14,-36,28,16,3,'#8E97B8');
      rr(g,-82,-140,164,106,12,'#232B52');
      g.save(); g.beginPath(); g.roundRect(-72,-131,144,88,5); g.clip();
      if(p){
        g.fillStyle=grad(g,0,-131,0,-43,'#5BC8FF','#CFF3FF'); g.fillRect(-72,-131,144,88);
        circ(g,40,-108,13,'#FFE14D',null);
        for(let i=0;i<3;i++){ const x=((a*24+i*62)%200)-100; circ(g,x,-112+i*7,9,'#fff',null); circ(g,x+11,-110+i*7,7,'#fff',null); }
        g.fillStyle='#46C07A'; g.beginPath(); g.moveTo(-72,-43); g.quadraticCurveTo(-30,-102,14,-60); g.quadraticCurveTo(46,-84,72,-62); g.lineTo(72,-43); g.fill();
        circ(g,-30+Math.sin(a*1.7)*26,-66-Math.abs(Math.sin(a*4))*24,9,'#FF5A6E',INK,2);
      } else { g.fillStyle=grad(g,-72,-131,72,-43,'#4A557F','#1D2444'); g.fillRect(-72,-131,144,88); g.fillStyle='rgba(255,255,255,.1)'; g.beginPath(); g.moveTo(-60,-131); g.lineTo(-20,-131); g.lineTo(-60,-70); g.fill(); }
      g.restore();
      circ(g,66,-38,2.5,p?'#4BE39A':'#59628C',null);
    } else {
      rr(g,-34,-10,68,12,6,grad(g,0,-10,0,2,'#EDF0FA','#9AA3C4'));
      rr(g,-6,-90,12,82,4,'#C6CCE4');
      g.save(); g.translate(-6,-92); g.rotate(.22); rr(g,-13,-6,26,56,10,grad(g,-13,0,13,0,'#FF9AB0','#D9567A')); rr(g,-3,8,7,16,3,p?'#4BE39A':'#FFF'); g.restore();
      rr(g,-54,-136,92,48,22,grad(g,0,-136,0,-88,'#FFC0CE','#E8668A'));
      rr(g,34,-130,24,36,6,grad(g,0,-130,0,-94,'#EDF0FA','#8E97B8'));
      circ(g,-38,-112,14,'#B94468'); circ(g,-38,-112,6,null,'#FFC0CE',2);
      g.strokeStyle='rgba(255,255,255,.75)'; g.lineWidth=4; g.beginPath(); g.moveTo(-30,-128); g.lineTo(18,-128); g.stroke();
    }
  }

  function geom(W,H,chip){
    const usable=W-chip-10, s=Math.min(H/232, usable/300);
    const cx=Math.max(usable*.47, 132*s), floor=H-30*s;
    return {s,cx,floor,usable,ox:Math.max(16*s,cx-134*s),oy:floor-58*s};
  }
  /* 通り道。u=0 コンセント → u=1 家電 */
  function cable(G,u){
    const {s,cx,floor,ox,oy}=G, v=1-u;
    const P=[[ox,oy],[ox+62*s,oy-4*s],[cx-106*s,floor+22*s],[cx-24*s,floor-3*s]];
    const f=i=>v*v*v*P[0][i]+3*v*v*u*P[1][i]+3*v*u*u*P[2][i]+u*u*u*P[3][i];
    return [f(0),f(1)];
  }

  function shape(g,k,x,y,r){
    g.beginPath();
    if(k==='light'){ for(let i=0;i<8;i++){const a=i*Math.PI/4, d=i%2?r*.45:r*1.6; g[i?'lineTo':'moveTo'](x+Math.cos(a)*d,y+Math.sin(a)*d);} }
    else if(k==='heat'){ g.moveTo(x,y-r*1.7); g.bezierCurveTo(x+r*2,y,x+r,y+r*1.3,x,y+r*1.3); g.bezierCurveTo(x-r,y+r*1.3,x-r*2,y,x,y-r*1.7); }
    else if(k==='sound'){ g.arc(x,y,r*1.15,0,7); g.lineWidth=r*.7; g.strokeStyle=KINDS[k].c; g.stroke(); return; }
    else { g.moveTo(x+r*1.6,y); g.lineTo(x-r,y-r*1.3); g.lineTo(x-r*.3,y); g.lineTo(x-r,y+r*1.3); }
    g.closePath(); g.fillStyle=KINDS[k].c; g.fill();
  }

  function room(g,W,H,G,key,p,a){
    const {s,cx,floor,usable}=G;
    g.fillStyle=grad(g,0,0,0,floor,'#27305F','#3D4887'); g.fillRect(0,0,W,H);
    g.strokeStyle='rgba(255,255,255,.045)'; g.lineWidth=10*s; for(let x=14*s;x<W;x+=40*s){g.beginPath();g.moveTo(x,0);g.lineTo(x,floor);g.stroke();}
    /* まどとカーテン（風が出る家電ではゆれる） */
    const wx=Math.min(cx+62*s,usable-92*s), wy=floor-178*s;
    rr(g,wx,wy,84*s,104*s,6*s,grad(g,0,wy,0,wy+104*s,'#101A4E','#2D3F8E'),'#DCE2FF',4*s);
    circ(g,wx+22*s,wy+24*s,9*s,'#FFF3B8',null); [[52,18],[68,52],[30,64],[56,82]].forEach(([x,y])=>circ(g,wx+x*s,wy+y*s,1.6*s,'#fff',null));
    g.strokeStyle='#DCE2FF'; g.lineWidth=3*s; g.beginPath(); g.moveTo(wx+42*s,wy); g.lineTo(wx+42*s,wy+104*s); g.moveTo(wx,wy+52*s); g.lineTo(wx+84*s,wy+52*s); g.stroke();
    const wind=p*(key==='fan'?1:key==='dryer'?.7:0), sway=wind*(24+9*Math.sin(a*6))*s;
    g.beginPath(); g.moveTo(wx-8*s,wy-8*s); g.lineTo(wx+30*s,wy-8*s); g.bezierCurveTo(wx+30*s+sway*.3,wy+40*s,wx+22*s+sway,wy+70*s,wx+32*s+sway*1.4,wy+116*s-wind*14*s);
    g.lineTo(wx-8*s+sway,wy+120*s-wind*8*s); g.quadraticCurveTo(wx+2*s+sway*.4,wy+60*s,wx-8*s,wy-8*s); g.fillStyle='#FF8A6B'; g.fill(); g.strokeStyle=INK; g.lineWidth=2.5; g.stroke();
    rr(g,wx-14*s,wy-13*s,112*s,7*s,3*s,'#C9A06A',null);
    /* ゆか */
    g.fillStyle=grad(g,0,floor,0,H,'#A66F45','#6B4128'); g.fillRect(0,floor,W,H-floor);
    g.strokeStyle='rgba(0,0,0,.22)'; g.lineWidth=2; for(let x=0;x<W+60;x+=54*s){g.beginPath();g.moveTo(x,floor);g.lineTo(x-22*s,H);g.stroke();}
    g.fillStyle='rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(cx,floor+1,74*s,9*s,0,0,7); g.fill();
  }

  /* st: {key, on, level, clock, parts, motion} */
  function draw(cv,st,chip){
    const W=cv.clientWidth, H=cv.clientHeight, r=window.devicePixelRatio||1; if(!W||!H) return;
    if(cv.width!==Math.round(W*r)||cv.height!==Math.round(H*r)){cv.width=Math.round(W*r); cv.height=Math.round(H*r);}
    const g=cv.getContext('2d'); g.setTransform(r,0,0,r,0,0);
    const G=geom(W,H,chip), {s,cx,floor,ox,oy}=G, key=st.key, A=APPS[key];
    const p=st.on?st.level:0, a=st.motion?st.clock:0;
    room(g,W,H,G,key,p,a);
    /* 部屋の暗さと、LED・テレビの明かり */
    const lit=key==='led'?p:0;
    g.fillStyle=`rgba(6,9,34,${.26*(1-lit)})`; g.fillRect(0,0,W,H);
    if(lit){ g.globalCompositeOperation='screen'; glow(g,cx,floor-140*s,Math.max(W,H)*.9,'rgba(255,214,120,1)',.6*lit); g.globalCompositeOperation='source-over'; }
    if(key==='tv'&&p) glow(g,cx,floor-84*s,170*s,'rgba(120,200,255,1)',.45*p);
    if(key==='dryer'&&p) glow(g,cx+100*s,floor-112*s,100*s,'rgba(255,140,60,1)',.55*p);
    /* 通り道：太さ＝1秒あたりの量(W) */
    const width=(A?A.pipe:6)*s;
    g.lineCap='round';
    const path=()=>{g.beginPath(); for(let i=0;i<=28;i++){const [x,y]=cable(G,i/28); g[i?'lineTo':'moveTo'](x,y);}};
    if(st.on&&A){ path(); g.strokeStyle='rgba(111,227,255,.25)'; g.lineWidth=width+12*s; g.stroke(); }
    path(); g.strokeStyle=INK; g.lineWidth=width+5*s; g.stroke();
    path(); g.strokeStyle=st.on?'#1C4E86':'#59628C'; g.lineWidth=width; g.stroke();
    const outlet=()=>{ rr(g,ox-15*s,oy-24*s,30*s,48*s,7*s,'#F4F6FF'); rr(g,ox-7*s,oy-13*s,4*s,18*s,2,INK,null); rr(g,ox+3*s,oy-13*s,4*s,18*s,2,INK,null); };
    outlet();
    g.save(); g.translate(cx,floor); g.scale(s,s); appliance(g,key,p,a); g.restore();
    /* 家電が働いているようす */
    if(p&&st.motion){
      g.lineCap='round';
      if(key==='fan'||key==='dryer'){
        const x0=cx+(key==='fan'?58:64)*s, y0=floor-(key==='fan'?108:112)*s;
        g.strokeStyle=key==='fan'?'rgba(215,240,255,.8)':'rgba(255,190,120,.85)'; g.lineWidth=4*s;
        for(let i=0;i<4;i++){ const u=(a*1.4+i*.27)%1, x=x0+u*66*s, y=y0+(i-1.5)*17*s; g.globalAlpha=(1-u)*p; g.beginPath(); g.moveTo(x,y); g.quadraticCurveTo(x+13*s,y-7*s,x+26*s,y); g.stroke(); }
        g.globalAlpha=1;
      }
      if(key==='tv'){ g.strokeStyle=KINDS.sound.c; g.lineWidth=3.5*s; for(let i=0;i<3;i++){ const u=(a*.9+i/3)%1; g.globalAlpha=(1-u)*p; g.beginPath(); g.arc(cx-84*s,floor-86*s,(8+u*26)*s,2.4,3.9); g.stroke(); } g.globalAlpha=1; }
    }
    /* 粒 */
    if(!A) return;
    const rad=Math.max(2.6,3.6*s), ex=cx+A.emit[0]*s, ey=floor+A.emit[1]*s, tx=W-chip-9;
    const out=(k,u,j)=>{ const v=1-u, ty=H*(.125+ORDER.indexOf(k)*.25), bx=(ex+tx)/2, by=ty+j*30*s;
      return [v*v*ex+2*v*u*bx+u*u*tx, v*v*ey+2*v*u*by+u*u*ty+j*(A.w>500?90:14)*s*Math.sin(Math.PI*Math.min(u,.85))]; };
    const inGrain=(x,y)=>{ g.globalAlpha=.3; circ(g,x,y,rad*1.8,'#6FE3FF',null); g.globalAlpha=1; circ(g,x,y,rad,'#D9FBFF',null); };
    if(!st.motion){ /* 動きオフ：1秒ぶんの流れを止め絵で（1粒＝10Jのまま） */
      if(st.on){ const n=A.w/10;
        for(let i=0;i<n;i++){ const [x,y]=cable(G,.08+.9*(i+.5)/n); inGrain(x,y+(((i*.618)%1)-.5)*width*.82); }
        outlet();
        Object.keys(A.mix).forEach((k,i)=>{ const m=Math.max(1,Math.round(n*A.mix[k])); for(let q=0;q<m;q++){ const [x,y]=out(k,.15+.75*(q+.5)/m,((q*.618+i*.3)%1)-.5); shape(g,k,x,y,rad); } });
      }
      return;
    }
    for(const q of st.parts) if(q.s>=0&&q.s<.5){ const [x,y]=cable(G,q.s*2); inGrain(x,y+q.j*width*.82); }
    outlet();
    for(const q of st.parts) if(q.s>=.5){ const [x,y]=out(q.k,(q.s-.5)*2,q.j); shape(g,q.k,x,y,A.w>500?rad*.85:rad*1.05); }
  }
  function icon(cv,key){
    const r=Math.max(2,window.devicePixelRatio||1), W=cv.clientWidth||54, H=cv.clientHeight||45;
    cv.width=W*r; cv.height=H*r; const g=cv.getContext('2d');
    const [bw,top]={led:[104,182],fan:[116,166],tv:[170,144],dryer:[122,140]}[key];
    const k=Math.min(W/bw,H/(top+6)); g.setTransform(r*k,0,0,r*k,r*W/2,r*(H/2+(top-4)*k/2));
    appliance(g,key,key==='led'||key==='tv'?1:0,1.3);
  }
  return {APPS,KINDS,ORDER,draw,icon};
})();
